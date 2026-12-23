# Learnbit Admin Panel — Firestore Schema, Rules & Indexes

## Target Database
- **Firebase Project ID**: `quadratic-expanse-z3zd3`
- **Named Firestore Database ID**: `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`
- **Deployment Status**: **NOT DEPLOYED** (validated locally only)

## Security Rules (`firestore.rules`)
All existing student, lesson progress, quiz, AI usage, examination, certificate, correction request, and verification index rules were preserved intact.

### Added Helpers
- `isEmailVerified()` — verifies `request.auth.token.email_verified == true`.
- `isValidAdminPreferences()` — validates strictly typed allowlisted admin UI preferences.

### Added / Hardened Admin Collections (Deny-by-Default)
| Collection Path | Client Read | Client Write | Purpose |
|---|---|---|---|
| `/adminMemberships/{userId}` | Owner `get` only (with verified email) | Denied | Admin role membership records (server-managed). |
| `/adminPreferences/{userId}` | Owner `get` only (with verified email) | Owner `create, update` if `isValidAdminPreferences()` | Isolated UI preferences (`sidebarCollapsed`, `defaultDateRange`, `defaultPageSize`, `compactTables`). |
| `/adminAuditEvents/{eventId}` | Denied | Denied | Immutable security audit trail (server-only). |
| `/adminActivityEvents/{eventId}` | Denied | Denied | Platform activity events (server-only). |
| `/adminSystemStatus/{statusId}` | Denied | Denied | Cached system status records (server-only). |
| `/adminAnalyticsDaily/{dateKey}` | Denied | Denied | Daily analytics snapshots (server-only). |
| `/adminUserSummaries/{userId}` | Denied | Denied | Aggregated user directory records (server-only). |
| `/adminOperationalEvents/{eventId}` | Denied | Denied | Operational events queue (server-only). |
| `/platformConfiguration/{configId}` | Denied | Denied | Platform configuration (server-only). |
| `/userRestrictions/{userId}` | Denied | Denied | Account restriction flags (server-only). |
| `/admin_memberships/{userId}` | Owner `get` only (with verified email) | Denied | Hardened legacy compatibility collection. |
| `/admin_audit_logs/{logId}` | Denied | Denied | Legacy audit log collection (server-only). |
| `/platform_settings/{settingId}` | Denied | Denied | Legacy platform settings collection (server-only). |

## Composite Indexes (`firestore.indexes.json`)
Five composite indexes were added (not yet deployed):
1. `adminAuditEvents`: `action ASC`, `epochMs DESC`
2. `adminAuditEvents`: `outcome ASC`, `epochMs DESC`
3. `adminAuditEvents`: `actorUid ASC`, `epochMs DESC`
4. `adminActivityEvents`: `category ASC`, `epochMs DESC`
5. `adminUserSummaries`: `status ASC`, `lastActiveAt DESC`

## Blueprint (`firebase-blueprint.json`)
Updated with `AdminMembership`, `AdminPreferences`, `AdminAuditEvent`, and `AdminActivityEvent` entities aligned with `firestore.rules`.

## Local Validation
- `npx eslint firestore.rules` → **exit code 0 (0 errors, 0 warnings)**.
- Not deployed to Firebase.
