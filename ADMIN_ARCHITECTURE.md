# Learnbit Admin Panel — Architecture

## Overview
The Admin Panel lives inside the existing Learnbit React + Vite + Express/Netlify Functions application under an isolated lazy-loaded `/admin` route tree and `/api/admin/*` API router.

## Backend Architecture (`src/server/admin/`)
- `src/server/authVerify.ts`: Verifies Firebase ID tokens and propagates `uid`, `email`, `displayName`, `emailVerified`, `authTimeSec`, and `expMs`.
- `src/server/admin/adminTypes.ts`: Single source of truth for `AdminRole`, `GranularAdminPermission`, `ROLE_PERMISSIONS`, fail-closed `hasPermission()`, `canModifyAdminMembership()`, and Phase 01–03 TypeScript contracts.
- `src/server/admin/adminAuth.ts`: Fail-closed authorization middleware (`verifyAdminRequest`, `requireAdminPermission`) supporting dependency-injected `principalVerifier` for automated tests. Logs deduplicated `ADMIN_ACCESS_DENIED` events on `403`.
- `src/server/admin/adminStore.ts`: Server-side persistence adapter using existing storage architecture (`netlify_blobs`, `firestore`, `file`, `memory`). Implements zero-fabrication user discovery, cursor pagination, dashboard/metrics aggregation, immutable audit logging with deduplication, activity events, admin notifications, isolated UI preferences, and live-honest system health checks.
- `src/server/admin/adminRouter.ts`: Mounts all Phase 01 read endpoints, preference updates (`PATCH /preferences`), notification read endpoints, and backend-ready Phase 02 routes guarded by granular permissions. Client-writable `POST /audit` is intentionally absent.
- `src/server/apiApp.ts`: Configures CORS (including `PATCH` and `DELETE`), security headers, JSON `404` handler, and sanitized JSON error middleware for `/api/*` and `/.netlify/functions/*`.
- `src/server/studentRouter.ts`: Uses per-route `requireStudentAuth` so unmatched `/api/*` routes fall through cleanly to the JSON `404` handler.

## Frontend Architecture (`src/admin/`)
- `src/admin/services/adminApi.ts`: Authenticated fetch wrapper sending Firebase Bearer ID tokens (no bypass headers).
- `src/admin/context/AdminAuthContext.tsx`: Single readiness gate managing 7 auth states, `hasPermission()`, cross-tab sign-out synchronization (`learnbit_auth_signout_ts`), and inactivity guard (25m warning / 30m lock).
- `src/admin/components/AdminShell.tsx`: Lazy boundary wrapping `AdminErrorBoundary`, `AdminAuthProvider`, and `<Outlet />`.
- `src/admin/components/AdminRouteGuard.tsx`: Permission-aware route guard rendering dedicated state screens.
- `src/admin/components/AdminStateScreens.tsx`: Loading, `403` unauthorized, email-unverified, `503` config-unavailable, session-expired, and admin `404` screens.
- `src/admin/components/AdminLayout.tsx`: Native Learnbit light-theme layout (`#FCFAF6` background, `#6842FA` violet accents, `#C1FA48` lime CTA, `BittyMascot`, Lucide SVG icons). Collapsible sidebar contains strictly Phase 01 routes: `Dashboard`, `Users`, `Activity`, `Audit Logs`, `System Health`, `Profile`. Includes `⌘K` search, notification popover, mobile bottom nav, and `More` sheet.
- `src/admin/components/CommandPaletteModal.tsx`: Debounced server-side search (`GET /api/admin/search`), filtered by caller permissions.

## Admin Routes (`src/App.tsx`)
| Route | Page | Required Permission |
|---|---|---|
| `/admin/login` | `AdminLoginPage` | Public (no sign-up, no dev button) |
| `/admin` | Redirect | Authenticated → `/admin/dashboard`, else `/admin/login` |
| `/admin/dashboard` | `AdminDashboardPage` | `dashboard.read` |
| `/admin/users` | `AdminUsersPage` | `users.read` |
| `/admin/users/:uid` | `AdminUserDetailPage` | `users.read` |
| `/admin/activity` | `AdminActivityPage` | `dashboard.read` |
| `/admin/audit` | `AdminAuditPage` | `audit.read` |
| `/admin/system` | `AdminSystemHealthPage` | `system.read` |
| `/admin/profile` | `AdminProfilePage` | Authenticated admin |
| `/admin/health` | Redirect → `/admin/system` | Legacy alias |
| `/admin/settings` | Redirect → `/admin/profile` | Legacy alias |
| `/admin/*` | Admin 404 screen | Branded admin fallback |
