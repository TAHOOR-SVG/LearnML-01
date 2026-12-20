# LearnML Phase 06 Implementation Report: Firebase Authentication, Personalised Student Dashboard, Cloud Synchronisation and Learning Progress

## Executive Summary
Phase 06 introduces a production-ready student account system, authenticated cloud persistence via Firebase Firestore, a personalised student dashboard with real-time streak and XP metrics, an interactive contribution calendar, 10 illustrated achievement badges, rule-based learning recommendations, and an idempotent guest-to-account progress migration mechanism.

---

## 1. Firebase Project ID and Database ID Used
- **Firebase Project ID**: `quadratic-expanse-z3zd3`
- **Firestore Database ID**: `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`
- **Firebase Web App ID**: `1:223106301003:web:f41c0da13fcc3617cfe1ce`
- **Config Storage**: `firebase-applet-config.json` with fallback support for client environment variables (`VITE_FIREBASE_*`).

---

## 2. Authentication Providers Implemented
1. **Google Sign-In Popup** (`GoogleAuthProvider` via `signInWithPopup`).
2. **Email and Password Registration** (`createUserWithEmailAndPassword`).
3. **Email and Password Login** (`signInWithEmailAndPassword`).
4. **Password Reset** (`sendPasswordResetEmail`).
5. **Guest Exploration Mode**: Instant client-side exploration with local browser persistence and zero login barriers.
6. **Account Deletion**: Full teardown of student profile records, Firestore subcollections, and auth session.

---

## 3. Authentication Providers Status
- **Google Sign-In**: Automatically enabled and pre-configured via the AI Studio Firebase provisioning pipeline.
- **Email & Password**: Implemented with full client-side form validation; can be toggled in the Firebase Console under **Authentication > Sign-in method**.

---

## 4. Firestore Collections Architecture
Organized under the strict user root `users/{uid}`:
- `users/{uid}`: Core profile document (`displayName`, `email`, `institution`, `course`, `yearOfStudy`, `learningObjective`, `experienceLevel`, `dailyLearningGoal`, `timezone`, `createdAt`, `updatedAt`).
- `users/{uid}/lessonProgress/{lessonId}`: Individual lesson completion timestamps and evaluation scores.
- `users/{uid}/quizAttempts/{attemptId}`: Quiz scores, total questions, and timestamps.
- `users/{uid}/bookmarks/{bookmarkId}`: Saved lessons, formulas, and glossary entries.
- `users/{uid}/notes/{noteId}`: Student Markdown notes with per-lesson associations.
- `users/{uid}/projects/{projectId}`: Saved ML Studio model metadata, Python scripts, and notebooks.
- `users/{uid}/achievements/{badgeId}`: Milestone badge unlock records.
- `users/{uid}/dailyActivity/{dateId}`: Daily streak and active learning contribution days.

---

## 5. Security Rules Implementation and Deployment Status
- **Rules File**: `firestore.rules` adhering to the **Eight Pillars of Hardened Rules**.
- **Deployment Status**: Deployed via `DeployRules` RPC action to `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`.
- **Enforcement**: Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`), strict owner isolation (`request.auth.uid == userId`), ID poisoning protection (`isValidId()`), and no blanket listing.

---

## 6. Guest Migration Behaviour
- When a learner creates an account or signs in after exploring as a guest, `MigrationModal` inspects local progress across lessons, quizzes, journey milestones, bookmarks, and notes.
- Presents 3 explicit choices:
  1. **Merge my progress**: Idempotently uploads local records to Firestore, ensuring no duplicates.
  2. **Keep it on this device**: Dismisses cloud sync prompt and preserves offline local storage.
  3. **Decide later**: Closes modal and leaves migration available for later trigger.

---

## 7. Cloud-Synchronised vs Local-Only Data
- **Synchronised to Cloud**:
  - Student profile and preferences.
  - Completed lesson IDs and timestamps.
  - Quiz attempt histories.
  - Study notes and bookmarks.
  - Project metadata and script titles.
  - Streak records and unlocked achievement badges.
- **Local-Only**:
  - In-browser Pyodide WebAssembly runtime cache and Python package wheels.
  - Heavy raw uploaded datasets (CSV, JSON, XLSX) in ML Studio to protect user privacy and avoid Firestore 1MB limits.
  - High-frequency canvas stroke paths and transient animation states.

---

## 8. Netlify Functions & Backend Architecture
- LearnML runs as a high-performance client-side Single Page Application (SPA).
- No permanent Express server is introduced, maintaining 100% compatibility with static Netlify hosting and Netlify redirects (`/* -> /index.html 200`).
- Privileged operations use Firebase client SDK authenticated by Firebase Auth ID tokens.

---

## 9. Required Environment Variables
For production deployment on Netlify or custom domains, configure:
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=quadratic-expanse-z3zd3.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=quadratic-expanse-z3zd3
VITE_FIREBASE_DATABASE_ID=ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006
VITE_FIREBASE_STORAGE_BUCKET=quadratic-expanse-z3zd3.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=223106301003
VITE_FIREBASE_APP_ID=1:223106301003:web:f41c0da13fcc3617cfe1ce
```

---

## 10. Automated Test Results
- **Total Test Suites**: 9 suites
- **Total Tests Passed**: 94 tests passed, 0 failures, 0 skipped.
- **Coverage**: Includes automated tests for XP rewards, 10 achievement badges, rule-based recommendations, data export integrity, idempotent lesson merging, splits, algorithms, and parsers.

---

## 11. Production Build Results
- Production build executed cleanly with Vite (`npm run build`).
- Output generated in `dist/`.
- TypeScript verification passed with 0 errors (`tsc --noEmit`).
