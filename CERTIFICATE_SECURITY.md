# Certificate & Examination Security Model

## 1. Zero Answer-Key Exposure

- `FORMAL_EXAM_QUESTION_BANK` (`208` questions) lives strictly under `src/server/exam/questions/` and is never imported by client components or bundled into `dist/`.
- Active exam payloads (`toActiveExamPayload`) contain only `questionId`, `topicId`, `difficulty`, `prompt`, and per-attempt permuted `options`. `correctOptionIndex`, `explanation`, and `reviewStatus` are stripped server-side.
- `vite build` output is verified clean (`grep` across `dist/` confirms zero answer keys or internal question markers).

---

## 2. Authentication, Eligibility & Exam Integrity

- **Authenticated Routes**: `/api/exam/*` and `/api/certificates/*` validate Firebase ID tokens via `verifyRequestPrincipal` and enforce `emailVerified === true` before exam start or certificate issuance.
- **Ask LearnML Lock**: Whenever `certStore.isExamActiveForUser(uid)` is true, AI tutor endpoints (`/api/tutor/chat`, `/explain`, `/hint`, `/code-review`, `/generate-practice`, `/interview`) reject calls with `HTTP 403` (`code: 'exam_active'`).
- **Server-Authoritative Timer & Grading**: Attempt deadlines (`expiresAt`) and scores (`>= 80%`) are computed on the server. Overdue attempts auto-expire cleanly, failed attempts trigger a 24-hour server cooldown, and duplicate submissions are idempotent.
- **Tamper-Evident Local Seal**: File-persisted records include an HMAC-SHA256 integrity signature (`CERT_SIGNING_SECRET`, or ephemeral CSPRNG secret when unset in dev).

---

## 3. Firestore Rules & Lifecycle Audit

- `firestore.rules`:
  - `examAttempts` & `certificateReferences`: owner read-only (`write: false`).
  - `certificationPrograms`: public read-only (`write: false`).
  - `examConfigurations`, `protectedQuestionBanks`, `issuedCertificates`, `certificateAuditLogs`: `read: false, write: false` (server-only).
- Backend-only lifecycle helpers (`revokeCertificate`, `reissueCertificate`) preserve audit trails without introducing any Phase 09 Super Admin UI.
- Input validation (`validateCertificateDisplayName`) rejects angle brackets and control characters while supporting Unicode names cleanly.
