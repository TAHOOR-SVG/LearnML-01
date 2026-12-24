import { pages } from "../seo/catalog";
const AUTH_PAGES = new Set([
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]);

/**
 * Validates and normalizes an internal post-authentication redirect target.
 * Prevents open redirects, protocol-relative URLs, JS/data schemes, and auth loops.
 */
export function sanitizeInternalRedirect(
  raw: string | null | undefined,
  fallback = '/progress',
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\\\r\n]/.test(trimmed)) return fallback;

  // Check pathname portion without query/hash
  const pathname = trimmed.split('?')[0].split('#')[0];
  if (!pathname.startsWith('/') || pathname.includes(':')) return fallback;
  if (AUTH_PAGES.has(pathname.toLowerCase())) return fallback;

  return trimmed.slice(0, 240);
}

/**
 * Checks whether a given pathname is accessible without signing in.
 */
export function isPublicRoute(pathname: string): boolean {
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return (
    Object.hasOwn(pages, clean) ||
    clean === '/about' ||
    clean === '/login' ||
    clean === '/signup' ||
    clean === '/forgot-password' ||
    clean === '/reset-password' ||
    clean === '/verify-email' ||
    clean === '/contact' ||
    clean === '/refunds' ||
    clean === '/privacy' ||
    clean === '/terms'
  );
}
