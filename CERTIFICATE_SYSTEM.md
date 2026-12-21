# LearnML Certification System Architecture

**Template Version:** `v2.0.0`  
**Certificate Creator & Developer Signatory:** `Mulla Tahoor Irfan`  
**Public Verification Base URL:** `https://ml-learn.netlify.app/verify/<verificationId>`

---

## 1. Flexible Path Lifecycle

1. **Path A (Guided Learning) & Path B (Direct Assessment Route)**:
   - Both **Path A** (learn through curriculum modules, visualisers, ML Studio, and Python Playground first) and **Path B** (take the Final Assessment directly at any progress level, including `0%`) are supported equally.
   - Lesson completion, hands-on labs, and email verification are **optional** for certification eligibility. Only authentication (`uid`) and passing the proctored-pledge Final Assessment (`marksEarned * 100 >= totalMarks * 80`) are required.
   - Passing an exam **never** marks unfinished lessons as complete.
2. **Server-Side Eligibility & Quotas (`GET /api/exam/eligibility`)**:
   - Enforces single valid active attempt resumption, **30-minute** post-fail cooldown (`RETEST_COOLDOWN_MINUTES = 30`), and a maximum of **3 attempts per rolling 24-hour window** (`MAX_ATTEMPTS_PER_24H = 3`, returning `reasonCode: 'rate_limited_24h'` when exhausted).
3. **Final Examination (`POST /api/exam/start`, `POST /api/exam/save-answer`, `POST /api/exam/submit`)**:
   - Server draws a deterministic 50-question stratified sample (`EXAM_TOPIC_QUOTAS`) with shuffled option order and locks `/api/tutor/*` (`HTTP 403`, `code: 'exam_active'`) while active.
   - Grades strictly on the server with integer precision (`marksEarned * 100 >= totalMarks * 80`). Answer keys never leave the server.
4. **Post-Pass Name Confirmation & Claim (`POST /api/certificates/issue`)**:
   - Passing learners review/confirm their display name (`Confirm your certificate name`) before claiming (`Confirm and Claim Certificate`), generating an immutable HMAC-sealed record (`LML-...` and `VRF-...`) stored in the backend `CertificationStore` (`file` mode locally / `/tmp/learnml-cert-store.json` in warm serverless containers, falling back to `memory`).
   - Note: Without privileged backend database credentials (`FIREBASE_SERVICE_ACCOUNT_JSON` / IAM), serverless function cold starts reset server-side exam attempts and central verification records, while student-owned course progress and profile state remain durably persisted in Firestore via client SDK + strict `firestore.rules`.
5. **Minimalist Editorial PDF, PNG & Public Verification**:
   - Editorial palette (`#FCFCF9` surface, `#EDF7F2` card wash, `#DCE7E2` hairline frames, `#14213D` navy, `#086B5B` emerald), shared vector calligraphy signature strokes (`src/shared/signatureStrokes.ts`), high-ECC QR (`errorCorrectionLevel: 'H'`, `margin: 4`), and quiet neutral sample pill (`isSample: true`) with zero gold borders, corner brackets, wax seals, or red diagonal bars.
   - `/verify/:verificationId` supports exact-ID verification (`Credential Verified` animated emerald check, `Revoked`, `Superseded`, `Record Not Found` `404`), never exposing UID, email, or a public directory.
