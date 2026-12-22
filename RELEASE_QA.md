# Learnbit — Final Release Repair & QA Report

**Target Production URL:** `https://learnbitofficial.netlify.app/`  
**Firebase Project:** `quadratic-expanse-z3zd3`  
**Named Firestore Database:** `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`  
**Report Date:** 2026-12-22  
**Release Verdict:** **`HOLD`** (local code, build, unit tests, static/SEO/brand assets, and headless browser checks pass; live provider & production deployment items remain open — see Section 6 and Section 8).

---

## 1. Executive Summary

This release repair pass resolved the confirmed production failures across branding/asset delivery, certificate API error handling, verification routing, CORS scoping for static assets, Bitty SVG sizing, AI failover handling, authentication persistence sync, Python runtime cancellation safety, Studio step model consistency, streak pluralization, and balanced curriculum quiz option shuffling — while keeping the application on a strict **₹0 budget** with **no `FIREBASE_SERVICE_ACCOUNT_JSON` or `VITE_FIREBASE_APP_CHECK_SITE_KEY` requirements**.

All automated checks (`142/142` unit & regression tests, `tsc --noEmit`, `npm run build`, and `scripts/verify-production-build.mjs`) and local headless Chromium checks against the production `dist/` artifact passed with **0 console errors** on verified public routes.

The verdict remains **`HOLD`** until the site owner completes the remaining Netlify environment setup, redeploys, verifies live endpoints on `https://learnbitofficial.netlify.app/`, and acknowledges/resolves the serverless ephemeral certificate storage limitation described in Section 6.

---

## 2. Verification Matrix

| Check | Status | Command / Method | Evidence |
| :--- | :--- | :--- | :--- |
| TypeScript check (`tsc --noEmit`) | **PASS** | `lint_applet` | 0 errors |
| Unit & regression suite | **PASS** | `npm test` | `142/142` passed (`9` suites, `0` failed, `0` skipped) |
| Production build & asset gate | **PASS** | `compile_applet` (`npm run build` + `scripts/verify-production-build.mjs`) | Build succeeded; all required brand/SEO/PWA files verified in `dist/` |
| Brand, SEO & PWA files in `dist/` | **PASS** | File size & HTTP checks | `index.html` (2,525 B), `robots.txt` (98 B), `sitemap.xml` (1,096 B), `google010f1391b082e7a5.html` (53 B), `learnbit-logo-horizontal.png` (246,493 B), `learnbit-logo-full.png` (286,604 B), `bitty-mascot.png` (130,927 B), `favicon.png` (4,642 B), `apple-touch-icon.png` (17,760 B), `pwa-192x192.png` (19,420 B), `pwa-512x512.png` (103,692 B), `pwa-maskable-512x512.png` (71,660 B), `og-image.png` (170,725 B) |
| Service worker SPA fallback denylist | **PASS** | Inspected `dist/sw.js` | Excludes `/^\/api\//`, `/^\/\.netlify\//`, `/^\/__\/auth\//`, `/^\/google010f1391b082e7a5\.html$/`, `/^\/sitemap\.xml$/`, `/^\/robots\.txt$/` |
| Express production HTTP checks | **PASS** | `curl` against `PORT=3123 NODE_ENV=production node --import tsx server.ts` | `/`, `/about`, `/verify/VRF-UNKNOWNTEST` → `200 text/html`; `/robots.txt` → `200 text/plain`; `/sitemap.xml` → `200 application/xml`; `/google010f1391b082e7a5.html` → `200 text/html`; brand/PWA PNGs → `200 image/png`; `/nonexistent-asset.png` → `404 text/plain` |
| API health & unknown verification contract | **PASS** | `curl` on `/api/tutor/health` & `/api/verify/VRF-UNKNOWNTEST` | Health → `200 application/json` (`status: "unavailable"`, `hasApiKey: false`); Verify unknown → `404 application/json` (`state: "invalid"`, `verified: false`, not HTML) |
| API CORS protection & static asset loading | **PASS** | `curl` with `Origin` headers + headless browser load | Disallowed `Origin: https://evil.example` on `/api/tutor/health` → `403`; same-origin `Origin` on `/robots.txt` and `/assets/*` → `200` |
| Browser render & console QA (`/`, `/about`, `/login`, `/verify/VRF-UNKNOWNTEST`, `/this-route-does-not-exist`) | **PASS** | Headless Chromium (`playwright-cli`) | Navbar logo `complete: true`, `1200×419`; `0` console errors after CORS & `BittyMascot` fixes; zero standalone `LearnML` occurrences on rendered public routes; `/verify/VRF-UNKNOWNTEST` renders "Certificate not found." cleanly |
| Responsive overflow check (`/`) | **PASS** | `playwright-cli resize` across `320, 360, 390, 430, 768, 1024, 1440` | `overflowX: false` at all 7 widths |
| QA-only sample certificate PDF | **PASS** | `generateCertificatePdfBuffer` (`isSample: true`) | `.qa-artifacts/Learnbit_SAMPLE_QA_Certificate.pdf` (9,896 B, `%PDF-1.3`, outside `dist/`); visually inspected — clean A4 layout, `SAMPLE PREVIEW - NOT AN ISSUED CREDENTIAL` pill, QR URL `https://learnbitofficial.netlify.app/verify/VRF-QASAMPLE01` |
| ₹0 env constraint verification | **PASS** | Container env check (names only) | `FIREBASE_SERVICE_ACCOUNT_JSON`: unset/not required; `VITE_FIREBASE_APP_CHECK_SITE_KEY`: unset/not required |
| Gemini multi-key failover logic | **PASS** | Unit tests in `src/services/releaseRepair.test.ts` | Mocked `429/502/503/401/403` failover, deduplication, and placeholder filtering verified |
| Live Gemini AI chat/practice/interview calls | **BLOCKED** | `/api/tutor/health` reported `hasApiKey: false` | `GEMINI_API_KEYS` (plural) is unset in this container. (`GEMINI_API_KEY` singular exists in container env, while app code reads `GEMINI_API_KEYS`.) No live AI success is claimed. |
| Signed-in student end-to-end flows (live exam, Firestore saves, PDF download) | **NOT RUN** | No dedicated QA student credentials available | Covered at unit/API contract level only; authenticated browser walkthrough pending owner test account |
| Live production Netlify deploy verification | **NOT RUN** | Production deploys forbidden in QA session | Must run on `https://learnbitofficial.netlify.app/` after owner deploys |
| Production dependency security audit | **WARN** | `npm audit --omit=dev` | `5` advisories (`1` low, `3` high, `1` critical) — see Section 5 |

---

## 3. Summary of Changes by Workstream

1. **Brand, SEO & PWA Assets**
   - Created `scripts/generate-brand-assets.mjs` (using `pngjs`) to regenerate crisp, transparent official Learnbit raster assets from `public/assets/aistudio/Learnbit_s_playful_pixel_book_logo_ca31bd16.png` (preserving Bitty's eye glint and clearing enclosed warm-white letter counters).
   - Replaced legacy green LearnML icons in `public/apple-touch-icon.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, and `public/pwa-maskable-512x512.png`; generated `public/assets/brand/learnbit-logo-horizontal.png`, `learnbit-logo-full.png`, `bitty-mascot.png`, `public/favicon.png`, and `public/og-image.png`.
   - Fixed `src/brand/BittyMascot.tsx` to map named size tokens (`xs`, `sm`, `md`, `lg`, `xl`) to valid numeric pixel widths, eliminating the `<svg> attribute width: Expected length, "lg"` runtime error on `/about` and `/404`.
   - Updated `netlify.toml`, `server.ts` (Express 5-compatible SPA fallback that skips `/api/*` and returns `404` for missing dotted assets), and `.env.example`.

2. **Certificates, Public Verification & CORS Fix**
   - `src/services/certificationApi.ts`: Added `CertificationApiError` distinguishing `unauthorized`, `offline`, `html_response`, `malformed_json`, `invalid_shape`, `service_unavailable`, and `http_error`; added strict JSON/HTML/shape/PDF validation via `parseJsonOrThrow` and `parsePublicVerificationResponse`.
   - `src/server/exam/examEngine.ts` & `src/server/exam/programs.ts`: New certificates issue `LBT-` IDs while keeping historical `LML-` verification IDs valid; default production site URL set to `https://learnbitofficial.netlify.app`.
   - `src/pages/certificates/CertificatesPage.tsx`, `MyCertificatesPage.tsx`, `VerifyCertificatePage.tsx`: Added account-scoped race guards (`requestIdRef` cleared on `uid` change), strict array shape checks, retry actions (**Try again**), and amber styling for `unavailable` verification responses.
   - `src/server/apiApp.ts`: Updated CORS allowlist for `learnbitofficial.netlify.app` + deploy previews, **scoped CORS rejection strictly to API paths (`/api/*`, `/.netlify/functions/*`, `/tutor/*`)** so static `<script type="module" crossorigin>` and stylesheet requests are never blocked with `403` when Express serves `dist/` on alternate ports/hosts, and cleaned user-facing error copy.

3. **Ask Bitty, Quizzes & Mock Interviews**
   - `src/server/geminiTutor.ts`: Added `resolveGeminiApiKeys()` (comma-separated, deduplicated, placeholder-filtered) and `runWithKeyFailover()`, removed internal API-key wording, and updated remaining tutor prompts to `Learnbit` / `Ask Bitty`.
   - `src/components/AskLearnMLDrawer.tsx`, `src/pages/QuizPage.tsx`, `src/pages/MockInterviewPage.tsx`: Hid misleading chat balance / `"AI-generated practice · validated"` badge when live AI is unavailable, and removed internal `"server Gemini API key"` copy.

4. **Auth & Python Runtime**
   - `src/services/firebase.ts` & `src/services/AuthContext.tsx`: Exported `authPersistenceReady` and awaited it before `onAuthStateChanged`; added cross-tab sign-out synchronization via `localStorage` key `learnbit_auth_signout_ts`; updated default label to `Learnbit Student`.
   - `src/coding/runtime/pyodideClient.ts`, `sandboxProtocol.ts`, `PythonPlaygroundPage.tsx`, `OutputPanel.tsx`: Added `IFRAME_LOAD_TIMEOUT_MS`, tightened `FIRST_LOAD_TIMEOUT_MS`, added `runGeneration` cancellation guard, filtered stale `error` messages by `requestId`, cleared stale `result` on run start, prevented `"Execution stopped"` from overlapping the running spinner, and updated sandbox branding to `Learnbit`.

5. **Studio Step Model, Shuffling, Pluralization & Branding**
   - `src/studio/pages/StudioWorkspacePage.tsx`: Added objectives to `GUIDED_FIVE_STEPS` and unified objective heading/description and Back/Next controls with the active step mode (`isGuided ? GUIDED_FIVE_STEPS : STAGES`).
   - `src/pages/MyProgressPage.tsx` & `src/pages/ProfilePage.tsx`: Fixed `1 day` / `N days` pluralization.
   - `src/learning/components/InteractiveExercises.tsx`: Added exported `deterministicShuffleOptions()` and applied it to all non-True/False curriculum questions (`240` two-option + `80` three-option items).
   - Replaced remaining standalone user-facing `LearnML` / `Ask LearnML` prose across `src/`, `index.html`, and `public/sitemap.xml` (verified `0` hits on rendered public pages), while preserving internal compatibility identifiers (`learnml_*` storage keys, historical `LML-` certificate IDs, component/file names).

6. **Regression Tests**
   - Added `src/services/releaseRepair.test.ts` covering JSON/HTML/verification parsing, CORS allowlist rules, `LBT-` issuance & `LML-` verification compatibility, grading thresholds (`39/50`, `40/50`, `50/50`, no exposed answer keys), Gemini key parsing & failover, deterministic option shuffling, and sample PDF generation.

---

## 4. QA Sample Certificate Artifact

- **File:** `.qa-artifacts/Learnbit_SAMPLE_QA_Certificate.pdf` (outside `dist/`, never deployed)
- **Size / Format:** `9,896 bytes`, `%PDF-1.3`, A4 Landscape vector PDF
- **Marking:** Explicitly generated with `isSample: true` displaying **`SAMPLE PREVIEW - NOT AN ISSUED CREDENTIAL`**, recipient `QA Sample Learner`, ID `LBT-2026-QASAMPLE`, Verification ID `VRF-QASAMPLE01`, QR target `https://learnbitofficial.netlify.app/verify/VRF-QASAMPLE01`.
- **Minor visual observation (non-blocking):** The PDF header mark and accents still use the editorial emerald palette (`#086B5B`) rather than the app's Electric Violet (`#6842FA`). Kept untouched to avoid unrequested certificate redesign.

---

## 5. Dependency Security Audit (`npm audit --omit=dev`)

**Summary:** `5` vulnerabilities (`1` low, `0` moderate, `3` high, `1` critical). No blind `npm audit fix --force` was executed during QA.

| Package | Severity | Advisory Summary | Fix Available |
| :--- | :--- | :--- | :--- |
| `esbuild` | low | Arbitrary file read on dev server (Windows) | Yes (`npm audit` reports non-breaking fix) |
| `react-router` / `react-router-dom` | high | `turbo-stream` v2 deserialization & unstable RSC redirect XSS (note: app runs as client-side Vite SPA, not RSC) | Yes (`react-router-dom@7.18.8`, non-major) |
| `vite` | critical | Dev server path traversal / `server.fs.deny` bypass (does not affect static `dist/` served by Netlify CDN) | Yes (`vite@7.3.8`, non-major) |
| `xlsx` | high | Prototype pollution & ReDoS in SheetJS on untrusted spreadsheets | No upstream npm fix available |

**Recommended follow-up (separate PR):** upgrade `vite` and `react-router-dom` to patched `7.x` releases and consider migrating spreadsheet import off `xlsx` or enforcing strict file size/type limits.

---

## 6. Critical Operational Caveat & Required Owner Actions

### Ephemeral Serverless Certificate Storage (Critical `HOLD` Item)
Because this project operates on a strict **₹0 budget without `FIREBASE_SERVICE_ACCOUNT_JSON`**, `src/server/certStore.ts` persists issued certificates to `/tmp/learnml-cert-store.json` when running inside Netlify Functions. `/tmp` on serverless functions is **ephemeral across cold starts and separate function instances**. While public verification works consistently inside a warm container and in local persistent Node runs, certificates issued in one Netlify Function instance may disappear or return `invalid` on another instance until backed by persistent storage (e.g., Firestore via a future service-credential / free-tier alternative, or signed self-verifying tokens embedded in the QR/verification URL).

### Owner Pre-Release Checklist (Netlify & Firebase)
1. **Netlify Environment Variables** (Site configuration → Environment variables):
   - Set `GEMINI_API_KEYS` (comma-separated free-tier Gemini keys supported for automatic failover). Do **not** commit keys to the repo.
   - Set `PUBLIC_SITE_URL=https://learnbitofficial.netlify.app`.
   - Set a strong random `CERT_SIGNING_SECRET` (do not rotate casually after issuing live certificates).
   - Confirm `FIREBASE_SERVICE_ACCOUNT_JSON` and `VITE_FIREBASE_APP_CHECK_SITE_KEY` are **not** required or added.
2. **Deploy & Live Smoke Check on `https://learnbitofficial.netlify.app/`**:
   - Confirm `/robots.txt`, `/sitemap.xml`, `/google010f1391b082e7a5.html`, and `/assets/brand/learnbit-logo-horizontal.png` return HTTP `200` with correct `Content-Type` (not the React 404 page).
   - Confirm `/api/tutor/health` returns `status: "ok"` and `hasApiKey: true` once `GEMINI_API_KEYS` is configured.
   - Confirm `/api/verify/VRF-UNKNOWNTEST` returns HTTP `404` JSON `{ "state": "invalid", "verified": false }`.
   - Run one authenticated smoke check with a test student account: login, Ask Bitty reply, quiz badge, Studio Guided/Full steps, Python Playground Run/Stop, `/certificates`, `/certificates/my-certificates`, and one signed PDF download.
3. **Note on environment key naming:** This QA container had `GEMINI_API_KEY` (singular) set, whereas `src/server/geminiTutor.ts` reads `GEMINI_API_KEYS` (plural). Ensure Netlify uses **`GEMINI_API_KEYS`**.

---

## 7. Rollback Steps

1. In **Netlify → Deploys**, locate the previous known-good deploy and select **Publish deploy** for immediate rollback of static assets and Netlify Functions.
2. If reverting locally or in version control (note: this workspace container is not a git repository), restore the prior revision of the modified files listed in Section 3, remove generated `dist/`, and rebuild with `npm run build`.
3. Do **not** delete Firestore collections or clear student `localStorage` keys (`learnml_*`) during rollback; historical `LML-` certificate IDs remain compatible with the verification route.

---

## 8. Final Verdict

**`HOLD`** — Local build, tests (`142/142`), type checks, static SEO/brand/PWA packaging, API contracts, and headless Chromium verification all pass with zero console errors. Hold production release sign-off until:
1. `GEMINI_API_KEYS`, `PUBLIC_SITE_URL`, and `CERT_SIGNING_SECRET` are configured on Netlify and verified live.
2. A live authenticated student smoke test passes on `https://learnbitofficial.netlify.app/`.
3. The team accepts or mitigates the ephemeral `/tmp` certificate storage caveat on ₹0 serverless functions.
