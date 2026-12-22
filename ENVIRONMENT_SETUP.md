# Learnbit Environment Setup

## Required Configuration

| Variable | Where Used | Status in Container | Notes |
|---|---|---|---|
| `firebase-applet-config.json` | Client + server (`authVerify.ts`, `firebaseAdmin.ts`) | Present | Public Firebase config; statically imported for Netlify Functions |
| `GEMINI_API_KEYS` | Ask Bitty server proxy | Configured by owner on Netlify (unset in container; `GEMINI_API_KEY` singular set) | Comma-separated failover supported |
| `PUBLIC_SITE_URL` | QR / canonical URL generation | Configured by owner on Netlify | Defaults safely to `https://learnbitofficial.netlify.app` |
| `CERT_SIGNING_SECRET` | Optional HMAC-SHA256 verification tokens | Configured by owner on Netlify | Enables stateless verification token fallback |

## Optional / Non-Mandatory Variables

- `FIREBASE_SERVICE_ACCOUNT_JSON`: **NOT required** for Firebase ID token verification. Only needed if upgrading to server-side Firestore Admin persistence on a user-owned/upgraded Firebase project.
- `VITE_FIREBASE_APP_CHECK_SITE_KEY`: **NOT required**.

## Container Runtime Notes

- Node.js in container: `v22.24.0` (Netlify production pinned to Node `24`).
- Python in container: `3.11.2` (standard library only; `numpy`, `pandas`, `sklearn`, `matplotlib`, `torch`, `tensorflow` not installed).
