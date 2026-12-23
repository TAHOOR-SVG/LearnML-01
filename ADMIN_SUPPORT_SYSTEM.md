# Admin Support System

**Admin Route:** `/admin/support` & `/admin/support/:ticketId` (`AdminSupportPage.tsx`)  
**Student Routes:** `/support`, `/support/new`, `/support/:ticketId` (`SupportPage.tsx`)  
**Nav Links:** `Navbar.tsx` More menu and `SettingsPage.tsx` Account Information row.

## Admin Workspace

- Responsive split inbox on desktop and full-screen thread view on mobile.
- Quick-reply templates, status selector (`OPEN`, `IN_PROGRESS`, `WAITING_STUDENT`, `RESOLVED`, `CLOSED`), and collapsible staff-only internal notes panel.
- Every admin reply emits a deduplicated student notification (`category: 'support'`).

## Student Privacy & Isolation

- `sanitizeTicketForStudent()` in `src/server/studentRouter.ts` strips `internalNotes` from all student-facing ticket responses.
- Ownership checks prevent cross-user ticket reads or replies.
- Students can mark tickets resolved and submit a star rating.
