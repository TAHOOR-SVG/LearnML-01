# Learnbit Real-Time Admin <-> Student Verification

## Scope Verified in Automated Tests (`adminPhase02.test.ts` & `adminPhase03.test.ts`)

1. **Support Tickets & Internal Note Isolation**:
   - Admin internal notes written via `addTicketInternalNote` never appear inside student-visible `messages` arrays returned by `getSupportTickets({ uid })`.
   - Student B cannot view Student A's support tickets or replies.
2. **Notifications & Targeted Delivery**:
   - `targetAudience: 'USER'` notifications targeting `student_A` are returned by `getUserNotifications('student_A', ...)` and excluded from `getUserNotifications('student_B', ...)`.
   - `targetAudience: 'ALL'` broadcasts appear for both students.
   - `targetAudience: 'CERTIFIED'` and `'ACTIVE'` respect server-evaluated eligibility flags.
3. **Curriculum Content Overrides (Draft / Publish / Rollback)**:
   - Draft overrides (`status: 'draft'`) do not leak into public `getActiveContentOverrides()`.
   - Published overrides become visible immediately and support deterministic rollback (`restoreLessonOverrideVersion`) with full audit log entries.
4. **Account Restrictions & Maintenance Enforcement**:
   - Scoped `ai_restriction` on `student_A` blocks `student_A` in `createTutorRouter` (`HTTP 403 account_restricted`) while leaving `student_B` unaffected.
   - Platform `maintenanceMode` and AI feature toggles enforce immediate `HTTP 503` responses on protected endpoints while preserving `maintenanceMessage`.
5. **Certificate Corrections & Lifecycle Sync**:
   - `/api/certificates/corrections` endpoint is consistently aligned across `certRouter.ts`, `apiApp.ts`, `certificationApi.ts`, and `adminStore.ts`.
   - Approving corrections supersedes old certificate IDs, creates immutable new certificate IDs, updates verification pointers, and notifies the holder.

## Separate Browser Context Behavior (Backend Consistency vs Browser UI Sync)
Verified across isolated Chromium contexts (`adminCtx`, `studentACtx`, `studentBCtx`) and source inspection:
- **Context Storage Isolation**: Confirmed via `localStorage` markers that separate Chromium contexts maintain completely independent client state (`markerInB: null`).
- **Backend / API Data Consistency**: Immediate on read/write against shared server state (`/api/platform/status`, `/api/announcements/active`, `/api/student/notifications`, `/api/verify/:id`).
- **Browser UI Synchronization Mechanism (No WebSockets / No Client Firestore Listeners on Admin Telemetry)**:
  - **Public Maintenance & Announcement Banner (`src/components/PlatformBanner.tsx`)**: Fetches `/api/platform/status` and `/api/announcements/active` **on initial mount**; another open browser tab requires page reload or navigation to reflect newly published banners or maintenance switches.
  - **Student Notifications (`src/components/StudentNotificationBell.tsx`)**: Polls `/api/student/notifications` every **60 seconds** (`60_000` ms) while signed in (plus route mount).
  - **Admin Session (`src/admin/context/AdminAuthContext.tsx`)**: Re-validates membership every **60 seconds** (`60_000` ms) alongside Firebase `onAuthStateChanged`; admin data views load fresh state on navigation or manual refresh/action.

