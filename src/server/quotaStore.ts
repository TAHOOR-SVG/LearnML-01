import fs from 'node:fs';
import path from 'node:path';

export type QuotaBucket = 'chat' | 'practice' | 'interview';

export interface BucketStatus {
  used: number;
  limit: number;
  remaining: number;
}

export interface UsageSummary {
  dateUtc: string;
  resetsAtUtc: string;
  tier: 'authenticated';
  persistenceMode: 'file' | 'memory';
  chat: BucketStatus;
  practice: BucketStatus;
  interview: BucketStatus;
}

export interface QuotaReservation {
  allowed: boolean;
  duplicate?: boolean;
  reason?: string;
  usage: UsageSummary;
  rollback: () => void;
}

interface QuotaRecord {
  dateUtc: string;
  chat: number;
  practice: number;
  interview: number;
}

interface StoreShape {
  records: Record<string, QuotaRecord>;
}

const IDEMPOTENCY_TTL_MS = 30_000;
const STORE_PATH = path.resolve(process.cwd(), '.learnml-quota.json');

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getNextUtcResetIso(): string {
  const now = new Date();
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  );
  return next.toISOString();
}

function getLimits(): Record<QuotaBucket, number> {
  return {
    chat: parsePositiveInt(process.env.AI_DAILY_REQUEST_LIMIT, 20),
    practice: parsePositiveInt(process.env.AI_DAILY_PRACTICE_LIMIT, 3),
    interview: parsePositiveInt(process.env.AI_DAILY_INTERVIEW_LIMIT, 1),
  };
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
}

export class QuotaStore {
  private records = new Map<string, QuotaRecord>();
  private recentRequests = new Map<string, number>();
  private persistenceMode: 'file' | 'memory' = 'memory';
  private lock: Promise<void> = Promise.resolve();
  private filePath: string | null;

  constructor(options?: { filePath?: string | null }) {
    this.filePath =
      options && 'filePath' in options
        ? options.filePath ?? null
        : process.env.NETLIFY === 'true' || process.env.AWS_LAMBDA_FUNCTION_NAME
          ? null
          : STORE_PATH;
    this.loadFromDisk();
  }

  private loadFromDisk() {
    if (!this.filePath) {
      this.persistenceMode = 'memory';
      return;
    }
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as StoreShape;
        const today = getUtcDateKey();
        for (const [key, rec] of Object.entries(parsed.records || {})) {
          if (rec && rec.dateUtc === today) {
            this.records.set(key, {
              dateUtc: today,
              chat: Math.max(0, Number(rec.chat) || 0),
              practice: Math.max(0, Number(rec.practice) || 0),
              interview: Math.max(0, Number(rec.interview) || 0),
            });
          }
        }
      }
      this.persistenceMode = 'file';
    } catch {
      this.persistenceMode = 'memory';
    }
  }

  private persistToDisk() {
    if (!this.filePath || this.persistenceMode !== 'file') return;
    try {
      const today = getUtcDateKey();
      const obj: StoreShape = { records: {} };
      for (const [key, rec] of this.records.entries()) {
        if (rec.dateUtc === today) {
          obj.records[key] = rec;
        }
      }
      const tmpPath = `${this.filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      this.persistenceMode = 'memory';
    }
  }

  private getOrResetRecord(clientKey: string): QuotaRecord {
    const today = getUtcDateKey();
    const existing = this.records.get(clientKey);
    if (!existing || existing.dateUtc !== today) {
      const fresh: QuotaRecord = { dateUtc: today, chat: 0, practice: 0, interview: 0 };
      this.records.set(clientKey, fresh);
      return fresh;
    }
    return existing;
  }

  private buildSummary(clientKey: string): UsageSummary {
    const rec = this.getOrResetRecord(clientKey);
    const limits = getLimits();
    return {
      dateUtc: rec.dateUtc,
      resetsAtUtc: getNextUtcResetIso(),
      tier: 'authenticated',
      persistenceMode: this.persistenceMode,
      chat: {
        used: rec.chat,
        limit: limits.chat,
        remaining: Math.max(0, limits.chat - rec.chat),
      },
      practice: {
        used: rec.practice,
        limit: limits.practice,
        remaining: Math.max(0, limits.practice - rec.practice),
      },
      interview: {
        used: rec.interview,
        limit: limits.interview,
        remaining: Math.max(0, limits.interview - rec.interview),
      },
    };
  }

  private pruneRecentRequests(now: number) {
    for (const [key, ts] of this.recentRequests.entries()) {
      if (now - ts > IDEMPOTENCY_TTL_MS) {
        this.recentRequests.delete(key);
      }
    }
  }

  private async runSerialized<T>(fn: () => T): Promise<T> {
    let release!: () => void;
    const prev = this.lock;
    this.lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      return fn();
    } finally {
      release();
    }
  }

  async getUsage(clientKey: string): Promise<UsageSummary> {
    return this.runSerialized(() => this.buildSummary(clientKey));
  }

  async reserve(
    clientKey: string,
    bucket: QuotaBucket,
    requestId?: string,
  ): Promise<QuotaReservation> {
    return this.runSerialized(() => {
      const now = Date.now();
      this.pruneRecentRequests(now);

      if (requestId && typeof requestId === 'string' && requestId.length <= 128) {
        const dedupeKey = `${clientKey}:${bucket}:${requestId}`;
        if (this.recentRequests.has(dedupeKey)) {
          return {
            allowed: false,
            duplicate: true,
            reason: 'This request is already being processed. Please wait a moment.',
            usage: this.buildSummary(clientKey),
            rollback: () => undefined,
          };
        }
        this.recentRequests.set(dedupeKey, now);
      }

      const rec = this.getOrResetRecord(clientKey);
      const limits = getLimits();
      const limit = limits[bucket];

      if (limit === 0) {
        return {
          allowed: false,
          reason: 'This AI feature is currently disabled.',
          usage: this.buildSummary(clientKey),
          rollback: () => undefined,
        };
      }

      if (rec[bucket] >= limit) {
        return {
          allowed: false,
          reason: `You reached today's ${bucket} limit (${limit}/${limit}). Your quota resets at midnight UTC.`,
          usage: this.buildSummary(clientKey),
          rollback: () => undefined,
        };
      }

      rec[bucket] += 1;
      this.persistToDisk();

      let rolledBack = false;
      const recordedDate = rec.dateUtc;

      return {
        allowed: true,
        usage: this.buildSummary(clientKey),
        rollback: () => {
          if (rolledBack) return;
          rolledBack = true;
          const current = this.records.get(clientKey);
          if (current && current.dateUtc === recordedDate && current[bucket] > 0) {
            current[bucket] -= 1;
            this.persistToDisk();
          }
          if (requestId) {
            this.recentRequests.delete(`${clientKey}:${bucket}:${requestId}`);
          }
        },
      };
    });
  }
}

export const defaultQuotaStore = new QuotaStore();
