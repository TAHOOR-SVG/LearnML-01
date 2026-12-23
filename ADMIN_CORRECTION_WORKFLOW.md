# Admin Name Correction Workflow

**Admin Route:** `/admin/corrections` & `/admin/corrections/:requestId` (`AdminCorrectionsPage.tsx`)  
**Student Integration:** `MyCertificatesPage.tsx` via `GET /api/cert/corrections`, `POST /api/cert/corrections/:requestId/reply`, `POST /api/cert/corrections/:requestId/withdraw`.

## State Machine

Statuses: `pending` → `information_required` → `in_review` (on student reply) → `approved` | `rejected` | `withdrawn`.

- Identical name requests are rejected.
- Duplicate active requests on the same certificate are rejected via CAS (`updateWithCas`).
- `approveCorrectionRequest()` claims the request atomically using ETag/CAS (`getWithETag` + conditional write), guaranteeing concurrent double-approvals issue **exactly one** valid replacement certificate and mark the previous one `superseded`.
- `originalIssuedAt` is preserved on the reissued certificate, and `reissuedAt` is populated.
- Every state transition appends an immutable entry to `timeline` and emits a student notification via `notifyStudentEvent()`.
- Platform toggle `allowCorrections` is enforced server-side.
