# Learnbit Certificate & QR Regression Report

## 1. Verified Preservation Guarantees
- **Exam Passing Threshold**: 80% requirement and question randomization behavior untouched.
- **Certificate Visual Layout & Brand Assets**: Editorial A4 Landscape PDF (`src/server/exam/certificatePdf.ts`), vector signature, geometric seal, and Learnbit horizontal logo preserved intact.
- **Persistent Storage**: Site-wide `@netlify/blobs` `getStore()` with `consistency: 'strong'` and `onlyIfNew` / `onlyIfMatch` atomic writes preserved in `src/server/blobAdapter.ts` and `src/server/certStore.ts`.

## 2. Automated Matrix Results (`src/server/admin/adminPhase03.test.ts`)
Tested `generateCertificatePdfBuffer` + `buildVerificationUrl` + `QRCode.toBuffer` + `jsQR` round-trip decoding across 6 distinct fixtures:
1. Historical issued certificate (`VER-HIST-001`)
2. Newly issued certificate (`VER-NEW-002`)
3. Name-corrected reissued certificate (`VER-CORR-003`)
4. Manual admin reissued certificate (`VER-REIS-004`)
5. Long recipient name overflow check (`Venkatanarasimharajuvaripeta Subramanian Iyer`)
6. Public score hidden (`showScorePublicly: false`)

All 6 fixtures produced valid `%PDF-` binary buffers (>5 KB), valid filenames, exact `/verify/:verificationId` URLs, and 100% lossless QR decode matches.

### Browser PDF.js Rasterization & PNG QR Pixel Verification (`playwright-cli` + `renderCertificate.ts`)
- Generated genuine PDF binary outputs (`~238–239 KB`, `%PDF-` header & `%%EOF` trailer) via `generateCertificatePdfBuffer` for **standard**, **reissued + signedToken** (accents + `?sig=...`), and **sample preview** fixtures.
- Passed each PDF `Blob` through Learnbit's actual browser `renderCertificate()` (`pdfjs-dist` at `scale: 3` in headless Chromium), producing valid `image/png` exports (`2526×1786` px, `~276–297 KB`).
- Decoded QR codes directly from the exported PNG pixel `ImageData` inside Chromium via `jsqr` (`decodedQr` matched every expected `/verify/:verificationId` URL including `?sig=` parameters), and visually inspected the rendered PNG screenshot.

## 3. API Path Consistency Check
- Verified `/api/certificates/corrections` is used consistently across `src/server/apiApp.ts`, `src/server/certRouter.ts`, and `src/services/certificationApi.ts`.
- Verified `netlify/functions/tutor.ts` lists `application/pdf`, `application/octet-stream`, and `image/*` in `serverless-http` `binary` config so certificate PDF downloads stream uncorrupted binary payloads.
