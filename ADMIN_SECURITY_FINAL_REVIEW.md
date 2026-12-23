# Learnbit Super Admin — Security Final Review

## 1. Authentication & Authorization Hardening
- **Zero Client Trust**: Every `/api/admin/*` route enforces `verifyRequestPrincipal()` using Firebase ID tokens, followed by RBAC permission enforcement in `adminRouter.ts` across all **32 granular permissions** and **5 canonical roles** (`SUPER_ADMIN`, `SUPPORT_ADMIN`, `CERTIFICATE_ADMIN`, `CONTENT_ADMIN`, `VIEWER`).
- **Non-Escalating Historical Compatibility & Custom Scopes**: `resolveHistoricalAdminMembership()` cleanly downgrades legacy doc role aliases (`AUDITOR` / `OPERATIONS_ADMIN`) to read-only `VIEWER` scopes without granting extra privileges; `hasPermission()` strictly bounds accounts with explicit non-empty `customPermissions` rather than falling back to broad role defaults; `upsertAdminMembership()` rejects deprecated/unknown role strings.
- **Audited Sensitive Endpoint Gates (`adminRouter.ts` & Frontend Guards)**:
  - `POST /security/alerts/:alertId/review` requires explicit `system.manage` permission (and validates `alertId` + status enum); review buttons on `/admin/security` are gated identically.
  - `GET /analytics` requires `analytics.read`; `GET /reports/:reportType` requires `analytics.read` plus the underlying resource `.read` permission; `POST /reports/:reportType/export` requires `analytics.export`, underlying resource `.read`, and `users.export`/`audit.export` where applicable (`/admin/reports`, sidebar, and `CommandPaletteModal` mirror these requirements).
  - `GET /users/:uid/examinations` requires both `users.read` + `examinations.read`; `GET /users/:uid/certificates` requires both `users.read` + `certificates.read`; `/admin/recovery` requires `support.read`.
- **Bootstrap Super Admin**: Resolved exclusively via `process.env.LEARNBIT_SUPER_ADMIN_UID`. Cannot be demoted, restricted, or suspended.
- **Fail-Closed UI Routing**: Unauthenticated visits to any `/admin/*` route redirect to `AdminLoginPage` (`/admin/login`) with zero leaked admin data.
- **Token Revocation & Inactivity Lock**: 30-minute inactivity lock overlay (`AdminLayout.tsx`) + server-side session revocation audit logging.


## 2. Telemetry & Export Security Controls
- **Python Runtime Privacy Filter (`src/server/studentRouter.ts`)**: `POST /api/runtime/python-event` enforces a rate limit and actively rejects payloads containing `code`, `source`, `sourceCode`, `stdout`, `stderr`, `output`, `dataset`, or `notebook` with `HTTP 400 forbidden_telemetry_field`.
- **AI Ops Privacy (`src/server/admin/adminPhase03Store.ts`)**: Stores aggregate counts, feature buckets, latency sums, and coarse error categories (`rate_limited`, `timeout`, `unavailable`, `invalid_input`, `upstream_error`). Never stores prompts, completions, or `GEMINI_API_KEYS`. Health/overview reads report `connectivityVerified: false` without making live billable Gemini API calls.
- **CSV Formula Injection Prevention (`neutralizeCsvCell`)**: Cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'` and RFC-4180 double-quote escaped. Every export logs an immutable `USER_EXPORT` audit event.

## 3. Security Headers & Origin Protection
- `netlify.toml` enforces `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`, restrictive CSP (`frame-ancestors 'none'`), and `Cache-Control: no-store, private` for `/api/*`.
- `apiApp.ts` enforces strict origin allowlisting (blocking unauthorized cross-origin requests with `HTTP 403`).

## 4. Security Centre (`/admin/security`)
Aggregates denial bursts (`ADMIN_ACCESS_DENIED`), role membership mutations (`ADMIN_MEMBER_*`), password reset spikes (`PASSWORD_RESET_REQUESTED`), and production storage alerts (`alert_storage_mode`) with manual review/resolution persistence (`reviewSecurityAlert`).
