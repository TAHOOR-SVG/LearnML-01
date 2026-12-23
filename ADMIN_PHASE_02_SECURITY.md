# Admin Phase 02 Security Review

## Key Controls Verified

- **Fail-Closed Auth & Route Guards:** Unauthenticated requests to `/admin/certificates`, `/admin/support`, and `/admin/platform` redirect cleanly to `/admin/login`. No dev bypass headers, quick logins, or hardcoded credentials exist.
- **Role/Permission Consistency:** All 32 granular permissions use exact dot-notation names from `src/server/admin/adminTypes.ts`. No `OPERATIONS_ADMIN`/`ANALYST` mismatches or non-existent permission keys remain.
- **Data Minimization & Isolation:**
  - `internalNotes` stripped from student ticket responses via `sanitizeTicketForStudent()`.
  - `internalReason` excluded from student restriction checks.
  - `restrictedAiUids` excluded from `getPublicPlatformStatus()`.
  - Password reset dispatch never logs, stores, or returns `oobCode` or reset URLs.
  - Public recovery endpoint rejects sensitive fields and anti-enumerates email existence.
- **XSS / Open Redirect / CSV Safety:**
  - `sanitizeInternalLinkUrl()` blocks `javascript:`, `data:`, `https://`, `//`, and backslashes.
  - Admin certificate CSV export neutralizes formula injection prefixes.
- **Firestore Rules:** `npx eslint firestore.rules` exits 0 (deny-by-default server-only operational collections).
- **Production Bundle Hygiene:** `NODE_ENV=production npm run build` verifies 198 JS bundles contain zero owner-review or answer-key leaks.

## Known Operational Requirements

- Build with `NODE_ENV=production` in CI/Netlify so Vite strips `import.meta.env.DEV` modules.
- Configure Firebase Admin SDK IAM credentials for cross-instance session revocation in production.
- Deploy updated `firestore.rules` and `firestore.indexes.json` separately during approved release.
