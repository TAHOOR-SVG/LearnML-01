import {
  MODEL_EXPORT_FORMAT_VERSION,
  STUDIO_PROJECT_SCHEMA_VERSION,
  type DataRow,
  type ModelArtifact,
  type StudioProject,
} from '../types/studio';
import { STUDIO_ALGORITHMS } from '../algorithms/registry';

const IDB_NAME = 'learnml_studio_idb_v1';
const IDB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_DATASETS = 'datasets';
const FALLBACK_META_KEY = 'learnml_studio_projects_meta_v1';
const ACTIVE_PROJECT_KEY = 'learnml_studio_active_project_v1';

const VALID_ALGO_IDS = new Set(STUDIO_ALGORITHMS.map((a) => a.id));

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DATASETS)) {
        db.createObjectStore(STORE_DATASETS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local studio database'));
  });
}

export async function listStudioProjects(): Promise<StudioProject[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => {
        const items = (req.result as StudioProject[]) ?? [];
        resolve(items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_META_KEY);
      return raw ? (JSON.parse(raw) as StudioProject[]) : [];
    } catch {
      return [];
    }
  }
}

export async function saveStudioProject(project: StudioProject): Promise<void> {
  const stamped: StudioProject = {
    ...project,
    schemaVersion: STUDIO_PROJECT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(stamped);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Storage quota exceeded or write failed.'));
    });
  } catch {
    try {
      const existing = await listStudioProjects();
      const filtered = existing.filter((p) => p.id !== stamped.id);
      localStorage.setItem(FALLBACK_META_KEY, JSON.stringify([stamped, ...filtered].slice(0, 20)));
    } catch {
      throw new Error('Browser storage is full or unavailable. Export your project as JSON to back it up.');
    }
  }
}

export async function deleteStudioProject(projectId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS, STORE_DATASETS], 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(projectId);
      tx.objectStore(STORE_DATASETS).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await listStudioProjects();
    localStorage.setItem(
      FALLBACK_META_KEY,
      JSON.stringify(existing.filter((p) => p.id !== projectId)),
    );
  }
}

export async function saveLocalDatasetRows(projectId: string, rows: DataRow[]): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DATASETS, 'readwrite');
    tx.objectStore(STORE_DATASETS).put({ id: projectId, rows, savedAt: new Date().toISOString() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store dataset locally.'));
  });
}

export async function loadLocalDatasetRows(projectId: string): Promise<DataRow[] | null> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_DATASETS, 'readonly');
      const req = tx.objectStore(STORE_DATASETS).get(projectId);
      req.onsuccess = () => resolve((req.result as { rows: DataRow[] } | undefined)?.rows ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getStorageOverview(): Promise<{
  projectCount: number;
  estimatedBytesUsed: number;
  quotaBytes: number | null;
}> {
  const projects = await listStudioProjects();
  let estimatedBytesUsed = projects.reduce((s, p) => s + JSON.stringify(p).length * 2, 0);
  let quotaBytes: number | null = null;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') estimatedBytesUsed = est.usage;
      if (typeof est.quota === 'number') quotaBytes = est.quota;
    }
  } catch {
    // ignore
  }
  return { projectCount: projects.length, estimatedBytesUsed, quotaBytes };
}

export function setActiveStudioProjectId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    else localStorage.removeItem(ACTIVE_PROJECT_KEY);
  } catch {
    // ignore
  }
}

export function getActiveStudioProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*  Strict Model JSON Export / Import                                         */
/* -------------------------------------------------------------------------- */

export function serializeModelForExport(
  model: ModelArtifact,
  options: { includeTrainingRows?: boolean } = {},
): string {
  const sanitizedParams = { ...model.parameters };
  if (model.includesTrainingRows && !options.includeTrainingRows) {
    delete sanitizedParams.trainX;
    delete sanitizedParams.trainY;
  }
  const payload: ModelArtifact = {
    ...model,
    formatVersion: MODEL_EXPORT_FORMAT_VERSION,
    parameters: sanitizedParams,
    includesTrainingRows: Boolean(model.includesTrainingRows && options.includeTrainingRows),
  };
  return JSON.stringify(
    {
      learnmlModelExport: true,
      formatVersion: MODEL_EXPORT_FORMAT_VERSION,
      note: 'LearnML native JSON model format (not Python pickle, ONNX, or TensorFlow).',
      model: payload,
    },
    null,
    2,
  );
}

export function validateAndImportModelJson(rawJson: string): ModelArtifact {
  if (rawJson.length > 25 * 1024 * 1024) {
    throw new Error('Model JSON exceeds the 25 MB safety limit.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON syntax inside model file.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Model export must be a JSON object.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.learnmlModelExport !== true || !obj.model || typeof obj.model !== 'object') {
    throw new Error('File is not a recognised LearnML model export.');
  }
  if (Number(obj.formatVersion) !== MODEL_EXPORT_FORMAT_VERSION) {
    throw new Error(
      `Unsupported model format version "${String(obj.formatVersion)}". Expected version ${MODEL_EXPORT_FORMAT_VERSION}.`,
    );
  }
  const model = obj.model as ModelArtifact;
  if (!VALID_ALGO_IDS.has(model.algorithmId)) {
    throw new Error(`Unsupported or unknown algorithm identifier "${String(model.algorithmId)}".`);
  }
  if (!model.pipeline || !Array.isArray(model.pipeline.featureNamesOut)) {
    throw new Error('Model export is missing a valid fitted preprocessing pipeline.');
  }
  if (
    (model.algorithmId === 'knn-classifier' || model.algorithmId === 'knn-regressor') &&
    (!Array.isArray(model.parameters?.trainX) || !Array.isArray(model.parameters?.trainY))
  ) {
    throw new Error(
      'This KNN model export excluded stored training rows and cannot run predictions without them.',
    );
  }
  if (
    (model.algorithmId === 'linear-regression' || model.algorithmId === 'ridge-regression') &&
    (!Array.isArray(model.parameters?.weights) ||
      (model.parameters.weights as unknown[]).some((w) => typeof w !== 'number' || !Number.isFinite(w)))
  ) {
    throw new Error('Linear model weights contain invalid or non-finite numeric entries.');
  }
  return model;
}

export function serializeProjectForExport(project: StudioProject): string {
  return JSON.stringify(
    {
      learnmlProjectExport: true,
      schemaVersion: STUDIO_PROJECT_SCHEMA_VERSION,
      project,
    },
    null,
    2,
  );
}

export function validateAndImportProjectJson(rawJson: string): StudioProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON syntax inside project file.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj?.learnmlProjectExport !== true || !obj.project || typeof obj.project !== 'object') {
    throw new Error('File is not a recognised LearnML Studio project export.');
  }
  const p = obj.project as StudioProject;
  if (!p.id || !p.name || !p.pipeline || !p.trainingConfig) {
    throw new Error('Project file is missing required schema fields.');
  }
  return {
    ...p,
    id: `proj-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    updatedAt: new Date().toISOString(),
  };
}
