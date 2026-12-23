# Learnbit Firebase Release & Security Verification Guide

**Firebase Project:** `quadratic-expanse-z3zd3`  
**Named Firestore Database:** `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`  
**Status Note:** No Firestore rules or indexes were deployed during Phase 03 preparation (per release safety boundary).

---

## 1. Repository Configuration
- `firebase.json` explicitly configures:
  ```json
  "firestore": {
    "database": "ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006",
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  }
  ```
- `src/services/firebase.ts` passes `firebaseConfig.firestoreDatabaseId` explicitly to `getFirestore(app, databaseId)`.
- `firestore.indexes.json` defines all 10 composite indexes for `adminAuditEvents`, `adminActivityEvents`, `adminUserSummaries`, `supportTickets`, `studentNotifications`, `globalAnnouncements`, and `accountRestrictions`.

## 2. Static Rules Verification
- `npx eslint firestore.rules` completed with exit code `0` and zero warnings/errors.
- Default-deny root rule remains enforced (`allow read, write: if false;`), and admin collections require strict authenticated/owner or server-verified controls.

## 3. Emulator Limitation in Build Container
- `/usr/local/bin/firebase` is installed, but OpenJDK (`java`) is absent (`/usr/lib/jvm` does not exist), preventing execution of `firebase emulators:exec` inside this container.
- Before deploying rules/indexes externally, run on a workstation/CI runner with Java >= 17 installed:
  ```bash
  firebase use quadratic-expanse-z3zd3
  firebase emulators:start --only auth,firestore
  ```

## 4. Controlled Deployment Commands (Run Externally Only When Approved)
```bash
firebase deploy --only firestore:rules --project quadratic-expanse-z3zd3
firebase deploy --only firestore:indexes --project quadratic-expanse-z3zd3
```
Verify post-deploy inside the Firebase Console under database `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006` that all indexes transition from `Building` to `Enabled`.
