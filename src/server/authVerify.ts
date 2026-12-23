import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { getFirebaseConfigApiKey, getProjectAuth } from './firebaseAdmin';

export type AuthFailureCode =
  | 'auth_required'
  | 'token_expired'
  | 'token_invalid'
  | 'token_revoked'
  | 'server_config_error'
  | 'auth_provider_unreachable';

export interface VerifiedPrincipal {
  isAuthenticated: boolean;
  uid: string | null;
  emailVerified: boolean;
  email?: string | null;
  displayName?: string | null;
  authTimeSec?: number | null;
  expMs?: number | null;
  clientKey: string;
  tier: 'unauthenticated' | 'authenticated';
  revoked?: boolean;
  code?: AuthFailureCode;
  status?: number;
  message?: string;
}

interface CachedToken {
  uid: string;
  emailVerified: boolean;
  email: string | null;
  displayName: string | null;
  expiresAt: number;
  expMs: number | null;
  authTimeSec: number | null;
}

const tokenCache = new Map<string, CachedToken>();
const revokedUidsBeforeMs = new Map<string, number>();
const CACHE_TTL_MS = 30_000;
const MAX_CACHE_SIZE = 500;

function failedPrincipal(
  code: AuthFailureCode,
  options?: { revoked?: boolean; status?: number; message?: string },
): VerifiedPrincipal {
  const status =
    options?.status ??
    (code === 'server_config_error' || code === 'auth_provider_unreachable' ? 503 : 401);
  return {
    isAuthenticated: false,
    uid: null,
    emailVerified: false,
    clientKey: 'unauthenticated',
    tier: 'unauthenticated',
    revoked: Boolean(options?.revoked || code === 'token_revoked'),
    code,
    status,
    message: options?.message,
  };
}

/**
 * Classifies a `firebase-admin` `verifyIdToken` error without ever leaking token material.
 */
export function classifyVerifyIdTokenError(err: unknown): {
  code: AuthFailureCode;
  status: number;
  retryable: boolean;
  safeReason: string;
} {
  const errObj = err as { code?: string; message?: string };
  const rawCode = String(errObj?.code || '').toLowerCase();
  const rawMsg = String(errObj?.message || '').toLowerCase();

  if (rawCode.includes('id-token-expired') || rawMsg.includes('token has expired')) {
    return {
      code: 'token_expired',
      status: 401,
      retryable: true,
      safeReason: 'id_token_expired',
    };
  }
  if (
    rawCode.startsWith('app/') ||
    rawMsg.includes('projectid') ||
    rawMsg.includes('project id') ||
    rawMsg.includes('not configured')
  ) {
    return {
      code: 'server_config_error',
      status: 503,
      retryable: true,
      safeReason: rawCode || 'server_config_error',
    };
  }
  if (
    rawCode.includes('id-token-revoked') ||
    rawCode.includes('user-disabled') ||
    rawMsg.includes('revoked') ||
    rawMsg.includes('disabled')
  ) {
    return {
      code: 'token_revoked',
      status: 401,
      retryable: false,
      safeReason: 'id_token_revoked_or_disabled',
    };
  }
  if (
    rawCode.includes('internal-error') ||
    rawCode.includes('network') ||
    rawCode.includes('unavailable') ||
    rawMsg.includes('enotfound') ||
    rawMsg.includes('econnreset') ||
    rawMsg.includes('etimedout') ||
    rawMsg.includes('eai_again') ||
    rawMsg.includes('fetch failed') ||
    rawMsg.includes('failed to fetch') ||
    rawMsg.includes('error fetching public keys') ||
    rawMsg.includes('socket hang up')
  ) {
    return {
      code: 'auth_provider_unreachable',
      status: 503,
      retryable: true,
      safeReason: rawCode || 'network_or_jwks_error',
    };
  }
  return {
    code: 'token_invalid',
    status: 401,
    retryable: true,
    safeReason: rawCode || 'invalid_token',
  };
}

/**
 * Shared HTTP responder for failed authentication checks so routes never collapse
 * `503 server_config_error` / `auth_provider_unreachable` into a misleading `401 Please sign in`.
 */
export function sendAuthFailureResponse(
  res: Response,
  principal: VerifiedPrincipal,
  fallbackMessage = 'Please sign in.',
) {
  const code = principal.code || (principal.revoked ? 'token_revoked' : 'auth_required');
  const status =
    principal.status ??
    (code === 'server_config_error' || code === 'auth_provider_unreachable' ? 503 : 401);

  let error = fallbackMessage;
  if (principal.message) {
    error = principal.message;
  } else if (code === 'token_revoked') {
    error = 'Your session was signed out from all devices. Please sign in again.';
  } else if (code === 'token_expired') {
    error = 'Your session token expired. Refreshing your session and retrying usually fixes this.';
  } else if (code === 'token_invalid') {
    error = 'Your sign-in session could not be verified. Please sign in again.';
  } else if (code === 'server_config_error') {
    error = 'Authentication verification is temporarily misconfigured on the server. Please try again shortly.';
  } else if (code === 'auth_provider_unreachable') {
    error = 'Unable to verify your session right now because the authentication service is unreachable. Please retry in a moment.';
  }

  return res.status(status).json({
    error,
    code,
    revoked: Boolean(principal.revoked || code === 'token_revoked'),
    requiresAuth: status === 401,
    retryable: status === 503 || code === 'token_expired',
  });
}

function pruneTokenCache(now: number) {
  if (tokenCache.size < MAX_CACHE_SIZE) return;
  for (const [k, v] of tokenCache.entries()) {
    if (v.expiresAt <= now) tokenCache.delete(k);
  }
  if (tokenCache.size >= MAX_CACHE_SIZE) {
    const firstKey = tokenCache.keys().next().value;
    if (firstKey) tokenCache.delete(firstKey);
  }
}

export function parseJwtClaims(token: string): { expMs: number | null; authTimeSec: number | null } {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return { expMs: null, authTimeSec: null };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: unknown;
      auth_time?: unknown;
    };
    return {
      expMs: typeof payload.exp === 'number' ? payload.exp * 1000 : null,
      authTimeSec: typeof payload.auth_time === 'number' ? payload.auth_time : null,
    };
  } catch {
    return { expMs: null, authTimeSec: null };
  }
}

/**
 * Marks previously issued tokens for `uid` as revoked in the active server process
 * immediately upon `/api/auth/revoke-sessions`.
 */
export function markUidTokensRevokedLocally(uid: string, revokedAtMs = Date.now()): void {
  revokedUidsBeforeMs.set(uid, revokedAtMs);
  for (const [k, v] of tokenCache.entries()) {
    if (v.uid === uid) tokenCache.delete(k);
  }
}

export function isAuthTimeRevoked(
  authTimeSec: number | null,
  validSinceSecRaw: unknown,
  localRevokedBeforeMs?: number,
): boolean {
  if (typeof authTimeSec !== 'number') return false;
  if (validSinceSecRaw !== undefined && validSinceSecRaw !== null) {
    const validSinceSec = Number(validSinceSecRaw);
    if (Number.isFinite(validSinceSec) && authTimeSec < validSinceSec) {
      return true;
    }
  }
  if (localRevokedBeforeMs && authTimeSec * 1000 < localRevokedBeforeMs) {
    return true;
  }
  return false;
}

async function lookupCallerAccountState(
  idToken: string,
  apiKey: string,
): Promise<{
  status: 'ok' | 'expired' | 'invalid' | 'disabled' | 'network_error';
  emailVerified?: boolean;
  email?: string | null;
  displayName?: string | null;
  validSince?: string | number;
  uid?: string;
}> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      },
    );
    clearTimeout(timeout);

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      const errMsg = errBody?.error?.message || '';
      if (errMsg.includes('USER_DISABLED') || errMsg.includes('TOKEN_REVOKED')) {
        return { status: 'disabled' };
      }
      if (errMsg.includes('TOKEN_EXPIRED')) {
        return { status: 'expired' };
      }
      if (res.status === 400) {
        return { status: 'invalid' };
      }
      return { status: 'network_error' };
    }

    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        displayName?: string;
        emailVerified?: boolean;
        validSince?: string | number;
        disabled?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return { status: 'invalid' };
    if (user.disabled) return { status: 'disabled' };
    return {
      status: 'ok',
      uid: user.localId,
      email: typeof user.email === 'string' ? user.email : null,
      displayName: typeof user.displayName === 'string' ? user.displayName : null,
      emailVerified: Boolean(user.emailVerified),
      validSince: user.validSince,
    };
  } catch {
    return { status: 'network_error' };
  }
}

/**
 * Verifies a Firebase ID token with zero privileged IAM credentials:
 * 1. Cryptographically verifies signature, expiry, issuer, and audience via
 *    `(await getProjectAuth())?.verifyIdToken(idToken)` (public Google JWKS, zero IAM needed).
 * 2. Enforces local process revocation (`revokedUidsBeforeMs`) and caller-token
 *    `accounts:lookup` `validSince` / account-disabled status when reachable.
 * 3. Falls back safely to Firebase Auth `accounts:lookup` (which validates the token
 *    directly against Google Identity Toolkit) ONLY if Admin SDK init/JWKS fetch fails
 *    due to bundling/network issues — never trusting unverified JWT claims.
 * 4. Distinguishes missing credentials (401), expired tokens (401), invalid tokens (401),
 *    revoked tokens (401), server config errors (503), and unreachable auth provider (503).
 */
export async function verifyRequestPrincipal(req: Request): Promise<VerifiedPrincipal> {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return failedPrincipal('auth_required');
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return failedPrincipal('token_invalid');
  }

  const now = Date.now();
  const { expMs, authTimeSec } = parseJwtClaims(idToken);
  // Allow tiny 30s clock skew check to be handled by server verification; only fast-reject clearly expired (>60s ago)
  if (expMs !== null && expMs <= now - 60_000) {
    return failedPrincipal('token_expired');
  }

  const cacheKey = crypto.createHash('sha256').update(idToken).digest('hex');
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    const localRevoke = revokedUidsBeforeMs.get(cached.uid);
    if (isAuthTimeRevoked(cached.authTimeSec, undefined, localRevoke)) {
      tokenCache.delete(cacheKey);
      return failedPrincipal('token_revoked', { revoked: true });
    }
    return {
      isAuthenticated: true,
      uid: cached.uid,
      emailVerified: cached.emailVerified,
      email: cached.email,
      displayName: cached.displayName,
      authTimeSec: cached.authTimeSec,
      expMs: cached.expMs,
      clientKey: `user_${cached.uid}`,
      tier: 'authenticated',
    };
  }

  const apiKey = getFirebaseConfigApiKey();
  const projectAuth = await getProjectAuth();

  if (projectAuth) {
    try {
      const decoded = await projectAuth.verifyIdToken(idToken);
      if (!decoded?.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(decoded.uid)) {
        return failedPrincipal('token_invalid');
      }
      const tokenAuthTime = decoded.auth_time ?? authTimeSec;
      const localRevoke = revokedUidsBeforeMs.get(decoded.uid);
      if (isAuthTimeRevoked(tokenAuthTime, undefined, localRevoke)) {
        return failedPrincipal('token_revoked', { revoked: true });
      }

      let emailVerified = Boolean(decoded.email_verified);
      let email: string | null = typeof decoded.email === 'string' ? decoded.email : null;
      let displayName: string | null =
        typeof (decoded as unknown as { name?: unknown }).name === 'string'
          ? ((decoded as unknown as { name: string }).name)
          : null;

      if (apiKey) {
        const lookup = await lookupCallerAccountState(idToken, apiKey);
        if (lookup.status === 'disabled') {
          return failedPrincipal('token_revoked', { revoked: true });
        }
        if (lookup.status === 'expired') {
          return failedPrincipal('token_expired');
        }
        if (lookup.status === 'invalid') {
          return failedPrincipal('token_invalid');
        }
        if (lookup.status === 'ok') {
          if (isAuthTimeRevoked(tokenAuthTime, lookup.validSince, localRevoke)) {
            return failedPrincipal('token_revoked', { revoked: true });
          }
          if (typeof lookup.emailVerified === 'boolean') {
            emailVerified = lookup.emailVerified;
          }
          if (lookup.email) email = lookup.email;
          if (lookup.displayName) displayName = lookup.displayName;
        }
      }

      const tokenExpMs = typeof decoded.exp === 'number' ? decoded.exp * 1000 : expMs;
      const ttlEnd = tokenExpMs ? Math.min(tokenExpMs, now + CACHE_TTL_MS) : now + CACHE_TTL_MS;
      pruneTokenCache(now);
      tokenCache.set(cacheKey, {
        uid: decoded.uid,
        emailVerified,
        email,
        displayName,
        expiresAt: ttlEnd,
        expMs: tokenExpMs,
        authTimeSec: tokenAuthTime,
      });

      return {
        isAuthenticated: true,
        uid: decoded.uid,
        emailVerified,
        email,
        displayName,
        authTimeSec: tokenAuthTime,
        expMs: tokenExpMs,
        clientKey: `user_${decoded.uid}`,
        tier: 'authenticated',
      };
    } catch (err) {
      const classified = classifyVerifyIdTokenError(err);
      console.warn('[authVerify] verifyIdToken failed:', classified.code, classified.safeReason);

      // If JWKS/network failed (not a clearly expired/revoked token), try Google Identity Toolkit REST lookup
      if (classified.code === 'auth_provider_unreachable' && apiKey) {
        const fallback = await verifyViaIdentityToolkit(idToken, apiKey, cacheKey, now, expMs, authTimeSec);
        if (fallback.isAuthenticated || fallback.code !== 'auth_provider_unreachable') {
          return fallback;
        }
      }
      return failedPrincipal(classified.code, {
        revoked: classified.code === 'token_revoked',
        status: classified.status,
      });
    }
  }

  // Fallback path if Firebase Admin SDK could not initialize (e.g. bundled runtime constraint):
  // verify authoritatively via Google Identity Toolkit `accounts:lookup` using the project Web API key.
  if (!apiKey) {
    console.error('[authVerify] Missing both Firebase projectId and Web API key in server runtime.');
    return failedPrincipal('server_config_error', { status: 503 });
  }

  return verifyViaIdentityToolkit(idToken, apiKey, cacheKey, now, expMs, authTimeSec);
}

async function verifyViaIdentityToolkit(
  idToken: string,
  apiKey: string,
  cacheKey: string,
  now: number,
  expMs: number | null,
  authTimeSec: number | null,
): Promise<VerifiedPrincipal> {
  const lookup = await lookupCallerAccountState(idToken, apiKey);
  if (lookup.status === 'disabled') {
    return failedPrincipal('token_revoked', { revoked: true });
  }
  if (lookup.status === 'expired') {
    return failedPrincipal('token_expired');
  }
  if (lookup.status === 'network_error') {
    console.warn('[authVerify] accounts:lookup unreachable');
    return failedPrincipal('auth_provider_unreachable', { status: 503 });
  }
  if (lookup.status !== 'ok' || !lookup.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(lookup.uid)) {
    return failedPrincipal('token_invalid');
  }

  const localRevoke = revokedUidsBeforeMs.get(lookup.uid);
  if (isAuthTimeRevoked(authTimeSec, lookup.validSince, localRevoke)) {
    return failedPrincipal('token_revoked', { revoked: true });
  }

  const email = lookup.email ?? null;
  const displayName = lookup.displayName ?? null;
  const ttlEnd = expMs ? Math.min(expMs, now + CACHE_TTL_MS) : now + CACHE_TTL_MS;
  pruneTokenCache(now);
  tokenCache.set(cacheKey, {
    uid: lookup.uid,
    emailVerified: Boolean(lookup.emailVerified),
    email,
    displayName,
    expiresAt: ttlEnd,
    expMs,
    authTimeSec,
  });

  return {
    isAuthenticated: true,
    uid: lookup.uid,
    emailVerified: Boolean(lookup.emailVerified),
    email,
    displayName,
    authTimeSec,
    expMs,
    clientKey: `user_${lookup.uid}`,
    tier: 'authenticated',
  };
}
