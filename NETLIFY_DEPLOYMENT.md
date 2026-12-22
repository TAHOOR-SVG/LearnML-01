# Learnbit Netlify Deployment Guide

## Build & Runtime Configuration

- **Node version**: Pinned to Node `24` via `.nvmrc` and `netlify.toml`.
- **Install & Build**: `package-lock.json` is synced with `@netlify/blobs@11.1.15` (`npm ci --dry-run` verified). Build runs `npm run build` (`generate-brand-assets.mjs` → `vite build` → `verify-production-build.mjs`).
- **Publish directory**: `dist`.
- **Netlify Functions v2 API & Blobs (`netlify/functions/tutor.ts`)**:
  - Upgraded from legacy AWS Lambda v1 handler to Netlify Functions v2 `export default` (`Request -> Response`) bridged via `createWebRequestBridge()` to Express + `serverless-http`.
  - Functions v2 ensures Netlify injects native `NETLIFY_BLOBS_CONTEXT` (`uncachedEdgeURL`) so `@netlify/blobs` `getStore({ name, consistency: 'strong' })` works with site-wide strong consistency across cold starts and redeployments.
  - `netlify.toml` sets `[functions] included_files = ["firebase-applet-config.json"]`, and `src/server/firebaseAdmin.ts` statically imports `firebase-applet-config.json`.
- **Fail-Closed Durable Storage**: Production runtime refuses `/tmp`, local files, and in-memory fallbacks, returning HTTP `503` if Netlify Blobs is unavailable.
- **Dev-only routes excluded**: `/owner-review` is guarded by `import.meta.env.DEV`, `/__dev/owner-review/:filename` is mounted only when `NODE_ENV !== 'production'`, and `owner-review/` stays strictly outside `dist/`.

## Environment Variables (Configured on Netlify)

- `GEMINI_API_KEYS`
- `PUBLIC_SITE_URL` (`https://learnbitofficial.netlify.app`)
- `CERT_SIGNING_SECRET`
- **No manual Blobs env vars needed**: `NETLIFY_BLOBS_CONTEXT` is provisioned automatically by Netlify Functions v2 runtime. Do **not** add `FIREBASE_SERVICE_ACCOUNT_JSON` or `VITE_FIREBASE_APP_CHECK_SITE_KEY` as mandatory requirements.

## Post-Deploy Verification Checklist for Owner

1. Confirm `GET https://learnbitofficial.netlify.app/api/tutor/health` returns `HTTP 200` with `"ok": true`, `"authConfigured": true`, and **`"storagePersistenceMode": "netlify_blobs"`**.
2. Confirm `GET https://learnbitofficial.netlify.app/api/verify/VRF-SAMPLE-PREVIEW-01` renders **Sample Certificate Preview** (`verified: false`) and `/verify/VRF-UNKNOWNTEST` renders **Record Not Found** (`HTTP 404`).
3. Sign in on `https://learnbitofficial.netlify.app/`, verify **Ask Bitty**, `/certificates`, and `/learn` lesson drawers (**Outline**, **Notes**, **Preferences**).
4. **Cross-Redeploy Certificate Survival Test**: Complete a passing test or issue a certificate, capture the `verificationId`, trigger a second Netlify deploy (e.g., Clear cache and deploy site), and confirm `/verify/<verificationId>` continues to return **`verified: true`** (`state: "valid"`).
5. Confirm deploy previews write only to `learnbit-cert-preview-<pr>` and never touch `learnbit-cert-production`.
6. Confirm all `10` URLs in `/sitemap.xml` return HTTP `200` without redirecting to `/login`.
