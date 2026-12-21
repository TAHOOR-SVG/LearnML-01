import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';

export interface VerifiedPrincipal {
  isAuthenticated: boolean;
  uid: string | null;
  emailVerified: boolean;
  clientKey: string;
  tier: 'unauthenticated' | 'authenticated';
}

interface CachedToken {
  uid: string;
  emailVerified: boolean;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedToken>();
const CACHE_TTL_MS = 60_000;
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

function unauthenticatedPrincipal(): VerifiedPrincipal {
  return {
    isAuthenticated: false,
    uid: null,
    emailVerified: false,
    clientKey: 'unauthenticated',
    tier: 'unauthenticated',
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

function parseJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Verifies a Firebase ID token using Firebase Auth REST accounts:lookup.
 * Zero IAM or service-account credentials required.
 * Never trusts any client-supplied userId in request body.
 */
export async function verifyRequestPrincipal(req: Request): Promise<VerifiedPrincipal> {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return unauthenticatedPrincipal();
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return unauthenticatedPrincipal();
  }

  const now = Date.now();
  const expMs = parseJwtExpMs(idToken);
  if (expMs !== null && expMs <= now) {
    return unauthenticatedPrincipal();
  }

  const cacheKey = crypto.createHash('sha256').update(idToken).digest('hex');
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return {
      isAuthenticated: true,
      uid: cached.uid,
      emailVerified: cached.emailVerified,
      clientKey: `user_${cached.uid}`,
      tier: 'authenticated',
    };
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) {
    return unauthenticatedPrincipal();
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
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
      return unauthenticatedPrincipal();
    }

    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !/^[a-zA-Z0-9_-]{1,128}$/.test(user.localId)) {
      return unauthenticatedPrincipal();
    }

    const ttlEnd = expMs ? Math.min(expMs, now + CACHE_TTL_MS) : now + CACHE_TTL_MS;
    pruneTokenCache(now);
    tokenCache.set(cacheKey, {
      uid: user.localId,
      emailVerified: Boolean(user.emailVerified),
      expiresAt: ttlEnd,
    });

    return {
      isAuthenticated: true,
      uid: user.localId,
      emailVerified: Boolean(user.emailVerified),
      clientKey: `user_${user.localId}`,
      tier: 'authenticated',
    };
  } catch {
    return unauthenticatedPrincipal();
  }
}
