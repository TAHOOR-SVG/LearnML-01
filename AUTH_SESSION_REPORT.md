# Authentication, Session & Data Migration Report

**Primary Files:**
- `src/services/firebase.ts`
- `src/services/AuthContext.tsx`
- `src/services/anonMarker.ts`
- `src/services/migrationManager.ts`
- `src/services/sessionCleanup.ts`
- `src/services/cloudProgressSync.ts`
- `src/components/MigrationModal.tsx`
- `src/components/DeleteAccountModal.tsx`
- `src/pages/LoginPage.tsx`, `src/pages/SettingsPage.tsx`, `src/pages/ProfilePage.tsx`

---

## 1. Session Persistence & Shared-Device Toggle
- Default authentication persistence uses Firebase `browserLocalPersistence` (`learnml_auth_persistence_mode_v1 = 'local'`) so learners stay signed in cleanly across page reloads and browser restarts.
- `/login` provides an explicit checkbox: **"This is a shared device (sign out when tab closes)"**, switching Firebase Auth to `browserSessionPersistence`.

## 2. Migration Prompt Suppression (`"Save Your Existing Progress?"`)
- `inspectLocalProgress()` hashes the actual local dataset (`completedLessonIds`, academy keys, exercises, quiz attempts via `completedAtIso`/`id`, guided journey steps, notes, bookmarks, revision queue).
- Empty devices with leftover legacy markers clean silently without prompting.
- Handling a migration prompt records `{ uid, decision: 'merged' | 'keep_local', hash, itemCount, decidedAt }` in `learnml_migration_state_v2`. Choosing **"Decide later"** sets a per-session marker in `sessionStorage`.
- Subsequent sign-ins, refreshes, or route navigations for the same dataset hash **never** re-open the modal (unit-tested across 20 consecutive evaluations), only prompting again if genuinely new offline items accumulate after `keep_local`.

## 3. Password Management, Session Clearing & Account Deletion
- **Password Update / Add Password (`SettingsPage.tsx`)**: Email/password accounts update passwords after current-password reauthentication (`EmailAuthProvider.credential` + `reauthenticateWithCredential` + `updatePassword`), which also advances Firebase Auth `validSince` globally across devices. Google-only accounts can link an email/password credential cleanly (`linkWithCredential`).
- **Sign Out & Clear Session (`POST /api/auth/revoke-sessions`)**: Records immediate active-process token revocation (`markUidTokensRevokedLocally`), signs out of the current browser, and clears local session storage caches (`mode: 'local_and_process'`). API clients automatically sign out when receiving `401` with `code: 'token_revoked'`.
- **Full Archive Export & Account Deletion (`DeleteAccountModal.tsx`)**: Students can download a complete JSON archive of local progress, notes, bookmarks, quiz history, profile metadata, and earned certificates. Account deletion requires typed confirmation plus active credential reauthentication (password or Google popup), purges owner-scoped Firestore subcollections (`purgeOwnerFirestoreRecords`), calls `POST /api/auth/delete-user-data`, deletes the Firebase Auth user (`deleteUser`), and runs `clearAllLocalStudentData()` without any native `window.confirm` dialogs.
