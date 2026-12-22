# Learnbit Netlify Deployment Guide

## Build & Runtime Configuration

- **Node version**: Pinned to Node `24` via `.nvmrc` and `netlify.toml`.
- **Build command**: `npm run build` (`generate-brand-assets.mjs` → `vite build` → `verify-production-build.mjs`).
- **Publish directory**: `dist`.
- **Functions bundling**: `netlify.toml` sets `[functions] included_files = ["firebase-applet-config.json"]`, and `src/server/firebaseAdmin.ts` statically imports `firebase-applet-config.json` so esbuild-bundled Netlify Functions always resolve `projectId` and `apiKey` reliably without depending on `process.cwd()`.
- **Dev-only routes excluded**: `/owner-review` is guarded by `import.meta.env.DEV`, `/__dev/owner-review/:filename` is mounted only when `NODE_ENV !== 'production'`, and `owner-review/` remains strictly outside `dist/`.

## Environment Variables (Already Configured on Netlify)

The owner has already configured on Netlify:
- `GEMINI_API_KEYS`
- `PUBLIC_SITE_URL`
- `CERT_SIGNING_SECRET`

Do not treat `FIREBASE_SERVICE_ACCOUNT_JSON` or `VITE_FIREBASE_APP_CHECK_SITE_KEY` as mandatory requirements.

## Post-Deploy Checks Recommended for Owner

1. Confirm `/api/tutor/health` returns `{ ok: true, authConfigured: true, ... }`.
2. Sign in on `https://learnbitofficial.netlify.app/` and open **Certificates** and **Ask Bitty**.
3. Open a lesson on mobile & desktop and click **Outline**, **Notes**, and **Preferences**.
4. Confirm `/verify/VRF-SAMPLE-PREVIEW-01` renders **Sample Certificate Preview** (not verified) and `/verify/VRF-UNKNOWNTEST` renders **Record Not Found**.
5. Confirm all 10 URLs in `/sitemap.xml` return HTTP `200` without redirecting to `/login`.
