import type {
  CodingProgressSnapshot,
  ExerciseProgress,
  ProjectProgress,
  SavedNotebook,
  SavedScript,
  UnfinishedActivity,
} from '../types/coding';

/**
 * Separate versioned IndexedDB database for Phase 05 Python Coding Practice.
 * Never touches Phase 04's `learnml_studio_idb_v1` database.
 */
const DB_NAME = 'learnml_coding_idb_v1';
const DB_VERSION = 1;

const STORES = {
  scripts: 'scripts',
  notebooks: 'notebooks',
  exercises: 'exercises',
  projects: 'projects',
  meta: 'meta',
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES];

const LS_FALLBACK_PREFIX = 'learnml_coding_v1_';
const META_LAST_ACTIVITY_KEY = 'last_unfinished_activity';
const META_PLAYGROUND_DRAFT_KEY = 'playground_draft';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.scripts)) {
        db.createObjectStore(STORES.scripts, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.notebooks)) {
        db.createObjectStore(STORES.notebooks, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.exercises)) {
        db.createObjectStore(STORES.exercises, { keyPath: 'exerciseId' });
      }
      if (!db.objectStoreNames.contains(STORES.projects)) {
        db.createObjectStore(STORES.projects, { keyPath: 'projectId' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open coding DB'));
  });
  return dbPromise;
}

function readLs<T>(store: StoreName): T[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_PREFIX + store);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLs<T>(store: StoreName, items: T[]) {
  try {
    localStorage.setItem(LS_FALLBACK_PREFIX + store, JSON.stringify(items));
  } catch {
    // Quota or private mode — silently ignore
  }
}

async function getAll<T>(store: StoreName): Promise<T[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readLs<T>(store);
  }
}

async function putItem<T extends Record<string, unknown>>(
  store: StoreName,
  keyField: string,
  item: T,
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = readLs<T>(store);
    const idx = current.findIndex((row) => row[keyField] === item[keyField]);
    if (idx >= 0) current[idx] = item;
    else current.push(item);
    writeLs(store, current);
  }
}

async function deleteItem(
  store: StoreName,
  keyField: string,
  key: string,
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = readLs<Record<string, unknown>>(store);
    writeLs(
      store,
      current.filter((row) => row[keyField] !== key),
    );
  }
}

// --- Scripts ---
export async function listSavedScripts(): Promise<SavedScript[]> {
  const items = await getAll<SavedScript>(STORES.scripts);
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveScript(script: SavedScript): Promise<void> {
  await putItem(STORES.scripts, 'id', script as unknown as Record<string, unknown>);
}

export async function deleteSavedScript(id: string): Promise<void> {
  await deleteItem(STORES.scripts, 'id', id);
}

// --- Notebooks ---
export async function listSavedNotebooks(): Promise<SavedNotebook[]> {
  const items = await getAll<SavedNotebook>(STORES.notebooks);
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveNotebook(notebook: SavedNotebook): Promise<void> {
  await putItem(STORES.notebooks, 'id', notebook as unknown as Record<string, unknown>);
}

export async function deleteSavedNotebook(id: string): Promise<void> {
  await deleteItem(STORES.notebooks, 'id', id);
}

// --- Exercise Progress ---
export async function listExerciseProgress(): Promise<ExerciseProgress[]> {
  return getAll<ExerciseProgress>(STORES.exercises);
}

export async function saveExerciseProgress(progress: ExerciseProgress): Promise<void> {
  await putItem(
    STORES.exercises,
    'exerciseId',
    progress as unknown as Record<string, unknown>,
  );
}

// --- Project Progress ---
export async function listProjectProgress(): Promise<ProjectProgress[]> {
  return getAll<ProjectProgress>(STORES.projects);
}

export async function saveProjectProgress(progress: ProjectProgress): Promise<void> {
  await putItem(
    STORES.projects,
    'projectId',
    progress as unknown as Record<string, unknown>,
  );
}

// --- Meta (Draft + Resume Banner) ---
interface MetaRecord<T> {
  key: string;
  value: T;
}

async function getMeta<T>(key: string): Promise<T | null> {
  const items = await getAll<MetaRecord<T>>(STORES.meta);
  const found = items.find((item) => item.key === key);
  return found ? found.value : null;
}

async function setMeta<T>(key: string, value: T): Promise<void> {
  await putItem(STORES.meta, 'key', { key, value } as unknown as Record<string, unknown>);
}

export async function savePlaygroundDraft(code: string, title?: string): Promise<void> {
  await setMeta(META_PLAYGROUND_DRAFT_KEY, {
    code,
    title: title ?? 'Untitled script',
    updatedAt: new Date().toISOString(),
  });
}

export async function loadPlaygroundDraft(): Promise<{
  code: string;
  title: string;
  updatedAt: string;
} | null> {
  return getMeta(META_PLAYGROUND_DRAFT_KEY);
}

export async function saveUnfinishedActivity(activity: UnfinishedActivity): Promise<void> {
  await setMeta(META_LAST_ACTIVITY_KEY, activity);
}

export async function loadUnfinishedActivity(): Promise<UnfinishedActivity | null> {
  return getMeta<UnfinishedActivity>(META_LAST_ACTIVITY_KEY);
}

export async function getCodingProgressSnapshot(
  totalExercises: number,
  totalProjects: number,
): Promise<CodingProgressSnapshot> {
  const [exercises, projects, scripts, notebooks, unfinishedActivity] = await Promise.all([
    listExerciseProgress(),
    listProjectProgress(),
    listSavedScripts(),
    listSavedNotebooks(),
    loadUnfinishedActivity(),
  ]);

  const attemptedExercises = exercises.filter((e) => e.attempted).length;
  const completedExercises = exercises.filter((e) => e.completed).length;
  const completedProjects = projects.filter((p) => p.completed).length;

  return {
    attemptedExercises,
    completedExercises,
    totalExercises,
    validatedChallenges: completedExercises,
    completedProjects,
    totalProjects,
    savedScriptsCount: scripts.length,
    savedNotebooksCount: notebooks.length,
    unfinishedActivity,
  };
}
