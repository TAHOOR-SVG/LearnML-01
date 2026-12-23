# Learnbit Super Admin — Environment Variables Reference

All secrets MUST stay server-side (never prefix secrets with `VITE_`). Keep client-only Firebase web config prefixed with `VITE_FIREBASE_*` or synchronized with `firebase-applet-config.json`.

| Variable | Side | Required For | Actual Source Usage |
| :--- | :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Client | Firebase Web SDK | `src/services/firebase.ts` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client | Firebase Auth domain | `src/services/firebase.ts` |
| `VITE_FIREBASE_PROJECT_ID` | Client | `quadratic-expanse-z3zd3` | `src/services/firebase.ts` |
| `VITE_FIREBASE_DATABASE_ID` | Client | Named Firestore DB `ai-studio-learnml-...` | `src/services/firebase.ts` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client | Firebase bucket | `src/services/firebase.ts` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | Firebase sender ID | `src/services/firebase.ts` |
| `VITE_FIREBASE_APP_ID` | Client | Firebase app ID | `src/services/firebase.ts` |
| `LEARNBIT_SUPER_ADMIN_UID` | Server | Bootstrap Super Admin authority | `src/server/admin/adminStore.ts` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` (optional) | Server | Elevated Firebase Admin IAM actions (user lookup/link/revocation) | `src/server/firebaseAdmin.ts` |
| `NETLIFY_SITE_ID` | Server | Manual/CI Netlify Blobs access outside Netlify runtime | `src/server/blobAdapter.ts` |
| `NETLIFY_AUTH_TOKEN` | Server | Manual/CI Netlify Blobs token outside Netlify runtime | `src/server/blobAdapter.ts` |
| `NETLIFY_BLOBS_CONTEXT` | Server | Runtime-injected Netlify Blobs token | `src/server/blobAdapter.ts` |
| `CERT_SIGNING_SECRET` | Server | HMAC signature on public certificate verification URLs | `src/server/exam/programs.ts` |
| `PUBLIC_SITE_URL` | Server | Origin allowlist + QR verification base URL | `src/server/apiApp.ts`, `src/server/exam/programs.ts` |
| `AI_ENABLED` | Server | Master toggle (`true`/`false`) for Bitty AI | `src/server/geminiTutor.ts` |
| `GEMINI_API_KEYS` | Server | Single or comma-separated Gemini keys (failover) | `src/server/geminiTutor.ts` |
| `GEMINI_MODEL` | Server | Configured Gemini model alias (e.g., `gemini-3.5-flash-lite`) | `src/server/geminiTutor.ts` |
| `AI_MAX_INPUT_LENGTH` | Server | Prompt character cap (default `4000`) | `src/server/geminiTutor.ts` |
| `AI_MAX_OUTPUT_TOKENS` | Server | Model token cap (default `1024`) | `src/server/geminiTutor.ts` |
| `AI_DAILY_REQUEST_LIMIT` | Server | Daily chat limit per user (default `20`) | `src/server/quotaStore.ts`, `src/server/admin/adminPhase03Store.ts` |
| `AI_DAILY_PRACTICE_LIMIT` | Server | Daily practice quiz generation cap (default `3`) | `src/server/quotaStore.ts`, `src/server/admin/adminPhase03Store.ts` |
| `AI_DAILY_INTERVIEW_LIMIT` | Server | Daily mock interview cap (default `1`) | `src/server/quotaStore.ts`, `src/server/admin/adminPhase03Store.ts` |
| `CONTEXT` / `DEPLOY_ID` / `BRANCH` | Netlify | Automatic deploy environment isolation for blob stores | `src/server/blobAdapter.ts` |
