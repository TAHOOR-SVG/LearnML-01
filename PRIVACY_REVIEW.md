# LearnML — Privacy & Legal Review

> **Status:** Draft for project owner review before public production launch. This document accurately describes actual data handling in the codebase and does not claim formal legal certification or regulatory compliance audits.

## Verified Data Flows

1. **Firebase Authentication**
   - Collects display name, email address, unique user ID (`uid`), and optional profile photo URL via email/password or Google Sign-In.
   - Used solely for student authentication, session management, email verification, and password recovery.

2. **Cloud Firestore (Owner-Isolated)**
   - Private collections under `users/{uid}` are protected by Firestore security rules (`isSignedIn()` and `isOwner(userId)`).
   - Stores profile metadata, synced learning progress, bookmarks, notes, quiz results, saved ML Studio records, and optional opted-in Ask LearnML chat history.
   - `users/{uid}/aiUsage/{dateId}` is read-only for the owning user and writable only by trusted backend logic.

3. **Browser-Local Storage & Execution**
   - Interactive visualisations, ML Studio training, uploaded CSV/Excel parsing, and Pyodide Python execution run directly inside the learner's browser.
   - Uploaded dataset rows are never sent to the Ask LearnML AI endpoint.

4. **Ask LearnML AI Tutor (Google Gemini Server Proxy)**
   - Every AI endpoint (except `/api/tutor/health`) requires a verified Firebase ID token (`Authorization: Bearer <token>`).
   - Server credentials are read exclusively from `process.env.GEMINI_API_KEYS` (never exposed to browser bundles or prefixed with `VITE_`).
   - Prompts and minimal sanitized page context are forwarded to Google Gemini with `store: false`. Code snippets require explicit learner preview and approval.

5. **Draft Legal Pages Added**
   - `/privacy` (`src/pages/PrivacyPolicyPage.tsx`)
   - `/terms` (`src/pages/TermsPage.tsx`)
   - Both pages are linked from the footer and Signup consent checkbox.

## Owner Review Checklist Before Public Launch
- Review contact channel details in `/privacy` and `/terms` (currently links to the public GitHub repository).
- Confirm whether a formal support email address should be added.
- Confirm retention expectations for deleted accounts across Firestore subcollections.
