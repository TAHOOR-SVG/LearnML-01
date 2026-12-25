# Learnbit Certificate System

## Credential Standard (`v3.0.0`)

- **Title**: Certificate of Achievement
- **Official Disclaimer**: *"Issued by Learnbit to recognise demonstrated proficiency through its final assessment."*
- **Unproctored Notice**: *"Online unproctored examination completed under the Learnbit student honour pledge."*
- **Assessment Rules**: 50 randomized questions (from a 208-question bank), 60-minute timer, 100 marks (`2` marks each), no negative marking, **80% pass threshold** (`78%` = 39/50 fails, `80%` = 40/50 passes), 30-minute retest cooldown after failure, max 3 attempts per rolling 24-hour window.
- **One Certificate Policy**: Strictly **One Account = One Certificate** per canonical `courseId`. Revoked accounts cannot re-attempt or re-issue.
- **Immutable Pre-Exam Name**: Display name is confirmed in Step 1 before starting the exam (consuming zero exam attempts) and snapshotted onto the attempt; post-exam edits cannot override the locked snapshot.
- **Active Exam Lock**: While an attempt is `in_progress` and unsubmitted/unexpired, Ask Bitty refuses answers (fail-closed HTTP `503` if storage lookup is unavailable).

---

## Durable Server-Side Storage: Netlify Blobs

Production and Netlify preview/branch environments persist all certification and examination state in **site-wide Netlify Blobs** via `@netlify/blobs` (`getStore({ name, consistency: 'strong' })`) implemented in `src/server/blobAdapter.ts` and `src/server/certStore.ts`.

### Environment Isolation & Consistency

| Environment | Store Name Pattern | Backend Class | Fallback Policy |
|---|---|---|---|
| Netlify `production` | `learnbit-cert-production` | `NetlifyBlobsBackend` (`consistency: 'strong'`) | **Fail closed HTTP `503`** (`StorageUnavailableError`) |
| Netlify `deploy-preview` | `learnbit-cert-preview-<slug>` | `NetlifyBlobsBackend` (`consistency: 'strong'`) | **Fail closed HTTP `503`** |
| Netlify `branch-deploy` | `learnbit-cert-branch-<slug>` | `NetlifyBlobsBackend` (`consistency: 'strong'`) | **Fail closed HTTP `503`** |
| Netlify Dev / Local Node | `learnbit-cert-dev` / `.learnml-cert-store.json` | `FileBlobBackend` (or `MemoryBlobBackend` in tests) | Local dev/test only |

- Certification and exam records use site-wide stores, so they persist across production redeployments and rollbacks.
- **No `/tmp` or silent memory fallback in production**: The legacy `/tmp/learnml-cert-store.json` path is completely removed. When `isProductionDurableRequired()` is true, `FileBlobBackend` and in-memory fallback throw `StorageUnavailableError` (`503`).
- **Functions v2 Native Blobs Context**: `netlify/functions/tutor.ts` uses the Netlify Functions v2 `export default` Web `Request -> Response` handler so Netlify injects native `NETLIFY_BLOBS_CONTEXT` (`uncachedEdgeURL`) required for `consistency: 'strong'`.

### Key Schema & Atomic Concurrency Guarantees

| Blob Key Pattern | Purpose | Concurrency / Atomicity |
|---|---|---|
| `progress/{uid}/{course}` | Completed lessons, activities, confirmed certificate name | CAS retry loop via `onlyIfMatch` ETag (`updateWithCas`) |
| `user-exams/{uid}/{course}` | Per-user course exam attempts (`in_progress`, `submitted`, `expired`) | CAS retry loop via `onlyIfMatch` ETag |
| `attempt-ref/{attemptId}` | Reverse lookup `{ uid, courseId }` for active/submitted attempts | Written on attempt start |
| `cert-owner/{uid}/{course}` | **One Account = One Certificate** canonical ownership lock + `initialCertificate` payload | Atomic creation via `{ onlyIfNew: true }` |
| `cert/{certificateId}` | Canonical certificate record (`LBT-` / legacy `LML-`) | Conditional update on issuance/revocation/name-correction |
| `verify/{verificationId}` | Public lookup index `{ certificateId, verificationId }` | Paired with canonical `cert/{certificateId}` |
| `user-certs/{uid}` | Per-user list of owned certificate IDs | Reconciled by `reconcileOwnerLock()` |
| `correction/{requestId}` & `cert-corrections/{cid}` | Name correction / reissue review queue | CAS update |
| `migration/{sourceId}` | Idempotent import marker for `importLegacySnapshot` | Created with `{ onlyIfNew: true }` |
| `audit/recent` | Bounded recent server audit trail | CAS append |

- **Idempotent Issuance & Crash Self-Healing**: `issueCertificateForAttempt()` first claims `cert-owner/{uid}/{course}` using `{ onlyIfNew: true }` with the full `initialCertificate` embedded in the lock. Under concurrent requests, only one request wins the lock; all others reconcile and return `{ alreadyIssued: true }` with the exact original `certificateId`, `verificationId`, score, recipient name, and date. If a crash interrupts downstream index writes (`cert/`, `verify/`, `user-certs/`), `reconcileOwnerLock()` idempotently repairs missing keys without minting a second certificate.

### Authoritative Verification & Secondary Signing

- **Sample Preview (`VRF-SAMPLE-PREVIEW-01`)**: Case-insensitive reserved ID strictly returns `{ state: 'sample', verified: false }` before any Blobs read or HMAC check.
- **Netlify Blobs Authoritative Registry**: In durable `netlify_blobs` (and `file`) mode, public `/api/verify/:verificationId` resolves the live record from Blobs first:
  - Missing verification/certificate records always return `404` `{ state: 'invalid', verified: false }`, even if a `?sig=` HMAC token is attached.
  - Revoked records always return `{ state: 'revoked', verified: false }`, overriding any `?sig=` token across deployments.
  - Valid records perform optional `CERT_SIGNING_SECRET` HMAC signature verification when `?sig=` is provided.
- **Autosave Batching**: `FinalExamPage.tsx` batches answer & flag changes via a 1200ms debounced queue (`POST /api/exam/save-answers`), flushes on tab hide, Review modal open, online reconnect, and attaches any remaining unsaved edits (`finalUpdates`) onto `POST /api/exam/submit`.

---

## Certificate PDF Downloads

The first authorized download of an issued certificate generates its PDF and saves it to Netlify Blobs. Later student downloads, staff downloads, and student PNG exports can reuse the PDF. Existing certificates are saved on demand. Production files persist in a site-wide store, while previews and branch deploys write files to their own deploy stores.

The download routes check ownership or staff permissions before accessing the file. PDF keys change when rendering inputs change, including the student's score visibility setting. If the PDF store is unavailable, the routes generate the file from the certificate record. The admin System Health page checks whether the PDF store accepts reads.

## Safe Legacy Migration Strategy

- `CertificationStore.importLegacySnapshot(snapshot, sourceId)` imports records from legacy v1 snapshots idempotently (`migration/{sourceId}` guarded by `{ onlyIfNew: true }`).
- Only complete, verifiable records (valid `certificateId`, `verificationId`, `uid`, `courseId`, non-sample) are imported; missing or sample entries are never fabricated.
- Because the prior `/tmp/learnml-cert-store.json` path on serverless containers was container-ephemeral with no central export endpoint, no synthetic certificate recovery is attempted. Legacy students signing in with existing accounts can resync completion checkpoints without fabricating unstored credentials.

---

## Owner Review Preview Assets (Outside `dist/`)

Preview files live in `owner-review/` (never bundled into `dist/`):
- `owner-review/Learnbit-Certificate-Preview.pdf`
- `owner-review/Learnbit-Certificate-Preview.png`
- `owner-review/Learnbit-Owner-Review.zip`

Served locally on development only via `/owner-review` (`import.meta.env.DEV`) and `/__dev/owner-review/:filename` (`NODE_ENV !== 'production'`).
