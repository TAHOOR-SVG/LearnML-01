# Learnbit Admin Panel — Netlify Compatibility

## Runtime Architecture
The Admin API is implemented inside the shared Express application (`src/server/apiApp.ts`) so the same routes, authorization middleware, CORS policy, and JSON error handling run identically in:
- Local development (`server.ts` mounting Express alongside Vite middleware on port 3000).
- Netlify Functions production runtime (`/.netlify/functions/*` and `/api/*`).

## Compatibility Details
- **CORS Methods**: `src/server/apiApp.ts` explicitly enables `PATCH` and `DELETE` alongside standard HTTP methods so `PATCH /api/admin/preferences` and future Phase 02 routes pass preflight checks cleanly.
- **JSON 404 & Error Responses**: Unmatched `/api/*` and `/.netlify/functions/*` paths return JSON `{ error, code: 'not_found' }` rather than falling through to SPA `index.html`.
- **Server-Side Persistence Modes**: `StoragePersistenceMode` (`src/server/blobAdapter.ts`) supports `'netlify_blobs' | 'firestore' | 'file' | 'memory'`. Permanent certification records continue using site-wide Netlify Blobs (`getStore()`).
- **Zero Filesystem Reliance in Production**: Admin preferences, audit events, activity events, and directory metadata flow through the storage adapter rather than assuming writable local disks in Netlify Functions.
- **Stateless Request Auth**: Every admin request verifies its Firebase Bearer ID token independently; no sticky server sessions or in-memory session cookies are required across serverless invocations.
- **Production Bundle Verification**: `node scripts/verify-production-build.mjs` confirmed 179 JS bundles clean with zero server secret leaks, valid SEO assets, and intact service worker configuration.

## Required Netlify Environment Variables
Set on Netlify (do **not** prefix with `VITE_`):
- `LEARNBIT_SUPER_ADMIN_UID` (required for bootstrap Super Admin access)
- `LEARNBIT_SUPER_ADMIN_EMAIL` (optional informational reference)

## Deployment Status
No Netlify build, push to GitHub, or live deployment was performed during Phase 01.
