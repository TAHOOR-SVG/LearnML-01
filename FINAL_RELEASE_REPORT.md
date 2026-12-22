# Learnbit Final Release Report

## 1. Verdict & Architecture Summary

- **Verdict**: **READY TO DEPLOY TO NETLIFY** *(live production runtime verification against `https://learnbitofficial.netlify.app/` and authenticated student browser testing are marked `NOT RUN` until owner deployment because no live Netlify Blobs token or signed-in test credentials exist in this build container).*
- **Resolution of Prior `HOLD` Blocker**: Replaced the ephemeral `/tmp/learnml-cert-store.json` production storage path with **site-wide Netlify Blobs** (`@netlify/blobs@11.1.15`, `consistency: 'strong'`) and upgraded `netlify/functions/tutor.ts` to **Netlify Functions v2** (`export default` Web `Request -> Response`) so native `NETLIFY_BLOBS_CONTEXT` (`uncachedEdgeURL`) operates cleanly in production without weakening Firebase security rules or requiring Firebase service accounts.

### Files Changed / Created in Netlify Blobs Upgrade
- `package.json` & `package-lock.json` — Added `@netlify/blobs@^11.1.15`; synced lockfile (`npm ci --dry-run` passes).
- `src/shared/certificationTypes.ts` — Replaced `'ephemeral_tmp'` with `'netlify_blobs'` in `storagePersistenceMode`.
- `src/server/blobAdapter.ts` *(new)* — Added `NetlifyBlobsBackend`, `FileBlobBackend` (dev/test only), `MemoryBlobBackend` (test harness), `StorageUnavailableError` (`503`), `resolveBlobStoreName()`, and `isProductionDurableRequired()`.
- `src/server/certStore.ts` — Partitioned durable Blob keys, optimistic CAS (`onlyIfMatch`), atomic `onlyIfNew` **One Account — One Certificate** locking, `reconcileOwnerLock()` self-healing, `saveAnswersBatch()`, authoritative Blobs verification (`verifyPublicById`), and `importLegacySnapshot()`.
- `src/server/certRouter.ts` & `src/server/apiApp.ts` — Added `POST /api/exam/save-answers`, optional `finalUpdates` on `POST /api/exam/submit`, fail-closed HTTP `503` handling across storage endpoints and Ask Bitty exam lock checks, and `storagePersistenceMode` reporting on `/api/tutor/health`.
- `netlify/functions/tutor.ts` — Converted to Netlify Functions v2 `Request -> Response` via `createWebRequestBridge()` (with binary PDF preservation).
- `src/services/certificationApi.ts` & `src/pages/certificates/FinalExamPage.tsx` — Added 1200ms debounced autosave batching queue with lifecycle/visibility/reconnect flushes and final un-flushed edit handoff on submit.
- `src/services/netlifyBlobsPersistence.test.ts` *(new)* — Added 7 end-to-end persistence, concurrency, crash-recovery, isolation, and fail-closed tests.

---

## 2. Netlify Blobs Configuration & Environment Isolation

- **Site-Wide Store Only**: Uses `getStore({ name, consistency: 'strong' })`. `getDeployStore()` is never used so issued certificates, exam attempts, and revocations survive redeployments.
- **Environment Isolation**:
  - `production` → `learnbit-cert-production`
  - `deploy-preview` → `learnbit-cert-preview-<pr-slug>`
  - `branch-deploy` → `learnbit-cert-branch-<branch-slug>`
  - Local dev/tests → `learnbit-cert-dev` / `.learnml-cert-store.json`
- **Production Fail-Closed Guarantee**: When `isProductionDurableRequired()` evaluates true (`NETLIFY=true`, `CONTEXT` in `['production','deploy-preview','branch-deploy']`, `AWS_LAMBDA_FUNCTION_NAME`, or `NODE_ENV=production`), refusing `/tmp`, local JSON files, and silent memory fallback; storage errors propagate cleanly as HTTP `503` (`code: 'storage_unavailable'`, public verify `state: 'unavailable'`).

---

## 3. Data Schema, Atomic Writes & Authoritative Verification

- **Partitioned Keys**: `progress/{uid}/{course}`, `user-exams/{uid}/{course}`, `attempt-ref/{attemptId}`, `cert-owner/{uid}/{course}`, `cert/{certificateId}`, `verify/{verificationId}`, `user-certs/{uid}`, `correction/{requestId}`, `cert-corrections/{cid}`, `migration/{sourceId}`, `audit/recent`.
- **One Account = One Certificate**: `cert-owner/{uid}/{course}` uses conditional creation `{ onlyIfNew: true }`. Concurrent issuance calls race cleanly on the lock, and `reconcileOwnerLock()` guarantees deterministic convergence preserving the original `certificateId`, `verificationId`, recipient name, score, and issuance timestamp even if a previous write crashed mid-flight.
- **Verification Authority Across Deployments**:
  - `VRF-SAMPLE-PREVIEW-01` strictly returns `{ state: 'sample', verified: false }`.
  - Blobs is the source of truth for credential existence and revocation status; unrecorded `?sig=` tokens fail with `404` `{ state: 'invalid', verified: false }`, and revoked credentials reject `?sig=` tokens with `{ state: 'revoked', verified: false }`.

---

## 4. Legacy Record Migration & Remaining Blockers

- **Migration Policy**: `importLegacySnapshot(snapshot, sourceId)` provides idempotent (`migration/{sourceId}`, `{ onlyIfNew: true }`), non-fabricating migration from complete v1 snapshots while ignoring sample or incomplete objects. Historical ephemeral `/tmp` container files cannot be scraped remotely and no fake credentials are generated.
- **Remaining Pre-Launch Items (External to Container)**:
  1. Owner post-deploy confirmation of `storagePersistenceMode: "netlify_blobs"` and cross-redeploy verification survival on live `https://learnbitofficial.netlify.app/`.
  2. Owner signed-in browser check of `/certificates`, live exam autosave, Ask Bitty, and `/learn` reader drawers (`NOT RUN` in container due to absence of student credentials).

---

## 5. Exam, Auth, Security & Verification Results

- **Exam Rules Preserved**: 50 randomized questions (208-question bank), 60-minute timer, 100 marks (`80%` pass threshold: `78%` fails, `80%` passes), 30m cooldown, 3 attempts per rolling 24h window, Step-1 pre-exam name confirmation consuming zero attempts, Ask Bitty lock during active attempts, and 1200ms debounced autosave batching.
- **Firebase & Env Audit**: `quadratic-expanse-z3zd3` and Firestore database `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006` preserved intact; `FIREBASE_SERVICE_ACCOUNT_JSON` and `VITE_FIREBASE_APP_CHECK_SITE_KEY` remain unnecessary; zero secrets or Blobs credentials leaked to client bundles or unauthenticated responses; exam answer keys (`correctOptionIndex`, `explanation`) and internal `uid`/`email`/`integritySeal` remain stripped from client/public payloads.
- **Verified Commands**:
  - `npm ci --dry-run`: **PASS** (exit `0`)
  - `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm test`: **PASS** (**156 / 156** tests passing, `0` failures)
  - `npm run build` (`vite build` + `verify-production-build.mjs`): **PASS** (`192` precache entries, `dist/owner-review` absent)
  - `npx esbuild netlify/functions/tutor.ts --bundle --platform=node --format=esm --target=node24`: **PASS**
  - Local Browser QA (`playwright-cli` on `http://localhost:3000`): **PASS** for `/verify/VRF-SAMPLE-PREVIEW-01`, `/verify/VRF-UNKNOWNTEST`, unauthenticated `/certificates` redirect, and `/api/tutor/health`.
  - Live Netlify Blobs & Authenticated Student Browser E2E (`https://learnbitofficial.netlify.app/`): **NOT RUN** (to be confirmed by owner immediately after deploying to Netlify).
