import type {
  GuidedStepId,
  GuidedStepMeta,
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
  guidedJourney: 'learnml_guided_journey_v1',
  legacyVisits: 'lm.visits.2',
  walkthroughs: 'learnml_walkthroughs_v1',
  smsSaveOptIn: 'learnml_sms_save_optin',
  recentMovies: 'learnml_recent_movies',
  trainDataset: 'learnml_train_fruit_dataset_v1',
  studentName: 'learnml_student_name',
} as const;

export const GUIDED_STEPS: GuidedStepMeta[] = [
  {
    id: 'basics',
    number: '01',
    title: 'Understand the Basics',
    objective: 'Learn how examples, features, labels, and training work.',
    route: '/learn',
  },
  {
    id: 'digits',
    number: '02',
    title: 'Recognise Handwriting',
    objective: 'Watch a drawing become a 28×28 grid scored by a neural net.',
    route: '/experiments/digit-recognition',
  },
  {
    id: 'spam',
    number: '03',
    title: 'Detect Spam',
    objective: 'Inspect how individual words push a Naive Bayes spam score.',
    route: '/experiments/spam-detection',
  },
  {
    id: 'movies',
    number: '04',
    title: 'Discover Movies',
    objective: 'Explore genre vectors and cosine similarity recommendations.',
    route: '/experiments/movie-recommendation',
  },
  {
    id: 'classifier',
    number: '05',
    title: 'Train Your Own Classifier',
    objective: 'Shape KNN boundaries or train a custom fruit classifier.',
    route: '/playground',
  },
  {
    id: 'quiz',
    number: '06',
    title: 'Test Your Knowledge',
    objective: 'Check your understanding with instant answer explanations.',
    route: '/quiz',
  },
];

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
  backend: StorageBackend | null = getDefaultStorage(),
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
  backend: StorageBackend | null = getDefaultStorage(),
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
  backend: StorageBackend | null = getDefaultStorage(),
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
  backend: StorageBackend | null = getDefaultStorage(),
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
  backend: StorageBackend | null = getDefaultStorage(),
): LearningProgressState {
  const data = safeReadJson<LearningProgressState>(
    STORAGE_KEYS.learningProgress,
    DEFAULT_PROGRESS,
    backend,
  );
  if (!Array.isArray(data.completedLessonIds)) {
    return { ...DEFAULT_PROGRESS };
  }
  return {
    completedLessonIds: data.completedLessonIds.filter(
      (id): id is string => typeof id === 'string',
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
  backend: StorageBackend | null = getDefaultStorage(),
): boolean {
  const ok = safeWriteJson(STORAGE_KEYS.learningProgress, progress, backend);
  if (progress.completedLessonIds.length > 0) {
    markGuidedStep('basics', backend);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('learnml.progress'));
  }
  return ok;
}

export function readQuizResults(
  backend: StorageBackend | null = getDefaultStorage(),
): QuizAttemptRecord[] {
  const records = safeReadJson<QuizAttemptRecord[]>(
    STORAGE_KEYS.quizResults,
    [],
    backend,
  );
  return Array.isArray(records) ? records : [];
}

export function saveQuizResult(
  record: QuizAttemptRecord,
  backend: StorageBackend | null = getDefaultStorage(),
): QuizAttemptRecord[] {
  const existing = readQuizResults(backend);
  const updated = [record, ...existing].slice(0, 20);
  safeWriteJson(STORAGE_KEYS.quizResults, updated, backend);
  markGuidedStep('quiz', backend);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('learnml.progress'));
  }
  return updated;
}

export function clearQuizResults(
  backend: StorageBackend | null = getDefaultStorage(),
): boolean {
  if (!backend) {
    return false;
  }
  try {
    backend.removeItem(STORAGE_KEYS.quizResults);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('learnml.progress'));
    }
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
  backend: StorageBackend | null = getDefaultStorage(),
): PlaygroundDraftState | null {
  const draft = safeReadJson<PlaygroundDraftState | null>(
    STORAGE_KEYS.playgroundDraft,
    null,
    backend,
  );
  if (!draft || !Array.isArray(draft.points) || typeof draft.k !== 'number') {
    return null;
  }
  return draft;
}

export function writePlaygroundDraft(
  draft: PlaygroundDraftState,
  backend: StorageBackend | null = getDefaultStorage(),
): boolean {
  return safeWriteJson(STORAGE_KEYS.playgroundDraft, draft, backend);
}

export interface GuidedJourneyState {
  completedStepIds: GuidedStepId[];
  lastStepId: GuidedStepId | null;
  updatedAtIso: string;
}

const LEGACY_INDEX_TO_STEP: Record<number, GuidedStepId> = {
  0: 'digits',
  1: 'spam',
  2: 'movies',
  3: 'classifier',
  4: 'quiz',
};

const STEP_TO_LEGACY_INDEX: Partial<Record<GuidedStepId, number>> = {
  digits: 0,
  spam: 1,
  movies: 2,
  classifier: 3,
  quiz: 4,
};

export function readGuidedJourney(
  backend: StorageBackend | null = getDefaultStorage(),
): GuidedJourneyState {
  const validIds = new Set<GuidedStepId>(GUIDED_STEPS.map((s) => s.id));
  const stored = safeReadJson<GuidedJourneyState | null>(
    STORAGE_KEYS.guidedJourney,
    null,
    backend,
  );

  const merged = new Set<GuidedStepId>();
  if (stored && Array.isArray(stored.completedStepIds)) {
    for (const id of stored.completedStepIds) {
      if (validIds.has(id)) merged.add(id);
    }
  }

  // Safely migrate legacy lm.visits.2, learning progress, and quiz results
  const legacy = safeReadJson<unknown[]>(STORAGE_KEYS.legacyVisits, [], backend);
  if (Array.isArray(legacy)) {
    for (const idx of legacy) {
      if (typeof idx === 'number' && LEGACY_INDEX_TO_STEP[idx]) {
        merged.add(LEGACY_INDEX_TO_STEP[idx]);
      }
    }
  }

  const lessonState = safeReadJson<LearningProgressState | null>(
    STORAGE_KEYS.learningProgress,
    null,
    backend,
  );
  if (lessonState && Array.isArray(lessonState.completedLessonIds) && lessonState.completedLessonIds.length > 0) {
    merged.add('basics');
  }

  const quizzes = safeReadJson<QuizAttemptRecord[]>(
    STORAGE_KEYS.quizResults,
    [],
    backend,
  );
  if (Array.isArray(quizzes) && quizzes.length > 0) {
    merged.add('quiz');
  }

  const completedStepIds = GUIDED_STEPS.map((s) => s.id).filter((id) =>
    merged.has(id),
  );

  return {
    completedStepIds,
    lastStepId:
      stored && stored.lastStepId && validIds.has(stored.lastStepId)
        ? stored.lastStepId
        : completedStepIds[completedStepIds.length - 1] ?? null,
    updatedAtIso: stored?.updatedAtIso || '',
  };
}

export function markGuidedStep(
  stepId: GuidedStepId,
  backend: StorageBackend | null = getDefaultStorage(),
): GuidedJourneyState {
  const current = readGuidedJourney(backend);
  const nextSet = new Set(current.completedStepIds);
  nextSet.add(stepId);
  const next: GuidedJourneyState = {
    completedStepIds: GUIDED_STEPS.map((s) => s.id).filter((id) =>
      nextSet.has(id),
    ),
    lastStepId: stepId,
    updatedAtIso: new Date().toISOString(),
  };
  safeWriteJson(STORAGE_KEYS.guidedJourney, next, backend);

  // Keep legacy lm.visits.2 in sync for any code/bookmark reading it
  const legacyIndices = next.completedStepIds
    .map((id) => STEP_TO_LEGACY_INDEX[id])
    .filter((n): n is number => typeof n === 'number');
  safeWriteJson(STORAGE_KEYS.legacyVisits, legacyIndices, backend);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('lm.visit'));
    window.dispatchEvent(new Event('learnml.progress'));
  }
  return next;
}

export function resetGuidedJourney(
  backend: StorageBackend | null = getDefaultStorage(),
): GuidedJourneyState {
  const empty: GuidedJourneyState = {
    completedStepIds: [],
    lastStepId: null,
    updatedAtIso: new Date().toISOString(),
  };
  safeWriteJson(STORAGE_KEYS.guidedJourney, empty, backend);
  safeWriteJson(STORAGE_KEYS.legacyVisits, [], backend);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('lm.visit'));
    window.dispatchEvent(new Event('learnml.progress'));
  }
  return empty;
}

export function hasSeenWalkthrough(
  key: string,
  backend: StorageBackend | null = getDefaultStorage(),
): boolean {
  const map = safeReadJson<Record<string, boolean>>(
    STORAGE_KEYS.walkthroughs,
    {},
    backend,
  );
  return Boolean(map[key]);
}

export function setWalkthroughSeen(
  key: string,
  seen: boolean,
  backend: StorageBackend | null = getDefaultStorage(),
): void {
  const map = safeReadJson<Record<string, boolean>>(
    STORAGE_KEYS.walkthroughs,
    {},
    backend,
  );
  map[key] = seen;
  safeWriteJson(STORAGE_KEYS.walkthroughs, map, backend);
}

export function readSmsSaveOptIn(
  backend: StorageBackend | null = getDefaultStorage(),
): boolean {
  if (!backend) return false;
  try {
    return backend.getItem(STORAGE_KEYS.smsSaveOptIn) === 'true';
  } catch {
    return false;
  }
}

export function writeSmsSaveOptIn(
  optIn: boolean,
  backend: StorageBackend | null = getDefaultStorage(),
): void {
  if (!backend) return;
  try {
    backend.setItem(STORAGE_KEYS.smsSaveOptIn, optIn ? 'true' : 'false');
  } catch {}
}

export function readRecentMovies(
  backend: StorageBackend | null = getDefaultStorage(),
): string[] {
  const list = safeReadJson<string[]>(STORAGE_KEYS.recentMovies, [], backend);
  return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
}

export function pushRecentMovie(
  title: string,
  backend: StorageBackend | null = getDefaultStorage(),
): string[] {
  const prev = readRecentMovies(backend).filter((t) => t !== title);
  const next = [title, ...prev].slice(0, 8);
  safeWriteJson(STORAGE_KEYS.recentMovies, next, backend);
  return next;
}
