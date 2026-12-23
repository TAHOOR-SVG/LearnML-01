# Learnbit Admin Panel — Roles & Permissions Matrix

Authorization is evaluated **strictly on the server** (`src/server/admin/adminTypes.ts` → `hasPermission(role, customPermissions, required)`). Access **fails closed** if the role is missing/unknown, email is unverified, membership is not `ACTIVE`, or the required permission is absent.

Only `SUPER_ADMIN` holds implicit wildcard access. Custom `'*'` strings on non-`SUPER_ADMIN` memberships are ignored.

## Roles
1. `SUPER_ADMIN` — All 32 granular permissions. Protected against bootstrap demotion/suspension and self-role change via `canModifyAdminMembership()`.
2. `SUPPORT_ADMIN` — Student support, profile/access/session assistance, read-only certificates/exams/audit.
3. `CERTIFICATE_ADMIN` — Certificate review/correction/reissue/revoke, exam reads/management, analytics/audit reads.
4. `CONTENT_ADMIN` — Curriculum edits/publishing, notifications/announcements, analytics/system reads.
5. `VIEWER` — Strictly read-only access across operational views.

## Granular Permission Matrix
| Permission | SUPER_ADMIN | SUPPORT_ADMIN | CERTIFICATE_ADMIN | CONTENT_ADMIN | VIEWER |
|---|:---:|:---:|:---:|:---:|:---:|
| `dashboard.read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `users.read` | ✓ | ✓ | ✓ | — | ✓ |
| `users.read_sensitive` | ✓ | — | — | — | — |
| `users.update_profile` | ✓ | ✓ | — | — | — |
| `users.manage_access` | ✓ | ✓ | — | — | — |
| `users.manage_sessions` | ✓ | ✓ | — | — | — |
| `users.export` | ✓ | — | — | — | — |
| `certificates.read` | ✓ | ✓ | ✓ | — | ✓ |
| `certificates.review` | ✓ | — | ✓ | — | — |
| `certificates.correct` | ✓ | — | ✓ | — | — |
| `certificates.reissue` | ✓ | — | ✓ | — | — |
| `certificates.revoke` | ✓ | — | ✓ | — | — |
| `examinations.read` | ✓ | ✓ | ✓ | — | ✓ |
| `examinations.manage` | ✓ | — | ✓ | — | — |
| `support.read` | ✓ | ✓ | — | — | ✓ |
| `support.reply` | ✓ | ✓ | — | — | — |
| `support.assign` | ✓ | ✓ | — | — | — |
| `support.resolve` | ✓ | ✓ | — | — | — |
| `notifications.read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `notifications.create` | ✓ | — | — | ✓ | — |
| `notifications.publish` | ✓ | — | — | ✓ | — |
| `content.read` | ✓ | — | — | ✓ | ✓ |
| `content.edit` | ✓ | — | — | ✓ | — |
| `content.publish` | ✓ | — | — | ✓ | — |
| `analytics.read` | ✓ | — | ✓ | ✓ | ✓ |
| `analytics.export` | ✓ | — | — | — | — |
| `system.read` | ✓ | — | — | ✓ | ✓ |
| `system.manage` | ✓ | — | — | — | — |
| `audit.read` | ✓ | ✓ | ✓ | — | ✓ |
| `audit.export` | ✓ | — | — | — | — |
| `admins.read` | ✓ | — | — | — | — |
| `admins.manage` | ✓ | — | — | — | — |

## Phase 01 UI Navigation Rules
- In Phase 01, routes exposed in the UI are strictly read-only (`Dashboard`, `Users`, `Activity`, `Audit Logs`, `System Health`, `Profile`) plus isolated UI preference updates (`PATCH /api/admin/preferences`) and notification read markers.
- `AdminUserDetailPage` is strictly read-only in Phase 01. Write actions are deferred to Phase 02.
