import type { StorageBackend } from '../../services/storage';
import { readLearningProgress, readQuizResults } from '../../services/storage';
import type {
  AcademyProgressState,
  AssessmentAttempt,
  GeneratedRoadmap,
  LearningLanguage,
  LessonBookmark,
  ModuleMetadata,
  OnboardingPreferences,
  RevisionScheduleItem,
  StudyNote,
} from '../types/curriculum';

export const ACADEMY_STORAGE_KEYS = {
  progress: 'learnml_academy_progress_v2',
  onboarding: 'learnml_onboarding_v1',
  bookmarks: 'learnml_bookmarks_v1',
  notes: 'learnml_notes_v1',
  revision: 'learnml_revision_v1',
  readerPrefs: 'learnbit_reader_prefs_v1',
} as const;

export interface ReaderPreferences {
  textSize: 'sm' | 'md' | 'lg';
  lineSpacing: 'normal' | 'relaxed' | 'loose';
  focusMode: boolean;
}

export const DEFAULT_READER_PREFERENCES: ReaderPreferences = {
  textSize: 'md',
  lineSpacing: 'relaxed',
  focusMode: false,
};

export function readReaderPreferences(
  backend: StorageBackend | null = getStorage(),
): ReaderPreferences {
  const raw = safeRead<Partial<ReaderPreferences>>(
    ACADEMY_STORAGE_KEYS.readerPrefs,
    {},
    backend,
  );
  return {
    textSize: raw.textSize === 'sm' || raw.textSize === 'lg' ? raw.textSize : 'md',
    lineSpacing:
      raw.lineSpacing === 'normal' || raw.lineSpacing === 'loose'
        ? raw.lineSpacing
        : 'relaxed',
    focusMode: Boolean(raw.focusMode),
  };
}

export function writeReaderPreferences(
  prefs: ReaderPreferences,
  backend: StorageBackend | null = getStorage(),
): boolean {
  return safeWrite(ACADEMY_STORAGE_KEYS.readerPrefs, prefs, backend);
}

export function resetReaderPreferences(
  backend: StorageBackend | null = getStorage(),
): ReaderPreferences {
  safeWrite(ACADEMY_STORAGE_KEYS.readerPrefs, DEFAULT_READER_PREFERENCES, backend);
  return DEFAULT_READER_PREFERENCES;
}

export function getNotesStorageKey(uid?: string | null): string {
  const cleanUid = typeof uid === 'string' ? uid.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
  return cleanUid ? `${ACADEMY_STORAGE_KEYS.notes}__${cleanUid}` : ACADEMY_STORAGE_KEYS.notes;
}

export const REVISION_INTERVAL_DAYS: readonly (1 | 3 | 7 | 14 | 30)[] = [
  1, 3, 7, 14, 30,
];

function getStorage(): StorageBackend | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function safeRead<T>(
  key: string,
  fallback: T,
  backend: StorageBackend | null = getStorage(),
): T {
  if (!backend) return fallback;
  try {
    const raw = backend.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(
  key: string,
  value: unknown,
  backend: StorageBackend | null = getStorage(),
): boolean {
  if (!backend) return false;
  try {
    backend.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function notifyAcademyChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('learnml.academy'));
  }
}

export function lessonCompositeKey(moduleId: string, lessonId: string): string {
  return `${moduleId}::${lessonId}`;
}

export const DEFAULT_ONBOARDING: OnboardingPreferences = {
  completed: false,
  skipped: false,
  experienceLevel: 'beginner',
  objective: 'understand-ml',
  dailyMinutes: 20,
  language: 'en',
  styles: ['balanced'],
  updatedAtIso: '',
};

export function readOnboardingPreferences(
  backend: StorageBackend | null = getStorage(),
): OnboardingPreferences {
  const data = safeRead<Partial<OnboardingPreferences>>(
    ACADEMY_STORAGE_KEYS.onboarding,
    {},
    backend,
  );
  return {
    ...DEFAULT_ONBOARDING,
    ...data,
    dailyMinutes:
      typeof data.dailyMinutes === 'number' && data.dailyMinutes >= 5
        ? Math.min(240, data.dailyMinutes)
        : DEFAULT_ONBOARDING.dailyMinutes,
    styles:
      Array.isArray(data.styles) && data.styles.length > 0
        ? data.styles
        : DEFAULT_ONBOARDING.styles,
  };
}

export function writeOnboardingPreferences(
  prefs: OnboardingPreferences,
  backend: StorageBackend | null = getStorage(),
): OnboardingPreferences {
  const next: OnboardingPreferences = {
    ...prefs,
    updatedAtIso: new Date().toISOString(),
  };
  safeWrite(ACADEMY_STORAGE_KEYS.onboarding, next, backend);
  // Sync preferred language to academy progress without overwriting existing lessons
  const progress = readAcademyProgress(backend);
  if (progress.language !== next.language) {
    writeAcademyProgress({ ...progress, language: next.language }, backend);
  }
  notifyAcademyChange();
  return next;
}

const DEFAULT_ACADEMY_PROGRESS: AcademyProgressState = {
  version: 2,
  startedLessonKeys: [],
  completedLessonKeys: [],
  completedExerciseIds: [],
  answeredCheckResults: {},
  assessmentAttempts: [],
  lastVisited: null,
  language: 'en',
  activeLearningSeconds: 0,
  recentGlossaryIds: [],
  updatedAtIso: '',
};

const PHASE1_TO_PHASE2_LESSON_KEY: Record<string, string> = {
  'what-is-ml': 'm01-intro-ai::what-is-ml',
  'supervised-vs-unsupervised': 'm06-supervised::intro-supervised',
  'classification-vs-regression': 'm06-supervised::regression-vs-classification',
  'examples-and-datasets': 'm04-understanding-data::what-is-dataset',
  'features-and-labels': 'm04-understanding-data::features-and-labels',
  'training-testing': 'm04-understanding-data::train-val-test-split',
  'overfitting-underfitting': 'm08-evaluation::overfitting-underfitting',
  'accuracy-precision-recall': 'm08-evaluation::precision',
};

export function readAcademyProgress(
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const raw = safeRead<Partial<AcademyProgressState> | null>(
    ACADEMY_STORAGE_KEYS.progress,
    null,
    backend,
  );

  // Migrate Phase 01 completed lessons safely if Phase 02 storage does not yet exist
  const phase1 = readLearningProgress(backend);
  const migratedCompleted = new Set<string>(
    Array.isArray(raw?.completedLessonKeys)
      ? raw.completedLessonKeys.filter((x): x is string => typeof x === 'string')
      : [],
  );

  for (const legacyId of phase1.completedLessonIds) {
    const mapped = PHASE1_TO_PHASE2_LESSON_KEY[legacyId];
    if (mapped) migratedCompleted.add(mapped);
  }

  // Also ensure any Phase 01 quiz history isn't dropped
  void readQuizResults(backend);

  const startedSet = new Set<string>(
    Array.isArray(raw?.startedLessonKeys)
      ? raw.startedLessonKeys.filter((x): x is string => typeof x === 'string')
      : [],
  );
  for (const k of migratedCompleted) startedSet.add(k);

  return {
    version: 2,
    startedLessonKeys: [...startedSet],
    completedLessonKeys: [...migratedCompleted],
    completedExerciseIds: Array.isArray(raw?.completedExerciseIds)
      ? raw.completedExerciseIds.filter((x): x is string => typeof x === 'string')
      : [],
    answeredCheckResults:
      raw?.answeredCheckResults && typeof raw.answeredCheckResults === 'object'
        ? raw.answeredCheckResults
        : {},
    assessmentAttempts: Array.isArray(raw?.assessmentAttempts)
      ? raw.assessmentAttempts
      : [],
    lastVisited:
      raw?.lastVisited &&
      typeof raw.lastVisited.moduleId === 'string' &&
      typeof raw.lastVisited.lessonId === 'string'
        ? raw.lastVisited
        : null,
    language: raw?.language === 'hinglish' ? 'hinglish' : 'en',
    activeLearningSeconds:
      typeof raw?.activeLearningSeconds === 'number' &&
      raw.activeLearningSeconds >= 0
        ? Math.round(raw.activeLearningSeconds)
        : 0,
    recentGlossaryIds: Array.isArray(raw?.recentGlossaryIds)
      ? raw.recentGlossaryIds.filter((x): x is string => typeof x === 'string')
      : [],
    updatedAtIso: typeof raw?.updatedAtIso === 'string' ? raw.updatedAtIso : '',
  };
}

export function writeAcademyProgress(
  next: AcademyProgressState,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const normalized: AcademyProgressState = {
    ...next,
    version: 2,
    updatedAtIso: new Date().toISOString(),
  };
  safeWrite(ACADEMY_STORAGE_KEYS.progress, normalized, backend);
  notifyAcademyChange();
  return normalized;
}

export function resetCurriculumOnlyProgress(
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  const next: AcademyProgressState = {
    ...DEFAULT_ACADEMY_PROGRESS,
    language: current.language,
    recentGlossaryIds: current.recentGlossaryIds,
    updatedAtIso: new Date().toISOString(),
  };
  safeWrite(ACADEMY_STORAGE_KEYS.progress, next, backend);
  notifyAcademyChange();
  return next;
}

export function setAcademyLanguage(
  language: LearningLanguage,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  if (current.language === language) return current;
  return writeAcademyProgress({ ...current, language }, backend);
}

export function markLessonStarted(
  moduleId: string,
  lessonId: string,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  const key = lessonCompositeKey(moduleId, lessonId);
  const startedSet = new Set(current.startedLessonKeys);
  startedSet.add(key);
  return writeAcademyProgress(
    {
      ...current,
      startedLessonKeys: [...startedSet],
      lastVisited: { moduleId, lessonId },
    },
    backend,
  );
}

export function toggleAcademyLessonComplete(
  moduleId: string,
  lessonId: string,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  const key = lessonCompositeKey(moduleId, lessonId);
  const exists = current.completedLessonKeys.includes(key);
  const completedLessonKeys = exists
    ? current.completedLessonKeys.filter((k) => k !== key)
    : [...current.completedLessonKeys, key];
  const startedSet = new Set(current.startedLessonKeys);
  startedSet.add(key);
  return writeAcademyProgress(
    {
      ...current,
      startedLessonKeys: [...startedSet],
      completedLessonKeys,
      lastVisited: { moduleId, lessonId },
    },
    backend,
  );
}

export function markExerciseCompleted(
  exerciseId: string,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  if (current.completedExerciseIds.includes(exerciseId)) return current;
  return writeAcademyProgress(
    {
      ...current,
      completedExerciseIds: [...current.completedExerciseIds, exerciseId],
    },
    backend,
  );
}

export function addActiveLearningSeconds(
  secondsToAdd: number,
  backend: StorageBackend | null = getStorage(),
): void {
  if (secondsToAdd <= 0 || secondsToAdd > 300) return;
  const current = readAcademyProgress(backend);
  safeWrite(
    ACADEMY_STORAGE_KEYS.progress,
    {
      ...current,
      activeLearningSeconds: current.activeLearningSeconds + secondsToAdd,
      updatedAtIso: new Date().toISOString(),
    },
    backend,
  );
}

export function pushRecentGlossaryTerm(
  termId: string,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  const next = [
    termId,
    ...current.recentGlossaryIds.filter((id) => id !== termId),
  ].slice(0, 12);
  return writeAcademyProgress({ ...current, recentGlossaryIds: next }, backend);
}

/* -------------------------------------------------------------------------- */
/*  Bookmarks & Personal Notes                                                */
/* -------------------------------------------------------------------------- */

export function readBookmarks(
  backend: StorageBackend | null = getStorage(),
): LessonBookmark[] {
  const raw = safeRead<LessonBookmark[]>(
    ACADEMY_STORAGE_KEYS.bookmarks,
    [],
    backend,
  );
  return Array.isArray(raw) ? raw : [];
}

export function toggleBookmark(
  item: Omit<LessonBookmark, 'savedAtIso'>,
  backend: StorageBackend | null = getStorage(),
): { bookmarks: LessonBookmark[]; saved: boolean } {
  const existing = readBookmarks(backend);
  const exists = existing.some((b) => b.id === item.id);
  const bookmarks = exists
    ? existing.filter((b) => b.id !== item.id)
    : [{ ...item, savedAtIso: new Date().toISOString() }, ...existing];
  safeWrite(ACADEMY_STORAGE_KEYS.bookmarks, bookmarks, backend);
  notifyAcademyChange();
  return { bookmarks, saved: !exists };
}

export function removeBookmark(
  id: string,
  backend: StorageBackend | null = getStorage(),
): LessonBookmark[] {
  const next = readBookmarks(backend).filter((b) => b.id !== id);
  safeWrite(ACADEMY_STORAGE_KEYS.bookmarks, next, backend);
  notifyAcademyChange();
  return next;
}

export function readStudyNotes(
  backend: StorageBackend | null = getStorage(),
  uid?: string | null,
): StudyNote[] {
  const key = getNotesStorageKey(uid);
  const raw = safeRead<StudyNote[]>(key, [], backend);
  return Array.isArray(raw) ? raw : [];
}

export function saveStudyNote(
  note: Omit<StudyNote, 'id' | 'updatedAtIso'> & { id?: string },
  backend: StorageBackend | null = getStorage(),
  uid?: string | null,
): StudyNote[] {
  const result = saveStudyNoteWithStatus(note, backend, uid);
  return result.notes;
}

export function saveStudyNoteWithStatus(
  note: Omit<StudyNote, 'id' | 'updatedAtIso'> & { id?: string },
  backend: StorageBackend | null = getStorage(),
  uid?: string | null,
): { ok: boolean; notes: StudyNote[]; savedNote: StudyNote | null } {
  const key = getNotesStorageKey(uid);
  const existing = readStudyNotes(backend, uid);
  const now = new Date().toISOString();
  const cleanContent = note.content.trim();
  if (!cleanContent) return { ok: false, notes: existing, savedNote: null };

  let next: StudyNote[];
  let savedNote: StudyNote;
  if (note.id && existing.some((n) => n.id === note.id)) {
    savedNote = {
      id: note.id,
      moduleId: note.moduleId,
      moduleTitle: note.moduleTitle,
      lessonId: note.lessonId,
      lessonTitle: note.lessonTitle,
      content: cleanContent,
      updatedAtIso: now,
    };
    next = existing.map((n) => (n.id === note.id ? savedNote : n));
  } else {
    savedNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      moduleId: note.moduleId,
      moduleTitle: note.moduleTitle,
      lessonId: note.lessonId,
      lessonTitle: note.lessonTitle,
      content: cleanContent,
      updatedAtIso: now,
    };
    next = [savedNote, ...existing];
  }
  const ok = safeWrite(key, next, backend);
  if (ok) notifyAcademyChange();
  return { ok, notes: ok ? next : existing, savedNote: ok ? savedNote : null };
}

export function deleteStudyNote(
  id: string,
  backend: StorageBackend | null = getStorage(),
  uid?: string | null,
): StudyNote[] {
  const key = getNotesStorageKey(uid);
  const next = readStudyNotes(backend, uid).filter((n) => n.id !== id);
  safeWrite(key, next, backend);
  notifyAcademyChange();
  return next;
}

export function deleteStudyNoteWithStatus(
  id: string,
  backend: StorageBackend | null = getStorage(),
  uid?: string | null,
): { ok: boolean; notes: StudyNote[] } {
  const key = getNotesStorageKey(uid);
  const existing = readStudyNotes(backend, uid);
  const next = existing.filter((n) => n.id !== id);
  const ok = safeWrite(key, next, backend);
  if (ok) notifyAcademyChange();
  return { ok, notes: ok ? next : existing };
}

export function formatNotesAsMarkdown(notes: StudyNote[]): string {
  const lines: string[] = [
    '# Learnbit Personal Study Notes',
    `Exported: ${new Date().toLocaleString()}`,
    `Stored locally on device (${notes.length} note${notes.length === 1 ? '' : 's'})`,
    '',
  ];
  for (const n of notes) {
    lines.push(`## ${n.moduleTitle}${n.lessonTitle ? ` — ${n.lessonTitle}` : ''}`);
    lines.push(`_Updated: ${new Date(n.updatedAtIso).toLocaleDateString()}_`);
    lines.push('');
    lines.push(n.content);
    lines.push('');
    lines.push('---');
    lines.push('');
  }
  return lines.join('\n');
}

/* -------------------------------------------------------------------------- */
/*  Smart Revision Schedule (1, 3, 7, 14, 30 days deterministic)              */
/* -------------------------------------------------------------------------- */

export function readRevisionSchedule(
  backend: StorageBackend | null = getStorage(),
): RevisionScheduleItem[] {
  const raw = safeRead<RevisionScheduleItem[]>(
    ACADEMY_STORAGE_KEYS.revision,
    [],
    backend,
  );
  return Array.isArray(raw) ? raw : [];
}

function addDaysIso(fromIso: string, days: number): string {
  const base = new Date(fromIso).getTime();
  return new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
}

export function nextIntervalDays(
  current: 1 | 3 | 7 | 14 | 30,
  rating: 'hard' | 'good' | 'easy',
): 1 | 3 | 7 | 14 | 30 {
  if (rating === 'hard') return 1;
  const idx = REVISION_INTERVAL_DAYS.indexOf(current);
  if (idx < 0) return 3;
  const step = rating === 'easy' ? 2 : 1;
  const nextIdx = Math.min(REVISION_INTERVAL_DAYS.length - 1, idx + step);
  return REVISION_INTERVAL_DAYS[nextIdx];
}

export function recordKnowledgeCheckAttempt(
  params: {
    questionId: string;
    concept: string;
    moduleId: string;
    lessonId: string;
    correct: boolean;
  },
  nowIso: string = new Date().toISOString(),
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  const prevEntry = current.answeredCheckResults[params.questionId];
  const nextProgress = writeAcademyProgress(
    {
      ...current,
      answeredCheckResults: {
        ...current.answeredCheckResults,
        [params.questionId]: {
          correct: params.correct,
          attempts: (prevEntry?.attempts ?? 0) + 1,
          lastAnsweredIso: nowIso,
          moduleId: params.moduleId,
          lessonId: params.lessonId,
          concept: params.concept,
        },
      },
    },
    backend,
  );

  // Update deterministic spaced-repetition queue
  const queue = readRevisionSchedule(backend);
  const idx = queue.findIndex((q) => q.questionId === params.questionId);
  if (!params.correct) {
    // Missed question -> schedule for 1 day review immediately
    const updatedItem: RevisionScheduleItem = {
      questionId: params.questionId,
      concept: params.concept,
      moduleId: params.moduleId,
      lessonId: params.lessonId,
      intervalDays: 1,
      nextDueIso: nowIso, // immediately eligible in Needs Revision queue
      lastPracticedIso: nowIso,
      mistakeCount: (idx >= 0 ? queue[idx].mistakeCount : 0) + 1,
      streak: 0,
    };
    const nextQueue =
      idx >= 0
        ? queue.map((q, i) => (i === idx ? updatedItem : q))
        : [updatedItem, ...queue];
    safeWrite(ACADEMY_STORAGE_KEYS.revision, nextQueue, backend);
  } else if (idx >= 0) {
    const existing = queue[idx];
    const nextDays = nextIntervalDays(existing.intervalDays, 'good');
    const updatedItem: RevisionScheduleItem = {
      ...existing,
      intervalDays: nextDays,
      nextDueIso: addDaysIso(nowIso, nextDays),
      lastPracticedIso: nowIso,
      streak: existing.streak + 1,
    };
    safeWrite(
      ACADEMY_STORAGE_KEYS.revision,
      queue.map((q, i) => (i === idx ? updatedItem : q)),
      backend,
    );
  }
  notifyAcademyChange();
  return nextProgress;
}

export function rateRevisionItem(
  questionId: string,
  rating: 'hard' | 'good' | 'easy',
  nowIso: string = new Date().toISOString(),
  backend: StorageBackend | null = getStorage(),
): RevisionScheduleItem[] {
  const queue = readRevisionSchedule(backend);
  const next = queue.map((item) => {
    if (item.questionId !== questionId) return item;
    const intervalDays = nextIntervalDays(item.intervalDays, rating);
    return {
      ...item,
      intervalDays,
      nextDueIso: addDaysIso(nowIso, intervalDays),
      lastPracticedIso: nowIso,
      streak: rating === 'hard' ? 0 : item.streak + 1,
    };
  });
  safeWrite(ACADEMY_STORAGE_KEYS.revision, next, backend);
  notifyAcademyChange();
  return next;
}

export function saveAssessmentAttempt(
  attempt: Omit<AssessmentAttempt, 'id' | 'completedAtIso'>,
  backend: StorageBackend | null = getStorage(),
): AcademyProgressState {
  const current = readAcademyProgress(backend);
  const record: AssessmentAttempt = {
    ...attempt,
    id: `assess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    completedAtIso: new Date().toISOString(),
  };
  return writeAcademyProgress(
    {
      ...current,
      assessmentAttempts: [record, ...current.assessmentAttempts].slice(0, 40),
    },
    backend,
  );
}

/* -------------------------------------------------------------------------- */
/*  Deterministic Rule-Based Roadmap Generator                                */
/* -------------------------------------------------------------------------- */

export function generateDeterministicRoadmap(
  prefs: OnboardingPreferences,
  modules: ModuleMetadata[],
): GeneratedRoadmap {
  const ordered = [...modules].sort((a, b) => a.order - b.order);
  const rationale: string[] = [];

  let recommendedStartModuleId = 'm01-intro-ai';
  let sequenceIds = ordered.map((m) => m.id);

  if (prefs.experienceLevel === 'beginner') {
    recommendedStartModuleId = 'm01-intro-ai';
    rationale.push(
      'Starting at Module 01 (Intro to AI) builds plain-language intuition before Python and formulas.',
    );
  } else if (prefs.experienceLevel === 'familiar') {
    recommendedStartModuleId = 'm03-math-ml';
    sequenceIds = [
      ...ordered.filter((m) => m.order >= 3).map((m) => m.id),
      'm01-intro-ai',
      'm02-python-ml',
    ];
    rationale.push(
      'Because you already know basic ML terms, your roadmap begins at Mathematics & Data Foundations and keeps Modules 01–02 as optional quick refreshers.',
    );
  } else if (prefs.experienceLevel === 'python-data') {
    recommendedStartModuleId = 'm04-understanding-data';
    sequenceIds = [
      ...ordered.filter((m) => m.order >= 4).map((m) => m.id),
      'm03-math-ml',
      'm01-intro-ai',
      'm02-python-ml',
    ];
    rationale.push(
      'With Python and data experience, you jump straight into datasets, preprocessing, core algorithms, and evaluation.',
    );
  } else {
    recommendedStartModuleId = 'm08-evaluation';
    sequenceIds = [
      ...ordered.filter((m) => m.order >= 8).map((m) => m.id),
      ...ordered.filter((m) => m.order >= 4 && m.order < 8).map((m) => m.id),
      'm03-math-ml',
      'm01-intro-ai',
      'm02-python-ml',
    ];
    rationale.push(
      'As a practitioner, your path prioritises Model Evaluation, Advanced ML, Deep Learning, NLP, Vision, GenAI, RL, and MLOps.',
    );
  }

  // Objective emphasis
  const practicalActivities: { title: string; route: string; reason: string }[] = [
    {
      title: 'Handwritten Digit Recognition Lab',
      route: '/experiments/digit-recognition',
      reason: 'Observe a 784 → 96 → 48 → 10 neural network classify 28×28 drawings.',
    },
    {
      title: 'Interactive KNN Playground',
      route: '/playground',
      reason: 'Explore how nearby training examples shape decision boundaries.',
    },
  ];

  if (prefs.objective === 'internships-interviews' || prefs.objective === 'college-exams') {
    practicalActivities.push({
      title: 'Confusion Matrix & Evaluation Practice',
      route: '/learn/m08-evaluation/confusion-matrix',
      reason: 'Master precision, recall, F1, and overfitting frequently tested in exams & interviews.',
    });
    rationale.push(
      'Emphasis added on Model Evaluation metrics, trade-offs, and knowledge checks.',
    );
  } else if (prefs.objective === 'build-projects') {
    practicalActivities.push({
      title: 'Train Your First Model Studio',
      route: '/train',
      reason: 'Collect examples, train a classifier live, and inspect prediction confidence.',
    });
    rationale.push(
      'Prioritises hands-on labs, MLOps deployment concepts, and practical experiments.',
    );
  } else if (prefs.objective === 'data-scientist') {
    practicalActivities.push({
      title: 'SMS Spam TF-IDF & Naive Bayes Lab',
      route: '/experiments/spam-detection',
      reason: 'Inspect word weights, false positives, and text vectorisation.',
    });
  } else {
    practicalActivities.push({
      title: 'Movie Cosine Similarity Lab',
      route: '/experiments/movie-recommendation',
      reason: 'See how genre vectors match similar films without magic.',
    });
  }

  const startMod =
    ordered.find((m) => m.id === recommendedStartModuleId) ?? ordered[0];
  const firstLessonId = startMod.lessonSummaries[0]?.id ?? 'what-is-ai';

  const totalMinutes = ordered.reduce((acc, m) => acc + m.estimatedMinutes, 0);
  const weeklyMinutes = prefs.dailyMinutes * 7;
  const estimatedWeeks = Math.max(1, Math.ceil(totalMinutes / weeklyMinutes));

  const revisionFrequencyLabel =
    prefs.dailyMinutes >= 45
      ? 'Every 2 days (fast spaced repetition)'
      : prefs.dailyMinutes >= 20
        ? 'Twice weekly + 1/3/7-day due concept checks'
        : 'Weekend recap + due 1/3/7-day flashcards';

  return {
    recommendedStartModuleId,
    recommendedSequenceIds: sequenceIds,
    firstLessonId,
    weeklyMinutes,
    estimatedTotalMinutes: totalMinutes,
    estimatedWeeks,
    practicalActivities,
    revisionFrequencyLabel,
    rationale,
  };
}
