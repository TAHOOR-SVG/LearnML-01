import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getStore } from '@netlify/blobs';
import { canonicalizeCourseId } from './exam/programs';

export type StoragePersistenceMode = 'netlify_blobs' | 'firestore' | 'file' | 'memory';

export function isDurableStorageMode(mode: StoragePersistenceMode | string | undefined): boolean {
  return mode === 'firestore' || mode === 'netlify_blobs';
}

export function resolveStoragePreference(
  env: NodeJS.ProcessEnv = process.env,
): 'auto' | 'firestore' | 'netlify_blobs' {
  const raw = String(env.LEARNBIT_STORAGE_BACKEND || '').trim().toLowerCase();
  if (raw === 'firestore') return 'firestore';
  if (raw === 'netlify_blobs' || raw === 'netlify-blobs' || raw === 'blobs') return 'netlify_blobs';
  return 'auto';
}

export class StorageUnavailableError extends Error {
  readonly statusCode = 503;
  readonly code = 'storage_unavailable';

  constructor(
    message = 'Certification storage is temporarily unavailable. Please try again shortly.',
  ) {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

export function isStorageUnavailableError(err: unknown): err is StorageUnavailableError {
  return (
    err instanceof StorageUnavailableError ||
    (Boolean(err) &&
      typeof err === 'object' &&
      (err as { code?: unknown }).code === 'storage_unavailable')
  );
}

export interface BlobWriteOptions {
  onlyIfNew?: boolean;
  onlyIfMatch?: string;
}

export interface BlobWriteResult {
  modified: boolean;
  etag?: string;
}

export interface BlobWithETag<T> {
  data: T;
  etag: string;
}

export interface BlobBackend {
  readonly mode: StoragePersistenceMode;
  readonly storeName: string;
  getJSON<T>(key: string): Promise<T | null>;
  getWithETag<T>(key: string): Promise<BlobWithETag<T> | null>;
  setJSON(key: string, data: unknown, options?: BlobWriteOptions): Promise<BlobWriteResult>;
  delete(key: string): Promise<void>;
  list(prefix?: string): Promise<string[]>;
}

function sanitizeSlug(raw: string | undefined, maxLen = 24): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
  return cleaned || 'default';
}

function validateStoreName(name: string): string {
  if (!name || name.includes('/') || name.includes('%2F')) {
    throw new Error(`Invalid Netlify Blobs store name: ${name}`);
  }
  if (Buffer.byteLength(name, 'utf8') > 64) {
    return name.slice(0, 64);
  }
  return name;
}

/**
 * Resolves an environment-isolated site-wide Netlify Blobs store name.
 * Deploy previews and branch deploys NEVER write to or mutate production records.
 */
export function resolveBlobStoreName(env: NodeJS.ProcessEnv = process.env): string {
  const context = String(env.CONTEXT || '').trim().toLowerCase();

  if (context === 'production') {
    return 'learnbit-cert-production';
  }
  if (context === 'deploy-preview') {
    const prSlug = sanitizeSlug(env.REVIEW_ID || env.DEPLOY_ID || 'preview', 20);
    return validateStoreName(`learnbit-cert-preview-${prSlug}`);
  }
  if (context === 'branch-deploy') {
    const branchSlug = sanitizeSlug(env.BRANCH || env.HEAD || 'branch', 24);
    return validateStoreName(`learnbit-cert-branch-${branchSlug}`);
  }
  if (context === 'dev' || env.NETLIFY_DEV === 'true' || env.NETLIFY_LOCAL === 'true') {
    return 'learnbit-cert-dev';
  }
  if (env.NETLIFY === 'true' || env.AWS_LAMBDA_FUNCTION_NAME || env.NODE_ENV === 'production') {
    return 'learnbit-cert-production';
  }
  return 'learnbit-cert-dev';
}

export function isProductionDurableRequired(env: NodeJS.ProcessEnv = process.env): boolean {
  const context = String(env.CONTEXT || '').trim().toLowerCase();
  if (context === 'dev' || env.NETLIFY_DEV === 'true' || env.NETLIFY_LOCAL === 'true') {
    return false;
  }
  return (
    env.NETLIFY === 'true' ||
    context === 'production' ||
    context === 'deploy-preview' ||
    context === 'branch-deploy' ||
    Boolean(env.AWS_LAMBDA_FUNCTION_NAME) ||
    env.NODE_ENV === 'production'
  );
}

export function hasExplicitNetlifyBlobsEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  if (Boolean((globalThis as Record<string, unknown>).netlifyBlobsContext)) {
    return true;
  }
  if (typeof env.NETLIFY_BLOBS_CONTEXT === 'string' && env.NETLIFY_BLOBS_CONTEXT.trim().length > 0) {
    return true;
  }
  if (
    typeof env.NETLIFY_SITE_ID === 'string' &&
    env.NETLIFY_SITE_ID.trim().length > 0 &&
    typeof env.NETLIFY_AUTH_TOKEN === 'string' &&
    env.NETLIFY_AUTH_TOKEN.trim().length > 0
  ) {
    return true;
  }
  return false;
}

export interface NetlifyStoreLike {
  getWithMetadata(
    key: string,
    options: { type: 'json'; consistency?: 'eventual' | 'strong' },
  ): Promise<{ data: unknown; etag?: string } | null>;
  setJSON(
    key: string,
    data: unknown,
    options?: BlobWriteOptions,
  ): Promise<{ modified: boolean; etag?: string }>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string }): Promise<{ blobs: Array<{ key: string }> }>;
}

/**
 * Production authoritative backend backed strictly by site-wide Netlify Blobs (`getStore`)
 * with strong consistency and atomic conditional writes (`onlyIfNew` / `onlyIfMatch`).
 * Never uses deploy-scoped stores (`getDeployStore`) and never falls back to `/tmp` or memory.
 */
export class NetlifyBlobsBackend implements BlobBackend {
  readonly mode = 'netlify_blobs' as const;
  readonly storeName: string;
  private storeFactory?: (opts: { name: string; consistency: 'strong' }) => NetlifyStoreLike;

  constructor(options?: {
    storeName?: string;
    storeFactory?: (opts: { name: string; consistency: 'strong' }) => NetlifyStoreLike;
  }) {
    this.storeName = validateStoreName(options?.storeName || resolveBlobStoreName());
    this.storeFactory = options?.storeFactory;
  }

  private openStore(): NetlifyStoreLike {
    try {
      if (this.storeFactory) {
        return this.storeFactory({ name: this.storeName, consistency: 'strong' });
      }
      const envSiteId = process.env.NETLIFY_SITE_ID?.trim();
      const envToken = process.env.NETLIFY_AUTH_TOKEN?.trim();
      if (
        !(globalThis as Record<string, unknown>).netlifyBlobsContext &&
        !process.env.NETLIFY_BLOBS_CONTEXT &&
        envSiteId &&
        envToken
      ) {
        return getStore({
          name: this.storeName,
          consistency: 'strong',
          siteID: envSiteId,
          token: envToken,
        }) as unknown as NetlifyStoreLike;
      }
      return getStore({
        name: this.storeName,
        consistency: 'strong',
      }) as unknown as NetlifyStoreLike;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Netlify Blobs unavailable';
      throw new StorageUnavailableError(
        `Durable certification storage is unavailable (${msg}).`,
      );
    }
  }

  private wrapError(err: unknown, op: string): never {
    if (err instanceof StorageUnavailableError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    throw new StorageUnavailableError(
      `Durable certification storage failed during ${op}: ${msg}`,
    );
  }

  async getJSON<T>(key: string): Promise<T | null> {
    const res = await this.getWithETag<T>(key);
    return res ? res.data : null;
  }

  async getWithETag<T>(key: string): Promise<BlobWithETag<T> | null> {
    const store = this.openStore();
    try {
      const entry = await store.getWithMetadata(key, { type: 'json', consistency: 'strong' });
      if (!entry || entry.data === null || entry.data === undefined) return null;
      return {
        data: entry.data as T,
        etag: entry.etag || '',
      };
    } catch (err) {
      this.wrapError(err, 'read');
    }
  }

  async setJSON(key: string, data: unknown, options?: BlobWriteOptions): Promise<BlobWriteResult> {
    const store = this.openStore();
    try {
      const res = await store.setJSON(key, data, options);
      return {
        modified: Boolean(res?.modified),
        etag: res?.etag,
      };
    } catch (err) {
      this.wrapError(err, 'write');
    }
  }

  async delete(key: string): Promise<void> {
    const store = this.openStore();
    try {
      await store.delete(key);
    } catch (err) {
      this.wrapError(err, 'delete');
    }
  }

  async list(prefix?: string): Promise<string[]> {
    const store = this.openStore();
    try {
      const res = await store.list(prefix ? { prefix } : undefined);
      return (res?.blobs || []).map((b) => b.key).filter(Boolean);
    } catch (err) {
      this.wrapError(err, 'list');
    }
  }
}

interface StoredBlobEntry {
  rawJson: string;
  etag: string;
}

/**
 * In-memory strong-consistency conditional blob store for isolated unit & concurrency tests.
 * Faithful implementation of `onlyIfNew`, `onlyIfMatch`, ETag generation, and failure injection.
 */
export class MemoryBlobBackend implements BlobBackend {
  readonly mode: StoragePersistenceMode;
  readonly storeName: string;
  protected entries = new Map<string, StoredBlobEntry>();
  private beforeSetHook?: (key: string, data: unknown, options?: BlobWriteOptions) => void;

  constructor(options?: {
    mode?: StoragePersistenceMode;
    storeName?: string;
  }) {
    this.mode = options?.mode ?? 'memory';
    this.storeName = options?.storeName ?? 'learnbit-cert-dev';
  }

  setBeforeSetHook(hook?: (key: string, data: unknown, options?: BlobWriteOptions) => void) {
    this.beforeSetHook = hook;
  }

  private computeETag(rawJson: string): string {
    return crypto.createHash('sha256').update(rawJson).digest('hex').slice(0, 24);
  }

  setRawSync(key: string, data: unknown): string {
    const rawJson = JSON.stringify(data);
    const etag = this.computeETag(rawJson);
    this.entries.set(key, { rawJson, etag });
    return etag;
  }

  setRawEntrySync(key: string, rawJson: string, etag?: string) {
    this.entries.set(key, {
      rawJson,
      etag: etag || this.computeETag(rawJson),
    });
  }

  exportRawEntries(): Record<string, { rawJson: string; etag: string }> {
    const out: Record<string, { rawJson: string; etag: string }> = {};
    for (const [k, v] of this.entries.entries()) {
      out[k] = { rawJson: v.rawJson, etag: v.etag };
    }
    return out;
  }

  async getJSON<T>(key: string): Promise<T | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    return JSON.parse(entry.rawJson) as T;
  }

  async getWithETag<T>(key: string): Promise<BlobWithETag<T> | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    return {
      data: JSON.parse(entry.rawJson) as T,
      etag: entry.etag,
    };
  }

  async setJSON(key: string, data: unknown, options?: BlobWriteOptions): Promise<BlobWriteResult> {
    if (this.beforeSetHook) {
      this.beforeSetHook(key, data, options);
    }
    const existing = this.entries.get(key);
    if (options?.onlyIfNew && existing) {
      return { modified: false };
    }
    if (options?.onlyIfMatch !== undefined) {
      if (!existing || existing.etag !== options.onlyIfMatch) {
        return { modified: false };
      }
    }
    const rawJson = JSON.stringify(data);
    const etag = this.computeETag(rawJson);
    this.entries.set(key, { rawJson, etag });
    return { modified: true, etag };
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }

  async list(prefix?: string): Promise<string[]> {
    const keys = Array.from(this.entries.keys()).sort();
    return prefix ? keys.filter((k) => k.startsWith(prefix)) : keys;
  }
}

export interface LegacyPersistedShapeV1 {
  version: 1;
  progress?: Record<
    string,
    {
      completedLessonKeys?: string[];
      completedActivityIds?: string[];
      legacyCheckpointSyncedAt?: string | null;
      confirmedCertificateName?: string | null;
      nameUpdatedAt?: string | null;
    }
  >;
  attempts?: Record<string, Record<string, unknown> & { uid?: string; courseId?: string; attemptId?: string }>;
  certificates?: Record<
    string,
    Record<string, unknown> & {
      certificateId?: string;
      verificationId?: string;
      uid?: string;
      courseId?: string;
      status?: string;
      isSample?: boolean;
    }
  >;
  correctionRequests?: Array<Record<string, unknown> & { requestId?: string; certificateId?: string }>;
  auditLogs?: Array<Record<string, unknown>>;
}

interface BlobFileSnapshotV2 {
  version: 2;
  entries: Record<string, { rawJson: string; etag: string }>;
}

/**
 * Local non-production disk-backed blob store for local development (`npm run dev`)
 * and unit tests that pass `{ filePath }`. Refuses instantiation in production environments.
 */
export class FileBlobBackend extends MemoryBlobBackend {
  readonly filePath: string;
  private flushQueue: Promise<void> = Promise.resolve();

  constructor(filePath: string, storeName = 'learnbit-cert-dev') {
    if (isProductionDurableRequired()) {
      throw new StorageUnavailableError(
        'Local file-backed certification storage is disabled in production. Configure Netlify Blobs.',
      );
    }
    super({ mode: 'file', storeName });
    this.filePath = filePath;
    this.loadFromDisk();
  }

  private loadFromDisk() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) return;
    const raw = fs.readFileSync(this.filePath, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as BlobFileSnapshotV2 | LegacyPersistedShapeV1;

    if (parsed && (parsed as BlobFileSnapshotV2).version === 2) {
      const v2 = parsed as BlobFileSnapshotV2;
      for (const [k, entry] of Object.entries(v2.entries || {})) {
        if (entry && typeof entry.rawJson === 'string') {
          this.setRawEntrySync(k, entry.rawJson, entry.etag);
        }
      }
      return;
    }

    if (parsed && (parsed as LegacyPersistedShapeV1).version === 1) {
      this.hydrateLegacyV1(parsed as LegacyPersistedShapeV1);
    }
  }

  private hydrateLegacyV1(legacy: LegacyPersistedShapeV1) {
    for (const [rawKey, prog] of Object.entries(legacy.progress || {})) {
      const sepIdx = rawKey.indexOf('::');
      if (sepIdx <= 0) continue;
      const uid = rawKey.slice(0, sepIdx);
      const courseId = canonicalizeCourseId(rawKey.slice(sepIdx + 2));
      this.setRawSync(`progress/${encodeURIComponent(uid)}/${encodeURIComponent(courseId)}`, prog);
    }

    const attemptsByUserCourse = new Map<string, Array<Record<string, unknown>>>();
    for (const att of Object.values(legacy.attempts || {})) {
      if (!att || typeof att.uid !== 'string' || typeof att.attemptId !== 'string') continue;
      const courseId = canonicalizeCourseId(String(att.courseId || 'ml-foundations-and-applications'));
      const bucketKey = `user-exams/${encodeURIComponent(att.uid)}/${encodeURIComponent(courseId)}`;
      const list = attemptsByUserCourse.get(bucketKey) || [];
      list.push(att);
      attemptsByUserCourse.set(bucketKey, list);
      this.setRawSync(`attempt-ref/${encodeURIComponent(att.attemptId)}`, {
        uid: att.uid,
        courseId,
      });
    }
    for (const [bucketKey, list] of attemptsByUserCourse.entries()) {
      this.setRawSync(bucketKey, { version: 1, attempts: list });
    }

    const certsByUser = new Map<string, Set<string>>();
    for (const cert of Object.values(legacy.certificates || {})) {
      if (
        !cert ||
        cert.isSample ||
        typeof cert.certificateId !== 'string' ||
        typeof cert.verificationId !== 'string' ||
        typeof cert.uid !== 'string'
      ) {
        continue;
      }
      const courseId = canonicalizeCourseId(String(cert.courseId || 'ml-foundations-and-applications'));
      const cid = cert.certificateId.trim().toUpperCase();
      const vid = cert.verificationId.trim().toUpperCase();
      this.setRawSync(`cert/${cid}`, cert);
      this.setRawSync(`verify/${vid}`, { certificateId: cid, verificationId: vid });
      const userSet = certsByUser.get(cert.uid) || new Set<string>();
      userSet.add(cid);
      certsByUser.set(cert.uid, userSet);

      const ownerKey = `cert-owner/${encodeURIComponent(cert.uid)}/${encodeURIComponent(courseId)}`;
      if (cert.status === 'valid' || !this.entries.has(ownerKey)) {
        this.setRawSync(ownerKey, {
          version: 1,
          uid: cert.uid,
          courseId,
          attemptId: String(cert.attemptId || ''),
          certificateId: cid,
          verificationId: vid,
          status: cert.status === 'revoked' ? 'revoked' : 'valid',
          finalized: true,
          createdAt: String(cert.issuedAt || new Date().toISOString()),
          initialCertificate: cert,
        });
      }
    }
    for (const [uid, cids] of certsByUser.entries()) {
      this.setRawSync(`user-certs/${encodeURIComponent(uid)}`, {
        certificateIds: Array.from(cids),
      });
    }

    const correctionsByCert = new Map<string, Array<Record<string, unknown>>>();
    for (const req of legacy.correctionRequests || []) {
      if (!req || typeof req.requestId !== 'string' || typeof req.certificateId !== 'string') continue;
      this.setRawSync(`correction/${req.requestId}`, req);
      const cid = req.certificateId.trim().toUpperCase();
      const list = correctionsByCert.get(cid) || [];
      list.push(req);
      correctionsByCert.set(cid, list);
    }
    for (const [cid, list] of correctionsByCert.entries()) {
      this.setRawSync(`cert-corrections/${cid}`, { requests: list });
    }

    if (Array.isArray(legacy.auditLogs) && legacy.auditLogs.length > 0) {
      this.setRawSync('audit/recent', {
        events: legacy.auditLogs.slice(-500),
      });
    }
  }

  private writeSnapshotToDisk() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const shape: BlobFileSnapshotV2 = {
      version: 2,
      entries: this.exportRawEntries(),
    };
    const tmp = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(shape), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
  }

  private enqueueDiskFlush(): Promise<void> {
    const run = this.flushQueue.then(() => this.writeSnapshotToDisk());
    this.flushQueue = run.catch(() => {});
    return run;
  }

  override async setJSON(
    key: string,
    data: unknown,
    options?: BlobWriteOptions,
  ): Promise<BlobWriteResult> {
    const res = await super.setJSON(key, data, options);
    if (res.modified) {
      await this.enqueueDiskFlush();
    }
    return res;
  }

  override async delete(key: string): Promise<void> {
    await super.delete(key);
    await this.enqueueDiskFlush();
  }
}

/**
 * Safety guard for automated tests: refuses any backend targeting live Netlify Blobs
 * or shared local application store files (`.learnml-*-store.json`).
 */
export function assertSafeTestBackend(backend: BlobBackend, label = 'test backend'): void {
  if (isDurableStorageMode(backend.mode)) {
    throw new Error(
      `Unsafe ${label}: automated tests must never target production durable storage (${backend.mode}).`,
    );
  }
  if (backend instanceof FileBlobBackend) {
    const base = path.basename(backend.filePath);
    if (/^\.learnml-(admin|cert|quota)/i.test(base)) {
      throw new Error(
        `Unsafe ${label}: automated tests must never write to shared application store "${base}".`,
      );
    }
  }
}

