# Cloud Synchronisation Architecture

## 1. Dual-Tier Persistence Model
LearnML uses a high-performance hybrid storage model:
1. **Tier 1 (Instant Local Storage)**:
   - Changes are immediately committed to browser `localStorage` and `IndexedDB`.
   - Ensures sub-millisecond UI responsiveness and complete offline operation.
2. **Tier 2 (Debounced Cloud Firestore)**:
   - Authenticated sessions synchronize changes to Firestore under `users/{uid}/...`.
   - Writes are debounced to prevent unnecessary network overhead and respect Firestore daily quota boundaries.

## 2. Sync State Indicator
The student dashboard and header display clear, honest sync statuses:
- `Cloud Synced`: All changes verified and stored in Cloud Firestore.
- `syncing`: Active network write in progress.
- `offline`: Network disconnected; operations cached safely on device.
- `local`: Operating in guest student mode without cloud credentials.

## 3. Conflict Resolution
- Last-write-wins with server timestamp checks for profile settings.
- Set-union merge for completed lesson keys, bookmarks, and quiz attempt IDs to guarantee no learning records are lost across devices.
