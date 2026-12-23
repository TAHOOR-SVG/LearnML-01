# Admin Account Recovery

**Admin Route:** `/admin/recovery` (`src/admin/pages/AdminRecoveryPage.tsx`)  
**Student Trigger:** Compact "Need help signing in?" / "Need Help?" links on `/login` and `/forgot-password` opening `PublicRecoveryModal`.  
**Backend:** `POST /api/auth/recovery-request` (`src/server/studentRouter.ts`), `/api/admin/recovery-requests*` (`src/server/admin/adminRouter.ts`), `src/server/admin/recoveryService.ts`.

## Security Guarantees

- **Zero Sensitive Inputs:** Public modal contains only email, optional full name, optional institution, issue category, and description. Backend rejects payloads containing sensitive keys (`password`, `otp`, `token`, `oobCode`, `resetLink`, etc.) with HTTP `400` (`forbidden_sensitive_field`).
- **Anti-Enumeration:** Always responds with generic copy (`"If an account matches..."`) regardless of whether the email exists.
- **Rate Limiting:** Server-side rate limiting applied to both public submissions and admin reset dispatches.
- **No Raw Reset Links / Codes:** `defaultPasswordResetSender` invokes Firebase Identity Toolkit `accounts:sendOobCode` and returns only structured status (`REQUEST_ACCEPTED`, `REQUEST_REJECTED`, `RATE_LIMITED`, `PROVIDER_UNAVAILABLE`) — never a reset URL or `oobCode`.

## Durable Resolution & Dismissal

`adminStore.resolveAccountRecoveryRequest()` accepts `options?: { status?: 'resolved' | 'dismissed'; resolutionNote?: string }` so dismissed requests persist durably with their note rather than reverting to `resolved`.
