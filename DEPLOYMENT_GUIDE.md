# LearnML Production Deployment Guide (₹0 Netlify + Firebase Setup)

## 1. Netlify Environment Variables
Configure these in **Netlify Site Settings → Environment variables** (zero paid add-ons, zero App Check site key, zero service-account JSON required):

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEYS` (or `GEMINI_API_KEY`) | Yes (for Ask LearnML) | Server-side Gemini API key(s) — keep existing configuration untouched |
| `CERT_SIGNING_SECRET` | Yes | High-entropy random secret (`>= 32` chars) for certificate HMAC integrity seals |
| `PUBLIC_SITE_URL` | Recommended | `https://ml-learn.netlify.app` (canonical QR verification URL origin) |
| `FIREBASE_WEB_API_KEY` | Optional | Public Firebase Web API key override (already auto-read from `firebase-applet-config.json`) |

---

## 2. Architecture & ₹0 Limitations to Note
- **Authentication & ID Token Verification**: Uses Firebase Authentication on the client and zero-IAM cryptographic `verifyIdToken()` + caller-token `accounts:lookup` on the backend without any service account JSON.
- **Exam Scoring & Server Store**: Assessment blueprints, scoring, and HMAC certificate sealing remain strictly server-side using `.learnml-cert-store.json` locally (or `/tmp/learnml-cert-store.json` in warm serverless instances). Because privileged server Firestore credentials (`FIREBASE_SERVICE_ACCOUNT_JSON`) are omitted under the ₹0 zero-IAM policy, serverless cold starts do not retain transient exam/verification registry records across container recycles.
- **Global Session Invalidation**: Changing your account password in **Settings** updates Firebase `validSince` globally across all devices without Admin IAM; the **Sign Out & Clear Session** control signs out of the current browser and clears active server process token caches.

---

## 3. Deploy Updated Firestore Security Rules
Deploy `/firestore.rules` and `/firestore.indexes.json` to Firebase project `quadratic-expanse-z3zd3`:

```bash
firebase deploy --only firestore:rules,firestore:indexes --project quadratic-expanse-z3zd3
```

---

## 4. Build & Netlify Verification Commands
```bash
npx eslint firestore.rules
npm run lint
npm test
npm run build
```

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `netlify/functions` (configured in `netlify.toml` with security headers, CSP, and `/api/*` + SPA redirects)
