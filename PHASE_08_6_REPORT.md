# Phase 08.6 Report — Final Examination, Verified Certification & Certificate Generation

## 1. Summary

Phase 08.6 introduces a server-verified certification workflow for independent LearnML learners:

`Course Completion → Server Eligibility Verification → Final Examination (50 Qs / 60 min / 80% Pass) → Server-Side Grading → Personalised Vector PDF & PNG Certificate → Public QR Verification (/verify/:verificationId)`

Phase 09 (Super Admin dashboard) remains **ON HOLD**. No institution, mentor, teacher, or batch management features exist.

---

## 2. Implemented Capabilities

- **Program & Blueprint (`src/server/exam/programs.ts`)**:
  - Dynamically derives required lesson keys from live `CURRICULUM_MODULES_META` so curriculum additions stay aligned without drifting IDs.
  - Enforces verified Firebase email, 100% curriculum lessons completed, all 4 mandatory interactive activities (`studio_trained_model`, `visualiser_experiment`, `python_executed_cell`, `mathematics_lab_module`), and confirmed legal certificate display name.
- **Server-Only Question Bank (`src/server/exam/questions/`)**:
  - **208** original multiple-choice questions stored strictly on the server across 11 topics and 3 difficulties (Beginner, Intermediate, Advanced).
  - Never exposed in `public/`, `dist/`, source maps, client-readable Firestore rules, or browser storage.
  - Marked honestly as `reviewStatus: 'draft_automated_check'` pending human SME editorial sign-off before large-scale rollout.
- **Server Exam Engine & Persistence (`src/server/exam/examEngine.ts`, `src/server/certStore.ts`, `src/server/certRouter.ts`)**:
  - Seeded stratified selection of 50 unique questions (20 Beginner / 20 Intermediate / 10 Advanced across exact 11-topic quotas) with per-attempt option-order permutation.
  - Server-authoritative 60-minute timer, active-exam Ask LearnML blocking (`HTTP 403 code: 'exam_active'`), server-only grading (`>= 80%` pass), automatic expiry grading, 24-hour failed-attempt cooldown, idempotent duplicate submission handling, and HMAC-SHA256 integrity sealing on file-backed persistence.
- **Vector PDF Generator (`src/server/exam/certificatePdf.ts`)**:
  - Generates A4 landscape (`297 × 210 mm`) vector PDFs via `jsPDF` with double-line gold/forest borders, LearnML open-book vector emblem, embossed vector seal, auto-scaling recipient typography, `Mulla Tahoor Irfan` (`Creator & Developer, LearnML`) signatory block, and embedded high-error-correction (`H`) QR code linking directly to `https://ml-learn.netlify.app/verify/:verificationId`.
  - Delivered sample verification artifact: `/sample-certificate-demo.pdf` (recipient `Mulla Tahoor Irfan`, score `94%`, watermarked `SAMPLE`, non-production record).
- **Authenticated Student Flows & Public Verification (`src/pages/certificates/`)**:
  - `/certificates` — Eligibility checklist, display name confirmation, past attempts & cooldown status, start/resume final exam.
  - `/certificates/final-exam/:courseId` — Honour pledge gate, distraction-free exam workspace (bottom nav/navbar/footer/AI tutor hidden), desktop question navigator + mobile sticky footer + `BottomSheet` palette, offline retry queue, auto-submit on timer expiry.
  - `/certificates/results/:attemptId` — Server-computed percentage, topic mastery breakdown, cooldown info or certificate issuance CTA.
  - `/certificates/my-certificates` — Certificate gallery, crisp preview, PDF/PNG (`1754×1240`) download, Web Share / LinkedIn details copy, score privacy toggle, name correction request.
  - `/verify` and `/verify/:verificationId` — Public exact-ID verification (`noindex, nofollow, noarchive`), rate-limited (`30 req/min/IP`), returns minimal privacy-preserving verification fields.

---

## 3. Verification Performed

- **Automated Tests (`npm test`)**: Full Node test suite including `src/services/phase086.test.ts` (all tests passing).
- **Build & Bundle Leakage Check**: `npm run build` compiled cleanly; `grep` across `dist/` confirmed zero server-only exam bank keys (`correctOptionIndex`, `reviewStatus`, `FORMAL_EXAM_QUESTION_BANK`) present in frontend bundles.
- **Sample PDF & QR Verification**: `/sample-certificate-demo.pdf` generated, rendered to PNG via Ghostscript, visually inspected, and programmatically decoded via `jsqr` + `pngjs` asserting exact match `https://ml-learn.netlify.app/verify/VRF-SAMPLE2026DEMO`.
- **Headless Chromium Verification**: Checked `/verify`, `/verify/VRF-NONEXISTENT1` (desktop `1440×900` & mobile `390×844`), and `/certificates` unauthenticated redirect to `/login` with zero JS errors and zero horizontal overflow.

---

## 4. Honest Operational Caveats

1. **Netlify Stateless Storage**: Serverless function instances do not share a persistent writable filesystem (`certStore` falls back to memory in Netlify serverless runtimes unless `CERT_DATA_DIR` points to mounted storage or a persistent server-side database such as Firestore Admin / Cloud SQL is connected).
2. **Question Bank Review State**: All 208 questions passed automated structural/uniqueness/balance checks (`draft_automated_check`) and should receive human subject-matter review prior to high-stakes production launch.
3. **Unproctored Assessment**: The final examination is an unproctored online assessment governed by the LearnML student honour pledge and disclosed accordingly on certificates and verification pages.
4. **Physical Mobile Camera Scan**: Programmatic QR decoding via `jsqr` verified the rendered PDF image; testing on physical iOS/Android camera apps against a live HTTPS deployment is recommended before launch.
