import type { StorageBackend } from './storage';
import {
  readGuidedJourney,
  readLearningProgress,
  readQuizResults,
  STORAGE_KEYS,
} from './storage';
import {
  ACADEMY_STORAGE_KEYS,
  readAcademyProgress,
  readBookmarks,
  readRevisionSchedule,
  readStudyNotes,
} from '../learning/services/curriculumStorage';

export const LEGACY_LOCAL_USER_KEY = 'learnml_guest_user_v1';
export const MIGRATION_DECISIONS_KEY = 'learnml_migration_state_v2';
export const MIGRATION_SESSION_DISMISSED_KEY = 'learnml_migration_session_dismissed_v1';

export type MigrationDecisionKind = 'merged' | 'keep_local';

export interface MigrationDecisionRecord {
  uid: string;
  decision: MigrationDecisionKind;
  hash: string;
  itemCount: number;
  decidedAt: string;
}

export interface LocalProgressSnapshot {
  completedLegacyLessons: string[];
  completedAcademyLessons: string[];
  completedExercises: string[];
  quizAttemptsCount: number;
  guidedStepIds: string[];
  notesCount: number;
  bookmarksCount: number;
  revisionCount: number;
  hasLegacyGuestMarker: boolean;
  totalItems: number;
  hash: string;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function getDefaultLocalStorage(): StorageBackend | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function getDefaultSessionStorage(): StorageBackend | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function inspectLocalProgress(
  backend: StorageBackend | null = getDefaultLocalStorage(),
): LocalProgressSnapshot {
  const lp = readLearningProgress(backend);
  const qr = readQuizResults(backend);
  const gj = readGuidedJourney(backend);
  const ac = readAcademyProgress(backend);
  const notes = readStudyNotes(backend);
  const bookmarks = readBookmarks(backend);
  const revision = readRevisionSchedule(backend);

  let hasLegacyGuestMarker = false;
  if (backend) {
    try {
      hasLegacyGuestMarker = Boolean(backend.getItem(LEGACY_LOCAL_USER_KEY));
    } catch {
      hasLegacyGuestMarker = false;
    }
  }

  const completedLegacyLessons = [...new Set(lp.completedLessonIds)].sort();
  const completedAcademyLessons = [...new Set(ac.completedLessonKeys)].sort();
  const completedExercises = [...new Set(ac.completedExerciseIds)].sort();
  const guidedStepIds = [...new Set(gj.completedStepIds)].sort();
  const quizKeys = qr
    .map((q) => `${q.completedAtIso || q.id}:${q.correctCount}/${q.totalQuestions}`)
    .sort();
  const noteKeys = notes.map((n) => `${n.id}:${n.updatedAtIso}`).sort();
  const bookmarkKeys = bookmarks.map((b) => b.id).sort();
  const revisionKeys = revision.map((r) => `${r.questionId}:${r.mistakeCount}`).sort();

  const totalItems =
    completedLegacyLessons.length +
    completedAcademyLessons.length +
    completedExercises.length +
    qr.length +
    guidedStepIds.length +
    notes.length +
    bookmarks.length +
    revision.length;

  const canonical = JSON.stringify({
    completedLegacyLessons,
    completedAcademyLessons,
    completedExercises,
    guidedStepIds,
    quizKeys,
    noteKeys,
    bookmarkKeys,
    revisionKeys,
  });

  return {
    completedLegacyLessons,
    completedAcademyLessons,
    completedExercises,
    quizAttemptsCount: qr.length,
    guidedStepIds,
    notesCount: notes.length,
    bookmarksCount: bookmarks.length,
    revisionCount: revision.length,
    hasLegacyGuestMarker,
    totalItems,
    hash: fnv1aHex(canonical),
  };
}

function readAllDecisions(
  backend: StorageBackend | null = getDefaultLocalStorage(),
): Record<string, MigrationDecisionRecord> {
  if (!backend) return {};
  try {
    const raw = backend.getItem(MIGRATION_DECISIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, MigrationDecisionRecord>;
  } catch {
    return {};
  }
}

export function readMigrationDecision(
  uid: string,
  backend: StorageBackend | null = getDefaultLocalStorage(),
): MigrationDecisionRecord | null {
  if (!uid) return null;
  const all = readAllDecisions(backend);
  const rec = all[uid];
  if (!rec || (rec.decision !== 'merged' && rec.decision !== 'keep_local')) return null;
  return rec;
}

export function writeMigrationDecision(
  uid: string,
  decision: MigrationDecisionKind,
  snapshot: Pick<LocalProgressSnapshot, 'hash' | 'totalItems'>,
  backend: StorageBackend | null = getDefaultLocalStorage(),
): void {
  if (!backend || !uid) return;
  try {
    const all = readAllDecisions(backend);
    all[uid] = {
      uid,
      decision,
      hash: snapshot.hash,
      itemCount: snapshot.totalItems,
      decidedAt: new Date().toISOString(),
    };
    backend.setItem(MIGRATION_DECISIONS_KEY, JSON.stringify(all));
    // Legacy guest marker has now been evaluated for this account
    backend.removeItem(LEGACY_LOCAL_USER_KEY);
  } catch {
    // Ignore storage write failure
  }
}

export function isMigrationDismissedForSession(
  uid: string,
  sessionBackend: StorageBackend | null = getDefaultSessionStorage(),
): boolean {
  if (!sessionBackend || !uid) return false;
  try {
    const raw = sessionBackend.getItem(MIGRATION_SESSION_DISMISSED_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, boolean>;
    return Boolean(map && map[uid]);
  } catch {
    return false;
  }
}

export function markMigrationDismissedForSession(
  uid: string,
  sessionBackend: StorageBackend | null = getDefaultSessionStorage(),
): void {
  if (!sessionBackend || !uid) return;
  try {
    const raw = sessionBackend.getItem(MIGRATION_SESSION_DISMISSED_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    map[uid] = true;
    sessionBackend.setItem(MIGRATION_SESSION_DISMISSED_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failure
  }
}

export function clearMigrationDismissalsForSession(
  sessionBackend: StorageBackend | null = getDefaultSessionStorage(),
): void {
  if (!sessionBackend) return;
  try {
    sessionBackend.removeItem(MIGRATION_SESSION_DISMISSED_KEY);
  } catch {
    // Ignore
  }
}

export function shouldPromptMigrationForUser(params: {
  uid: string;
  localBackend?: StorageBackend | null;
  sessionBackend?: StorageBackend | null;
}): { shouldPrompt: boolean; snapshot: LocalProgressSnapshot } {
  const localBackend =
    params.localBackend === undefined ? getDefaultLocalStorage() : params.localBackend;
  const sessionBackend =
    params.sessionBackend === undefined ? getDefaultSessionStorage() : params.sessionBackend;

  const snapshot = inspectLocalProgress(localBackend);

  // If no real progress exists at all (even if a leftover legacy key existed, clean it silently when 0 items)
  if (snapshot.totalItems === 0 && !snapshot.hasLegacyGuestMarker) {
    return { shouldPrompt: false, snapshot };
  }

  if (snapshot.totalItems === 0 && snapshot.hasLegacyGuestMarker) {
    if (localBackend) {
      try {
        localBackend.removeItem(LEGACY_LOCAL_USER_KEY);
      } catch {
        // Ignore
      }
    }
    return { shouldPrompt: false, snapshot };
  }

  // User clicked "Decide later" in this browser session
  if (isMigrationDismissedForSession(params.uid, sessionBackend)) {
    return { shouldPrompt: false, snapshot };
  }

  const previous = readMigrationDecision(params.uid, localBackend);
  if (previous) {
    // Identical dataset already handled -> NEVER show again across refreshes, tabs, or re-logins
    if (previous.hash === snapshot.hash) {
      return { shouldPrompt: false, snapshot };
    }
    // User explicitly chose "Keep it on this device" -> only re-ask if genuinely new items were accumulated
    if (previous.decision === 'keep_local' && snapshot.totalItems <= previous.itemCount) {
      return { shouldPrompt: false, snapshot };
    }
  }

  return { shouldPrompt: true, snapshot };
}

export const ALL_USER_LOCAL_STORAGE_KEYS: readonly string[] = [
  LEGACY_LOCAL_USER_KEY,
  MIGRATION_DECISIONS_KEY,
  STORAGE_KEYS.learningProgress,
  STORAGE_KEYS.quizResults,
  STORAGE_KEYS.playgroundDraft,
  STORAGE_KEYS.guidedJourney,
  STORAGE_KEYS.legacyVisits,
  STORAGE_KEYS.walkthroughs,
  STORAGE_KEYS.smsSaveOptIn,
  STORAGE_KEYS.recentMovies,
  STORAGE_KEYS.trainDataset,
  STORAGE_KEYS.studentName,
  ACADEMY_STORAGE_KEYS.progress,
  ACADEMY_STORAGE_KEYS.onboarding,
  ACADEMY_STORAGE_KEYS.bookmarks,
  ACADEMY_STORAGE_KEYS.notes,
  ACADEMY_STORAGE_KEYS.revision,
  'learnml_profile_meta_v1',
  'learnml_pref_language',
  'learnml_pref_goal',
  'learnml_reduced_motion',
  'learnml_text_size',
  'learnml_ask_conversations_v1',
  'learnml_ask_preferences_v1',
];
