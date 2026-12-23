# Learnbit Admin Panel — Security Model

## Removed Vulnerabilities & Backdoors
- Removed `x-admin-dev-bypass` / `X-Admin-Dev-Bypass` header bypass from backend and frontend.
- Removed dev quick-login button from `AdminLoginPage`.
- Removed hardcoded creator/admin emails (`tahoor@learnbit.com`, `admin@learnbit.com`) and implicit `'SUPER_ADMIN'` fallbacks across `adminAuth.ts` and `adminStore.ts`.
- Removed client-writable `POST /api/admin/audit` endpoint so audit events can only be created server-side.
- Replaced blanket student auth middleware in `studentRouter.ts` with per-route `requireStudentAuth` so unmatched API paths return clean JSON `404` instead of misleading auth errors or HTML fallbacks.

## Fail-Closed Authorization Pipeline (`src/server/admin/adminAuth.ts`)
Every `/api/admin/*` request passes sequentially through:
1. Firebase ID token verification (`401` on missing/invalid/expired/revoked token; `503` if verifier unavailable).
2. Email verification check (`403 email_not_verified` if `emailVerified !== true`).
3. Admin membership lookup using verified token UID/claims (`503 admin_config_unavailable` if no membership and no `LEARNBIT_SUPER_ADMIN_UID`; `403 admin_forbidden` otherwise).
4. Membership status check (`403 admin_account_disabled` if `SUSPENDED` or `REVOKED`).
5. Granular dot-notation RBAC check (`403 insufficient_permissions` if caller lacks required permission).

All `403` denials emit a deduplicated `ADMIN_ACCESS_DENIED` server-side audit event without logging tokens, passwords, or secrets.

## Preference Isolation & Privilege-Escalation Guard
- `PATCH /api/admin/preferences` uses a strict allowlist (`sidebarCollapsed`, `defaultDateRange`, `defaultPageSize`, `compactTables`).
- Attempting to pass authorization fields (e.g., `role`, `permissions`, `status`, `isAdmin`, `isSuperAdmin`) is rejected with HTTP `422`.
- `canModifyAdminMembership()` prevents non-`SUPER_ADMIN` role management, bootstrap Super Admin demotion/suspension/revocation, and self-role modification.

## Audit Log Integrity
- Audit events are append-only from the server (`allow create, update, delete: if false` in `firestore.rules`).
- Event outcomes strictly follow `'SUCCESS' | 'DENIED' | 'ERROR'`.
- Deduplication prevents log flooding on repeated denied requests or session checks.
- Metadata stores flat primitive values only (`string | number | boolean | null`).

## HTTP Hardening & Client Session Safety
- Security headers observed live on `GET /api/admin/session`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store, private`.
- CORS allows explicit methods including `PATCH` and `DELETE` (`src/server/apiApp.ts`).
- `AdminLoginPage` uses anti-enumeration error messaging and exposes no public sign-up flow.
- Cross-tab sign-out synchronization via `learnbit_auth_signout_ts`.
- Client inactivity protection: 25-minute warning banner and 30-minute session lock.
- System health endpoint (`/api/admin/system/health`) never returns secret keys, tokens, or raw environment values.
