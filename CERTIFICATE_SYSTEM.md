# Learnbit Certificate System

## Credential Standard (`v3.0.0`)

- **Title**: Certificate of Achievement
- **Official Disclaimer**: *"Issued by Learnbit to recognise demonstrated proficiency through its final assessment."*
- **Unproctored Notice**: *"Online unproctored examination completed under the Learnbit student honour pledge."*
- **Assessment Rules**: 50 randomized questions (from a 208-question bank), 60-minute timer, 100 marks, no negative marking, **80% pass threshold**, 30-minute cooldown, max 3 attempts per rolling 24-hour window.
- **One Certificate Policy**: One valid certificate per account per canonical `courseId`. Revoked accounts cannot re-attempt or re-issue.
- **Immutable Pre-Exam Name**: Display name is confirmed in Step 1 before starting the exam and snapshotted onto the attempt.

## Sample Preview Verification (`VRF-SAMPLE-PREVIEW-01`)

- The reserved ID `VRF-SAMPLE-PREVIEW-01` (case-insensitive) renders a dedicated, clearly watermarked **Sample Certificate Preview** card on `/verify/VRF-SAMPLE-PREVIEW-01`.
- Backend (`src/server/certStore.ts`) strictly returns `{ state: 'sample', verified: false }` before any registry lookup or HMAC signature check—it can **never** verify as a real credential.
- Any other unknown ID (`VRF-UNKNOWNTEST`, etc.) continues to return `{ state: 'invalid', verified: false }` (**Record Not Found**).

## Owner Review Preview Assets (Outside `dist/`)

Generated assets live in `owner-review/` (outside `dist/` so they are never bundled into production):
- `owner-review/Learnbit-Certificate-Preview.pdf`
- `owner-review/Learnbit-Certificate-Preview.png`
- `owner-review/Learnbit-Owner-Review.zip`

A **development-only** page (`/owner-review`, strictly guarded by `import.meta.env.DEV` in `src/App.tsx` and `NODE_ENV !== 'production'` in `server.ts`) provides download buttons locally without exposing assets in production builds.

## Permanent Certificate Storage Blocker (Starter Tier IAM Limitation)

- **Current server persistence on Netlify**: `ephemeral_tmp` (`/tmp/learnml-cert-store.json`) with optional HMAC-SHA256 signed verification tokens when `CERT_SIGNING_SECRET` is configured.
- **Why server-side Firestore persistence is blocked**: Starter Tier Google-hosted Firebase projects do **not** grant server-side Firestore IAM access to the runtime default account without a user-owned/upgraded Firebase project or service account credentials.
- **Deliberate security stance**: Learnbit does **not** weaken `firestore.rules`, does **not** make `FIREBASE_SERVICE_ACCOUNT_JSON` or `VITE_FIREBASE_APP_CHECK_SITE_KEY` mandatory, and continues to verify Firebase ID tokens without needing Firestore IAM.
- **Launch implication**: Until a persistent server-side database (e.g., upgraded/user-owned Firestore with service account or hosted SQL/KV store) is connected, server-issued certificate records on serverless functions remain ephemeral across cold containers (unless accompanied by a valid HMAC-signed `?sig=` verification link).
