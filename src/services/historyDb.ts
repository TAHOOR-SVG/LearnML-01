import type { ExperimentHistoryRecord, ExperimentType } from '../types';

const DB_NAME = 'learnml_history_db';
const DB_VERSION = 1;
const STORE_NAME = 'experiments';
const FALLBACK_KEY = 'learnml_experiment_history_v1';
const MAX_RECORDS = 100;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('type', 'type', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallback(): ExperimentHistoryRecord[] {
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallback(records: ExperimentHistoryRecord[]): void {
  try {
    // Strip heavy image payloads from localStorage mirror so quota is never exceeded
    const light = records.slice(0, MAX_RECORDS).map((r) => ({
      ...r,
      imageDataUrl: undefined,
      processedImageDataUrl: undefined,
    }));
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(light));
  } catch {
    // Graceful degradation on quota exhaustion
  }
}

export async function readHistoryRecords(): Promise<ExperimentHistoryRecord[]> {
  const db = await openDb();
  if (!db) {
    return readFallback();
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as ExperimentHistoryRecord[]) || [];
        rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        resolve(rows);
      };
      req.onerror = () => resolve(readFallback());
    } catch {
      resolve(readFallback());
    }
  });
}

export async function saveHistoryRecord(
  record: Omit<ExperimentHistoryRecord, 'id' | 'timestamp'> & {
    id?: string;
    timestamp?: string;
  },
): Promise<ExperimentHistoryRecord[]> {
  const full: ExperimentHistoryRecord = {
    ...record,
    id: record.id ?? `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: record.timestamp ?? new Date().toISOString(),
  };

  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(full);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const all = await readHistoryRecords();
  const existingWithNew = all.some((r) => r.id === full.id)
    ? all
    : [full, ...all].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  // Enforce MAX_RECORDS retention cap in IndexedDB
  if (db && existingWithNew.length > MAX_RECORDS) {
    const toDelete = existingWithNew.slice(MAX_RECORDS);
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const item of toDelete) {
          store.delete(item.id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const trimmed = existingWithNew.slice(0, MAX_RECORDS);
  writeFallback(trimmed);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('learnml.history'));
  }
  return trimmed;
}

export async function deleteHistoryRecord(
  id: string,
): Promise<ExperimentHistoryRecord[]> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  const remaining = (await readHistoryRecords()).filter((r) => r.id !== id);
  writeFallback(remaining);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('learnml.history'));
  }
  return remaining;
}

export async function clearHistoryRecords(): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  try {
    window.localStorage.removeItem(FALLBACK_KEY);
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('learnml.history'));
  }
}

export function formatExperimentTypeLabel(type: ExperimentType): string {
  switch (type) {
    case 'digit':
      return 'Handwriting Digits';
    case 'spam':
      return 'SMS Spam Filter';
    case 'movie':
      return 'Movie Recommender';
    case 'knn':
      return 'KNN Playground';
    case 'train':
      return 'Train Fruit Model';
  }
}

export function buildHistoryCsv(records: ExperimentHistoryRecord[]): string {
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = [
    'ID',
    'Timestamp',
    'Experiment',
    'Input Summary',
    'Prediction',
    'Model Score',
    'Comparison',
    'Feedback',
  ].join(',');
  const rows = records.map((r) =>
    [
      escape(r.id),
      escape(r.timestamp),
      escape(formatExperimentTypeLabel(r.type)),
      escape(r.inputSummary),
      escape(r.prediction),
      r.score !== null && Number.isFinite(r.score)
        ? `${(r.score * 100).toFixed(1)}%`
        : '',
      escape(r.comparisonSummary || ''),
      escape(r.feedback || ''),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
