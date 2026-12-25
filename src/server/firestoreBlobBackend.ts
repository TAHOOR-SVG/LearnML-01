import crypto from 'node:crypto';
import { getFirebaseProjectId, readFirebaseProjectConfig } from './firebaseAdmin';
import { cloudEnabled, documentsUrl, resolveAccessToken } from './admin/cloudDirectory';
import {
  type BlobBackend,
  type BlobWithETag,
  type BlobWriteOptions,
  type BlobWriteResult,
  StorageUnavailableError,
  hasExplicitNetlifyBlobsEnv,
  NetlifyBlobsBackend,
  resolveBlobStoreName,
  resolveStoragePreference,
} from './blobAdapter';

export const FIRESTORE_STORE_COLLECTION = 'learnbitStore';
const CHUNK_BYTE_LIMIT = 750_000; // safely below Firestore 1 MiB document limit
const DEFAULT_CACHE_TTL_MS = 20_000;
const BILLING_CACHE_TTL_MS = 5_000;
const LIST_CACHE_TTL_MS = 15_000;
const MAX_CACHE_ENTRIES = 250;

export interface FirestoreRawResponse {
  ok: boolean;
  status: number;
  text: string;
}

export type FirestoreHttpFn = (url: string, init: RequestInit) => Promise<FirestoreRawResponse>;

interface FirestoreDocField {
  stringValue?: string;
  integerValue?: string;
  booleanValue?: boolean;
}

interface FirestoreDoc {
  name?: string;
  fields?: Record<string, FirestoreDocField>;
  updateTime?: string;
}

function hashKeyToDocId(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function firestoreDbRootUrl(): string {
  const database = readFirebaseProjectConfig().firestoreDatabaseId;
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new StorageUnavailableError('Firebase projectId is missing for Firestore storage.');
  }
  if (!database || database === '(default)') {
    throw new StorageUnavailableError(
      'Named Firestore database ID is required and "(default)" is forbidden.',
    );
  }
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(database)}/documents`;
}

function docNameFromId(collection: string, docId: string): string {
  const database = readFirebaseProjectConfig().firestoreDatabaseId;
  const projectId = getFirebaseProjectId();
  return `projects/${projectId}/databases/${database}/documents/${collection}/${docId}`;
}

async function defaultFirestoreHttp(url: string, init: RequestInit): Promise<FirestoreRawResponse> {
  const token = await resolveAccessToken();
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(7500),
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  return {
    ok: res.ok,
    status: res.status,
    text: await res.text(),
  };
}

function parseJsonSafe(raw: string): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isPreconditionFailure(res: FirestoreRawResponse): boolean {
  if (res.status === 409) return true;
  if (res.status === 400 || res.status === 404 || res.status === 412) {
    const parsed = parseJsonSafe(res.text);
    const err = parsed?.error as { status?: string; message?: string } | undefined;
    const status = String(err?.status || '');
    const msg = String(err?.message || '');
    if (
      status === 'FAILED_PRECONDITION' ||
      status === 'ALREADY_EXISTS' ||
      status === 'ABORTED' ||
      /precondition|already exists|does not match|update time|NOT_FOUND/i.test(msg)
    ) {
      return true;
    }
  }
  return false;
}

function splitUtf8IntoChunks(raw: string, maxBytes: number): string[] {
  const buf = Buffer.from(raw, 'utf8');
  if (buf.length <= maxBytes) return [raw];
  const chunks: string[] = [];
  let offset = 0;
  while (offset < raw.length) {
    let end = Math.min(raw.length, offset + maxBytes);
    while (end > offset && Buffer.byteLength(raw.slice(offset, end), 'utf8') > maxBytes) {
      end -= Math.max(1, Math.floor((end - offset) / 8));
    }
    if (end === offset) end = Math.min(raw.length, offset + 1);
    chunks.push(raw.slice(offset, end));
    offset = end;
  }
  return chunks;
}

interface CacheEntry {
  rawJson: string | null; // null represents cached miss
  etag: string;
  expiresAt: number;
}

/**
 * Durable production BlobBackend backed strictly by the named Firebase Firestore database
 * via pure REST API (zero native CJS/ESM Lambda incompatibilities with Netlify Functions).
 *
 * Includes:
 * - Strong optimistic concurrency (`onlyIfNew` & `onlyIfMatch`) via Firestore `:commit` preconditions.
 * - Automatic chunking for records larger than 750 KB.
 * - Short-TTL bounded in-memory caching to stay comfortably inside Firebase free-tier read quotas.
 * - Server-only `learnbitStore` collection (locked `allow read, write: if false;` in firestore.rules).
 */
export class FirestoreBlobBackend implements BlobBackend {
  readonly mode = 'firestore' as const;
  readonly storeName: string;
  private readonly collection: string;
  private readonly http: FirestoreHttpFn;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly cacheTtlMs: number;
  private listCache: { keys: string[]; expiresAt: number } | null = null;

  constructor(options?: {
    storeName?: string;
    collection?: string;
    http?: FirestoreHttpFn;
    cacheTtlMs?: number;
  }) {
    this.storeName =
      options?.storeName ||
      `firestore:${readFirebaseProjectConfig().firestoreDatabaseId || 'named-db'}`;
    this.collection = options?.collection || FIRESTORE_STORE_COLLECTION;
    this.http = options?.http || defaultFirestoreHttp;
    this.cacheTtlMs = options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  }

  private getKeyTtlMs(key: string): number {
    if (key.startsWith('billing/')) return Math.min(this.cacheTtlMs, BILLING_CACHE_TTL_MS);
    return this.cacheTtlMs;
  }

  private remember(key: string, rawJson: string | null, etag: string): void {
    if (this.cacheTtlMs <= 0) return;
    if (this.cache.size >= MAX_CACHE_ENTRIES && !this.cache.has(key)) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, {
      rawJson,
      etag,
      expiresAt: Date.now() + this.getKeyTtlMs(key),
    });
  }

  invalidateCache(key?: string): void {
    if (key) this.cache.delete(key);
    else this.cache.clear();
    this.listCache = null;
  }

  private async fetchRawDoc(key: string): Promise<{
    deleted: boolean;
    rawJson: string;
    etag: string;
    chunkCount: number;
  } | null> {
    const docId = hashKeyToDocId(key);
    const url = documentsUrl(`${this.collection}/${docId}`).toString();
    let res: FirestoreRawResponse;
    try {
      res = await this.http(url, { method: 'GET' });
    } catch (err) {
      throw new StorageUnavailableError(
        `Firestore storage read failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new StorageUnavailableError(
        `Firestore storage read failed (HTTP ${res.status}).`,
      );
    }
    const doc = parseJsonSafe(res.text) as FirestoreDoc | null;
    if (!doc?.fields) return null;
    const isDeleted = Boolean(doc.fields.deleted?.booleanValue);
    const etag = doc.updateTime || doc.fields.etag?.stringValue || '';
    if (isDeleted) {
      return { deleted: true, rawJson: '', etag, chunkCount: 0 };
    }
    const chunkCount = Number.parseInt(doc.fields.chunkCount?.integerValue || '0', 10) || 0;
    let rawJson = doc.fields.rawJson?.stringValue ?? '';
    if (chunkCount > 0) {
      const parts: string[] = [];
      for (let i = 0; i < chunkCount; i++) {
        const cUrl = documentsUrl(`${this.collection}/${docId}/chunks/${i}`).toString();
        const cRes = await this.http(cUrl, { method: 'GET' });
        if (!cRes.ok) {
          throw new StorageUnavailableError(
            `Firestore chunk read failed for key (HTTP ${cRes.status}).`,
          );
        }
        const cDoc = parseJsonSafe(cRes.text) as FirestoreDoc | null;
        parts.push(cDoc?.fields?.part?.stringValue ?? '');
      }
      rawJson = parts.join('');
    }
    return { deleted: false, rawJson, etag, chunkCount };
  }

  async getJSON<T>(key: string): Promise<T | null> {
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.rawJson === null ? null : (JSON.parse(cached.rawJson) as T);
    }
    const row = await this.fetchRawDoc(key);
    if (!row || row.deleted) {
      this.remember(key, null, '');
      return null;
    }
    this.remember(key, row.rawJson, row.etag);
    try {
      return JSON.parse(row.rawJson) as T;
    } catch {
      return null;
    }
  }

  async getWithETag<T>(key: string): Promise<BlobWithETag<T> | null> {
    // Always bypass cache on getWithETag so conditional CAS loops see authoritative updateTime.
    const row = await this.fetchRawDoc(key);
    if (!row || row.deleted) {
      this.remember(key, null, '');
      return null;
    }
    this.remember(key, row.rawJson, row.etag);
    try {
      return {
        data: JSON.parse(row.rawJson) as T,
        etag: row.etag,
      };
    } catch {
      return null;
    }
  }

  async isTombstoned(key: string): Promise<boolean> {
    const row = await this.fetchRawDoc(key);
    return Boolean(row?.deleted);
  }

  async setJSON(key: string, data: unknown, options?: BlobWriteOptions): Promise<BlobWriteResult> {
    const rawJson = JSON.stringify(data);
    const docId = hashKeyToDocId(key);
    const docName = docNameFromId(this.collection, docId);
    const newEtag = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const chunks = splitUtf8IntoChunks(rawJson, CHUNK_BYTE_LIMIT);
    const isChunked = chunks.length > 1;

    const currentDocument: Record<string, unknown> = {};
    if (options?.onlyIfNew) {
      currentDocument.exists = false;
    } else if (options?.onlyIfMatch) {
      currentDocument.updateTime = options.onlyIfMatch;
    }

    const writes: Array<Record<string, unknown>> = [];
    if (isChunked) {
      chunks.forEach((part, idx) => {
        writes.push({
          update: {
            name: `${docName}/chunks/${idx}`,
            fields: {
              part: { stringValue: part },
            },
          },
        });
      });
    }

    const metaWrite: Record<string, unknown> = {
      update: {
        name: docName,
        fields: {
          key: { stringValue: key },
          rawJson: { stringValue: isChunked ? '' : rawJson },
          chunkCount: { integerValue: String(isChunked ? chunks.length : 0) },
          deleted: { booleanValue: false },
          etag: { stringValue: newEtag },
          updatedAt: { stringValue: nowIso },
        },
      },
    };
    if (Object.keys(currentDocument).length > 0) {
      metaWrite.currentDocument = currentDocument;
    }
    writes.push(metaWrite);

    const commitUrl = `${firestoreDbRootUrl()}:commit`;
    let res: FirestoreRawResponse;
    try {
      res = await this.http(commitUrl, {
        method: 'POST',
        body: JSON.stringify({ writes }),
      });
    } catch (err) {
      throw new StorageUnavailableError(
        `Firestore storage write failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (!res.ok) {
      if (isPreconditionFailure(res)) {
        // When `onlyIfNew` encounters a tombstoned (deleted=true) doc, allow resurrecting cleanly
        if (options?.onlyIfNew) {
          const existing = await this.fetchRawDoc(key);
          if (existing?.deleted && existing.etag) {
            return this.setJSON(key, data, { onlyIfMatch: existing.etag });
          }
        }
        this.cache.delete(key);
        return { modified: false };
      }
      throw new StorageUnavailableError(
        `Firestore storage write failed (HTTP ${res.status}).`,
      );
    }

    const parsed = parseJsonSafe(res.text) as {
      writeResults?: Array<{ updateTime?: string }>;
    } | null;
    const writeResults = parsed?.writeResults || [];
    const metaResult = writeResults[writeResults.length - 1];
    const resolvedEtag = metaResult?.updateTime || newEtag;

    this.remember(key, rawJson, resolvedEtag);
    this.listCache = null;

    return { modified: true, etag: resolvedEtag };
  }

  async delete(key: string): Promise<void> {
    const docId = hashKeyToDocId(key);
    const docName = docNameFromId(this.collection, docId);
    const commitUrl = `${firestoreDbRootUrl()}:commit`;
    const body = {
      writes: [
        {
          update: {
            name: docName,
            fields: {
              key: { stringValue: key },
              rawJson: { stringValue: '' },
              chunkCount: { integerValue: '0' },
              deleted: { booleanValue: true },
              etag: { stringValue: crypto.randomUUID() },
              updatedAt: { stringValue: new Date().toISOString() },
            },
          },
        },
      ],
    };
    let res: FirestoreRawResponse;
    try {
      res = await this.http(commitUrl, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw new StorageUnavailableError(
        `Firestore storage delete failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    if (!res.ok) {
      throw new StorageUnavailableError(
        `Firestore storage delete failed (HTTP ${res.status}).`,
      );
    }
    this.remember(key, null, '');
    this.listCache = null;
  }

  private async fetchAllActiveKeys(): Promise<string[]> {
    if (this.listCache && this.listCache.expiresAt > Date.now()) {
      return this.listCache.keys;
    }
    const keys: string[] = [];
    let pageToken = '';
    for (let page = 0; page < 40; page++) {
      const url = documentsUrl(this.collection);
      url.searchParams.set('pageSize', '300');
      url.searchParams.append('mask.fieldPaths', 'key');
      url.searchParams.append('mask.fieldPaths', 'deleted');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      let res: FirestoreRawResponse;
      try {
        res = await this.http(url.toString(), { method: 'GET' });
      } catch (err) {
        throw new StorageUnavailableError(
          `Firestore storage list failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      if (!res.ok) {
        throw new StorageUnavailableError(
          `Firestore storage list failed (HTTP ${res.status}).`,
        );
      }
      const parsed = parseJsonSafe(res.text) as {
        documents?: FirestoreDoc[];
        nextPageToken?: string;
      } | null;
      for (const doc of parsed?.documents || []) {
        if (doc.fields?.deleted?.booleanValue) continue;
        const k = doc.fields?.key?.stringValue;
        if (k) keys.push(k);
      }
      pageToken = String(parsed?.nextPageToken || '');
      if (!pageToken) break;
    }
    this.listCache = { keys, expiresAt: Date.now() + LIST_CACHE_TTL_MS };
    return keys;
  }

  async listTombstonedKeys(): Promise<Set<string>> {
    const tombstones = new Set<string>();
    let pageToken = '';
    for (let page = 0; page < 20; page++) {
      const url = documentsUrl(this.collection);
      url.searchParams.set('pageSize', '300');
      url.searchParams.append('mask.fieldPaths', 'key');
      url.searchParams.append('mask.fieldPaths', 'deleted');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const res = await this.http(url.toString(), { method: 'GET' });
      if (!res.ok) break;
      const parsed = parseJsonSafe(res.text) as {
        documents?: FirestoreDoc[];
        nextPageToken?: string;
      } | null;
      for (const doc of parsed?.documents || []) {
        if (doc.fields?.deleted?.booleanValue && doc.fields?.key?.stringValue) {
          tombstones.add(doc.fields.key.stringValue);
        }
      }
      pageToken = String(parsed?.nextPageToken || '');
      if (!pageToken) break;
    }
    return tombstones;
  }

  async list(prefix?: string): Promise<string[]> {
    const all = await this.fetchAllActiveKeys();
    const filtered = prefix ? all.filter((k) => k.startsWith(prefix)) : all;
    return filtered.sort();
  }
}

/**
 * Dual-read safe migration backend:
 * - Reads & writes primarily to Firestore (durable, free-tier optimized).
 * - If a key is missing in Firestore and a legacy Netlify Blobs backend is reachable,
 *   reads from legacy WITHOUT deleting or mutating it, and lazily backfills into Firestore
 *   using `onlyIfNew: true` so newer Firestore writes are NEVER overwritten.
 * - If legacy Netlify Blobs is down/unreachable, the site keeps running smoothly on Firestore!
 */
export class DualReadMigrationBackend implements BlobBackend {
  readonly mode = 'firestore' as const;
  readonly storeName: string;
  readonly primary: FirestoreBlobBackend;
  readonly legacy: BlobBackend;

  constructor(primary: FirestoreBlobBackend, legacy: BlobBackend) {
    this.primary = primary;
    this.legacy = legacy;
    this.storeName = `${primary.storeName}+legacy(${legacy.storeName})`;
  }

  private async hydrateFromLegacy<T>(key: string): Promise<BlobWithETag<T> | null> {
    if (await this.primary.isTombstoned(key).catch(() => false)) {
      return null;
    }
    let legacyEntry: BlobWithETag<T> | null = null;
    try {
      legacyEntry = await this.legacy.getWithETag<T>(key);
    } catch {
      // Legacy Netlify Blobs outage must NEVER bring down Firestore runtime!
      return null;
    }
    if (!legacyEntry) return null;

    // Best-effort copy-on-read into Firestore without overwriting newer records.
    try {
      const wrote = await this.primary.setJSON(key, legacyEntry.data, { onlyIfNew: true });
      if (wrote.modified && wrote.etag) {
        return { data: legacyEntry.data, etag: wrote.etag };
      }
      // Race: another writer just inserted it into Firestore — return authoritative primary.
      const authoritative = await this.primary.getWithETag<T>(key);
      return authoritative || legacyEntry;
    } catch {
      return legacyEntry;
    }
  }

  async getJSON<T>(key: string): Promise<T | null> {
    const val = await this.primary.getJSON<T>(key);
    if (val !== null) return val;
    const hydrated = await this.hydrateFromLegacy<T>(key);
    return hydrated ? hydrated.data : null;
  }

  async getWithETag<T>(key: string): Promise<BlobWithETag<T> | null> {
    const val = await this.primary.getWithETag<T>(key);
    if (val !== null) return val;
    return this.hydrateFromLegacy<T>(key);
  }

  async setJSON(key: string, data: unknown, options?: BlobWriteOptions): Promise<BlobWriteResult> {
    if (options?.onlyIfNew) {
      // Ensure we don't blindly overwrite an existing legacy key before checking legacy.
      const existing = await this.primary.getWithETag(key);
      if (!existing && !(await this.primary.isTombstoned(key).catch(() => false))) {
        const legacyHit = await this.legacy.getJSON(key).catch(() => null);
        if (legacyHit !== null) {
          await this.primary.setJSON(key, legacyHit, { onlyIfNew: true }).catch(() => {});
          return { modified: false };
        }
      }
    }
    return this.primary.setJSON(key, data, options);
  }

  async delete(key: string): Promise<void> {
    await this.primary.delete(key);
  }

  async list(prefix?: string): Promise<string[]> {
    const [primaryKeys, legacyKeys, tombstones] = await Promise.all([
      this.primary.list(prefix),
      this.legacy.list(prefix).catch(() => [] as string[]),
      this.primary.listTombstonedKeys().catch(() => new Set<string>()),
    ]);
    const merged = new Set<string>(primaryKeys);
    for (const k of legacyKeys) {
      if (!tombstones.has(k)) merged.add(k);
    }
    return Array.from(merged).sort();
  }
}

export interface MigrationReport {
  dryRun: boolean;
  prefix: string | null;
  scanned: number;
  migrated: number;
  skippedExisting: number;
  skippedTombstoned: number;
  failed: number;
  sampleKeys: string[];
  errors: string[];
  completedAt: string;
}

/**
 * Safely copies missing records from a legacy backend (e.g., Netlify Blobs) into Firestore.
 * NEVER deletes or mutates legacy records and NEVER overwrites newer Firestore records.
 */
export async function migrateLegacyToFirestore(
  primary: FirestoreBlobBackend,
  legacy: BlobBackend,
  options?: { dryRun?: boolean; prefix?: string; limit?: number },
): Promise<MigrationReport> {
  const dryRun = Boolean(options?.dryRun);
  const prefix = options?.prefix?.trim() || undefined;
  const maxItems = Math.max(1, Math.min(2000, options?.limit ?? 500));

  const legacyKeys = (await legacy.list(prefix)).slice(0, maxItems);
  const tombstones = await primary.listTombstonedKeys().catch(() => new Set<string>());

  let migrated = 0;
  let skippedExisting = 0;
  let skippedTombstoned = 0;
  let failed = 0;
  const sampleKeys: string[] = [];
  const errors: string[] = [];

  for (const key of legacyKeys) {
    if (sampleKeys.length < 15) sampleKeys.push(key);
    if (tombstones.has(key)) {
      skippedTombstoned++;
      continue;
    }
    try {
      const existing = await primary.getJSON(key);
      if (existing !== null) {
        skippedExisting++;
        continue;
      }
      if (dryRun) {
        migrated++;
        continue;
      }
      const data = await legacy.getJSON(key);
      if (data === null) {
        skippedExisting++;
        continue;
      }
      const res = await primary.setJSON(key, data, { onlyIfNew: true });
      if (res.modified) migrated++;
      else skippedExisting++;
    } catch (err) {
      failed++;
      if (errors.length < 10) {
        errors.push(`${key}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return {
    dryRun,
    prefix: prefix || null,
    scanned: legacyKeys.length,
    migrated,
    skippedExisting,
    skippedTombstoned,
    failed,
    sampleKeys,
    errors,
    completedAt: new Date().toISOString(),
  };
}

/**
 * Selects the authoritative production durable backend:
 * 1. If LEARNBIT_STORAGE_BACKEND=netlify_blobs -> NetlifyBlobsBackend.
 * 2. If LEARNBIT_STORAGE_BACKEND=firestore OR Firebase service credentials exist -> FirestoreBlobBackend
 *    (wrapped with DualReadMigrationBackend if Netlify Blobs env is also present, unless disabled).
 * 3. Else NetlifyBlobsBackend (preserves compatibility during staged rollout).
 */
export function createProductionDurableBackend(
  env: NodeJS.ProcessEnv = process.env,
): BlobBackend {
  const pref = resolveStoragePreference(env);
  const storeName = resolveBlobStoreName(env);
  const canUseFirestore = pref === 'firestore' || (pref === 'auto' && cloudEnabled(env));

  if (canUseFirestore) {
    const primary = new FirestoreBlobBackend({ storeName: `firestore:${readFirebaseProjectConfig().firestoreDatabaseId || 'named-db'}` });
    const bridgeAllowed =
      env.LEARNBIT_DISABLE_BLOBS_MIGRATION !== 'true' && hasExplicitNetlifyBlobsEnv(env);
    if (bridgeAllowed) {
      const legacy = new NetlifyBlobsBackend({ storeName });
      return new DualReadMigrationBackend(primary, legacy);
    }
    return primary;
  }

  return new NetlifyBlobsBackend({ storeName });
}
