import type {
  LearningMode,
  SavedSimulationSnapshot,
  VisualiserSlug,
  VisualiserStorageState,
} from '../types/visualiser';

const VISUALISER_STORAGE_KEY = 'learnml_visualise_v1';

const DEFAULT_STATE: VisualiserStorageState = {
  version: 1,
  bookmarkedSlugs: [],
  recentlyExploredSlugs: [],
  completedChallengeIds: [],
  preferredMode: 'understand',
  snapshots: [],
};

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function createSeededRng(seedInput: number): () => number {
  let state = (Math.floor(seedInput) >>> 0) || 1337;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function readVisualiserStorage(): VisualiserStorageState {
  if (!hasStorage()) return { ...DEFAULT_STATE };
  try {
    const raw = window.localStorage.getItem(VISUALISER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<VisualiserStorageState>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return {
      version: 1,
      bookmarkedSlugs: Array.isArray(parsed.bookmarkedSlugs)
        ? parsed.bookmarkedSlugs
        : [],
      recentlyExploredSlugs: Array.isArray(parsed.recentlyExploredSlugs)
        ? parsed.recentlyExploredSlugs
        : [],
      completedChallengeIds: Array.isArray(parsed.completedChallengeIds)
        ? parsed.completedChallengeIds
        : [],
      preferredMode:
        parsed.preferredMode === 'understand' ||
        parsed.preferredMode === 'experiment' ||
        parsed.preferredMode === 'deep-dive'
          ? parsed.preferredMode
          : 'understand',
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots.slice(0, 40) : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function writeVisualiserStorage(next: VisualiserStorageState): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(VISUALISER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function recordRecentVisualiser(slug: VisualiserSlug): VisualiserStorageState {
  const cur = readVisualiserStorage();
  const deduped = [slug, ...cur.recentlyExploredSlugs.filter((s) => s !== slug)].slice(0, 12);
  const next = { ...cur, recentlyExploredSlugs: deduped };
  writeVisualiserStorage(next);
  return next;
}

export function toggleBookmarkVisualiser(slug: VisualiserSlug): VisualiserStorageState {
  const cur = readVisualiserStorage();
  const exists = cur.bookmarkedSlugs.includes(slug);
  const bookmarkedSlugs = exists
    ? cur.bookmarkedSlugs.filter((s) => s !== slug)
    : [slug, ...cur.bookmarkedSlugs];
  const next = { ...cur, bookmarkedSlugs };
  writeVisualiserStorage(next);
  return next;
}

export function markChallengeCompleted(challengeId: string): VisualiserStorageState {
  const cur = readVisualiserStorage();
  if (cur.completedChallengeIds.includes(challengeId)) return cur;
  const next = {
    ...cur,
    completedChallengeIds: [...cur.completedChallengeIds, challengeId],
  };
  writeVisualiserStorage(next);
  return next;
}

export function setStoredLearningMode(mode: LearningMode): VisualiserStorageState {
  const cur = readVisualiserStorage();
  const next = { ...cur, preferredMode: mode };
  writeVisualiserStorage(next);
  return next;
}

export function saveVisualiserSnapshot(
  snapshot: Omit<SavedSimulationSnapshot, 'id' | 'createdAt'>,
): VisualiserStorageState {
  const cur = readVisualiserStorage();
  const entry: SavedSimulationSnapshot = {
    ...snapshot,
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const next = {
    ...cur,
    snapshots: [entry, ...cur.snapshots].slice(0, 30),
  };
  writeVisualiserStorage(next);
  return next;
}

export function deleteVisualiserSnapshot(id: string): VisualiserStorageState {
  const cur = readVisualiserStorage();
  const next = {
    ...cur,
    snapshots: cur.snapshots.filter((s) => s.id !== id),
  };
  writeVisualiserStorage(next);
  return next;
}
