# Admin Phase 02 Tests

## Automated Suite

- **Baseline Suite (`npm test`):** 173 existing tests + 9 Phase 02 tests (`182 total`).
- **Phase 02 Isolated Suite (`src/server/admin/adminPhase02.test.ts`):** **9 / 9 passed** using isolated `MemoryBlobBackend` instances for `CertificationStore` and `AdminStore`, and `{ filePath: null }` for `QuotaStore`.
  - **Group A:** Bootstrap `LEARNBIT_SUPER_ADMIN_UID` restriction/suspension guard + RBAC matrix alignment.
  - **Group B:** Restriction expiry enforcement, past-expiry rejection on create, immediate lift on revoke, `internalReason` excluded from student check.
  - **Group C:** Public recovery rejects sensitive fields (`400`), returns generic anti-enumeration copy (`201`), durably persists `dismissed` status + note, injectable reset sender never leaks `oobCode`/URLs.
  - **Group D:** Rejects identical name and duplicate pending correction; concurrent double-approval race yields exactly 1 `valid` replacement + 1 `superseded` original; preserves `originalIssuedAt` and populates `reissuedAt`; blocks restore of `superseded` cert.
  - **Group D2:** Correction `information_required` → student reply (`in_review`) → `withdrawn` lifecycle.
  - **Group E:** `generateCertificatePdfBuffer()` produces valid `%PDF-` binary and QR PNG round-trip decodes via `pngjs` + `jsQR`.
  - **Group G:** Support ticket `internalNotes` stripped from student payloads + admin reply emits student notification.
  - **Group H:** `sanitizeInternalLinkUrl()` blocks unsafe URLs; announcements respect `publishAt`/`expiresAt`; `dedupeKey` deduplicates event notifications.
  - **Group I:** Content override draft/publish/rollback lifecycle; platform settings rollback; `getPublicPlatformStatus()` omits `restrictedAiUids`.

## Browser Verification (`playwright-cli`, headless Chromium)

- `/` (`1440×900`): clean home page, no test banner, `overflow: false`, 0 console errors/warnings.
- `/login` (`1440×900`): `PublicRecoveryModal` opens with zero password inputs, `overflow: false`, 0 errors.
- `/admin/certificates`, `/admin/support`, `/admin/platform` unauthenticated → redirect to `/admin/login`.
- `/admin/login` (`390×844`, `320×568`) and `/login` (`320×568`): `overflow: false`, 0 errors.

## Not Verified Here (External Production Setup Required)

- Authenticated E2E flows with a real Firebase Admin identity in staging/production.
- Live Netlify Blobs serverless persistence across deployments.
- Live Firebase Auth email delivery (`accounts:sendOobCode` inbox receipt).
- Live cross-instance token revocation via Firebase Admin IAM credentials.
