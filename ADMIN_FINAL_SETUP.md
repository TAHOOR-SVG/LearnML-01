# Learnbit Super Admin — Final Setup & Operations Guide

## 1. Prerequisites
- Node.js `>=24.12.0` (matches `package.json` `engines` and `netlify.toml` `NODE_VERSION = "24"`). Verified in isolated Node `v24.24.0` parity testing (as well as container default `v22.24.0`).
- Firebase Project ID: `quadratic-expanse-z3zd3`
- Named Firestore Database: `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`
- Netlify site with `@netlify/blobs` enabled and Functions configured (`netlify/functions/tutor.ts`).

## 2. Repository Files Defining Deployment & Database Target
- `netlify.toml` — Build command `npm run build`, publish `dist`, functions `netlify/functions`, `/api/*` redirect to `/.netlify/functions/tutor/:splat`, security headers, CSP, `Cache-Control: no-store, private` for `/api/*`.
- `firebase.json` — Explicitly declares `"database": "ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006"` along with `"rules": "firestore.rules"` and `"indexes": "firestore.indexes.json"`.
- `firebase-applet-config.json` — Packaged alongside functions via `netlify.toml` `[functions].included_files`.

## 3. Initial Super Admin Bootstrap
1. Sign in (or create) the designated Super Admin account in Firebase Authentication for project `quadratic-expanse-z3zd3` with a **verified email address**.
2. Set `LEARNBIT_SUPER_ADMIN_UID` in Netlify environment variables to that exact Firebase UID.
3. Access `/admin/login` on your deployed domain and sign in using that Firebase account.
4. `AdminRouter` checks `LEARNBIT_SUPER_ADMIN_UID` and verified email claims server-side (`verifyRequestPrincipal`) before issuing `/api/admin/session` access. No quick-login or client-side bypass exists.
5. Once authenticated, use `/admin/team` to invite additional scoped admins (`SUPPORT_ADMIN`, `CERTIFICATE_ADMIN`, `CONTENT_ADMIN`, `VIEWER`). Historical deprecated role strings (`OPERATIONS_ADMIN`, `AUDITOR`) are fail-safe downgraded on read via `resolveHistoricalAdminMembership` and cannot be newly persisted. The bootstrap Super Admin cannot be restricted, demoted, or suspended via UI/API.

## 4. Local Development & Build Commands
```bash
npm install
npm run lint        # tsc --noEmit
npm test            # Runs all isolated unit, integration, and RBAC regression tests (194 total)
npm run build       # Runs scripts/build-production.mjs (forces NODE_ENV=production strictly on build subprocesses)
```

