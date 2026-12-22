# Learnbit Environment Setup

## Required Configuration

| Variable / File | Where Used | Status in Container | Notes |
|---|---|---|---|
| `firebase-applet-config.json` | Client + server (`authVerify.ts`, `firebaseAdmin.ts`) | Present | Public Firebase config; statically imported for Netlify Functions (`projectId`: `quadratic-expanse-z3zd3`) |
| `GEMINI_API_KEYS` | Ask Bitty server proxy | Configured by owner on Netlify (unset in container; `GEMINI_API_KEY` singular set) | Comma-separated failover supported |
| `PUBLIC_SITE_URL` | QR / canonical URL generation | Configured by owner on Netlify | Defaults safely to `https://learnbitofficial.netlify.app` |
| `CERT_SIGNING_SECRET` | Secondary HMAC-SHA256 verification tokens | Configured by owner on Netlify | Supplements authoritative Netlify Blobs verification |

## Durable Certification Storage (Netlify Blobs)

- **Zero Extra Credentials Required on Netlify Functions v2**: `netlify/functions/tutor.ts` exports a Netlify Functions v2 Web `Request -> Response` handler, so Netlify automatically injects `NETLIFY_BLOBS_CONTEXT` (including `uncachedEdgeURL` required for `consistency: 'strong'`).
- **Environment Isolation**: `resolveBlobStoreName()` automatically targets:
  - `learnbit-cert-production` (`CONTEXT=production`)
  - `learnbit-cert-preview-<pr>` (`CONTEXT=deploy-preview`)
  - `learnbit-cert-branch-<branch>` (`CONTEXT=branch-deploy`)
  - `learnbit-cert-dev` (local dev/tests)
- **Optional CLI / External Script Credentials**: `NETLIFY_SITE_ID` and `NETLIFY_AUTH_TOKEN` are **not required** inside deployed Netlify Functions, and are only read by `NetlifyBlobsBackend` if explicitly running standalone external Node scripts outside Netlify runtime/CLI.

## Optional / Non-Mandatory Variables

- `FIREBASE_SERVICE_ACCOUNT_JSON`: **NOT required** for Firebase ID token verification or certificate persistence (handled by Netlify Blobs).
- `VITE_FIREBASE_APP_CHECK_SITE_KEY`: **NOT required**.

## Container Runtime Notes

- Node.js in container: `v22.24.0` (Netlify production pinned to Node `24` via `.nvmrc` and `netlify.toml`; `npm ci --dry-run` verified against `package-lock.json` containing `@netlify/blobs@11.1.15`).
- Python in container: `3.11.2` (standard library only; `numpy`, `pandas`, `sklearn`, `matplotlib`, `torch`, `tensorflow` not installed).
