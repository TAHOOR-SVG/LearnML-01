# Admin User Operations

**Route:** `/admin/users/:uid` (`src/admin/pages/AdminUserDetailPage.tsx`)  
**Permissions:** `users.read`, `users.update_profile`, `users.manage_access`

## Implemented Operations

- **Profile Management:** Edit permitted display name and account profile metadata with audit logging (`USER_UPDATE`).
- **Account Restrictions & History:** Create, inspect, and revoke restrictions across all 7 authoritative categories (`temporary_restriction`, `suspension`, `exam_restriction`, `certificate_restriction`, `ai_restriction`, `python_restriction`, `review_flag`).
  - Supports preset durations (`1h`, `24h`, `3d`, `7d`, `30d`), `custom` future ISO timestamp (past timestamps rejected on creation), and `manual`.
  - Automatic expiry: `isUserFeatureRestricted()` lifts expired restrictions dynamically without a manual job.
  - Strict separation of `internalReason` (staff-only) vs `studentReason` (shown to student).
- **Flag / Unflag & AI Restriction Toggle:** Quick contextual controls in the user detail workspace.
- **Session Revocation:** Calls server-side revocation (`markUidTokensRevokedLocally` + Firebase Admin revocation when IAM credentials are configured) and logs `USER_SESSIONS_REVOKED`.
- **Password Reset Assistance:** Dispatches reset email via server-side `passwordResetSender` without exposing `oobCode` or reset URLs.
- **Internal Staff Notes:** Full CRUD with edit, archive, and revision history (`USER_NOTE_ADDED`, `USER_NOTE_UPDATED`, `USER_NOTE_ARCHIVED`). Never exposed to student endpoints.
- **Direct Student Notice:** Send targeted in-app notification directly from the user workspace.

## Bootstrap Protection

The configured `LEARNBIT_SUPER_ADMIN_UID` account cannot be suspended, restricted, or downgraded by any administrator.
