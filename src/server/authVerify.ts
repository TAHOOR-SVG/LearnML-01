import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import { getProjectAuth } from './firebaseAdmin';

export interface VerifiedPrincipal {
  isAuthenticated: boolean;
  uid: string | null;
  emailVerified: boolean;
  clientKey: string;
  tier: 'unauthenticated' | 'authenticated';
  revoked?: boolean;
  code?: 'token_revoked' | 'auth_required';
}

interface CachedToken {
  uid: string;
  emailVerified: boolean;
  expiresAt: number;
  authTimeSec: number | null;
}

const tokenCache = new Map<string, CachedToken>();
const revokedUidsBeforeMs = new Map<string, number>();
const CACHE_TTL_MS = 30_000;
const MAX_CACHE_SIZE = 500;

let cachedWebApiKey: string | null | undefined;

function getFirebaseWebApiKey(): string | null {
  if (cachedWebApiKey !== undefined) return cachedWebApiKey;
  const fromEnv =
    process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || '';
  if (fromEnv && !fromEnv.includes('ExampleKey')) {
    cachedWebApiKey = fromEnv;
    return cachedWebApiKey;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (typeof parsed.apiKey === 'string' && parsed.apiKey.length > 10) {
        cachedWebApiKey = parsed.apiKey;
        return cachedWebApiKey;
      }
    }
  } catch {
    // Ignore config read errors
  }
  cachedWebApiKey = null;
  return null;
}

function unauthenticatedPrincipal(revoked = false): VerifiedPrincipal {
  return {
    isAuthenticated: false,
    uid: null,
    emailVerified: false,
    clientKey: 'unauthenticated',
    tier: 'unauthenticated',
    revoked,
    code: revoked ? 'token_revoked' : 'auth_required',
  };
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
  status: 'ok' | 'invalid' | 'disabled' | 'network_error';
  emailVerified?: boolean;
  validSince?: string | number;
}> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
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
      if (errMsg.includes('USER_DISABLED')) {
        return { status: 'disabled' };
      }
      if (res.status === 400) {
        return { status: 'invalid' };
      }
      return { status: 'network_error' };
    }

    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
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
 *    `getProjectAuth().verifyIdToken(idToken)` (public Google JWKS, zero IAM needed).
 * 2. Enforces local process revocation (`revokedUidsBeforeMs`) and caller-token
 *    `accounts:lookup` `validSince` / account-disabled status when reachable.
 * Never trusts any client-supplied userId in request bodies.
 */
export async function verifyRequestPrincipal(req: Request): Promise<VerifiedPrincipal> {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return unauthenticatedPrincipal(false);
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return unauthenticatedPrincipal(false);
  }

  const now = Date.now();
  const { expMs, authTimeSec } = parseJwtClaims(idToken);
  if (expMs !== null && expMs <= now) {
    return unauthenticatedPrincipal(false);
  }

  const cacheKey = crypto.createHash('sha256').update(idToken).digest('hex');
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    const localRevoke = revokedUidsBeforeMs.get(cached.uid);
    if (isAuthTimeRevoked(cached.authTimeSec, undefined, localRevoke)) {
      tokenCache.delete(cacheKey);
      return unauthenticatedPrincipal(true);
    }
    return {
      isAuthenticated: true,
      uid: cached.uid,
      emailVerified: cached.emailVerified,
      clientKey: `user_${cached.uid}`,
      tier: 'authenticated',
    };
  }

  const projectAuth = getProjectAuth();
  if (projectAuth) {
    try {
      const decoded = await projectAuth.verifyIdToken(idToken);
      if (!decoded?.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(decoded.uid)) {
        return unauthenticatedPrincipal(false);
      }
      const tokenAuthTime = decoded.auth_time ?? authTimeSec;
      const localRevoke = revokedUidsBeforeMs.get(decoded.uid);
      if (isAuthTimeRevoked(tokenAuthTime, undefined, localRevoke)) {
        return unauthenticatedPrincipal(true);
      }

      let emailVerified = Boolean(decoded.email_verified);
      const apiKey = getFirebaseWebApiKey();
      if (apiKey) {
        const lookup = await lookupCallerAccountState(idToken, apiKey);
        if (lookup.status === 'disabled') {
          return unauthenticatedPrincipal(true);
        }
        if (lookup.status === 'invalid') {
          return unauthenticatedPrincipal(false);
        }
        if (lookup.status === 'ok') {
          if (isAuthTimeRevoked(tokenAuthTime, lookup.validSince, localRevoke)) {
            return unauthenticatedPrincipal(true);
          }
          if (typeof lookup.emailVerified === 'boolean') {
            emailVerified = lookup.emailVerified;
          }
        }
      }

      const ttlEnd = expMs ? Math.min(expMs, now + CACHE_TTL_MS) : now + CACHE_TTL_MS;
      pruneTokenCache(now);
      tokenCache.set(cacheKey, {
        uid: decoded.uid,
        emailVerified,
        expiresAt: ttlEnd,
        authTimeSec: tokenAuthTime,
      });

      return {
        isAuthenticated: true,
        uid: decoded.uid,
        emailVerified,
        clientKey: `user_${decoded.uid}`,
        tier: 'authenticated',
      };
    } catch {
      return unauthenticatedPrincipal(false);
    }
  }

  // Fallback path if projectId config is missing: verify directly via Firebase Auth REST lookup
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) {
    return unauthenticatedPrincipal(false);
  }

  const lookup = await lookupCallerAccountState(idToken, apiKey);
  if (lookup.status === 'disabled') {
    return unauthenticatedPrincipal(true);
  }
  if (lookup.status !== 'ok') {
    return unauthenticatedPrincipal(false);
  }

  const parts = idToken.split('.');
  let subUid: string | null = null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      sub?: unknown;
      user_id?: unknown;
    };
    const candidate = typeof parsed.user_id === 'string' ? parsed.user_id : parsed.sub;
    if (typeof candidate === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(candidate)) {
      subUid = candidate;
    }
  } catch {
    subUid = null;
  }

  if (!subUid) {
    return unauthenticatedPrincipal(false);
  }

  const localRevoke = revokedUidsBeforeMs.get(subUid);
  if (isAuthTimeRevoked(authTimeSec, lookup.validSince, localRevoke)) {
    return unauthenticatedPrincipal(true);
  }

  const ttlEnd = expMs ? Math.min(expMs, now + CACHE_TTL_MS) : now + CACHE_TTL_MS;
  pruneTokenCache(now);
  tokenCache.set(cacheKey, {
    uid: subUid,
    emailVerified: Boolean(lookup.emailVerified),
    expiresAt: ttlEnd,
    authTimeSec,
  });

  return {
    isAuthenticated: true,
    uid: subUid,
    emailVerified: Boolean(lookup.emailVerified),
    clientKey: `user_${subUid}`,
    tier: 'authenticated',
  };
}
