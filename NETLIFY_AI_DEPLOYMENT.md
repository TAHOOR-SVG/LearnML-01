# Netlify Deployment Guide — LearnML AI Tutor

## Architecture on Netlify
- Static Vite SPA served from `dist/`.
- Serverless AI backend served from `netlify/functions/tutor.ts` wrapping the shared Express app (`createTutorApp()`) with `serverless-http`.
- `netlify.toml` redirects `/api/tutor/*` to `/.netlify/functions/tutor/:splat` and preserves SPA fallback routing for client routes.

## Required Netlify Environment Variables
Configure in **Site Configuration → Environment Variables** (scope: Functions/Runtime, not build-exposed `VITE_*`):
- `GEMINI_API_KEY` — valid Google Gemini API key.
- `GEMINI_MODEL` — `gemini-3.5-flash-lite`.
- `AI_ENABLED` — `true`.
- Optional overrides: `AI_DAILY_REQUEST_LIMIT`, `AI_GUEST_DAILY_REQUEST_LIMIT`, `AI_DAILY_PRACTICE_LIMIT`, `AI_GUEST_DAILY_PRACTICE_LIMIT`, `AI_DAILY_INTERVIEW_LIMIT`.

## CORS & Security Headers
- CORS allowlist accepts `localhost:3000`, `APP_URL`, `URL`, `DEPLOY_PRIME_URL`, `*.run.app`, and `*.netlify.app`.
- Responses set `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
- Request JSON body size is capped at `100kb`.

## Operational Notes
- Netlify Functions use ephemeral storage, so `QuotaStore` automatically runs in per-instance memory mode when `NETLIFY=true` or `AWS_LAMBDA_FUNCTION_NAME` is set. For strict multi-region global quotas at high scale, swap `QuotaStore` backing storage with a centralized store (e.g., Upstash Redis or Admin-SDK-backed Firestore).
- After deploying, check `GET https://<your-site>.netlify.app/api/tutor/health` to verify `status: "ready"`.
