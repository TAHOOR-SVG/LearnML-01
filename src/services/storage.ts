import type {
  LearningProgressState,
  PlaygroundPoint,
  QuizAttemptRecord,
  ThemeMode,
} from '../types';

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const STORAGE_KEYS = {
  theme: 'learnml_theme',
  learningProgress: 'learnml_learning_progress',
  quizResults: 'learnml_quiz_results',
  playgroundDraft: 'learnml_playground_draft',
} as const;

function getDefaultStorage(): StorageBackend | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function safeReadJson<T>(
  key: string,
  fallback: T,
  backend: StorageBackend | null = getDefaultStorage()
): T {
  if (!backend) {
    return fallback;
  }
  try {
    const raw = backend.getItem(key);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function safeWriteJson<T>(
  key: string,
  value: T,
  backend: StorageBackend | null = getDefaultStorage()
): boolean {
  if (!backend) {
    return false;
  }
  try {
    backend.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readThemePreference(
  backend: StorageBackend | null = getDefaultStorage()
): ThemeMode | null {
  if (!backend) {
    return null;
  }
  try {
    const value = backend.getItem(STORAGE_KEYS.theme);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function writeThemePreference(
  theme: ThemeMode,
  backend: StorageBackend | null = getDefaultStorage()
): boolean {
  if (!backend) {
    return false;
  }
  try {
    backend.setItem(STORAGE_KEYS.theme, theme);
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_PROGRESS: LearningProgressState = {
  completedLessonIds: [],
  lastVisitedLessonId: null,
  updatedAtIso: '',
};

export function readLearningProgress(
  backend: StorageBackend | null = getDefaultStorage()
): LearningProgressState {
  const data = safeReadJson<LearningProgressState>(
    STORAGE_KEYS.learningProgress,
    DEFAULT_PROGRESS,
    backend
  );
  if (!Array.isArray(data.completedLessonIds)) {
    return { ...DEFAULT_PROGRESS };
  }
  return {
    completedLessonIds: data.completedLessonIds.filter(
      (id): id is string => typeof id === 'string'
    ),
    lastVisitedLessonId:
      typeof data.lastVisitedLessonId === 'string'
        ? data.lastVisitedLessonId
        : null,
    updatedAtIso: typeof data.updatedAtIso === 'string' ? data.updatedAtIso : '',
  };
}

export function writeLearningProgress(
  progress: LearningProgressState,
  backend: StorageBackend | null = getDefaultStorage()
): boolean {
  return safeWriteJson(STORAGE_KEYS.learningProgress, progress, backend);
}

export function readQuizResults(
  backend: StorageBackend | null = getDefaultStorage()
): QuizAttemptRecord[] {
  const records = safeReadJson<QuizAttemptRecord[]>(
    STORAGE_KEYS.quizResults,
    [],
    backend
  );
  return Array.isArray(records) ? records : [];
}

export function saveQuizResult(
  record: QuizAttemptRecord,
  backend: StorageBackend | null = getDefaultStorage()
): QuizAttemptRecord[] {
  const existing = readQuizResults(backend);
  const updated = [record, ...existing].slice(0, 20);
  safeWriteJson(STORAGE_KEYS.quizResults, updated, backend);
  return updated;
}

export function clearQuizResults(
  backend: StorageBackend | null = getDefaultStorage()
): boolean {
  if (!backend) {
    return false;
  }
  try {
    backend.removeItem(STORAGE_KEYS.quizResults);
    return true;
  } catch {
    return false;
  }
}

export interface PlaygroundDraftState {
  points: PlaygroundPoint[];
  k: number;
}

export function readPlaygroundDraft(
  backend: StorageBackend | null = getDefaultStorage()
): PlaygroundDraftState | null {
  const draft = safeReadJson<PlaygroundDraftState | null>(
    STORAGE_KEYS.playgroundDraft,
    null,
    backend
  );
  if (!draft || !Array.isArray(draft.points) || typeof draft.k !== 'number') {
    return null;
  }
  return draft;
}

export function writePlaygroundDraft(
  draft: PlaygroundDraftState,
  backend: StorageBackend | null = getDefaultStorage()
): boolean {
  return safeWriteJson(STORAGE_KEYS.playgroundDraft, draft, backend);
}
