# Learnbit Auth & Session Report

## Summary

This report documents the root-cause investigation and repairs for two P0 production issues affecting authenticated learners on `https://learnbitofficial.netlify.app/`:

1. **P0 Production Auth Failures** (Certification Centre displaying *"Please sign in to view your certification eligibility"* and Ask Bitty failures for signed-in users).
2. **P0 Broken Lesson Reader Controls** (`Outline`, `Notes`, and `Preferences`/sliders appearing unresponsive on mobile and desktop).

## 1. Authentication Root Causes & Fixes

### Root Causes Identified
1. **Fragile filesystem config lookup in Netlify Functions (`src/server/firebaseAdmin.ts`, `src/server/authVerify.ts`)**
   - Both modules previously read `firebase-applet-config.json` via `fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'))`. Inside esbuild-bundled Netlify Functions, `process.cwd()` is not guaranteed to contain the JSON file, leaving `projectId` / `apiKey` unavailable at runtime.
2. **Collapsed error classification (`src/server/authVerify.ts`)**
   - Every token verification failure returned HTTP `401` with a generic sign-in prompt instead of distinguishing `token_expired`, `token_revoked`, `token_invalid`, `server_config_error` (HTTP `503`), and `auth_provider_unreachable` (HTTP `503`).
3. **Missing auth hydration wait & token refresh retry (`src/services/certificationApi.ts`, `src/services/AskLearnMLContext.tsx`)**
   - `certificationApi.ts` read `auth.currentUser` synchronously without awaiting `authPersistenceReady` + `auth.authStateReady()`.
   - Neither client performed a single forced `getIdToken(true)` refresh retry after a `401` response.
4. **UI ignored auth loading state (`src/pages/certificates/CertificatesPage.tsx`, `src/pages/certificates/MyCertificatesPage.tsx`)**
   - Initial mount rendered *"Please sign in"* and `My Certificates (0)` before Firebase Auth finished restoring the persisted session.

### Repairs Implemented
- **Static JSON import + Netlify bundling**: `src/server/firebaseAdmin.ts` statically imports `firebase-applet-config.json` (with disk fallback), exposes `getFirebaseProjectId()`, `getFirebaseConfigApiKey()`, and sanitized `getFirebaseAdminDiagnostic()`. `netlify.toml` adds `[functions] included_files = ["firebase-applet-config.json"]`.
- **Structured auth error classification**: `src/server/authVerify.ts` defines `AuthFailureCode`, `classifyVerifyIdTokenError()`, and `sendAuthFailureResponse()`, returning `503` for configuration or provider-unreachable errors and `401` only for genuine missing/expired/invalid/revoked credentials. Includes Identity Toolkit `accounts:lookup` fallback if Admin JWKS fails with a network error.
- **Resilient authenticated fetch helper**: `src/services/authFetch.ts` awaits `authPersistenceReady` and `auth.authStateReady()`, attaches fresh Bearer tokens, and retries **once** with `getIdToken(true)` on `401` (never retrying `token_revoked`).
- **Clear UI state separation**: `CertificatesPage.tsx` and `MyCertificatesPage.tsx` distinguish `loading`, `signed-out`, `error`, and `loaded` states and avoid showing `(0)` until certificates finish loading.
- **Sanitized health flag**: `/api/tutor/health` exposes non-secret `authConfigured: boolean` without revealing any credentials or keys.

## 2. Lesson Reader Controls Root Causes & Fixes

### Root Cause Identified
- `LessonReaderPage.tsx` rendered its three `<BottomSheet>` overlays (`Outline`, `Notes`, `Preferences`) inside a wrapper using `.anim-fade-lift`.
- `.anim-fade-lift` and `.anim-sheet-up` used `animation-fill-mode: both`, leaving a permanent `transform` containing block after animation completion. In CSS, that traps `position: fixed` overlays inside the full scrolled document height while `body` scroll is locked—making `Outline`, `Notes`, and `Preferences` appear broken or off-screen.

### Repairs Implemented
- Changed `.anim-sheet-up` and `.anim-fade-lift` in `src/index.css` from `both` to `backwards`.
- Rewrote `src/components/mobile/BottomSheet.tsx` to render via `createPortal(..., document.body)` at `z-[120]` with ref-counted scroll lock, `Escape` and backdrop close, and `overscroll-contain`.
- Portaled `GlossaryTermPopover` in `src/learning/components/LearningBlocks.tsx` (`z-[130]`).
- Built modular `src/learning/components/ReaderPanels.tsx` providing all **16 modules** in `FullCurriculumOutline`, UID-isolated `ReaderNotesPanel` (debounced autosave + honest Saved/Saving/Failed state + Markdown export), and `ReaderPreferencesControls` (EN/Hinglish, text size, line spacing, Focus mode, Reset).

## 3. Environment Note & Verification Status

- **Server-side verification (`verifyIdToken`)** does NOT require `FIREBASE_SERVICE_ACCOUNT_JSON` or Firestore IAM permissions—only the public Firebase project ID / Web API key bundled from `firebase-applet-config.json`.
- **Unit test coverage**: Regression tests for `classifyVerifyIdTokenError`, `sendAuthFailureResponse`, `shouldRetryUnauthorizedResponse`, UID-isolated notes, reader preferences, and `VRF-SAMPLE-PREVIEW-01` are included in `src/services/releaseRepair.test.ts`.
- **Authenticated live production testing**: `BLOCKED` in this container (no live student credentials or production Netlify browser session available). Requires post-deploy confirmation by the owner on `https://learnbitofficial.netlify.app/`.
