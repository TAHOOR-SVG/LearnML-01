# Learnbit Release QA Matrix

## Environment Separation

Checks are explicitly separated across **Local Build / Static Checks**, **Local Unit & Integration Tests (Memory/File BlobBackend + Express Bridge)**, **Local Browser (`http://localhost:3000`)**, **Container Constraints**, and **Live Netlify Production (`https://learnbitofficial.netlify.app/`)**.

| Area / Check | Environment | Result | Evidence / Notes |
|---|---|---|---|
| Lockfile / Clean Install (`npm ci --dry-run`) | Local | **PASS** | Synced `package-lock.json` with `@netlify/blobs@11.1.15`; exits `0` |
| TypeScript (`npm run lint` / `tsc --noEmit`) | Local | **PASS** | `0` compiler errors on final revision |
| Production build (`npm run build` / Vite + `verify-production-build.mjs`) | Local | **PASS** | `dist/` generated cleanly; `dist/owner-review` absent |
| Netlify Functions v2 esbuild check (`npx esbuild netlify/functions/tutor.ts ...`) | Local | **PASS** | Bundles cleanly (`esm`, `node24`) with `@netlify/blobs` & `firebase-applet-config.json` |
| Full automated suite (`npm test`) | Local | **PASS** | **156 / 156** tests passing (`0` failures), including 7 new Netlify Blobs persistence/concurrency/fail-closed tests |
| Production npm audit (`npm audit --omit=dev`) | Local | **PASS (with 1 upstream caveat)** | `react-router-dom@7.18.8` & `vite@7.3.8` patched; `1` remaining upstream `xlsx` advisory (`fixAvailable: false`) |
| Python curriculum snippets (`23` examples, Python `3.11.2`) | Local / Container | **PARTIAL (`13/13` stdlib PASS; `10` BLOCKED)** | `23/23` `ast.parse` valid; `13/13` stdlib exact `expectedOutput`; `10` need uninstalled third-party ML libs |
| Exam bank verification (`208` questions) | Local / Container | **PASS (`24/24` math + `5/5` stdlib PASS; `2` BLOCKED)** | `208` unique IDs, `52/52/52/52` balanced distribution; `2` `numpy` snippets `BLOCKED` by container |
| Public `/verify/VRF-SAMPLE-PREVIEW-01`, `/verify/VRF-UNKNOWNTEST`, unauth `/certificates` redirect & `/api/tutor/health` | Local Browser (`playwright-cli`) + `curl` | **PASS** | `0` JS errors (`console` clean); sample preview renders watermarked preview; unknown returns 404; unauth redirects cleanly to `/login` |
| Authenticated browser QA (Signed-in `/certificates`, live exam autosave, Ask Bitty, `/learn` drawers) | Live Netlify / Local | **NOT RUN (auth credentials absent in container)** | Backend auth retry, exam autosave batching, cooldown/80% grading, and locking verified via automated tests; interactive signed-in session requires owner check post-deploy |
| Live remote Netlify Blobs storage & redeploy survival (`learnbit-cert-production`) | `https://learnbitofficial.netlify.app/` | **NOT RUN** | Live Netlify site & Blobs runtime are external to this container; unit tests verified `NetlifyBlobsBackend` strong-consistency `getStore` contract, `503` fail-closed behavior, concurrency, and restart survival locally |

## Summary of New Tests Added (`src/services/netlifyBlobsPersistence.test.ts`)

1. `resolveBlobStoreName` environment isolation (`production` vs `deploy-preview` vs `branch-deploy` vs `dev`).
2. Fail-closed production check: refuses `/tmp`, local file backend, and memory fallback; returns HTTP `503` (`state: 'unavailable'`) when Netlify Blobs is unavailable.
3. `NetlifyBlobsBackend` contract check: always initializes site-wide `getStore({ name, consistency: 'strong' })` (never `getDeployStore()`) and wraps upstream failures into `StorageUnavailableError` (`503`).
4. Cross-instance restart persistence, `78%` fail vs `80%` pass (`39/50` vs `40/50`), `30m` cooldown, batched autosave + `finalUpdates` on submit, authoritative registry existence check (unrecorded `+ ?sig=` rejected `404`), and revocation survival over valid `?sig=`.
5. 10x concurrent issuance race (strictly `1` certificate ID issued, `9` idempotent `alreadyIssued: true`) + mid-flight crash recovery (`cert-owner` lock self-healing).
6. Safe, idempotent `importLegacySnapshot` without fabricating missing/sample credentials.
7. Netlify Functions v2 `createWebRequestBridge` handling `/api/tutor/health` (`storagePersistenceMode: 'netlify_blobs'`), `/api/verify/VRF-SAMPLE-PREVIEW-01`, and unknown IDs.
