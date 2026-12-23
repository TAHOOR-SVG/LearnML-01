# Admin Notification & Announcement System

**Admin Routes:** `/admin/notifications` (`AdminNotificationsPage.tsx`), `/admin/announcements` (`AdminAnnouncementsPage.tsx`)  
**Student Surfaces:** `StudentNotificationBell.tsx` (in `Navbar.tsx`), `/notifications` (`NotificationsPage.tsx`), `PlatformBanner.tsx` (in `MainLayout.tsx`).  
**Permissions:** `notifications.read`, `notifications.create`, `notifications.publish`

## Features

- **Targeted Notifications:** Compose for `ALL` or specific `USER` with live preview, optional internal link, and delete control.
- **Global Announcements:** Draft, publish, schedule (`publishAt`/`expiresAt`), pin, archive, and delete banners/notices.
- **Link Validation:** `sanitizeInternalLinkUrl()` permits only safe single-leading-slash relative paths (blocks `javascript:`, `data:`, `https://`, `//`, and backslashes).
- **Deduplication:** `notifyStudentEvent()` uses `dedupeKey` to prevent duplicate system event notifications for the same underlying event.
- **Student Dismissal:** `PlatformBanner.tsx` persists dismissed announcement versions under `localStorage` key `${notificationId}:${version}`.
