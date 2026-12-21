import type { StorageBackend } from './storage';
import {
  inspectLocalProgress,
  markMigrationDismissedForSession,
  shouldPromptMigrationForUser,
  writeMigrationDecision,
  type LocalProgressSnapshot,
} from './anonMarker';
import { mergeLocalProgressToCloud } from './cloudProgressSync';

export type { LocalProgressSnapshot };

export function evaluateMigrationPrompt(params: {
  uid: string;
  localBackend?: StorageBackend | null;
  sessionBackend?: StorageBackend | null;
}): { shouldPrompt: boolean; snapshot: LocalProgressSnapshot } {
  return shouldPromptMigrationForUser(params);
}

export async function commitCloudMerge(
  uid: string,
  localBackend?: StorageBackend | null,
): Promise<{ syncedCount: number; snapshot: LocalProgressSnapshot }> {
  const snapshot = inspectLocalProgress(localBackend);
  const { syncedCount } = await mergeLocalProgressToCloud(uid, localBackend);
  writeMigrationDecision(uid, 'merged', snapshot, localBackend);
  return { syncedCount, snapshot };
}

export function commitKeepLocal(
  uid: string,
  localBackend?: StorageBackend | null,
): LocalProgressSnapshot {
  const snapshot = inspectLocalProgress(localBackend);
  writeMigrationDecision(uid, 'keep_local', snapshot, localBackend);
  return snapshot;
}

export function commitDecideLater(
  uid: string,
  sessionBackend?: StorageBackend | null,
): void {
  markMigrationDismissedForSession(uid, sessionBackend);
}
