# Public Certificate Verification Specification

## 1. Public Lookup Flow

- **Web Route**: `/verify` and `/verify/:verificationId` (no login required)
- **API Route**: `GET /api/verify/:verificationId` (plus `/.netlify/functions/tutor/verify/:verificationId`)
- **Production QR Destination**: `https://ml-learn.netlify.app/verify/{verificationId}`

---

## 2. Privacy & Indexing Controls

- **No Public Directory**: Lookup requires an exact, case-normalized `Verification ID` (`VRF-...`). Prefix searches, list queries, and browsing by learner name are intentionally unsupported.
- **Strict Response Allowlist**: Public responses return **only**:
  - `state` (`valid` | `revoked` | `superseded` | `invalid` | `unavailable`)
  - `certificateId`, `verificationId`, `recipientName`, `courseTitle`, `issuedAt`
  - Optional `scorePercent` **only** if the certificate holder has enabled public score visibility (`showScoreOnGallery`)
  - `issuerName`, `issuerSignatory`, `issuerTitle`, `examTypeNote`, `disclaimer`
  - Revocation/superseded reason/timestamp when applicable
- **Never Returned Publicly**: Student email, Firebase UID, phone number, attempt history, wrong answers, or internal audit logs.
- **Search Engine Exclusion**: Both `/api/verify/*` headers (`X-Robots-Tag: noindex, nofollow, noarchive`) and the client `<meta name="robots" content="noindex, nofollow, noarchive" />` prevent search indexing.
- **Abuse Rate Limiting**: Sliding-window per-IP throttle (`30 requests / 60 seconds`) returns HTTP `429` (`Retry-After: 60`) on bursts.
