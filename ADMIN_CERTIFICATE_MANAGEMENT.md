# Admin Certificate Management

**Routes:** `/admin/certificates` (`AdminCertificatesPage.tsx`), `/admin/certificates/:certificateId` (`AdminCertificateDetailPage.tsx`)  
**Permissions:** `certificates.read`, `certificates.revoke`, `certificates.reissue`, `certificates.correct`

## Capabilities

- **Directory & KPIs:** Summary counters, status tabs (`valid`, `revoked`, `superseded`), search, and formula-injection-safe CSV export.
- **Detail Workspace:**
  - Official PDF download via `downloadAdminCertificatePdf()` using the existing server generator (`generateCertificatePdfBuffer`).
  - Copy public verification URL.
  - Revoke / Restore modal with mandatory reason.
  - Related certificates chain (reissued / superseded links).
  - Correction request timeline and certificate-scoped audit trail (`ev.logId`).

## Preserved Integrity

- Certificate visual layout, dimensions, signature, Tahoor Mulla attribution, QR code placement, and public `/verify/:id` format remain unchanged.
- `restoreCertificate()` refuses to restore `superseded` certificates.
- `reissueCertificate()` preserves `originalIssuedAt` and records `reissuedAt`.
- Platform toggle `allowCertIssuance` and `certificate_restriction` are enforced server-side in `certRouter.ts`.
