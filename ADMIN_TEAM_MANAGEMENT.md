# Admin Team Management

**Route:** `/admin/team` (`AdminTeamPage.tsx`)  
**API:** `GET /api/admin/team`, `POST /api/admin/team`, `PATCH /api/admin/team/:uid`, `DELETE /api/admin/team/:uid`  
**Permissions:** `admins.read`, `admins.manage`

## Authoritative RBAC Roles

- `SUPER_ADMIN`
- `SUPPORT_ADMIN`
- `CERTIFICATE_ADMIN`
- `CONTENT_ADMIN`
- `VIEWER`

(Aligned strictly with `src/server/admin/adminTypes.ts`, `adminRouter.ts`, `AdminLayout.tsx`, and `App.tsx` route guards.)

## Safety Guards

- Mandatory audit reason (min 5 characters) enforced by `adminStore.upsertAdminMembership()` and `revokeAdminMembership()`.
- Bootstrap `LEARNBIT_SUPER_ADMIN_UID` cannot be revoked, suspended, or downgraded.
- Last active `SUPER_ADMIN` cannot be removed or suspended.
- Revoking or deactivating an administrator triggers `markUidTokensRevokedLocally()` and logs `ADMIN_MEMBER_REVOKED` / `ADMIN_MEMBER_UPDATED`.
