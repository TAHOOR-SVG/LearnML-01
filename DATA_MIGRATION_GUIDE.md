# Guest-to-Account Data Migration Guide

## 1. Context & Rationale
Many students begin exploring LearnML as guests. When they register or sign in, their existing work must be seamlessly merged into their cloud account without data loss or duplicate records.

## 2. Detection & User Choice
The `MigrationModal` triggers automatically upon initial sign-in if local records are found:
- Displays exact counts of local completed lessons, quiz scores, milestones, notes, and bookmarks.
- Offers three clear actions:
  1. **Merge my progress**: Transmits local records to Cloud Firestore.
  2. **Keep it on this device**: Retains offline status on the local machine.
  3. **Decide later**: Dismisses the prompt without discarding data.

## 3. Idempotent Merge Implementation
- Completed lessons: `Set<string>` union prevents duplicate key insertions.
- Quiz attempts: Deduplicated by attempt timestamp and quiz ID.
- Notes & Bookmarks: Appended with unique client IDs.
- Prevents re-triggering migration if the account already holds the synced records.
