# Certificate System Deployment & Operations Guide

## 1. Environment Variables

Defined in `.env.example` (set real values in your server/Netlify environment, never in client `VITE_*` variables):

- `PUBLIC_SITE_URL=https://ml-learn.netlify.app` — Canonical origin embedded inside certificate QR verification URLs. `resolvePublicSiteUrl()` rejects `localhost` origins when `NODE_ENV === 'production'`.
- `CERT_SIGNING_SECRET` — Server-side secret used for HMAC-SHA256 integrity verification of stored certification state (use `openssl rand -hex 32` in production).
- `CERT_DATA_DIR` — Optional writable directory path for atomic store persistence (`.learnml-cert-store.json`) outside `public/` and `dist/`.
- `GEMINI_API_KEYS` — Preserved unchanged for Ask LearnML AI tutor routes.

---

## 2. Production Persistence Limitation (Netlify Serverless)

- In single-node server environments (`server.ts` / persistent container), `certStore` persists atomically to `CERT_DATA_DIR/.learnml-cert-store.json`.
- **Important for Netlify Functions**: Serverless function containers are stateless and read-only outside `/tmp`. When filesystem writes fail or containers scale/recycle, `certStore` falls back to in-memory state — issued certificates and exam attempts will not survive cold starts or across concurrent function instances.
- **Required Before Real Production Issuance**: Connect `certStore` to a durable external server-side database (e.g., Cloud SQL/PostgreSQL or Firebase Admin SDK with service account credentials configured in a user-managed GCP environment) and populate `CERT_SIGNING_SECRET`.

---

## 3. Verification & Release Checklist

1. Set `PUBLIC_SITE_URL=https://ml-learn.netlify.app` and a strong `CERT_SIGNING_SECRET` in deployment settings.
2. Deploy updated `firestore.rules` to Firebase project `quadratic-expanse-z3zd3` (database `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`).
3. Confirm `npm test`, `npm run lint`, and `npm run build` succeed with zero `dist/` leakage.
4. Smoke test `/verify` on desktop and mobile HTTPS and scan a sample QR code with a physical phone camera.
5. Complete SME human editorial review of the 208 `draft_automated_check` exam questions before announcing public certification.
