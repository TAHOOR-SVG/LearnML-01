# Admin Data Consistency

## Atomic & Concurrency Controls

- **Blob CAS (`updateWithCas` / `getWithETag`):** Used on certificate correction claims, certificate status transitions, correction list sync, and concurrent name correction approval.
- **Correction Approval Race:** `approveCorrectionRequest()` performs an ETag-guarded claim so parallel requests produce exactly one valid replacement certificate and one `superseded` original.
- **Correction Record Sync:** `syncCorrectionListItem()` mirrors single-record updates back into the per-certificate index list; `listUserCorrectionRequests()` always reads the latest authoritative `correction/:requestId` document.
- **Notification Deduplication:** `dedupeKey` prevents duplicate student inbox records on repeated event triggers.
- **Versioned Rollbacks:** Both `LessonContentOverride` and `PlatformSettings` maintain append-only version history arrays for deterministic rollback.
- **Firestore Rules & Indexes:** Updated `firestore.rules`, `firestore.indexes.json` (5 composite indexes), and `firebase-blueprint.json` locally (not deployed in Phase 02).

## Production Persistence Boundary

Local development uses `.learnml-admin-store.json` / `.learnml-cert-store.json` file adapters. Production serverless durability requires Netlify Blobs site-wide store credentials (`getStore()`).
