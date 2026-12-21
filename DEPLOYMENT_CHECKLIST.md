# LearnML — Phase 08 Deployment Checklist

## Environment Variables (Hosting / Netlify)
- **Public client config (prefix with `VITE_`):**
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_DATABASE_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`
- **Private server config (NEVER prefix with `VITE_`):**
  - `GEMINI_API_KEYS` — **exact plural variable name** (single valid key or comma-separated list)
  - `GEMINI_MODEL` — optional (validated against `/^gemini-[a-z0-9.-]{2,48}$/i`; defaults to `gemini-3.5-flash-lite`)
  - `AI_ENABLED` (`true` / `false`)
  - `AI_DAILY_REQUEST_LIMIT` (default `20`)
  - `AI_DAILY_PRACTICE_LIMIT` (default `3`)
  - `AI_DAILY_INTERVIEW_LIMIT` (default `1`)
  - `AI_MAX_INPUT_LENGTH` (default `4000`)
  - `AI_MAX_OUTPUT_TOKENS` (default `1024`)

## Firebase Console Checks
- Verify authorized domains include your live Netlify domain (`ml-learn.netlify.app`) and preview URLs.
- Verify Email/Password and Google Sign-In providers are enabled.
- Verify action URL template points to your deployed app (`/reset-password` and `/verify-email` flows supported).
- Confirm `firestore.rules` is deployed and owner-isolated.

## Verification Commands
```bash
npm run lint
npm test
npm run build
```

## Post-Deploy Smoke Tests
1. Confirm `GET /api/tutor/health` returns `200` with `"hasApiKey": true` and no secret values.
2. Confirm `GET /api/tutor/usage` and `POST /api/tutor/chat` return `401 auth_required` without a Bearer token.
3. Visit `/`, `/about`, `/login`, `/signup`, `/privacy`, `/terms` signed out — verify zero guest buttons and zero console errors.
4. Visit `/learn`, `/studio`, `/build/python`, `/progress`, `/profile`, `/settings` signed out — verify redirect to `/login` preserving destination.
5. Sign in with a real student account, verify email verification status badge reflects actual state, test Ask LearnML live response, and confirm Sign Out returns cleanly to `/`.
