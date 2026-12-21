# LearnML Security Audit & Hardening Summary

**Platform:** LearnML (`https://ml-learn.netlify.app/`)  
**Firebase Project:** `quadratic-expanse-z3zd3` (Firestore DB: `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`)  
**Audit Scope:** Client Auth, Backend API, Firestore Security Rules, CSP/Headers, Secrets & Exam Integrity

---

## 1. Key Controls Implemented & Verified

- **Strict Origin Allowlist (`src/server/apiApp.ts`)**: `isOriginAllowed()` permits `https://ml-learn.netlify.app`, Netlify deploy previews matching `^https:\/\/deploy-preview-\d+--ml-learn\.netlify\.app$`, explicitly configured site URLs (`PUBLIC_SITE_URL`, `APP_URL`, `URL`), and local dev origins (`localhost` / `127.0.0.1` ports `3000` and `5173`). Arbitrary `*.netlify.app` or third-party origins receive `HTTP 403` (`code: 'cors_rejected'`).
- **Zero-IAM Token Verification & Session Controls (`src/server/authVerify.ts`, `src/server/firebaseAdmin.ts`)**:
  - Uses project-ID-only initialization (`initializeApp({ projectId })` + `getAuth().verifyIdToken(idToken)`) to cryptographically verify Firebase ID token signatures, expiration, issuer, and audience against Google's public JWKS—requiring zero service-account keys or paid GCP IAM credentials.
  - Enforces local active-process token revocation (`revokedUidsBeforeMs` updated by `POST /api/auth/revoke-sessions`) and checks caller account status (`disabled`, `validSince`) via Firebase Auth REST `accounts:lookup` using the caller's own ID token and public Firebase Web API key.
  - Because privileged Admin Auth IAM (`revokeRefreshTokens`) is not used in ₹0 zero-IAM mode, changing a password in Settings globally updates `validSince` in Firebase Auth to invalidate sessions on other devices, while `Sign Out & Clear Session` signs out locally and clears the active backend process cache.
- **Firestore Security Rules (`firestore.rules`)**:
  - Audited against `@firebase/eslint-plugin-security-rules` via `npx eslint firestore.rules` with zero findings.
  - Strict owner isolation (`request.auth != null && request.auth.uid == userId`), immutable server collections (`examAttemptsServer`, `issuedCertificates`, `verificationIndex`, `certificateAuditLogs`, `certificateCorrectionRequests`), typed schema & key allowlists (`hasOnly` / `hasAll`), field length limits, and default deny (`match /{document=**} { allow read, write: if false; }`).
- **HTTP Security Headers & CSP (`netlify.toml`)**:
  - Enforces `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, restrictive `Permissions-Policy`, and a `Content-Security-Policy` supporting Pyodide WebAssembly, Firebase Auth/Firestore, Google Fonts, and jsPDF downloads.
- **Secret & Answer-Key Hygiene**:
  - `GEMINI_API_KEYS` env loading and rotation preserved server-side in `src/server/geminiTutor.ts`.
  - Exam answer keys (`correctOptionIndex`, `explanation`, `reviewStatus`) remain strictly in `src/server/exam/` and are verified absent from `dist/` and client exam payloads.
- **Upstream Dependency Audit (`npm audit --omit=dev`)**:
  - Remaining upstream advisories exist in `react-router-dom`/`react-router` (SSR/RSC advisories; LearnML runs purely as a client SPA without React Router SSR/RSC modes), `vite`/`esbuild` (dev tooling), and `xlsx` (SheetJS spreadsheet import). No hardcoded secrets or insecure HTML injection (`dangerouslySetInnerHTML`) exist in application code.
