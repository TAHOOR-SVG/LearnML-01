import crypto from 'node:crypto';
import { isDurableStorageMode, type BlobBackend } from '../blobAdapter';
import type { CertificationStore } from '../certStore';
import type { AdminStore } from './adminStore';
import type { AdminAuditEvent } from './adminTypes';
import { getTutorConfig } from '../geminiTutor';

export const IST_OFFSET_MS = 5.5 * 3600_000;

export type AnalyticsRangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | '90d'
  | 'current_month'
  | 'previous_month'
  | 'custom';

export interface ResolvedDateRange {
  preset: AnalyticsRangePreset;
  startDateIst: string; // YYYY-MM-DD in Asia/Kolkata
  endDateIst: string; // YYYY-MM-DD inclusive in Asia/Kolkata
  startEpochMs: number;
  endEpochMs: number; // exclusive
  prevStartEpochMs: number;
  prevEndEpochMs: number;
  dayKeys: string[];
  timezone: 'Asia/Kolkata';
}

export function epochToIstDateKey(epochMs: number): string {
  const ist = new Date(epochMs + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

export function istDateKeyToEpochStart(dateKey: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return Date.UTC(2026, 0, 1) - IST_OFFSET_MS;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  return Date.UTC(y, mo, d, 0, 0, 0, 0) - IST_OFFSET_MS;
}

export function resolveIstDateRange(
  preset: AnalyticsRangePreset = '30d',
  customStart?: string,
  customEnd?: string,
  nowMs = Date.now(),
): ResolvedDateRange {
  const todayKey = epochToIstDateKey(nowMs);
  const todayStart = istDateKeyToEpochStart(todayKey);
  const DAY = 86_400_000;

  let startMs = todayStart - 29 * DAY;
  let endMs = todayStart + DAY;

  if (preset === 'today') {
    startMs = todayStart;
    endMs = todayStart + DAY;
  } else if (preset === 'yesterday') {
    startMs = todayStart - DAY;
    endMs = todayStart;
  } else if (preset === '7d') {
    startMs = todayStart - 6 * DAY;
    endMs = todayStart + DAY;
  } else if (preset === '30d') {
    startMs = todayStart - 29 * DAY;
    endMs = todayStart + DAY;
  } else if (preset === '90d') {
    startMs = todayStart - 89 * DAY;
    endMs = todayStart + DAY;
  } else if (preset === 'current_month') {
    const [y, m] = todayKey.split('-').map(Number);
    startMs = Date.UTC(y, m - 1, 1) - IST_OFFSET_MS;
    endMs = todayStart + DAY;
  } else if (preset === 'previous_month') {
    const [y, m] = todayKey.split('-').map(Number);
    startMs = Date.UTC(y, m - 2, 1) - IST_OFFSET_MS;
    endMs = Date.UTC(y, m - 1, 1) - IST_OFFSET_MS;
  } else if (preset === 'custom' && customStart && customEnd) {
    const s = istDateKeyToEpochStart(customStart);
    const e = istDateKeyToEpochStart(customEnd) + DAY;
    if (Number.isFinite(s) && Number.isFinite(e) && e > s && e - s <= 366 * DAY) {
      startMs = s;
      endMs = e;
    }
  }

  const spanMs = Math.max(DAY, endMs - startMs);
  const dayKeys: string[] = [];
  for (let t = startMs; t < endMs && dayKeys.length < 366; t += DAY) {
    dayKeys.push(epochToIstDateKey(t));
  }

  return {
    preset,
    startDateIst: epochToIstDateKey(startMs),
    endDateIst: epochToIstDateKey(endMs - 1),
    startEpochMs: startMs,
    endEpochMs: endMs,
    prevStartEpochMs: startMs - spanMs,
    prevEndEpochMs: startMs,
    dayKeys,
    timezone: 'Asia/Kolkata',
  };
}

// ============================================================
// AI Request Daily Metrics (Privacy-Preserving)
// ============================================================

export type AiFeatureBucket = 'chat' | 'explain' | 'hint' | 'code_review' | 'practice' | 'interview';
export type AiErrorCategory = 'none' | 'rate_limited' | 'timeout' | 'unavailable' | 'invalid_input' | 'upstream_error';

export interface DailyAiMetricRecord {
  dateIst: string;
  totalRequests: number;
  successCount: number;
  failureCount: number;
  rateLimitedCount: number;
  totalLatencyMs: number;
  byFeature: Record<AiFeatureBucket, number>;
  byErrorCategory: Record<Exclude<AiErrorCategory, 'none'>, number>;
  updatedAt: string;
}

function emptyAiDay(dateIst: string): DailyAiMetricRecord {
  return {
    dateIst,
    totalRequests: 0,
    successCount: 0,
    failureCount: 0,
    rateLimitedCount: 0,
    totalLatencyMs: 0,
    byFeature: { chat: 0, explain: 0, hint: 0, code_review: 0, practice: 0, interview: 0 },
    byErrorCategory: { rate_limited: 0, timeout: 0, unavailable: 0, invalid_input: 0, upstream_error: 0 },
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================
// Python Runtime Telemetry (Privacy-Preserving)
// ============================================================

export type PythonEventKind =
  | 'init_attempt'
  | 'init_success'
  | 'init_failure'
  | 'package_failure'
  | 'exec_attempt'
  | 'exec_success'
  | 'exec_student_error'
  | 'exec_platform_error'
  | 'exec_timeout'
  | 'exec_interrupted'
  | 'unsupported_library';

export type PythonErrorClassification = 'student_coding_error' | 'platform_reliability_issue' | 'none';

const STUDENT_ERROR_RE = /^(SyntaxError|IndentationError|TabError|NameError|TypeError|ValueError|IndexError|KeyError|AttributeError|ZeroDivisionError|AssertionError|RecursionError)\b/i;

export function classifyPythonError(
  kind: PythonEventKind,
  errorCategory?: string,
): PythonErrorClassification {
  if (kind === 'exec_success' || kind === 'init_success' || kind === 'init_attempt' || kind === 'exec_attempt') {
    return 'none';
  }
  if (kind === 'exec_student_error' || (errorCategory && STUDENT_ERROR_RE.test(errorCategory.trim()))) {
    return 'student_coding_error';
  }
  if (
    kind === 'init_failure' ||
    kind === 'package_failure' ||
    kind === 'exec_platform_error' ||
    kind === 'exec_timeout' ||
    kind === 'unsupported_library'
  ) {
    return 'platform_reliability_issue';
  }
  return 'none';
}

export interface DailyPythonMetricRecord {
  dateIst: string;
  initAttempts: number;
  initSuccess: number;
  initFailure: number;
  packageFailures: number;
  execAttempts: number;
  execSuccess: number;
  execStudentErrors: number;
  execPlatformErrors: number;
  execTimeouts: number;
  execInterrupted: number;
  unsupportedLibrary: number;
  totalInitDurationMs: number;
  initDurationSamples: number;
  totalExecDurationMs: number;
  execDurationSamples: number;
  byBrowserFamily: Record<string, number>;
  updatedAt: string;
}

export interface SafePythonEventSummary {
  eventId: string;
  timestamp: string;
  kind: PythonEventKind;
  classification: PythonErrorClassification;
  runtimeVersion: string;
  browserFamily: string;
  workspace: string;
  packageId?: string;
  errorCategory?: string;
  durationMs: number;
}

function emptyPythonDay(dateIst: string): DailyPythonMetricRecord {
  return {
    dateIst,
    initAttempts: 0,
    initSuccess: 0,
    initFailure: 0,
    packageFailures: 0,
    execAttempts: 0,
    execSuccess: 0,
    execStudentErrors: 0,
    execPlatformErrors: 0,
    execTimeouts: 0,
    execInterrupted: 0,
    unsupportedLibrary: 0,
    totalInitDurationMs: 0,
    initDurationSamples: 0,
    totalExecDurationMs: 0,
    execDurationSamples: 0,
    byBrowserFamily: {},
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================
// Security Alert Review Store
// ============================================================

export interface SecurityAlertItem {
  alertId: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  title: string;
  description: string;
  eventCount: number;
  lastSeenAt: string;
  status: 'open' | 'reviewed' | 'resolved';
  note?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

interface SecurityAlertReviewState {
  reviews: Record<string, { status: 'open' | 'reviewed' | 'resolved'; note?: string; reviewedBy?: string; reviewedAt?: string }>;
}

// ============================================================
// Safe CSV Export & Formula Neutralization
// ============================================================

export function neutralizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatCsvReport(
  columns: Array<{ key: string; label: string }>,
  rows: Array<Record<string, unknown>>,
): string {
  const header = columns.map((c) => neutralizeCsvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => neutralizeCsvCell(row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
}

export type ReportType =
  | 'registered_users'
  | 'account_verification'
  | 'learning_progress'
  | 'examination_performance'
  | 'certificate_issuance'
  | 'certificate_corrections'
  | 'certificate_revocations'
  | 'support_tickets'
  | 'support_response'
  | 'platform_usage'
  | 'ai_usage'
  | 'python_reliability'
  | 'admin_audit';

export class AdminPhase03Store {
  private readonly backend: BlobBackend;
  private readonly adminStore: AdminStore;
  private readonly certStore: CertificationStore;
  private readonly seenDedupeKeys = new Set<string>();

  constructor(options: {
    backend: BlobBackend;
    adminStore: AdminStore;
    certStore: CertificationStore;
  }) {
    this.backend = options.backend;
    this.adminStore = options.adminStore;
    this.certStore = options.certStore;
  }

  private aiDayKey(dateIst: string): string {
    return `admin-ai-metrics/${dateIst}`;
  }

  private pythonDayKey(dateIst: string): string {
    return `admin-python-metrics/${dateIst}`;
  }

  private pythonRecentKey(): string {
    return 'admin-python-metrics/recent-events';
  }

  private securityReviewsKey(): string {
    return 'admin-security/alert-reviews';
  }

  async recordAiRequestMetric(params: {
    feature: AiFeatureBucket;
    success: boolean;
    latencyMs: number;
    errorCategory?: AiErrorCategory;
    dedupeKey?: string;
    nowMs?: number;
  }): Promise<void> {
    try {
      if (params.dedupeKey) {
        if (this.seenDedupeKeys.has(params.dedupeKey)) return;
        this.seenDedupeKeys.add(params.dedupeKey);
        if (this.seenDedupeKeys.size > 2000) {
          const first = this.seenDedupeKeys.values().next().value;
          if (first) this.seenDedupeKeys.delete(first);
        }
      }
      const dateIst = epochToIstDateKey(params.nowMs ?? Date.now());
      const key = this.aiDayKey(dateIst);
      const cur = (await this.backend.getJSON<DailyAiMetricRecord>(key)) || emptyAiDay(dateIst);
      cur.totalRequests += 1;
      cur.byFeature[params.feature] = (cur.byFeature[params.feature] || 0) + 1;
      cur.totalLatencyMs += Math.max(0, Math.min(120_000, Math.round(params.latencyMs)));
      if (params.success) {
        cur.successCount += 1;
      } else {
        cur.failureCount += 1;
        const cat = params.errorCategory && params.errorCategory !== 'none' ? params.errorCategory : 'upstream_error';
        if (cat === 'rate_limited') cur.rateLimitedCount += 1;
        cur.byErrorCategory[cat] = (cur.byErrorCategory[cat] || 0) + 1;
      }
      cur.updatedAt = new Date(params.nowMs ?? Date.now()).toISOString();
      await this.backend.setJSON(key, cur);
    } catch {
      // Telemetry recording is strictly non-blocking for learner requests
    }
  }

  async recordPythonRuntimeEvent(params: {
    kind: PythonEventKind;
    runtimeVersion?: string;
    browserFamily?: string;
    workspace?: string;
    packageId?: string;
    errorCategory?: string;
    durationMs?: number;
    eventId?: string;
    nowMs?: number;
  }): Promise<{ recorded: boolean; classification: PythonErrorClassification }> {
    const allowedKinds: Set<PythonEventKind> = new Set([
      'init_attempt',
      'init_success',
      'init_failure',
      'package_failure',
      'exec_attempt',
      'exec_success',
      'exec_student_error',
      'exec_platform_error',
      'exec_timeout',
      'exec_interrupted',
      'unsupported_library',
    ]);
    if (!allowedKinds.has(params.kind)) {
      return { recorded: false, classification: 'none' };
    }
    if (params.eventId) {
      const dk = `py:${params.eventId.slice(0, 64)}`;
      if (this.seenDedupeKeys.has(dk)) {
        return { recorded: false, classification: classifyPythonError(params.kind, params.errorCategory) };
      }
      this.seenDedupeKeys.add(dk);
    }

    const nowMs = params.nowMs ?? Date.now();
    const dateIst = epochToIstDateKey(nowMs);
    const key = this.pythonDayKey(dateIst);
    const cur = (await this.backend.getJSON<DailyPythonMetricRecord>(key)) || emptyPythonDay(dateIst);
    const safeBrowser = String(params.browserFamily || 'Other').replace(/[^a-zA-Z0-9 ._-]/g, '').slice(0, 32) || 'Other';
    const safeWorkspace = String(params.workspace || 'playground').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'playground';
    const safeRuntime = String(params.runtimeVersion || 'pyodide').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 24) || 'pyodide';
    const safeDur = Math.max(0, Math.min(180_000, Math.round(Number(params.durationMs) || 0)));
    const safeErrorCat = params.errorCategory
      ? String(params.errorCategory).replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 48)
      : undefined;
    const safePkg = params.packageId
      ? String(params.packageId).replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 40)
      : undefined;

    switch (params.kind) {
      case 'init_attempt':
        cur.initAttempts += 1;
        break;
      case 'init_success':
        cur.initSuccess += 1;
        cur.totalInitDurationMs += safeDur;
        cur.initDurationSamples += 1;
        break;
      case 'init_failure':
        cur.initFailure += 1;
        break;
      case 'package_failure':
        cur.packageFailures += 1;
        break;
      case 'exec_attempt':
        cur.execAttempts += 1;
        break;
      case 'exec_success':
        cur.execSuccess += 1;
        cur.totalExecDurationMs += safeDur;
        cur.execDurationSamples += 1;
        break;
      case 'exec_student_error':
        cur.execStudentErrors += 1;
        break;
      case 'exec_platform_error':
        cur.execPlatformErrors += 1;
        break;
      case 'exec_timeout':
        cur.execTimeouts += 1;
        break;
      case 'exec_interrupted':
        cur.execInterrupted += 1;
        break;
      case 'unsupported_library':
        cur.unsupportedLibrary += 1;
        break;
    }

    cur.byBrowserFamily[safeBrowser] = (cur.byBrowserFamily[safeBrowser] || 0) + 1;
    cur.updatedAt = new Date(nowMs).toISOString();
    await this.backend.setJSON(key, cur);

    const classification = classifyPythonError(params.kind, safeErrorCat);
    if (classification !== 'none' || params.kind === 'exec_interrupted') {
      const recent =
        (await this.backend.getJSON<{ events: SafePythonEventSummary[] }>(this.pythonRecentKey())) ||
        { events: [] };
      recent.events.unshift({
        eventId: `pyev_${crypto.randomBytes(6).toString('hex')}`,
        timestamp: new Date(nowMs).toISOString(),
        kind: params.kind,
        classification,
        runtimeVersion: safeRuntime,
        browserFamily: safeBrowser,
        workspace: safeWorkspace,
        ...(safePkg ? { packageId: safePkg } : {}),
        ...(safeErrorCat ? { errorCategory: safeErrorCat } : {}),
        durationMs: safeDur,
      });
      await this.backend.setJSON(this.pythonRecentKey(), {
        events: recent.events.slice(0, 100),
      });
    }

    return { recorded: true, classification };
  }

  async getAiOpsOverview(rangePreset: AnalyticsRangePreset = '30d', customStart?: string, customEnd?: string) {
    const range = resolveIstDateRange(rangePreset, customStart, customEnd);
    const cfg = getTutorConfig();
    const settings = await this.adminStore.getPlatformSettings();

    const days: DailyAiMetricRecord[] = [];
    for (const dk of range.dayKeys) {
      const d = await this.backend.getJSON<DailyAiMetricRecord>(this.aiDayKey(dk));
      days.push(d || emptyAiDay(dk));
    }

    const totals = days.reduce(
      (acc, d) => {
        acc.totalRequests += d.totalRequests;
        acc.successCount += d.successCount;
        acc.failureCount += d.failureCount;
        acc.rateLimitedCount += d.rateLimitedCount;
        acc.totalLatencyMs += d.totalLatencyMs;
        for (const k of Object.keys(acc.byFeature) as AiFeatureBucket[]) {
          acc.byFeature[k] += d.byFeature[k] || 0;
        }
        for (const k of Object.keys(acc.byErrorCategory) as Array<Exclude<AiErrorCategory, 'none'>>) {
          acc.byErrorCategory[k] += d.byErrorCategory[k] || 0;
        }
        return acc;
      },
      {
        totalRequests: 0,
        successCount: 0,
        failureCount: 0,
        rateLimitedCount: 0,
        totalLatencyMs: 0,
        byFeature: { chat: 0, explain: 0, hint: 0, code_review: 0, practice: 0, interview: 0 },
        byErrorCategory: { rate_limited: 0, timeout: 0, unavailable: 0, invalid_input: 0, upstream_error: 0 },
      },
    );

    const todayKey = epochToIstDateKey(Date.now());
    const todayRecord = (await this.backend.getJSON<DailyAiMetricRecord>(this.aiDayKey(todayKey))) || emptyAiDay(todayKey);

    return {
      range,
      configuration: {
        aiEnabledEnv: cfg.aiEnabled,
        hasApiKeyConfigured: cfg.hasApiKey,
        configurationReady: cfg.available,
        connectivityVerified: false, // Never triggers live billable Gemini pings on health read
        model: cfg.model,
        maxInputLength: cfg.maxInputLength,
        maxOutputTokens: cfg.maxOutputTokens,
        dailyLimits: {
          chat: Number.parseInt(process.env.AI_DAILY_REQUEST_LIMIT || '20', 10) || 20,
          practice: Number.parseInt(process.env.AI_DAILY_PRACTICE_LIMIT || '3', 10) || 3,
          interview: Number.parseInt(process.env.AI_DAILY_INTERVIEW_LIMIT || '1', 10) || 1,
        },
        billingStatus: 'unavailable',
      },
      controls: {
        allowAiTutor: settings.allowAiTutor,
        allowPracticeGeneration: settings.allowPracticeGeneration,
        allowMockInterviews: settings.allowMockInterviews,
        maintenanceMode: settings.maintenanceMode,
        restrictedUserCount: Array.isArray(settings.restrictedAiUids) ? settings.restrictedAiUids.length : 0,
      },
      todayRequests: todayRecord.totalRequests,
      totals: {
        totalRequests: totals.totalRequests,
        successCount: totals.successCount,
        failureCount: totals.failureCount,
        rateLimitedCount: totals.rateLimitedCount,
        avgLatencyMs: totals.totalRequests > 0 ? Math.round(totals.totalLatencyMs / totals.totalRequests) : null,
        byFeature: totals.byFeature,
        byErrorCategory: totals.byErrorCategory,
      },
      series: days.map((d) => ({
        dateIst: d.dateIst,
        requests: d.totalRequests,
        success: d.successCount,
        failures: d.failureCount,
        rateLimited: d.rateLimitedCount,
      })),
      privacyNote:
        'Only aggregated request counts, latency, and error categories are collected. Prompts, responses, and API keys are never stored or displayed.',
      generatedAt: new Date().toISOString(),
    };
  }

  async getPythonRuntimeOverview(rangePreset: AnalyticsRangePreset = '30d', customStart?: string, customEnd?: string) {
    const range = resolveIstDateRange(rangePreset, customStart, customEnd);
    const days: DailyPythonMetricRecord[] = [];
    for (const dk of range.dayKeys) {
      const d = await this.backend.getJSON<DailyPythonMetricRecord>(this.pythonDayKey(dk));
      days.push(d || emptyPythonDay(dk));
    }

    const totals = days.reduce(
      (acc, d) => {
        acc.initAttempts += d.initAttempts;
        acc.initSuccess += d.initSuccess;
        acc.initFailure += d.initFailure;
        acc.packageFailures += d.packageFailures;
        acc.execAttempts += d.execAttempts;
        acc.execSuccess += d.execSuccess;
        acc.execStudentErrors += d.execStudentErrors;
        acc.execPlatformErrors += d.execPlatformErrors;
        acc.execTimeouts += d.execTimeouts;
        acc.execInterrupted += d.execInterrupted;
        acc.unsupportedLibrary += d.unsupportedLibrary;
        acc.totalInitDurationMs += d.totalInitDurationMs;
        acc.initDurationSamples += d.initDurationSamples;
        acc.totalExecDurationMs += d.totalExecDurationMs;
        acc.execDurationSamples += d.execDurationSamples;
        for (const [b, c] of Object.entries(d.byBrowserFamily || {})) {
          acc.byBrowserFamily[b] = (acc.byBrowserFamily[b] || 0) + c;
        }
        return acc;
      },
      {
        initAttempts: 0,
        initSuccess: 0,
        initFailure: 0,
        packageFailures: 0,
        execAttempts: 0,
        execSuccess: 0,
        execStudentErrors: 0,
        execPlatformErrors: 0,
        execTimeouts: 0,
        execInterrupted: 0,
        unsupportedLibrary: 0,
        totalInitDurationMs: 0,
        initDurationSamples: 0,
        totalExecDurationMs: 0,
        execDurationSamples: 0,
        byBrowserFamily: {} as Record<string, number>,
      },
    );

    const recent =
      (await this.backend.getJSON<{ events: SafePythonEventSummary[] }>(this.pythonRecentKey())) ||
      { events: [] };

    return {
      range,
      totals: {
        initAttempts: totals.initAttempts,
        initSuccess: totals.initSuccess,
        initFailure: totals.initFailure,
        packageFailures: totals.packageFailures,
        execAttempts: totals.execAttempts,
        execSuccess: totals.execSuccess,
        execStudentErrors: totals.execStudentErrors,
        execPlatformErrors: totals.execPlatformErrors,
        execTimeouts: totals.execTimeouts,
        execInterrupted: totals.execInterrupted,
        unsupportedLibrary: totals.unsupportedLibrary,
        avgInitMs:
          totals.initDurationSamples > 0
            ? Math.round(totals.totalInitDurationMs / totals.initDurationSamples)
            : null,
        avgExecMs:
          totals.execDurationSamples > 0
            ? Math.round(totals.totalExecDurationMs / totals.execDurationSamples)
            : null,
        byBrowserFamily: totals.byBrowserFamily,
      },
      series: days.map((d) => ({
        dateIst: d.dateIst,
        executions: d.execAttempts,
        studentErrors: d.execStudentErrors,
        platformErrors: d.execPlatformErrors + d.initFailure + d.packageFailures + d.execTimeouts,
      })),
      recentEvents: recent.events.slice(0, 30),
      privacyNote:
        'Student Python source code, stdout, datasets, and notebooks are never collected. Syntax/Name/Type errors are classified separately from platform reliability faults.',
      generatedAt: new Date().toISOString(),
    };
  }

  async buildAnalyticsReport(rangePreset: AnalyticsRangePreset = '30d', customStart?: string, customEnd?: string) {
    const range = resolveIstDateRange(rangePreset, customStart, customEnd);
    const [
      usersRes,
      certs,
      corrections,
      exams,
      tickets,
      recovery,
      aiOverview,
      pythonOverview,
    ] = await Promise.all([
      this.adminStore.getUsers({ page: 1, limit: 250 }).catch(() => ({ users: [], total: 0 })),
      this.adminStore.getAllCertificates({ limit: 500 }).catch(() => ({ certificates: [], total: 0 })),
      this.adminStore.getCorrectionRequests().catch(() => []),
      this.adminStore.getAllExamAttempts({ limit: 500 }).catch(() => ({ attempts: [], total: 0 })),
      this.adminStore.getSupportTickets({ limit: 500 }).catch(() => ({ tickets: [], total: 0 })),
      this.adminStore.getAccountRecoveryRequests().catch(() => []),
      this.getAiOpsOverview(rangePreset, customStart, customEnd),
      this.getPythonRuntimeOverview(rangePreset, customStart, customEnd),
    ]);

    const inRange = (iso?: string | null) => {
      if (!iso) return false;
      const t = Date.parse(iso);
      return Number.isFinite(t) && t >= range.startEpochMs && t < range.endEpochMs;
    };

    const users = usersRes.users || [];
    const certList = certs.certificates || [];
    const examList = exams.attempts || [];
    const ticketList = Array.isArray(tickets?.tickets) ? tickets.tickets : [];
    const correctionList = Array.isArray(corrections) ? corrections : [];
    const recoveryList = Array.isArray(recovery) ? recovery : [];

    // Daily buckets
    const regByDay = new Map<string, number>();
    const certByDay = new Map<string, number>();
    const examByDay = new Map<string, number>();
    for (const dk of range.dayKeys) {
      regByDay.set(dk, 0);
      certByDay.set(dk, 0);
      examByDay.set(dk, 0);
    }

    for (const u of users) {
      if (inRange(u.createdAt)) {
        const dk = epochToIstDateKey(Date.parse(u.createdAt));
        regByDay.set(dk, (regByDay.get(dk) || 0) + 1);
      }
    }
    for (const c of certList) {
      if (inRange(c.issuedAt)) {
        const dk = epochToIstDateKey(Date.parse(c.issuedAt));
        certByDay.set(dk, (certByDay.get(dk) || 0) + 1);
      }
    }
    for (const e of examList) {
      const ts = (e as { startedAt?: string; createdAt?: string }).startedAt || (e as { createdAt?: string }).createdAt;
      if (inRange(ts)) {
        const dk = epochToIstDateKey(Date.parse(ts!));
        examByDay.set(dk, (examByDay.get(dk) || 0) + 1);
      }
    }

    const verifiedCount = users.filter((u) => u.emailVerified).length;
    const providerCounts: Record<string, number> = {};
    for (const u of users) {
      const prov = (u as { provider?: string }).provider || 'unknown';
      providerCounts[prov] = (providerCounts[prov] || 0) + 1;
    }

    const uniqueCertHolders = new Set(certList.filter((c) => c.status === 'valid').map((c) => c.uid)).size;
    const passedExams = examList.filter((e) => e.passed === true || e.status === 'passed').length;
    const failedExams = examList.filter((e) => e.status === 'failed' || (e.status === 'submitted' && e.passed === false)).length;
    const interruptedExams = examList.filter((e) => e.status === 'in_progress' || e.status === 'abandoned' || e.status === 'expired').length;
    const scoreSamples = examList
      .map((e) => (typeof e.scorePercent === 'number' ? e.scorePercent : null))
      .filter((s): s is number => s !== null);
    const avgScore = scoreSamples.length > 0 ? Math.round(scoreSamples.reduce((a, b) => a + b, 0) / scoreSamples.length) : null;

    const supportCategories: Record<string, number> = {};
    let ratingSum = 0;
    let ratingCount = 0;
    for (const t of ticketList) {
      const cat = t.category || 'GENERAL';
      supportCategories[cat] = (supportCategories[cat] || 0) + 1;
      if (typeof (t as { studentRating?: number }).studentRating === 'number') {
        ratingSum += (t as { studentRating?: number }).studentRating!;
        ratingCount += 1;
      }
    }

    return {
      range,
      dataCoverage: {
        source: 'authoritative-server-stores',
        timezone: 'Asia/Kolkata',
        retentionCohortsAvailable: false,
        retentionNote: 'Insufficient historical daily-active cohort snapshots exist to compute mature Day-1/7/30 retention cohorts without fabrication.',
        generatedAt: new Date().toISOString(),
      },
      overview: {
        registeredAccounts: usersRes.total,
        verifiedAccounts: verifiedCount,
        verifiedPercent: users.length > 0 ? Math.round((verifiedCount / users.length) * 100) : null,
        newRegistrationsInRange: users.filter((u) => inRange(u.createdAt)).length,
        examAttempts: exams.total,
        certificatesIssuedTotal: certList.filter((c) => c.status === 'valid').length,
        uniqueCertificateHolders: uniqueCertHolders,
        pendingCorrections: correctionList.filter((r) => ['pending', 'in_review', 'information_required'].includes(r.status)).length,
        openSupportTickets: ticketList.filter((t) => ['OPEN', 'IN_PROGRESS', 'WAITING_STUDENT'].includes(t.status)).length,
        pendingRecoveryRequests: recoveryList.filter((r) => r.status === 'pending').length,
      },
      growth: {
        series: range.dayKeys.map((dk) => ({
          dateIst: dk,
          registrations: regByDay.get(dk) || 0,
          exams: examByDay.get(dk) || 0,
          certificates: certByDay.get(dk) || 0,
        })),
        providerDistribution: providerCounts,
      },
      examinations: {
        uniqueCandidates: new Set(examList.map((e) => e.uid)).size,
        totalAttempts: exams.total,
        passed: passedExams,
        failed: failedExams,
        interrupted: interruptedExams,
        passRatePercent: passedExams + failedExams > 0 ? Math.round((passedExams / (passedExams + failedExams)) * 100) : null,
        averageScorePercent: avgScore,
        scoreDistribution: [
          { band: '0–49%', count: scoreSamples.filter((s) => s < 50).length },
          { band: '50–69%', count: scoreSamples.filter((s) => s >= 50 && s < 70).length },
          { band: '70–79%', count: scoreSamples.filter((s) => s >= 70 && s < 80).length },
          { band: '80–89%', count: scoreSamples.filter((s) => s >= 80 && s < 90).length },
          { band: '90–100%', count: scoreSamples.filter((s) => s >= 90).length },
        ],
      },
      certificates: {
        valid: certList.filter((c) => c.status === 'valid').length,
        reissued: certList.filter((c) => Boolean(c.reissuedFromCertificateId)).length,
        superseded: certList.filter((c) => c.status === 'superseded').length,
        revoked: certList.filter((c) => c.status === 'revoked').length,
        uniqueAchievements: uniqueCertHolders,
        correctionTotal: correctionList.length,
        correctionApproved: correctionList.filter((r) => r.status === 'approved').length,
        correctionRejected: correctionList.filter((r) => r.status === 'rejected').length,
        correctionPending: correctionList.filter((r) => ['pending', 'in_review', 'information_required'].includes(r.status)).length,
      },
      support: {
        totalTickets: ticketList.length,
        open: ticketList.filter((t) => t.status === 'OPEN').length,
        inProgress: ticketList.filter((t) => t.status === 'IN_PROGRESS').length,
        waiting: ticketList.filter((t) => t.status === 'WAITING_STUDENT').length,
        resolved: ticketList.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length,
        categories: supportCategories,
        avgSatisfaction: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : null,
        ratingCount,
      },
      ai: aiOverview,
      reliability: pythonOverview,
    };
  }

  async getSecurityOverview() {
    const auditRes = await this.adminStore.getAuditLogs({ page: 1, limit: 200 }).catch(() => ({ events: [] as AdminAuditEvent[] }));
    const events: AdminAuditEvent[] = auditRes.events || [];
    const reviewState =
      (await this.backend.getJSON<SecurityAlertReviewState>(this.securityReviewsKey())) || { reviews: {} };

    const denials = events.filter((e) => e.action === 'ADMIN_ACCESS_DENIED' || e.outcome === 'DENIED');
    const roleChanges = events.filter((e) => e.action.startsWith('ADMIN_MEMBER_'));
    const certRevokes = events.filter((e) => e.action === 'CERT_REVOKED');
    const resets = events.filter((e) => e.action === 'PASSWORD_RESET_REQUESTED');
    const exports = events.filter((e) => e.action === 'USER_EXPORT');
    const suspensions = events.filter((e) => e.action === 'USER_SUSPENDED' || e.action === 'USER_RESTRICTED');
    const sessionRevocations = events.filter((e) => e.action === 'USER_SESSIONS_REVOKED');
    const adminLogins = events.filter((e) => e.action === 'ADMIN_LOGIN' || e.action === 'ADMIN_SESSION_VERIFIED');

    const rawAlerts: Array<Omit<SecurityAlertItem, 'status' | 'note' | 'reviewedBy' | 'reviewedAt'>> = [];
    if (denials.length >= 3) {
      rawAlerts.push({
        alertId: 'alert_repeated_denials',
        severity: denials.length >= 10 ? 'critical' : 'warning',
        category: 'access_control',
        title: 'Repeated denied administrative access attempts',
        description: `${denials.length} denied admin authorization events observed in recent audit history.`,
        eventCount: denials.length,
        lastSeenAt: denials[0]?.timestamp || new Date().toISOString(),
      });
    }
    if (resets.length >= 5) {
      rawAlerts.push({
        alertId: 'alert_recovery_volume',
        severity: 'warning',
        category: 'account_recovery',
        title: 'Elevated password reset initiation volume',
        description: `${resets.length} password reset assistance requests recorded in recent audit history.`,
        eventCount: resets.length,
        lastSeenAt: resets[0]?.timestamp || new Date().toISOString(),
      });
    }
    if (roleChanges.length > 0) {
      rawAlerts.push({
        alertId: 'alert_role_changes',
        severity: 'info',
        category: 'privileged_access',
        title: 'Privileged administrator membership changes',
        description: `${roleChanges.length} admin membership addition/update/revocation events recorded.`,
        eventCount: roleChanges.length,
        lastSeenAt: roleChanges[0]?.timestamp || new Date().toISOString(),
      });
    }
    if (!isDurableStorageMode(this.adminStore.getPersistenceMode()) && process.env.NODE_ENV === 'production') {
      rawAlerts.push({
        alertId: 'alert_storage_mode',
        severity: 'critical',
        category: 'infrastructure',
        title: 'Durable production storage not active',
        description: 'Current server runtime is not connected to durable Firestore or Netlify Blobs persistence.',
        eventCount: 1,
        lastSeenAt: new Date().toISOString(),
      });
    }

    const alerts: SecurityAlertItem[] = rawAlerts.map((a) => {
      const rev = reviewState.reviews[a.alertId];
      return {
        ...a,
        status: rev?.status || 'open',
        note: rev?.note,
        reviewedBy: rev?.reviewedBy,
        reviewedAt: rev?.reviewedAt,
      };
    });

    return {
      summary: {
        adminLogins: adminLogins.length,
        accessDenials: denials.length,
        roleChanges: roleChanges.length,
        suspensionsAndRestrictions: suspensions.length,
        sessionRevocations: sessionRevocations.length,
        passwordResets: resets.length,
        certRevocations: certRevokes.length,
        dataExports: exports.length,
        openAlerts: alerts.filter((a) => a.status === 'open').length,
      },
      alerts,
      events: events.slice(0, 100),
      generatedAt: new Date().toISOString(),
    };
  }

  async reviewSecurityAlert(
    alertId: string,
    status: 'open' | 'reviewed' | 'resolved',
    note: string | undefined,
    actorUid: string,
  ) {
    const cleanId = alertId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const cur =
      (await this.backend.getJSON<SecurityAlertReviewState>(this.securityReviewsKey())) || { reviews: {} };
    cur.reviews[cleanId] = {
      status,
      note: note ? note.trim().slice(0, 400) : undefined,
      reviewedBy: actorUid,
      reviewedAt: new Date().toISOString(),
    };
    await this.backend.setJSON(this.securityReviewsKey(), cur);
    return { alertId: cleanId, ...cur.reviews[cleanId] };
  }

  async generateReportData(
    reportType: ReportType,
    rangePreset: AnalyticsRangePreset = '30d',
    customStart?: string,
    customEnd?: string,
  ): Promise<{
    title: string;
    columns: Array<{ key: string; label: string }>;
    rows: Array<Record<string, unknown>>;
    range: ResolvedDateRange;
    truncated: boolean;
  }> {
    const range = resolveIstDateRange(rangePreset, customStart, customEnd);
    const MAX_ROWS = 250;

    switch (reportType) {
      case 'registered_users':
      case 'account_verification': {
        const res = await this.adminStore.getUsers({ page: 1, limit: MAX_ROWS }).catch(() => ({ users: [] }));
        const rows = res.users.map((u) => ({
          uid: u.uid,
          email: u.email,
          displayName: u.displayName || '',
          emailVerified: u.emailVerified ? 'Yes' : 'No',
          status: u.status || 'active',
          createdAt: u.createdAt || '',
        }));
        return {
          title: reportType === 'registered_users' ? 'Registered Users Report' : 'Account Verification Summary',
          columns: [
            { key: 'uid', label: 'User ID' },
            { key: 'email', label: 'Email' },
            { key: 'displayName', label: 'Display Name' },
            { key: 'emailVerified', label: 'Email Verified' },
            { key: 'status', label: 'Status' },
            { key: 'createdAt', label: 'Created At' },
          ],
          rows,
          range,
          truncated: res.users.length >= MAX_ROWS,
        };
      }
      case 'certificate_issuance':
      case 'certificate_revocations': {
        const res = await this.adminStore.getAllCertificates({
          limit: MAX_ROWS,
          status: reportType === 'certificate_revocations' ? 'revoked' : undefined,
        }).catch(() => ({ certificates: [] }));
        const rows = res.certificates.map((c) => ({
          certificateId: c.certificateId,
          verificationId: c.verificationId,
          recipientName: c.recipientName,
          courseTitle: c.courseTitle,
          status: c.status,
          issuedAt: c.issuedAt,
          scorePercent: typeof c.scorePercent === 'number' ? c.scorePercent : '',
        }));
        return {
          title: reportType === 'certificate_issuance' ? 'Certificate Issuance Report' : 'Certificate Revocations Report',
          columns: [
            { key: 'certificateId', label: 'Certificate ID' },
            { key: 'verificationId', label: 'Verification ID' },
            { key: 'recipientName', label: 'Recipient Name' },
            { key: 'courseTitle', label: 'Course' },
            { key: 'status', label: 'Status' },
            { key: 'issuedAt', label: 'Issued At' },
            { key: 'scorePercent', label: 'Score %' },
          ],
          rows,
          range,
          truncated: res.certificates.length >= MAX_ROWS,
        };
      }
      case 'certificate_corrections': {
        const list = await this.adminStore.getCorrectionRequests().catch(() => []);
        const rows = list.slice(0, MAX_ROWS).map((r) => ({
          requestId: r.requestId,
          certificateId: r.certificateId,
          currentName: r.currentName,
          requestedName: r.requestedName,
          status: r.status,
          createdAt: r.createdAt,
          reviewedAt: r.reviewedAt || '',
        }));
        return {
          title: 'Certificate Name Corrections Report',
          columns: [
            { key: 'requestId', label: 'Request ID' },
            { key: 'certificateId', label: 'Certificate ID' },
            { key: 'currentName', label: 'Current Name' },
            { key: 'requestedName', label: 'Requested Name' },
            { key: 'status', label: 'Status' },
            { key: 'createdAt', label: 'Submitted At' },
            { key: 'reviewedAt', label: 'Reviewed At' },
          ],
          rows,
          range,
          truncated: list.length > MAX_ROWS,
        };
      }
      case 'examination_performance': {
        const res = await this.adminStore.getAllExamAttempts({ limit: MAX_ROWS }).catch(() => ({ attempts: [] }));
        const rows = res.attempts.map((a) => ({
          attemptId: a.attemptId,
          uid: a.uid,
          status: a.status,
          scorePercent: typeof a.scorePercent === 'number' ? a.scorePercent : '',
          passed: a.passed ? 'Yes' : 'No',
          startedAt: (a as { startedAt?: string }).startedAt || '',
        }));
        return {
          title: 'Examination Performance Report',
          columns: [
            { key: 'attemptId', label: 'Attempt ID' },
            { key: 'uid', label: 'User ID' },
            { key: 'status', label: 'Status' },
            { key: 'scorePercent', label: 'Score %' },
            { key: 'passed', label: 'Passed' },
            { key: 'startedAt', label: 'Started At' },
          ],
          rows,
          range,
          truncated: res.attempts.length >= MAX_ROWS,
        };
      }
      case 'support_tickets':
      case 'support_response': {
        const res = await this.adminStore.getSupportTickets({ limit: MAX_ROWS }).catch(() => ({ tickets: [] }));
        const list = Array.isArray(res.tickets) ? res.tickets : [];
        const rows = list.slice(0, MAX_ROWS).map((t) => ({
          ticketId: t.ticketId,
          studentName: t.studentName,
          subject: t.subject,
          category: t.category,
          priority: t.priority,
          status: t.status,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
        }));
        return {
          title: reportType === 'support_tickets' ? 'Support Tickets Summary' : 'Support Response Summary',
          columns: [
            { key: 'ticketId', label: 'Ticket ID' },
            { key: 'studentName', label: 'Student' },
            { key: 'subject', label: 'Subject' },
            { key: 'category', label: 'Category' },
            { key: 'priority', label: 'Priority' },
            { key: 'status', label: 'Status' },
            { key: 'createdAt', label: 'Created At' },
            { key: 'updatedAt', label: 'Updated At' },
          ],
          rows,
          range,
          truncated: list.length > MAX_ROWS,
        };
      }
      case 'ai_usage': {
        const overview = await this.getAiOpsOverview(rangePreset, customStart, customEnd);
        return {
          title: 'Bitty AI Usage Summary',
          columns: [
            { key: 'dateIst', label: 'Date (IST)' },
            { key: 'requests', label: 'Requests' },
            { key: 'success', label: 'Successful' },
            { key: 'failures', label: 'Failed' },
            { key: 'rateLimited', label: 'Rate Limited' },
          ],
          rows: overview.series,
          range,
          truncated: false,
        };
      }
      case 'python_reliability': {
        const overview = await this.getPythonRuntimeOverview(rangePreset, customStart, customEnd);
        return {
          title: 'Python Runtime Reliability Report',
          columns: [
            { key: 'dateIst', label: 'Date (IST)' },
            { key: 'executions', label: 'Executions' },
            { key: 'studentErrors', label: 'Student Coding Errors' },
            { key: 'platformErrors', label: 'Platform Reliability Issues' },
          ],
          rows: overview.series,
          range,
          truncated: false,
        };
      }
      case 'admin_audit': {
        const res = await this.adminStore.getAuditLogs({ page: 1, limit: MAX_ROWS }).catch(() => ({ events: [] }));
        const rows = res.events.map((e) => ({
          logId: e.logId,
          timestamp: e.timestamp,
          actorEmail: e.actorEmail,
          actorRole: e.actorRole,
          action: e.action,
          targetType: e.targetType,
          targetId: e.targetId,
          outcome: e.outcome || 'SUCCESS',
        }));
        return {
          title: 'Administrative Audit Summary',
          columns: [
            { key: 'logId', label: 'Log ID' },
            { key: 'timestamp', label: 'Timestamp' },
            { key: 'actorEmail', label: 'Actor' },
            { key: 'actorRole', label: 'Role' },
            { key: 'action', label: 'Action' },
            { key: 'targetType', label: 'Target Type' },
            { key: 'targetId', label: 'Target ID' },
            { key: 'outcome', label: 'Outcome' },
          ],
          rows,
          range,
          truncated: res.events.length >= MAX_ROWS,
        };
      }
      case 'learning_progress':
      case 'platform_usage':
      default: {
        const analytics = await this.buildAnalyticsReport(rangePreset, customStart, customEnd);
        return {
          title: reportType === 'learning_progress' ? 'Learning Progress Summary' : 'Platform Usage Summary',
          columns: [
            { key: 'dateIst', label: 'Date (IST)' },
            { key: 'registrations', label: 'New Registrations' },
            { key: 'exams', label: 'Exam Attempts' },
            { key: 'certificates', label: 'Certificates Issued' },
          ],
          rows: analytics.growth.series,
          range,
          truncated: false,
        };
      }
    }
  }
}
