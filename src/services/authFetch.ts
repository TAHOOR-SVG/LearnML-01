import type { Auth, User as FirebaseUser } from 'firebase/auth';
import { auth, authPersistenceReady } from './firebase';

export interface AuthTokenHeadersOptions {
  forceRefresh?: boolean;
  includeJsonContentType?: boolean;
  accept?: string;
}

/**
 * Waits for Firebase Auth persistence restoration and `authStateReady()`
 * so API callers never read a stale `null` `currentUser` during initial page hydration.
 */
export async function waitForAuthUser(
  fbAuth: Auth | null = auth,
  timeoutMs = 5000,
): Promise<FirebaseUser | null> {
  if (!fbAuth) return null;
  if (fbAuth.currentUser) return fbAuth.currentUser;

  const readyPromise = (async () => {
    await authPersistenceReady;
    const maybeAuthStateReady = (fbAuth as Auth & { authStateReady?: () => Promise<void> })
      .authStateReady;
    if (typeof maybeAuthStateReady === 'function') {
      await maybeAuthStateReady.call(fbAuth);
    }
    return fbAuth.currentUser;
  })();

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      readyPromise,
      new Promise<FirebaseUser | null>((resolve) => {
        timer = setTimeout(() => resolve(fbAuth.currentUser), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function buildAuthHeadersForUser(
  user: FirebaseUser | null,
  options?: AuthTokenHeadersOptions,
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (options?.includeJsonContentType !== false) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.accept) {
    headers.Accept = options.accept;
  }
  if (user) {
    const token = await user.getIdToken(Boolean(options?.forceRefresh));
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

export async function shouldRetryUnauthorizedResponse(res: Response): Promise<boolean> {
  if (res.status !== 401) return false;
  try {
    const clone = res.clone();
    const data = (await clone.json()) as { code?: string; revoked?: boolean } | null;
    if (data?.revoked === true || data?.code === 'token_revoked') {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export interface FetchWithAuthRetryOptions {
  user?: FirebaseUser | null;
  includeJsonContentType?: boolean;
  accept?: string;
  fetchImpl?: typeof fetch;
  waitForUser?: () => Promise<FirebaseUser | null>;
}

/**
 * Executes an authenticated fetch request:
 * 1. Awaits auth hydration if no explicit user is already ready.
 * 2. Attaches a valid Firebase ID token as `Authorization: Bearer <token>`.
 * 3. If the server responds `401` (and NOT `token_revoked`), forces ONE token refresh
 *    (`getIdToken(true)`) and retries the exact same request cleanly.
 */
export async function fetchWithAuthRetry(
  url: string,
  init: RequestInit,
  options?: FetchWithAuthRetryOptions,
): Promise<{ response: Response; user: FirebaseUser | null; retried: boolean }> {
  const doFetch = options?.fetchImpl ?? fetch;
  const user =
    options?.user !== undefined
      ? options.user
      : options?.waitForUser
        ? await options.waitForUser()
        : await waitForAuthUser();

  const buildMergedHeaders = async (forceRefresh: boolean): Promise<Record<string, string>> => {
    const authHeaders = await buildAuthHeadersForUser(user, {
      forceRefresh,
      includeJsonContentType: options?.includeJsonContentType,
      accept: options?.accept,
    });
    const extraHeaders: Record<string, string> = {};
    if (init.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((v, k) => {
          extraHeaders[k] = v;
        });
      } else if (Array.isArray(init.headers)) {
        for (const [k, v] of init.headers) {
          extraHeaders[k] = v;
        }
      } else {
        Object.assign(extraHeaders, init.headers);
      }
    }
    return {
      ...extraHeaders,
      ...authHeaders,
    };
  };

  let response = await doFetch(url, {
    ...init,
    headers: await buildMergedHeaders(false),
  });

  if (user && (await shouldRetryUnauthorizedResponse(response))) {
    try {
      const refreshedHeaders = await buildMergedHeaders(true);
      if (refreshedHeaders.Authorization) {
        response = await doFetch(url, {
          ...init,
          headers: refreshedHeaders,
        });
        return { response, user, retried: true };
      }
    } catch {
      // Return original 401 response if forced refresh failed (e.g. offline/revoked)
    }
  }

  return { response, user, retried: false };
}
