# Netlify Final Release Checklist (Learnbit + Super Admin)

Do **not** push or trigger deployment until every external prerequisite below is confirmed.

## Pre-Release Code & Build Checks (Verified Locally)
- [x] `npx eslint firestore.rules` exits `0`
- [x] `npm run lint` (`tsc --noEmit`) exits `0`
- [x] `npm test` passes all **194/194** isolated unit, integration, bridge, and RBAC regression tests (verified under **Node `v24.24.0`** and `v22.24.0`)
- [x] `npm run build` succeeds under **Node `v24.24.0`** as well as unset `NODE_ENV`, `NODE_ENV=development`, and `NODE_ENV=production`
- [x] `scripts/verify-production-build.mjs` confirms 206 production bundles have zero owner-review / answer-key leaks
- [x] `firebase.json` explicitly targets `"database": "ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006"`
- [x] `netlify.toml` pins `NODE_VERSION = "24"`, bundles `firebase-applet-config.json`, redirects `/api/*` -> `/.netlify/functions/tutor/:splat`
- [x] Certificate PDF -> Chromium `pdfjs-dist` -> `2526x1786` PNG -> `jsQR` pixel decode verified across fixtures

## Required External Netlify Environment Configuration
- [ ] Set `LEARNBIT_SUPER_ADMIN_UID` to the verified Firebase UID of the owner Super Admin account
- [ ] Confirm `NETLIFY_SITE_ID` and `NETLIFY_AUTH_TOKEN` (if needed outside Netlify auto-injected Blobs context)
- [ ] Confirm `CERT_SIGNING_SECRET` is set to a cryptographically strong random secret (never rotate without understanding signature verification impacts or migration)
- [ ] Confirm `PUBLIC_SITE_URL=https://learnbitofficial.netlify.app`
- [ ] Confirm Gemini variables (`AI_ENABLED`, `GEMINI_API_KEYS`, `GEMINI_MODEL`, `AI_MAX_*`, `AI_DAILY_*`)
- [ ] Confirm all `VITE_FIREBASE_*` client environment variables match `quadratic-expanse-z3zd3` / `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`
- [ ] Optionally set `FIREBASE_SERVICE_ACCOUNT_JSON` if full Firebase Admin IAM user lookups/session revocations are desired beyond ID token verification

## Firebase Steps
- [x] Run Firebase Auth + Firestore Emulator validation (`Temurin OpenJDK 21.0.13.1` + `cloud-firestore-emulator-v1.22.0.jar` passed on named DB `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`)
- [ ] Deploy `firestore.rules` and `firestore.indexes.json` to database `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`
- [ ] Regenerate updated release source archive in Release Prompt 02 (do **not** use the pre-audit `Learnbit-SuperAdmin-Final-Source.zip` snapshot)


## Post-Deploy Verification (Production Site)
- [ ] Verify `GET https://learnbitofficial.netlify.app/api/platform/status` returns `200 JSON` with `Cache-Control: no-store`
- [ ] Verify unauthenticated `/admin/dashboard` redirects to `/admin/login`
- [ ] Sign in at `/admin/login` with verified owner account and test `/admin/system`, `/admin/analytics`, `/admin/ai`, `/admin/python`, `/admin/security`, and `/admin/reports`
- [ ] Download a test verification PDF and confirm valid binary download + QR verification link
