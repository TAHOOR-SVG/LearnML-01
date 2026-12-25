import {
  classifyCloudError,
  createDefaultCloudAdapter,
  type CloudDirectoryAdapter,
} from './cloudDirectory';

async function mapBounded<T,R>(rows:T[], fn:(row:T)=>Promise<R>) {
  const out:R[]=[];
  for(let i=0;i<rows.length;i+=10) out.push(...await Promise.all(rows.slice(i,i+10).map(fn)));
  return out;
}

import crypto from 'node:crypto';
import path from 'node:path';
import {
  FileBlobBackend,
  MemoryBlobBackend,
  NetlifyBlobsBackend,
  StorageUnavailableError,
  hasExplicitNetlifyBlobsEnv,
  isProductionDurableRequired,
  resolveBlobStoreName,
  type BlobBackend,
  type StoragePersistenceMode,
} from '../blobAdapter';
import type {
  AccountRecoveryRequest,
  AccountRestriction,
  AccountRestrictionCategory,
  AdminActivityEvent,
  AdminAuditEvent,
  AdminCertificateListItem,
  AdminCorrectionRequestItem,
  AdminDashboardResponse,
  AdminExamAttemptListItem,
  AdminInAppNotification,
  AdminMembership,
  AdminMetricsResponse,
  AdminPreferences,
  AdminRole,
  AdminUserDetailResponse,
  AdminUserListItem,
  AdminUserNote,
  AdminUsersListResponse,
  LessonContentOverride,
  MetricsTimeRange,
  PasswordResetAttemptStatus,
  PlatformNotification,
  PlatformSettings,
  PlatformSettingsVersionEntry,
  PublicPlatformStatus,
  PythonExecutionTelemetryLog,
  RecoveryCategory,
  SupportCategory,
  SupportPriority,
  SupportTicket,
  SupportTicketStatus,
  SystemServiceCheck,
  SystemServiceStatus,
  AdminSystemHealthResponse,
  UserNotificationItem,
} from './adminTypes';
import {
  ALL_GRANULAR_PERMISSIONS,
  ROLE_PERMISSIONS,
  canModifyAdminMembership,
  resolveHistoricalAdminMembership,
} from './adminTypes';
import { sanitizeInternalLinkUrl } from './recoveryService';
import { defaultCertStore, type CertificationStore, type StoredCertificate, type StoredCorrectionRequest } from '../certStore';
import { defaultQuotaStore, type QuotaStore } from '../quotaStore';
import { getProgramById, ML_FOUNDATIONS_COURSE_ID } from '../exam/programs';
import { probeCertificatePdfStorage } from '../exam/certificatePdfFiles';
import { markUidTokensRevokedLocally } from '../authVerify';
import { getFirebaseAdminDiagnostic, readFirebaseProjectConfig } from '../firebaseAdmin';

const DEFAULT_DEV_ADMIN_STORE_FILE = path.resolve(
  process.cwd(),
  '.learnml-admin-store.json',
);

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    'Learnbit is undergoing scheduled maintenance to upgrade learning servers. Please check back shortly.',
  allowRegistrations: true,
  allowExaminations: true,
  allowCertIssuance: true,
  allowCorrections: true,
  allowSupportRequests: true,
  allowAiTutor: true,
  allowPracticeGeneration: true,
  allowMockInterviews: true,
  allowPythonWorkspace: true,
  allowContentOverrides: true,
  restrictedAiUids: [],
  announcement: {
    active: false,
    message: 'Welcome to the official Learnbit release! Start your AI/ML journey today.',
    level: 'info',
  },
  version: 1,
  history: [],
  updatedAt: new Date().toISOString(),
  updatedBy: 'SYSTEM_DEFAULT',
};

interface AdminAuditIndex {
  events: AdminAuditEvent[];
}

export interface RegisteredUserRecord {
  emailVerified?: boolean;
  providerIds?: string[];
  authDisabled?: boolean;
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: string;
  lastActiveAt: string;
  role: 'student' | 'admin';
  status: 'active' | 'suspended';
  suspensionReason?: string;
  flagged?: boolean;
  flagReason?: string;
  institution?: string;
  course?: string;
  yearOfStudy?: string;
  learningObjective?: string;
  experienceLevel?: string;
  preferredLanguage?: string;
  dailyLearningGoal?: number;
  aiRestricted?: boolean;
  revokedSessionsAt?: string;
}

interface UserDirectoryRecord {
  users: Record<string, RegisteredUserRecord>;
}

export function selectAdminBackend(options?: {
  filePath?: string | null;
  blobBackend?: BlobBackend;
}): BlobBackend {
  if (options?.blobBackend) return options.blobBackend;
  const prodRequired = isProductionDurableRequired();
  if (options && 'filePath' in options) {
    if (prodRequired) {
      throw new StorageUnavailableError(
        'Production Netlify deployment requires Netlify Blobs; file or memory storage fallback is forbidden.',
      );
    }
    if (options.filePath === null) {
      return new MemoryBlobBackend({ mode: 'memory', storeName: 'learnbit-admin-dev' });
    }
    if (options.filePath) {
      return new FileBlobBackend(options.filePath, 'learnbit-admin-dev');
    }
  }

  if (prodRequired || hasExplicitNetlifyBlobsEnv()) {
    return new NetlifyBlobsBackend({ storeName: resolveBlobStoreName() });
  }

  return new FileBlobBackend(DEFAULT_DEV_ADMIN_STORE_FILE, 'learnbit-admin-dev');
}

/**
 * Computes date string in Asia/Kolkata (IST = UTC+5:30)
 */
export function formatKolkataDate(date: Date | number): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function formatKolkataLabel(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export class AdminStore {
  private readonly backend: BlobBackend;
  private readonly certStore: CertificationStore;
  private readonly quotaStore: QuotaStore;
  private readonly persistenceMode: StoragePersistenceMode;
  private readonly cloud: CloudDirectoryAdapter;
  private lastAttemptedSyncAt: string | null = null;
  private lastSuccessfulSyncAt: string | null = null;

  constructor(options?: {
    filePath?: string | null;
    blobBackend?: BlobBackend;
    certStore?: CertificationStore;
    quotaStore?: QuotaStore;
    cloudAdapter?: CloudDirectoryAdapter;
  }) {
    this.backend = selectAdminBackend(options);
    this.persistenceMode = this.backend.mode;
    this.certStore = options?.certStore || defaultCertStore;
    this.quotaStore = options?.quotaStore || defaultQuotaStore;
    this.cloud = options?.cloudAdapter || createDefaultCloudAdapter();
  }

  async signalStaff(topic: string) {
    if (!this.cloud.isEnabled()) return;
    try {
      const members = await this.listAdminMemberships();
      await this.cloud.signalChange(
        members.filter((m) => m.status === 'ACTIVE').map((m) => m.uid),
        topic,
      );
    } catch { /* A failed invalidation must not undo a committed operation. */ }
  }

  getPersistenceMode(): StoragePersistenceMode {
    return this.persistenceMode;
  }

  getBackend(): BlobBackend {
    return this.backend;
  }

  getSuperAdminUid(): string | null {
    const fromEnv = process.env.LEARNBIT_SUPER_ADMIN_UID?.trim();
    return fromEnv && fromEnv.length > 0 ? fromEnv : null;
  }

  isSuperAdmin(uid: string | null | undefined): boolean {
    if (!uid) return false;
    const configured = this.getSuperAdminUid();
    return Boolean(configured && uid === configured);
  }

  private membershipKey(uid: string): string {
    return `admin-membership/${encodeURIComponent(uid)}`;
  }

  private auditKey(): string {
    return 'admin-audit/recent';
  }

  private activityKey(): string {
    return 'admin-activity/recent';
  }

  private preferencesKey(uid: string): string {
    return `admin-preferences/${encodeURIComponent(uid)}`;
  }

  private adminNotificationsKey(uid: string): string {
    return `admin-in-app-notifications/${encodeURIComponent(uid)}`;
  }

  private settingsKey(): string {
    return 'admin-settings/global';
  }

  private usersDirectoryKey(): string {
    return 'admin-users/directory';
  }

  private userNotesKey(uid: string): string {
    return `admin-user-notes/${encodeURIComponent(uid)}`;
  }

  private supportTicketsKey(): string {
    return 'admin-support-tickets/directory';
  }

  private recoveryRequestsKey(): string {
    return 'admin-recovery-requests/list';
  }

  private notificationsKey(): string {
    return 'admin-notifications/list';
  }

  private userNotificationsKey(uid: string): string {
    return `admin-user-notifications/${encodeURIComponent(uid)}`;
  }

  private contentOverridesKey(): string {
    return 'admin-content-overrides/list';
  }

  private pythonTelemetryKey(): string {
    return 'admin-python-telemetry/recent';
  }

  private restrictionsKey(uid: string): string {
    return `admin-restrictions/${encodeURIComponent(uid)}`;
  }

  private teamIndexKey(): string {
    return 'admin-memberships/index';
  }

  private resetRateKey(): string {
    return 'admin-recovery/rate-limits';
  }

  async getAdminMembership(
    uid: string,
    verifiedHints?: { email?: string; displayName?: string },
  ): Promise<AdminMembership | null> {
    if (!uid) return null;

    // Check server-only bootstrap Super Admin UID (never hardcoded email/password)
    const superAdminUid = this.getSuperAdminUid();
    if (superAdminUid && uid === superAdminUid) {
      const stored = await this.backend.getJSON<AdminMembership>(this.membershipKey(uid));
      const email =
        verifiedHints?.email ||
        stored?.email ||
        process.env.LEARNBIT_SUPER_ADMIN_EMAIL?.trim() ||
        '';
      const displayName =
        verifiedHints?.displayName ||
        stored?.displayName ||
        'Super Administrator';
      return {
        uid,
        email,
        displayName,
        role: 'SUPER_ADMIN',
        permissions: [...ALL_GRANULAR_PERMISSIONS],
        assignedAt: stored?.assignedAt || new Date().toISOString(),
        assignedBy: 'SYSTEM_BOOTSTRAP',
        status: 'ACTIVE',
        notes: 'Bootstrap Super Administrator',
      };
    }

    const stored = await this.backend.getJSON<AdminMembership>(this.membershipKey(uid));
    if (!stored) return null;
    const resolved = resolveHistoricalAdminMembership(stored.role, stored.permissions);
    if (!resolved) return null;
    return {
      ...stored,
      role: resolved.role,
      email: verifiedHints?.email || stored.email || '',
      displayName: verifiedHints?.displayName || stored.displayName || 'Administrator',
      permissions: resolved.permissions,
    };
  }

  async setAdminMembership(membership: AdminMembership): Promise<void> {
    await this.backend.setJSON(this.membershipKey(membership.uid), membership);
    const idx = (await this.backend.getJSON<{ uids: string[] }>(this.teamIndexKey())) || { uids: [] };
    if (!idx.uids.includes(membership.uid)) {
      idx.uids.push(membership.uid);
      await this.backend.setJSON(this.teamIndexKey(), idx);
    }
  }

  async listAdminMemberships(): Promise<AdminMembership[]> {
    const uids = new Set<string>();
    const bootstrapUid = this.getSuperAdminUid();
    if (bootstrapUid) uids.add(bootstrapUid);
    const idx = await this.backend.getJSON<{ uids: string[] }>(this.teamIndexKey());
    for (const u of idx?.uids || []) uids.add(u);
    try {
      const keys = await this.backend.list('admin-memberships/');
      for (const k of keys) {
        if (k.startsWith('admin-memberships/') && k !== this.teamIndexKey()) {
          const decoded = decodeURIComponent(k.slice('admin-memberships/'.length));
          if (decoded) uids.add(decoded);
        }
      }
    } catch {
      // Index-only fallback
    }
    const members: AdminMembership[] = [];
    for (const uid of uids) {
      const m = await this.getAdminMembership(uid);
      if (m) members.push(m);
    }
    members.sort((a, b) => {
      if (a.role === 'SUPER_ADMIN' && b.role !== 'SUPER_ADMIN') return -1;
      if (b.role === 'SUPER_ADMIN' && a.role !== 'SUPER_ADMIN') return 1;
      return Date.parse(b.assignedAt) - Date.parse(a.assignedAt);
    });
    return members;
  }

  async upsertAdminMembership(params: {
    actorUid: string;
    actorRole: AdminRole;
    actorEmail?: string;
    targetUid: string;
    email: string;
    displayName: string;
    role: AdminRole;
    status: AdminMembership['status'];
    notes?: string;
    reason: string;
  }): Promise<AdminMembership> {
    if (!params.reason || params.reason.trim().length < 5) {
      throw new Error('A mandatory reason (min 5 characters) is required.');
    }
    if (!params.role || !(params.role in ROLE_PERMISSIONS)) {
      throw new Error('Invalid administrator role specified.');
    }
    const bootstrapUid = this.getSuperAdminUid();
    const check = canModifyAdminMembership({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetUid: params.targetUid,
      bootstrapSuperAdminUid: bootstrapUid,
      requestedRole: params.role,
      requestedStatus: params.status,
    });
    if (!check.allowed) {
      throw new Error(check.reason || 'Unauthorized admin membership modification.');
    }

    const existing = await this.getAdminMembership(params.targetUid);
    if (
      existing?.role === 'SUPER_ADMIN' &&
      existing.status === 'ACTIVE' &&
      (params.role !== 'SUPER_ADMIN' || params.status !== 'ACTIVE')
    ) {
      const all = await this.listAdminMemberships();
      const activeSupers = all.filter((m) => m.role === 'SUPER_ADMIN' && m.status === 'ACTIVE');
      if (activeSupers.length <= 1) {
        throw new Error('Cannot remove or suspend the last active Super Admin.');
      }
    }

    const permissions =
      params.role === 'SUPER_ADMIN'
        ? [...ALL_GRANULAR_PERMISSIONS]
        : [...(ROLE_PERMISSIONS[params.role] || [])];

    const record: AdminMembership = {
      uid: params.targetUid,
      email: params.email.trim(),
      displayName: params.displayName.trim() || 'Administrator',
      role: params.role,
      permissions,
      assignedAt: existing?.assignedAt || new Date().toISOString(),
      assignedBy: params.actorUid,
      status: params.status,
      notes: params.notes?.trim() || existing?.notes,
    };

    await this.setAdminMembership(record);
    if (params.status !== 'ACTIVE') {
      markUidTokensRevokedLocally(params.targetUid);
    }

    await this.logAuditEvent({
      timestamp: new Date().toISOString(),
      actorUid: params.actorUid,
      actorEmail: params.actorEmail || '',
      actorRole: params.actorRole,
      action: existing ? 'ADMIN_MEMBER_UPDATED' : 'ADMIN_MEMBER_ADDED',
      targetType: 'admin_member',
      targetId: params.targetUid,
      metadata: {
        newRole: params.role,
        status: params.status,
        reason: params.reason.trim().slice(0, 200),
      },
    });
    return record;
  }

  async revokeAdminMembership(params: {
    actorUid: string;
    actorRole: AdminRole;
    actorEmail?: string;
    targetUid: string;
    reason: string;
  }): Promise<AdminMembership> {
    const existing = await this.getAdminMembership(params.targetUid);
    if (!existing) throw new Error('Administrator membership not found.');
    return this.upsertAdminMembership({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      actorEmail: params.actorEmail,
      targetUid: params.targetUid,
      email: existing.email,
      displayName: existing.displayName,
      role: existing.role,
      status: 'REVOKED',
      notes: existing.notes,
      reason: params.reason,
    });
  }

  async getAdminPreferences(uid: string): Promise<AdminPreferences> {
    const stored = await this.backend.getJSON<AdminPreferences>(this.preferencesKey(uid));
    if (stored) {
      const validSizes = [10, 25, 50, 100];
      return {
        sidebarCollapsed: Boolean(stored.sidebarCollapsed),
        defaultDateRange: stored.defaultDateRange || '7d',
        defaultPageSize: (validSizes.includes(stored.defaultPageSize) ? stored.defaultPageSize : 25) as 10 | 25 | 50 | 100,
        compactTables: Boolean(stored.compactTables),
        updatedAt: stored.updatedAt || new Date().toISOString(),
      };
    }
    return {
      sidebarCollapsed: false,
      defaultDateRange: '7d',
      defaultPageSize: 25,
      compactTables: false,
      updatedAt: new Date().toISOString(),
    };
  }

  async updateAdminPreferences(
    uid: string,
    updates: Partial<Pick<AdminPreferences, 'sidebarCollapsed' | 'defaultDateRange' | 'defaultPageSize' | 'compactTables'>>,
  ): Promise<AdminPreferences> {
    const current = await this.getAdminPreferences(uid);
    const validRanges: MetricsTimeRange[] = ['today', 'yesterday', '7d', '30d', '90d'];
    const validSizes = [10, 25, 50, 100];
    const next: AdminPreferences = {
      sidebarCollapsed:
        typeof updates.sidebarCollapsed === 'boolean'
          ? updates.sidebarCollapsed
          : current.sidebarCollapsed,
      defaultDateRange:
        updates.defaultDateRange && validRanges.includes(updates.defaultDateRange)
          ? updates.defaultDateRange
          : current.defaultDateRange,
      defaultPageSize:
        updates.defaultPageSize && validSizes.includes(updates.defaultPageSize)
          ? updates.defaultPageSize
          : current.defaultPageSize,
      compactTables:
        typeof updates.compactTables === 'boolean' ? updates.compactTables : current.compactTables,
      updatedAt: new Date().toISOString(),
    };
    await this.backend.setJSON(this.preferencesKey(uid), next);
    return next;
  }

  async getPlatformSettings(): Promise<PlatformSettings> {
    const settings = await this.backend.getJSON<PlatformSettings>(this.settingsKey());
    if (!settings) return DEFAULT_PLATFORM_SETTINGS;
    return {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...settings,
      announcement: {
        ...DEFAULT_PLATFORM_SETTINGS.announcement,
        ...(settings.announcement || {}),
      },
      history: Array.isArray(settings.history) ? settings.history : [],
    };
  }

  async getPublicPlatformStatus(): Promise<PublicPlatformStatus> {
    const s = await this.getPlatformSettings();
    const safeLink = sanitizeInternalLinkUrl(s.announcement?.linkUrl);
    return {
      maintenanceMode: Boolean(s.maintenanceMode),
      maintenanceMessage: s.maintenanceMessage,
      maintenanceWindow: s.maintenanceWindow,
      allowRegistrations: s.allowRegistrations !== false,
      allowExaminations: s.allowExaminations !== false,
      allowCertIssuance: s.allowCertIssuance !== false,
      allowCorrections: s.allowCorrections !== false,
      allowSupportRequests: s.allowSupportRequests !== false,
      allowAiTutor: s.allowAiTutor !== false,
      allowPracticeGeneration: s.allowPracticeGeneration !== false,
      allowMockInterviews: s.allowMockInterviews !== false,
      allowPythonWorkspace: s.allowPythonWorkspace !== false,
      announcement: {
        active: Boolean(s.announcement?.active),
        message: s.announcement?.message || '',
        level: s.announcement?.level || 'info',
        linkText: s.announcement?.linkText,
        linkUrl: safeLink,
      },
      updatedAt: s.updatedAt,
    };
  }

  async updatePlatformSettings(
    updater: Partial<PlatformSettings>,
    actorUid: string,
  ): Promise<PlatformSettings> {
    const current = await this.getPlatformSettings();
    const { history: _prevHist, version: _prevVer, ...currentSnapshot } = current;
    const prevVersion = current.version || 1;
    const historyEntry: PlatformSettingsVersionEntry = {
      version: prevVersion,
      updatedAt: current.updatedAt,
      updatedBy: current.updatedBy,
      snapshot: currentSnapshot,
    };
    const nextHistory = [historyEntry, ...(current.history || [])].slice(0, 20);
    const updated: PlatformSettings = {
      ...current,
      ...updater,
      announcement: {
        ...current.announcement,
        ...(updater.announcement || {}),
        linkUrl:
          updater.announcement?.linkUrl !== undefined
            ? sanitizeInternalLinkUrl(updater.announcement.linkUrl)
            : current.announcement.linkUrl,
      },
      version: prevVersion + 1,
      history: nextHistory,
      updatedAt: new Date().toISOString(),
      updatedBy: actorUid,
    };
    await this.backend.setJSON(this.settingsKey(), updated);
    await this.cloud.signalChange([], 'platform', true);
    return updated;
  }

  async restorePlatformSettingsVersion(
    version: number,
    actorUid: string,
  ): Promise<PlatformSettings> {
    const current = await this.getPlatformSettings();
    const entry = (current.history || []).find((h) => h.version === version);
    if (!entry) {
      throw new Error(`Configuration version ${version} not found.`);
    }
    return this.updatePlatformSettings(entry.snapshot, actorUid);
  }

  /**
   * Appends an immutable server-generated audit event with short-window deduplication
   * to prevent polling/refresh spam in the security audit trail.
   */
  async logAuditEvent(
    event: Omit<AdminAuditEvent, 'logId' | 'epochMs'>,
    dedupeWindowMs = 60_000,
  ): Promise<AdminAuditEvent> {
    const epochMs = Date.parse(event.timestamp) || Date.now();
    const fullEvent: AdminAuditEvent = {
      ...event,
      logId: `adm_log_${crypto.randomBytes(8).toString('hex')}`,
      epochMs,
      outcome: event.outcome || 'SUCCESS',
    };

    try {
      const existing = (await this.backend.getJSON<AdminAuditIndex>(this.auditKey())) || { events: [] };
      const events = Array.isArray(existing.events) ? existing.events : [];

      if (event.dedupeKey) {
        const duplicate = events.find(
          (e) => e.dedupeKey === event.dedupeKey && Math.abs(epochMs - e.epochMs) < dedupeWindowMs,
        );
        if (duplicate) {
          return duplicate;
        }
      }

      events.push(fullEvent);
      // Keep most recent 2000 immutable events
      const trimmed = events.slice(-2000);
      await this.backend.setJSON(this.auditKey(), { events: trimmed });
    } catch {
      // Non-blocking fallback
    }

    return fullEvent;
  }

  async getAuditLogs(options?: {
    page?: number;
    limit?: number;
    action?: string;
    actorUid?: string;
    targetType?: string;
    outcome?: string;
    search?: string;
    from?: string;
    to?: string;
  }): Promise<{ events: AdminAuditEvent[]; total: number; page: number; limit: number; totalPages: number }> {
    const data = (await this.backend.getJSON<AdminAuditIndex>(this.auditKey())) || { events: [] };
    let list = Array.isArray(data.events) ? [...data.events] : [];

    if (options?.action && options.action !== 'all') {
      const act = options.action.toUpperCase();
      list = list.filter((e) => e.action.toUpperCase().includes(act));
    }
    if (options?.actorUid) {
      list = list.filter((e) => e.actorUid === options.actorUid);
    }
    if (options?.targetType && options.targetType !== 'all') {
      list = list.filter((e) => e.targetType === options.targetType);
    }
    if (options?.outcome && options.outcome !== 'all') {
      const out = options.outcome.toUpperCase();
      list = list.filter((e) => (e.outcome || 'SUCCESS').toUpperCase() === out);
    }
    if (options?.search) {
      const q = options.search.toLowerCase().trim();
      list = list.filter(
        (e) =>
          e.logId.toLowerCase().includes(q) ||
          e.action.toLowerCase().includes(q) ||
          (e.actorEmail && e.actorEmail.toLowerCase().includes(q)) ||
          e.actorUid.toLowerCase().includes(q) ||
          e.targetId.toLowerCase().includes(q),
      );
    }
    if (options?.from) {
      const fromMs = Date.parse(options.from);
      if (!Number.isNaN(fromMs)) list = list.filter((e) => e.epochMs >= fromMs);
    }
    if (options?.to) {
      const toMs = Date.parse(options.to);
      if (!Number.isNaN(toMs)) list = list.filter((e) => e.epochMs <= toMs);
    }

    list.sort((a, b) => b.epochMs - a.epochMs);

    const total = list.length;
    const page = Math.max(1, options?.page || 1);
    const limit = Math.max(1, Math.min(100, options?.limit || 25));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    return {
      events: list.slice(offset, offset + limit),
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Logs a platform-level activity event (distinct from security audit logs).
   */
  async logActivityEvent(
    event: Omit<AdminActivityEvent, 'eventId' | 'epochMs'>,
  ): Promise<AdminActivityEvent> {
    const fullEvent: AdminActivityEvent = {
      ...event,
      eventId: `act_${crypto.randomBytes(8).toString('hex')}`,
      epochMs: Date.parse(event.timestamp) || Date.now(),
    };

    try {
      const existing = (await this.backend.getJSON<{ events: AdminActivityEvent[] }>(this.activityKey())) || {
        events: [],
      };
      const events = Array.isArray(existing.events) ? existing.events : [];
      events.unshift(fullEvent);
      await this.backend.setJSON(this.activityKey(), { events: events.slice(0, 1000) });
    } catch {
      // Non-blocking
    }
    return fullEvent;
  }

  /**
   * Returns real platform activity feed combining recorded activity events
   * and recent verifiable records (certificates/exams/recovery requests) without fabricating events.
   */
  async getActivityEvents(options?: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
  }): Promise<{ events: AdminActivityEvent[]; total: number; page: number; limit: number; totalPages: number }> {
    const stored = (await this.backend.getJSON<{ events: AdminActivityEvent[] }>(this.activityKey())) || {
      events: [],
    };
    const combined: AdminActivityEvent[] = Array.isArray(stored.events) ? [...stored.events] : [];
    const seenIds = new Set(combined.map((e) => e.eventId));

    // Include real issued certificates as verifiable activity entries
    try {
      const certKeys = await this.certStore.getBackend().list('cert/');
      for (const k of certKeys.slice(0, 50)) {
        if (!k.startsWith('cert/')) continue;
        const c = await this.certStore.getBackend().getJSON<StoredCertificate>(k);
        if (!c || c.isSample) continue;
        const syntheticId = `cert_issued_${c.certificateId}`;
        if (seenIds.has(syntheticId)) continue;
        seenIds.add(syntheticId);
        combined.push({
          eventId: syntheticId,
          timestamp: c.issuedAt,
          epochMs: Date.parse(c.issuedAt) || 0,
          category: 'CERTIFICATE',
          title: `Certificate issued (${c.certificateId})`,
          description: `${c.recipientName} earned ${c.courseTitle} (${c.scorePercent}%).`,
          actorUid: c.uid,
          actorDisplayName: c.recipientName,
          targetType: 'certificate',
          targetId: c.certificateId,
          severity: c.status === 'valid' ? 'success' : 'warning',
        });
      }
    } catch {
      // Safe fallback
    }

    // Include real pending recovery requests
    try {
      const recs = await this.getAccountRecoveryRequests();
      for (const r of recs.slice(0, 25)) {
        const syntheticId = `recovery_${r.requestId}`;
        if (seenIds.has(syntheticId)) continue;
        seenIds.add(syntheticId);
        combined.push({
          eventId: syntheticId,
          timestamp: r.createdAt,
          epochMs: Date.parse(r.createdAt) || 0,
          category: 'ACCOUNT',
          title: `Account recovery request (${r.status})`,
          description: `Request submitted for ${r.email}.`,
          targetType: 'user',
          targetId: r.requestId,
          severity: r.status === 'pending' ? 'warning' : 'info',
        });
      }
    } catch {
      // Safe fallback
    }

    // Include real support tickets
    try {
      const ticketRes = await this.getSupportTickets({ page: 1, limit: 25 });
      for (const t of ticketRes.tickets) {
        const syntheticId = `ticket_${t.ticketId}`;
        if (seenIds.has(syntheticId)) continue;
        seenIds.add(syntheticId);
        combined.push({
          eventId: syntheticId,
          timestamp: t.createdAt,
          epochMs: Date.parse(t.createdAt) || 0,
          category: 'SUPPORT',
          title: `Support ticket: ${t.subject}`,
          description: `${t.studentName} (${t.category}) — Status: ${t.status}`,
          actorUid: t.uid,
          actorDisplayName: t.studentName,
          targetType: 'support',
          targetId: t.ticketId,
          severity: t.status === 'OPEN' ? 'warning' : 'info',
        });
      }
    } catch {
      // Safe fallback
    }

    let list = combined;
    if (options?.category && options.category !== 'all') {
      const cat = options.category.toUpperCase();
      list = list.filter((e) => e.category === cat);
    }
    if (options?.search) {
      const q = options.search.toLowerCase().trim();
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          (e.actorDisplayName && e.actorDisplayName.toLowerCase().includes(q)) ||
          (e.targetId && e.targetId.toLowerCase().includes(q)),
      );
    }

    list.sort((a, b) => b.epochMs - a.epochMs);

    const total = list.length;
    const page = Math.max(1, options?.page || 1);
    const limit = Math.max(1, Math.min(100, options?.limit || 25));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    return {
      events: list.slice(offset, offset + limit),
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Returns admin-scoped in-app notifications with real read-state receipts.
   * Derives actionable alerts strictly from real pending server records.
   */
  async getAdminNotifications(uid: string): Promise<{
    notifications: AdminInAppNotification[];
    unreadCount: number;
  }> {
    const receipts = (await this.backend.getJSON<{ readIds: Record<string, string> }>(
      this.adminNotificationsKey(uid),
    )) || { readIds: {} };

    const items: AdminInAppNotification[] = [];

    // Real denied access events from recent audit trail
    const deniedLogs = await this.getAuditLogs({ outcome: 'DENIED', page: 1, limit: 5 });
    for (const log of deniedLogs.events) {
      const id = `notif_denied_${log.logId}`;
      items.push({
        notificationId: id,
        title: 'Unauthorized admin access attempt blocked',
        message: `Access to ${log.targetId} was denied (${log.metadata?.reason || 'forbidden'}).`,
        severity: 'alert',
        createdAt: log.timestamp,
        read: Boolean(receipts.readIds[id]),
        readAt: receipts.readIds[id] || null,
        linkTo: '/admin/audit',
        category: 'SECURITY',
      });
    }

    // Real pending certificate correction requests
    try {
      const corrections = await this.getCorrectionRequests({ status: 'pending' });
      if (corrections.length > 0) {
        const id = `notif_pending_corrections_${corrections[0].requestId}`;
        items.push({
          notificationId: id,
          title: `${corrections.length} pending certificate correction${corrections.length > 1 ? 's' : ''}`,
          message: 'Awaiting Phase 02 certificate review workflow.',
          severity: 'warning',
          createdAt: corrections[0].createdAt,
          read: Boolean(receipts.readIds[id]),
          readAt: receipts.readIds[id] || null,
          linkTo: '/admin/dashboard',
          category: 'CERTIFICATE',
        });
      }
    } catch {
      // Safe fallback
    }

    // Real open support tickets
    try {
      const tickets = await this.getSupportTickets({ status: 'OPEN', page: 1, limit: 1 });
      if (tickets.total > 0) {
        const latest = tickets.tickets[0];
        const id = `notif_open_support_${latest?.ticketId || tickets.total}`;
        items.push({
          notificationId: id,
          title: `${tickets.total} open support ticket${tickets.total > 1 ? 's' : ''}`,
          message: latest ? `Latest: ${latest.subject}` : 'Awaiting Phase 02 support queue.',
          severity: 'info',
          createdAt: latest?.createdAt || new Date().toISOString(),
          read: Boolean(receipts.readIds[id]),
          readAt: receipts.readIds[id] || null,
          linkTo: '/admin/activity',
          category: 'SUPPORT',
        });
      }
    } catch {
      // Safe fallback
    }

    // Configuration readiness alert if bootstrap UID missing
    if (!this.getSuperAdminUid()) {
      const id = 'notif_config_bootstrap_missing';
      items.push({
        notificationId: id,
        title: 'Super Admin bootstrap environment variable missing',
        message: 'Check System Health for configuration readiness details.',
        severity: 'warning',
        createdAt: new Date().toISOString(),
        read: Boolean(receipts.readIds[id]),
        readAt: receipts.readIds[id] || null,
        linkTo: '/admin/system',
        category: 'SYSTEM',
      });
    }

    items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const unreadCount = items.filter((n) => !n.read).length;
    return { notifications: items, unreadCount };
  }

  async markAdminNotificationRead(uid: string, notificationId: string): Promise<void> {
    const receipts = (await this.backend.getJSON<{ readIds: Record<string, string> }>(
      this.adminNotificationsKey(uid),
    )) || { readIds: {} };
    receipts.readIds[notificationId] = new Date().toISOString();
    await this.backend.setJSON(this.adminNotificationsKey(uid), receipts);
  }

  async markAllAdminNotificationsRead(uid: string): Promise<number> {
    const { notifications } = await this.getAdminNotifications(uid);
    const receipts = (await this.backend.getJSON<{ readIds: Record<string, string> }>(
      this.adminNotificationsKey(uid),
    )) || { readIds: {} };
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const n of notifications) {
      if (!receipts.readIds[n.notificationId]) {
        receipts.readIds[n.notificationId] = nowIso;
        count += 1;
      }
    }
    await this.backend.setJSON(this.adminNotificationsKey(uid), receipts);
    return count;
  }

  /**
   * Records or updates a known user in the administrative directory
   */
  async trackUserSession(user: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    emailVerified?: boolean;
    providerIds?: string[];
    role?: 'student' | 'admin';
    status?: 'active' | 'suspended';
    institution?: string;
    course?: string;
    dailyLearningGoal?: number;
  }): Promise<void> {
    if (!user.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(user.uid)) return;
    const incomingEmail = (user.email || '').trim();
    const incomingName = (user.displayName || '').trim();
    const isPlaceholderName = (n?: string) => !n || n === 'Learner' || n === 'Learnbit Student';
    const saved = await this.changeUser(
      user.uid,
      (existing) => {
        const now = Date.now();
        const nowIso = new Date(now).toISOString();
        const nextEmail = incomingEmail || existing?.email || '';
        const resolvedDisplayName = !isPlaceholderName(incomingName)
          ? incomingName
          : existing?.displayName && !isPlaceholderName(existing.displayName)
            ? existing.displayName
            : incomingName || existing?.displayName || 'Learner';
        const nextPhotoUrl = user.photoURL || existing?.photoURL;
        const nextEmailVerified =
          typeof user.emailVerified === 'boolean' ? user.emailVerified : existing?.emailVerified;

        if (existing) {
          const withinWindow = now - Date.parse(existing.lastActiveAt) < 900_000;
          const unchanged =
            existing.email === nextEmail &&
            existing.displayName === resolvedDisplayName &&
            (existing.photoURL || '') === (nextPhotoUrl || '') &&
            existing.emailVerified === nextEmailVerified;
          if (withinWindow && unchanged) {
            return undefined;
          }
        }

        return {
          ...existing,
          uid: user.uid,
          email: nextEmail,
          displayName: resolvedDisplayName,
          photoURL: nextPhotoUrl,
          emailVerified: nextEmailVerified,
          providerIds:
            user.providerIds && user.providerIds.length > 0
              ? Array.from(new Set(user.providerIds))
              : existing?.providerIds,
          createdAt: existing?.createdAt || nowIso,
          lastActiveAt: nowIso,
          role: this.isSuperAdmin(user.uid) ? 'admin' : existing?.role || user.role || 'student',
          status: existing?.status || user.status || 'active',
          institution: existing?.institution || user.institution,
          course: existing?.course || user.course,
          dailyLearningGoal: existing?.dailyLearningGoal || user.dailyLearningGoal,
        };
      },
      false,
    );
    if (saved) await this.signalStaff('users');
  }

  // Never overwrite a concurrent sign-in, suspension, flag or profile change.
  private async changeUser(
    uid: string,
    change: (record: RegisteredUserRecord | undefined) => RegisteredUserRecord | undefined,
    discover = true,
  ) {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return null;
    const key = this.usersDirectoryKey();
    for (let i = 0; i < 8; i++) {
      const snapshot = await this.backend.getWithETag<UserDirectoryRecord>(key);
      const users = snapshot?.data.users || {};
      const before = Object.hasOwn(users, uid)
        ? users[uid]
        : discover && this.cloud.isEnabled()
          ? await this.cloud.lookupAccount(uid, true).catch(() => undefined)
          : undefined;
      const next = change(before && { ...before });
      if (!next) return null;
      const result = await this.backend.setJSON(
        key,
        { users: { ...users, [uid]: next } },
        snapshot ? { onlyIfMatch: snapshot.etag } : { onlyIfNew: true },
      );
      if (result.modified) return next;
    }
    throw new Error('Directory changed concurrently. Retry the operation.');
  }

  /**
   * Computes time window boundaries in Asia/Kolkata (IST = UTC+5:30).
   */
  private resolveTimeWindow(
    range: MetricsTimeRange = '7d',
    customFrom?: string,
    customTo?: string,
  ): { windowStartMs: number; windowEndMs: number; days: number } {
    const now = Date.now();
    let days = 7;
    let windowStartMs = now - 7 * 86_400_000;
    let windowEndMs = now;

    if (range === 'today') {
      days = 1;
      const todayDateStr = formatKolkataDate(now);
      windowStartMs = Date.parse(`${todayDateStr}T00:00:00+05:30`);
    } else if (range === 'yesterday') {
      days = 1;
      const yesterdayDateStr = formatKolkataDate(now - 86_400_000);
      windowStartMs = Date.parse(`${yesterdayDateStr}T00:00:00+05:30`);
      windowEndMs = Date.parse(`${yesterdayDateStr}T23:59:59.999+05:30`);
    } else if (range === '30d') {
      days = 30;
      windowStartMs = now - 30 * 86_400_000;
    } else if (range === '90d') {
      days = 90;
      windowStartMs = now - 90 * 86_400_000;
    } else if (range === 'custom' && customFrom && customTo) {
      const parsedFrom = Date.parse(customFrom);
      const parsedTo = Date.parse(customTo);
      if (!Number.isNaN(parsedFrom) && !Number.isNaN(parsedTo) && parsedFrom <= parsedTo) {
        windowStartMs = parsedFrom;
        windowEndMs = parsedTo;
        days = Math.max(1, Math.min(365, Math.ceil((windowEndMs - windowStartMs) / 86_400_000)));
      }
    }

    return { windowStartMs, windowEndMs, days };
  }

  /**
   * Loads real users by merging the server user directory with UIDs discovered
   * from authoritative certification records. Never seeds fake users.
   */
  private async collectRealUsers(
    optionsOrIncludeAuth:
      | boolean
      | {
          includeAuth?: boolean;
          authStartPageToken?: string;
          maxAuthPages?: number;
        } = false,
  ): Promise<{
    records: Array<RegisteredUserRecord & { source: 'directory' | 'certification_store' }>;
    certByUid: Map<string, StoredCertificate[]>;
    blobDirectoryCount: number;
    certStoreDiscoveredUids: number;
    activityUids: Set<string>;
    authComplete: boolean;
    nextAuthPageToken: string | null;
    discoveryMessage: string;
    discoveryMeta: NonNullable<AdminUsersListResponse['discoveryStatus']>;
  }> {
    const opts =
      typeof optionsOrIncludeAuth === 'boolean'
        ? { includeAuth: optionsOrIncludeAuth }
        : optionsOrIncludeAuth || {};
    const includeSensitiveAuth = Boolean(opts.includeAuth);
    const attemptIso = new Date().toISOString();
    this.lastAttemptedSyncAt = attemptIso;

    const dir = (await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey())) || {
      users: {},
    };
    const recordMap = new Map<
      string,
      RegisteredUserRecord & { source: 'directory' | 'certification_store' }
    >();
    for (const u of Object.values(dir.users)) {
      recordMap.set(u.uid, { ...u, source: 'directory' });
    }
    const blobDirectoryCount = recordMap.size;

    const certByUid = new Map<string, StoredCertificate[]>();
    const certDiscoveredSet = new Set<string>();
    const storage = this.certStore.getBackend();
    const cloudIsConfigured = this.cloud.isEnabled();

    const [
      authOutcome,
      firestoreOutcome,
      certKeys,
      certOwnerKeys,
      attemptKeys,
      progressKeys,
      supportTicketsDoc,
      correctionKeys,
    ] = await Promise.all([
      cloudIsConfigured
        ? Promise.resolve()
            .then(() =>
              this.cloud.readAccounts({
                startPageToken: opts.authStartPageToken,
                maxPages: opts.maxAuthPages ?? 5,
                includeSensitive: includeSensitiveAuth,
              }),
            )
            .then((value) => ({ ok: true as const, value }))
            .catch((err) => ({ ok: false as const, classified: classifyCloudError(err) }))
        : Promise.resolve({ ok: false as const, classified: { code: 'not_configured' as const, detail: '' } }),
      cloudIsConfigured
        ? Promise.resolve()
            .then(() => this.cloud.readFirestoreUsers({ maxPages: 5 }))
            .then((value) => ({ ok: true as const, value }))
            .catch((err) => ({ ok: false as const, classified: classifyCloudError(err) }))
        : Promise.resolve({ ok: false as const, classified: { code: 'not_configured' as const, detail: '' } }),
      storage.list('cert/'),
      storage.list('cert-owner/'),
      storage.list('user-exams/'),
      storage.list('progress/'),
      this.backend.getJSON<{ tickets: SupportTicket[] }>(this.supportTicketsKey()).catch(() => null),
      storage.list('correction/').catch(() => [] as string[]),
    ]);

    const authAccounts = authOutcome.ok ? authOutcome.value : null;
    const firestoreUsers = firestoreOutcome.ok ? firestoreOutcome.value : null;

    let authConnectionStatus: NonNullable<AdminUsersListResponse['discoveryStatus']['authConnectionStatus']> = 'not_configured';
    if (cloudIsConfigured) {
      if (authOutcome.ok) {
        authConnectionStatus = 'connected';
      } else if ('classified' in authOutcome) {
        const code = authOutcome.classified.code;
        authConnectionStatus =
          code === 'permission_denied' ? 'permission_denied' : code === 'not_configured' ? 'not_configured' : 'unavailable';
      }
    }

    let firestoreConnectionStatus: NonNullable<AdminUsersListResponse['discoveryStatus']['firestoreConnectionStatus']> = 'not_configured';
    if (cloudIsConfigured) {
      if (firestoreOutcome.ok) {
        firestoreConnectionStatus = 'connected';
      } else if ('classified' in firestoreOutcome) {
        const code = firestoreOutcome.classified.code;
        firestoreConnectionStatus =
          code === 'permission_denied' ? 'permission_denied' : code === 'not_configured' ? 'not_configured' : 'unavailable';
      }
    }

    // Source 2: Firebase Auth accounts
    for (const account of authAccounts?.accounts || []) {
      if (!account.uid) continue;
      const local = recordMap.get(account.uid);
      const localName =
        local?.displayName && local.displayName !== 'Learner' && local.displayName !== 'Learnbit Student'
          ? local.displayName
          : '';
      recordMap.set(account.uid, {
        ...account,
        ...local,
        email: account.email || local?.email || '',
        ...(includeSensitiveAuth
          ? {
              emailVerified: account.emailVerified ?? local?.emailVerified,
              providerIds: account.providerIds ?? local?.providerIds,
            }
          : { emailVerified: undefined, providerIds: undefined }),
        displayName: localName || account.displayName || local?.displayName || 'Learner',
        createdAt: account.createdAt || local?.createdAt || '',
        lastActiveAt:
          local?.lastActiveAt && account.lastActiveAt
            ? Date.parse(local.lastActiveAt) > Date.parse(account.lastActiveAt)
              ? local.lastActiveAt
              : account.lastActiveAt
            : account.lastActiveAt || local?.lastActiveAt || '',
        status: account.status === 'suspended' ? 'suspended' : local?.status || 'active',
        role: this.isSuperAdmin(account.uid) ? 'admin' : local?.role || 'student',
        source: 'directory',
      });
    }

    // Source 3: Firestore users collection profiles
    for (const profile of firestoreUsers?.profiles || []) {
      if (!profile.uid) continue;
      const existing = recordMap.get(profile.uid);
      const existingName =
        existing?.displayName && existing.displayName !== 'Learner' && existing.displayName !== 'Learnbit Student'
          ? existing.displayName
          : '';
      recordMap.set(profile.uid, {
        ...profile,
        ...existing,
        email: existing?.email || profile.email || '',
        displayName: existingName || profile.displayName || 'Learner',
        photoURL: existing?.photoURL || profile.photoURL,
        institution: existing?.institution || profile.institution,
        course: existing?.course || profile.course,
        yearOfStudy: existing?.yearOfStudy || profile.yearOfStudy,
        learningObjective: existing?.learningObjective || profile.learningObjective,
        experienceLevel: existing?.experienceLevel || profile.experienceLevel,
        preferredLanguage: existing?.preferredLanguage || profile.preferredLanguage,
        dailyLearningGoal: existing?.dailyLearningGoal ?? profile.dailyLearningGoal,
        createdAt: existing?.createdAt || profile.createdAt || '',
        lastActiveAt: existing?.lastActiveAt || profile.lastActiveAt || '',
        role: this.isSuperAdmin(profile.uid) ? 'admin' : existing?.role || 'student',
        status: existing?.status || 'active',
        source: 'directory',
      });
    }

    // Source 4: Certificates
    const certs = await mapBounded(certKeys, (k) => storage.getJSON<StoredCertificate>(k));
    for (const c of certs) {
      if (!c || c.isSample || !c.uid) continue;
      const existingCerts = certByUid.get(c.uid) || [];
      if (!existingCerts.some((ec) => ec.certificateId === c.certificateId)) {
        existingCerts.push(c);
        certByUid.set(c.uid, existingCerts);
      }
      if (!recordMap.has(c.uid)) {
        certDiscoveredSet.add(c.uid);
        recordMap.set(c.uid, {
          uid: c.uid,
          email: '',
          displayName: c.recipientName || 'Learner',
          createdAt: c.originalIssuedAt || c.issuedAt,
          lastActiveAt: c.issuedAt,
          role: this.isSuperAdmin(c.uid) ? 'admin' : 'student',
          status: 'active',
          source: 'certification_store',
        });
      }
    }

    // Source 5: Cert ownership locks (`cert-owner/{uid}/{course}`)
    const certOwnerUids = new Set<string>();
    for (const key of certOwnerKeys) {
      const parts = key.split('/');
      if (parts.length < 2) continue;
      let uid = parts[1];
      try {
        uid = decodeURIComponent(uid);
      } catch {
        continue;
      }
      if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) continue;
      certOwnerUids.add(uid);
      if (!recordMap.has(uid)) {
        certDiscoveredSet.add(uid);
        recordMap.set(uid, {
          uid,
          email: '',
          displayName: 'Learner',
          createdAt: '',
          lastActiveAt: '',
          role: this.isSuperAdmin(uid) ? 'admin' : 'student',
          status: 'active',
          source: 'certification_store',
        });
      }
    }

    // Source 6 & 7: Exam attempts (`user-exams/`) & progress (`progress/`)
    const activityUids = new Set<string>();
    const examAttemptUids = new Set<string>();
    const progressUids = new Set<string>();

    for (const key of attemptKeys) {
      const rawUid = key.split('/')[1];
      if (!rawUid) continue;
      let uid = rawUid;
      try {
        uid = decodeURIComponent(rawUid);
      } catch {
        continue;
      }
      if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) continue;
      examAttemptUids.add(uid);
      activityUids.add(uid);
      if (!recordMap.has(uid)) {
        recordMap.set(uid, {
          uid,
          email: '',
          displayName: 'Learner',
          createdAt: '',
          lastActiveAt: '',
          role: this.isSuperAdmin(uid) ? 'admin' : 'student',
          status: 'active',
          source: 'certification_store',
        });
      }
    }

    for (const key of progressKeys) {
      const rawUid = key.split('/')[1];
      if (!rawUid) continue;
      let uid = rawUid;
      try {
        uid = decodeURIComponent(rawUid);
      } catch {
        continue;
      }
      if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) continue;
      progressUids.add(uid);
      activityUids.add(uid);
      if (!recordMap.has(uid)) {
        recordMap.set(uid, {
          uid,
          email: '',
          displayName: 'Learner',
          createdAt: '',
          lastActiveAt: '',
          role: this.isSuperAdmin(uid) ? 'admin' : 'student',
          status: 'active',
          source: 'certification_store',
        });
      }
    }

    // Source 8: Owned support tickets and correction requests
    const supportTicketsUids = new Set<string>();
    const rawTickets = (supportTicketsDoc as { tickets?: unknown } | null)?.tickets;
    const ticketValues: SupportTicket[] = Array.isArray(rawTickets)
      ? rawTickets
      : rawTickets && typeof rawTickets === 'object'
        ? Object.values(rawTickets as Record<string, SupportTicket>)
        : [];
    for (const ticket of ticketValues) {
      const uid = ticket?.uid;
      if (!uid || uid === 'anonymous' || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) continue;
      supportTicketsUids.add(uid);
      if (!recordMap.has(uid)) {
        recordMap.set(uid, {
          uid,
          email: ticket.studentEmail || '',
          displayName: ticket.studentName || 'Learner',
          createdAt: ticket.createdAt || '',
          lastActiveAt: ticket.updatedAt || ticket.createdAt || '',
          role: this.isSuperAdmin(uid) ? 'admin' : 'student',
          status: 'active',
          source: 'directory',
        });
      }
    }
    if (correctionKeys.length > 0) {
      const corrections = await mapBounded(correctionKeys.slice(0, 200), (k) =>
        storage.getJSON<StoredCorrectionRequest>(k),
      );
      for (const req of corrections) {
        if (!req?.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(req.uid)) continue;
        supportTicketsUids.add(req.uid);
        if (!recordMap.has(req.uid)) {
          certDiscoveredSet.add(req.uid);
          recordMap.set(req.uid, {
            uid: req.uid,
            email: '',
            displayName: req.currentName || 'Learner',
            createdAt: req.createdAt || '',
            lastActiveAt: req.createdAt || '',
            role: this.isSuperAdmin(req.uid) ? 'admin' : 'student',
            status: 'active',
            source: 'certification_store',
          });
        }
      }
    }

    // Enforce strict sensitive-field stripping whenever caller lacks users.read_sensitive
    const finalRecords = Array.from(recordMap.values()).map((rec) => {
      if (includeSensitiveAuth) return rec;
      const { emailVerified: _omitEv, providerIds: _omitPid, authDisabled: _omitDis, ...safe } = rec;
      return safe;
    });

    if (!cloudIsConfigured || (authOutcome.ok && firestoreOutcome.ok)) {
      this.lastSuccessfulSyncAt = attemptIso;
    } else if (authOutcome.ok || firestoreOutcome.ok) {
      this.lastSuccessfulSyncAt = attemptIso;
    }

    const authComplete = Boolean(authAccounts?.complete);
    const environmentMode =
      process.env.CONTEXT ||
      (process.env.NETLIFY === 'true' ? 'netlify' : process.env.NODE_ENV || 'development');

    const scope =
      storage.mode === 'netlify_blobs'
        ? 'Production Netlify Blobs'
        : 'Preview/local storage (production records remain isolated)';

    let discoveryMessage = '';
    let recoveryGuidance: string | undefined;

    if (authAccounts?.complete) {
      discoveryMessage = `Firebase Auth connected (${authAccounts.accounts.length} accounts)${firestoreUsers ? ` · Firestore users (${firestoreUsers.profiles.length})` : ''} · ${scope} merged by UID.`;
    } else if (authAccounts && !authAccounts.complete) {
      discoveryMessage = `Firebase Auth partially loaded (${authAccounts.accounts.length} accounts in current batch). Use Next Auth Batch to inspect additional accounts.`;
      recoveryGuidance = 'Click "Load next Auth batch" to fetch remaining Firebase Authentication accounts.';
    } else if (!cloudIsConfigured) {
      discoveryMessage = `${scope} · Partial directory. Firebase Admin credentials are not configured, so accounts without server activity or sessions may not appear.`;
      recoveryGuidance = 'Configure FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS in server environment variables.';
    } else if (authConnectionStatus === 'permission_denied') {
      discoveryMessage = `${scope} · Partial directory. Service account lacks Firebase Authentication list permission.`;
      recoveryGuidance = 'Grant roles/firebaseauth.viewer (and roles/datastore.viewer for Firestore) to the configured service account in IAM.';
    } else {
      discoveryMessage = `${scope} · Partial directory. Firebase Auth listing is temporarily unavailable.`;
      recoveryGuidance = 'Verify Firebase Admin credentials, project_id match, and Google Identity Toolkit API connectivity.';
    }

    const discoveryMeta: AdminUsersListResponse['discoveryStatus'] = {
      blobDirectoryCount,
      certStoreDiscoveredUids: certDiscoveredSet.size,
      firebaseAuthListAvailable: Boolean(authOutcome.ok),
      message: discoveryMessage,
      environmentMode,
      authAccountsCount: authAccounts?.accounts.length ?? 0,
      firestoreUsersCount: firestoreUsers?.profiles.length ?? 0,
      certOwnerCount: certOwnerUids.size,
      examAttemptsUidsCount: examAttemptUids.size,
      progressUidsCount: progressUids.size,
      supportTicketsUidsCount: supportTicketsUids.size,
      totalUniqueUids: finalRecords.length,
      authConnectionStatus,
      firestoreConnectionStatus,
      blobsConnectionStatus: 'connected',
      isComplete: !cloudIsConfigured ? false : Boolean(authComplete && (firestoreUsers?.complete ?? false)),
      nextAuthPageToken: authAccounts?.nextPageToken ?? null,
      lastAttemptedSyncAt: this.lastAttemptedSyncAt,
      lastSuccessfulSyncAt: this.lastSuccessfulSyncAt,
      recoveryGuidance,
    };

    return {
      activityUids,
      authComplete,
      nextAuthPageToken: authAccounts?.nextPageToken ?? null,
      discoveryMessage,
      discoveryMeta,
      records: finalRecords,
      certByUid,
      blobDirectoryCount,
      certStoreDiscoveredUids: certDiscoveredSet.size,
    };
  }

  /**
   * Retrieves user directory with search (UID/email/name/cert ID), filters,
   * sorting, and cursor pagination (10/25/50/100). Never fabricates users.
   */
  async getUsers(options?: {
    includeAuth?: boolean;
    authStartPageToken?: string;
    maxAuthPages?: number;
    search?: string;
    role?: string;
    status?: string;
    certifiedOnly?: boolean;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    cursor?: string;
    limit?: number;
    sortBy?: 'createdAt' | 'lastActiveAt' | 'displayName';
    sortOrder?: 'asc' | 'desc';
  }): Promise<AdminUsersListResponse> {
    const {
      records,
      certByUid,
      activityUids,
      discoveryMeta,
    } = await this.collectRealUsers({
      includeAuth: options?.includeAuth,
      authStartPageToken: options?.authStartPageToken,
      maxAuthPages: options?.maxAuthPages,
    });

    let userEntries = [...records];

    if (options?.search) {
      const s = options.search.toLowerCase().trim();
      userEntries = userEntries.filter((u) => {
        if (
          u.uid.toLowerCase().includes(s) ||
          u.email.toLowerCase().includes(s) ||
          u.displayName.toLowerCase().includes(s)
        ) {
          return true;
        }
        const userCerts = certByUid.get(u.uid) || [];
        return userCerts.some(
          (c) =>
            c.certificateId.toLowerCase().includes(s) ||
            c.verificationId.toLowerCase().includes(s),
        );
      });
    }

    if (options?.role && options.role !== 'all') {
      userEntries = userEntries.filter((u) => u.role === options.role);
    }
    if (options?.status && options.status !== 'all') {
      userEntries = userEntries.filter((u) => u.status === options.status);
    }
    if (options?.certifiedOnly) {
      userEntries = userEntries.filter((u) => {
        const userCerts = certByUid.get(u.uid) || [];
        return userCerts.some((c) => c.status === 'valid');
      });
    }
    if (options?.dateFrom) {
      const fromMs = Date.parse(options.dateFrom);
      if (!Number.isNaN(fromMs)) {
        userEntries = userEntries.filter((u) => Date.parse(u.createdAt) >= fromMs);
      }
    }
    if (options?.dateTo) {
      const toMs = Date.parse(options.dateTo);
      if (!Number.isNaN(toMs)) {
        userEntries = userEntries.filter((u) => Date.parse(u.createdAt) <= toMs);
      }
    }

    // Sort
    const sortField = options?.sortBy || 'createdAt';
    const sortAsc = options?.sortOrder === 'asc';
    userEntries.sort((a, b) => {
      const valA = (a[sortField] || '').toLowerCase();
      const valB = (b[sortField] || '').toLowerCase();
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return a.uid.localeCompare(b.uid);
    });

    const total = userEntries.length;
    const allowedLimits = [10, 25, 50, 100];
    const requestedLimit = options?.limit || 25;
    const limit = allowedLimits.includes(requestedLimit)
      ? requestedLimit
      : Math.max(1, Math.min(100, requestedLimit));

    let offset = 0;
    let page = Math.max(1, options?.page || 1);
    if (options?.cursor) {
      try {
        const decoded = Number.parseInt(Buffer.from(options.cursor, 'base64url').toString('utf8'), 10);
        if (Number.isFinite(decoded) && decoded >= 0) {
          offset = decoded;
          page = Math.floor(offset / limit) + 1;
        }
      } catch {
        offset = 0;
      }
    } else {
      offset = (page - 1) * limit;
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paginatedSlice = userEntries.slice(offset, offset + limit);
    const hasMore = offset + paginatedSlice.length < total;
    const nextCursor = hasMore
      ? Buffer.from(String(offset + paginatedSlice.length), 'utf8').toString('base64url')
      : null;

    const enrichedList: AdminUserListItem[] = await mapBounded(paginatedSlice, async (u) => {
      const certs = certByUid.get(u.uid) || [];
      const snapshot = activityUids.has(u.uid)
        ? await this.certStore.readLearningSnapshot(u.uid)
        : undefined;
      return {
        uid: u.uid,
        email: u.email,
        ...(options?.includeAuth
          ? {
              emailVerified: u.emailVerified,
              providerIds: u.providerIds,
            }
          : {}),
        displayName: u.displayName,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt || null,
        role: u.role,
        status: u.status,
        suspensionReason: u.suspensionReason,
        flagged: Boolean(u.flagged),
        flagReason: u.flagReason,
        completedLessonsCount: snapshot?.progress?.completedLessonKeys?.length || 0,
        examAttemptsCount: snapshot?.attempts.length || 0,
        certificatesCount: certs.length,
        hasCertificate: certs.some((c) => c.status === 'valid'),
        source: u.source,
      };
    });

    return {
      users: enrichedList,
      total,
      page,
      limit,
      totalPages,
      nextCursor,
      hasMore,
      discoveryStatus: discoveryMeta,
    };
  }

  /**
   * Retrieves privacy-preserving read-only user workspace record.
   * Returns null if the UID does not exist in any Learnbit server store.
   */
  async getUserDetail(uid: string, includeAuth = false): Promise<AdminUserDetailResponse | null> {
    if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return null;

    const dir = (await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey())) || {
      users: {},
    };
    const local = Object.hasOwn(dir.users, uid) ? dir.users[uid] : undefined;
    const account = this.cloud.isEnabled()
      ? await this.cloud.lookupAccount(uid, includeAuth).catch(() => undefined)
      : undefined;
    const tracked = account
      ? {
          ...account,
          ...local,
          email: account.email || local?.email || '',
          createdAt: account.createdAt || local?.createdAt || '',
          role: this.isSuperAdmin(uid) ? ('admin' as const) : local?.role || account.role,
          status: account.status === 'suspended' ? account.status : local?.status || account.status,
        }
      : local;

    const [certs, snapshot, usage, notes, fsProgress, fsProfile] = await Promise.all([
      this.certStore.listUserCertificates(uid),
      this.certStore.readLearningSnapshot(uid),
      this.quotaStore.getUsage(`user_${uid}`).catch(() => null),
      this.getUserNotes(uid),
      this.cloud.isEnabled()
        ? this.cloud.readFirestoreUserProgress(uid).catch(() => null)
        : Promise.resolve(null),
      this.cloud.isEnabled()
        ? (this.cloud.lookupFirestoreUser
            ? this.cloud.lookupFirestoreUser(uid)
            : this.cloud.readFirestoreUsers({ maxPages: 5 }).then((r) => r.profiles.find((p) => p.uid === uid))
          ).catch(() => undefined)
        : Promise.resolve(undefined),
    ]);
    const trackedMerged = fsProfile
      ? {
          ...fsProfile,
          ...tracked,
          email: tracked?.email || fsProfile.email || '',
          displayName:
            tracked?.displayName && tracked.displayName !== 'Learner' && tracked.displayName !== 'Learnbit Student'
              ? tracked.displayName
              : fsProfile.displayName || tracked?.displayName || 'Learner',
          photoURL: tracked?.photoURL || fsProfile.photoURL,
          institution: tracked?.institution || fsProfile.institution,
          course: tracked?.course || fsProfile.course,
          yearOfStudy: tracked?.yearOfStudy || fsProfile.yearOfStudy,
          learningObjective: tracked?.learningObjective || fsProfile.learningObjective,
          experienceLevel: tracked?.experienceLevel || fsProfile.experienceLevel,
          preferredLanguage: tracked?.preferredLanguage || fsProfile.preferredLanguage,
          dailyLearningGoal: tracked?.dailyLearningGoal ?? fsProfile.dailyLearningGoal,
          createdAt: tracked?.createdAt || fsProfile.createdAt || '',
          lastActiveAt: tracked?.lastActiveAt || fsProfile.lastActiveAt || '',
          role: tracked?.role || (this.isSuperAdmin(uid) ? ('admin' as const) : ('student' as const)),
          status: tracked?.status || ('active' as const),
        }
      : tracked;
    const { attempts: exams, progress: elig } = snapshot;
    const nonSampleCerts = certs.filter((c) => !c.isSample);
    const hasFirestoreProgress = Boolean(
      fsProgress && (fsProgress.completedLessonIds.length > 0 || fsProgress.quizAttemptsCount > 0),
    );
    if (!trackedMerged && !nonSampleCerts.length && !exams.length && !elig && !hasFirestoreProgress) {
      return null;
    }

    const program = getProgramById(ML_FOUNDATIONS_COURSE_ID);
    const requiredLessonsCount = program?.requiredLessonKeys.length || 136;
    const mergedLessonKeys = Array.from(
      new Set([...(elig?.completedLessonKeys || []), ...(fsProgress?.completedLessonIds || [])]),
    );
    const completedLessonsCount = mergedLessonKeys.length;
    const completionPercent = Math.min(
      100,
      Math.round((100 * completedLessonsCount) / requiredLessonsCount),
    );

    // Include only relevant audit events targeting this user
    const userAudit = await this.getAuditLogs({ page: 1, limit: 25 });
    const filteredAudit = userAudit.events
      .filter((e) => e.targetId === uid || e.actorUid === uid)
      .map((e) => ({
        eventId: e.logId,
        timestamp: e.timestamp,
        action: e.action,
        details: (e.metadata || {}) as Record<string, string | number | boolean | null>,
      }));

    return {
      profile: {
        uid,
        email: trackedMerged?.email || '',
        ...(includeAuth
          ? {
              emailVerified: account?.emailVerified ?? trackedMerged?.emailVerified,
              providerIds: account?.providerIds ?? trackedMerged?.providerIds,
            }
          : {}),
        displayName:
          trackedMerged?.displayName ||
          nonSampleCerts[0]?.recipientName ||
          elig?.confirmedCertificateName ||
          'Learner',
        photoURL: trackedMerged?.photoURL,
        institution: trackedMerged?.institution,
        course: trackedMerged?.course,
        yearOfStudy: trackedMerged?.yearOfStudy,
        learningObjective: trackedMerged?.learningObjective,
        experienceLevel: trackedMerged?.experienceLevel,
        preferredLanguage: trackedMerged?.preferredLanguage,
        dailyLearningGoal: trackedMerged?.dailyLearningGoal,
        role: trackedMerged?.role || (this.isSuperAdmin(uid) ? 'admin' : 'student'),
        status: trackedMerged?.status || 'active',
        suspensionReason: trackedMerged?.suspensionReason,
        flagged: Boolean(trackedMerged?.flagged),
        flagReason: trackedMerged?.flagReason,
        aiRestricted: Boolean(trackedMerged?.aiRestricted),
        createdAt: trackedMerged?.createdAt || nonSampleCerts[0]?.issuedAt || exams[0]?.startedAt,
        updatedAt: trackedMerged?.lastActiveAt,
        source: trackedMerged ? 'directory' : 'certification_store',
      },
      learning: {
        completedLessonsCount,
        requiredLessonsCount,
        completionPercent,
        completedLessonKeys: mergedLessonKeys,
        completedActivityIds: elig?.completedActivityIds || [],
        confirmedCertificateName: elig?.confirmedCertificateName || null,
        dataAvailabilityNote:
          completedLessonsCount === 0
            ? 'Showing progress recorded by the certification service.'
            : fsProgress && fsProgress.completedLessonIds.length > 0
              ? 'Includes synced Firestore lesson progress and certification service milestones.'
              : undefined,
      },
      exams: exams.map((e) => ({
        attemptId: e.attemptId,
        courseId: e.courseId,
        courseTitle: e.courseTitle,
        status: e.status,
        scorePercent: e.scorePercent,
        marksEarned: e.marksEarned,
        totalMarks: e.totalMarks,
        passed: e.passed,
        startedAt: e.startedAt,
        submittedAt: e.submittedAt,
        expiresAt: e.expiresAt,
      })),
      certificates: nonSampleCerts.map((c) => ({
        certificateId: c.certificateId,
        verificationId: c.verificationId,
        courseTitle: c.courseTitle,
        recipientName: c.recipientName,
        issuedAt: c.issuedAt,
        status: c.status,
        scorePercent: c.scorePercent,
        verificationUrl: `/verify/${c.verificationId}`,
        revocationReason: c.revocationReason,
        reissuedFromCertificateId: c.reissuedFromCertificateId,
        supersededByCertificateId: c.supersededByCertificateId,
        correctionRequestPending: c.correctionRequestPending,
      })),
      aiUsage: {
        clientKey: `user_${uid}`,
        dailyLimit: usage?.chat.limit ?? 20,
        dailyUsed: usage?.chat.used ?? 0,
        dailyRemaining: usage?.chat.remaining ?? 20,
        recentInteractionsCount:
          (usage?.chat.used ?? 0) + (usage?.practice.used ?? 0) + (usage?.interview.used ?? 0),
        isRestricted: Boolean(tracked?.aiRestricted),
      },
      internalNotes: notes,
      auditTrail: filteredAudit,
    };
  }

  /**
   * Computes strictly truthful System Health readiness checks.
   * Differentiates configured, connected, and verified operational; never exposes secrets.
   */
  async getSystemHealth(): Promise<AdminSystemHealthResponse> {
    const nowIso = new Date().toISOString();
    const authDiag = getFirebaseAdminDiagnostic();
    const fbCfg = readFirebaseProjectConfig();
    const mem = process.memoryUsage();
    const namedDatabaseId =
      fbCfg.firestoreDatabaseId || 'ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006';
    const hasBootstrapUid = Boolean(this.getSuperAdminUid());
    const hasGemini = Boolean(process.env.GEMINI_API_KEYS?.trim() || process.env.GEMINI_API_KEY?.trim());
    const hasResetProvider = Boolean(
      process.env.FIREBASE_API_KEY?.trim() ||
        process.env.VITE_FIREBASE_API_KEY?.trim() ||
        fbCfg.apiKey,
    );
    const hasSigningSecret = this.certStore.hasConfiguredSigningSecret();
    const adminStoreMode = this.persistenceMode;
    const certStoreMode = this.certStore.getPersistenceMode();
    const cloudIsConfigured = this.cloud.isEnabled();

    const [checks, adminProbe, certProbe, pdfStorage, pyTelemetryProbe, quotaUsageProbe] = await Promise.all([
      this.cloud.probeCloud(),
      this.backend
        .getJSON<unknown>(this.settingsKey())
        .then(() => ({ ok: true as const }))
        .catch(() => ({ ok: false as const })),
      // Bounded single-key health probe (never lists full 'cert/' bucket)
      this.certStore
        .getBackend()
        .getJSON<unknown>('cert/__health_probe__')
        .then(() => ({ ok: true as const }))
        .catch(() => ({ ok: false as const })),
      probeCertificatePdfStorage(),
      this.backend
        .getJSON<unknown>(this.pythonTelemetryKey())
        .then(() => ({ ok: true as const }))
        .catch(() => ({ ok: false as const })),
      this.quotaStore.getUsage('__health_probe__').catch(() => null),
    ]);

    const adminStoreHealthy = adminProbe.ok;
    const certStoreHealthy = certProbe.ok;

    const mapCloudFailureStatus = (
      code?: string,
    ): SystemServiceStatus => {
      if (code === 'permission_denied') return 'PERMISSION_DENIED';
      if (code === 'not_configured') return 'CONFIGURATION_REQUIRED';
      if (code === 'malformed_credentials' || code === 'project_mismatch' || code === 'missing_named_database') {
        return 'CONFIGURATION_REQUIRED';
      }
      return 'UNAVAILABLE';
    };

    const namedDbConfigured = Boolean(
      namedDatabaseId && namedDatabaseId !== '(default)',
    );

    const services: SystemServiceCheck[] = [
      {
        id: 'admin-bootstrap',
        name: 'Super Admin Bootstrap Config',
        status: hasBootstrapUid ? 'HEALTHY' : 'CONFIGURATION_REQUIRED',
        configured: hasBootstrapUid,
        connected: hasBootstrapUid,
        connectivityVerified: hasBootstrapUid,
        verifiedOperational: hasBootstrapUid,
        summary: hasBootstrapUid
          ? 'Server-only bootstrap UID is configured.'
          : 'LEARNBIT_SUPER_ADMIN_UID environment variable is not set.',
        recoveryHint: hasBootstrapUid
          ? undefined
          : 'Set LEARNBIT_SUPER_ADMIN_UID in server/Netlify environment variables (never with a VITE_ prefix).',
        checkedAt: nowIso,
      },
      {
        id: 'firebase-auth',
        name: 'Firebase Token Verification',
        status: authDiag.hasProjectId || authDiag.hasApiKey ? 'HEALTHY' : 'CONFIGURATION_REQUIRED',
        configured: authDiag.hasProjectId || authDiag.hasApiKey,
        connected: authDiag.appInitialized || authDiag.hasApiKey,
        connectivityVerified: authDiag.appInitialized || authDiag.hasApiKey,
        verifiedOperational: authDiag.appInitialized,
        summary: authDiag.appInitialized
          ? 'Firebase Admin token verification initialized cleanly.'
          : authDiag.hasApiKey
            ? 'Firebase Identity Toolkit Web API verification fallback configured.'
            : 'Firebase project configuration is missing.',
        details: authDiag.projectId ? `Project ID: ${authDiag.projectId}` : undefined,
        checkedAt: nowIso,
      },
      {
        id: 'firebase-admin-iam',
        name: 'Firebase Auth IAM Discovery',
        status: checks.auth
          ? 'HEALTHY'
          : !cloudIsConfigured
            ? 'CONFIGURATION_REQUIRED'
            : mapCloudFailureStatus(checks.authErrorCode),
        configured: cloudIsConfigured,
        connected: checks.auth,
        connectivityVerified: checks.auth,
        verifiedOperational: checks.auth,
        errorCode: checks.authErrorCode,
        summary: checks.auth
          ? 'Firebase Authentication user listing verified via Google Identity Toolkit.'
          : !cloudIsConfigured
            ? 'Service account credentials not configured. Server falls back to Blobs/exam records.'
            : checks.authErrorCode === 'permission_denied'
              ? 'Service account authenticated, but Identity Toolkit user listing returned permission denied.'
              : checks.authDetail || 'Firebase Authentication listing check failed.',
        recoveryHint: checks.auth
          ? undefined
          : checks.authErrorCode === 'permission_denied'
            ? 'Grant roles/firebaseauth.viewer to the configured service account in GCP IAM.'
            : 'Verify FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS and matching project_id.',
        checkedAt: nowIso,
      },
      {
        id: 'named-firestore',
        name: 'Named Firestore Database Read',
        status: !namedDbConfigured
          ? 'CONFIGURATION_REQUIRED'
          : checks.firestore
            ? 'HEALTHY'
            : !cloudIsConfigured
              ? 'CONFIGURATION_REQUIRED'
              : mapCloudFailureStatus(checks.firestoreErrorCode),
        configured: namedDbConfigured && cloudIsConfigured,
        connected: checks.firestore,
        connectivityVerified: checks.firestore,
        verifiedOperational: checks.firestore,
        errorCode: checks.firestoreErrorCode,
        summary: !namedDbConfigured
          ? 'Named Firestore database ID must be configured (default database is forbidden).'
          : checks.firestore
            ? 'Server read access to named Firestore database verified.'
            : !cloudIsConfigured
              ? 'Named database binding configured; server service account required for server-side reads.'
              : checks.firestoreErrorCode === 'permission_denied'
                ? 'Service account lacks Firestore read permission on the named database.'
                : checks.firestoreDetail || 'Named Firestore read probe failed.',
        details: `Database ID: ${namedDatabaseId}`,
        recoveryHint: checks.firestore
          ? undefined
          : checks.firestoreErrorCode === 'permission_denied'
            ? 'Grant roles/datastore.viewer (or roles/datastore.user for live signaling) to the service account.'
            : 'Verify FIREBASE_SERVICE_ACCOUNT_JSON and Firestore API enablement on project quadratic-expanse-z3zd3.',
        checkedAt: nowIso,
      },
      {
        id: 'firestore-live-signal',
        name: 'Firestore Live Signal Write',
        status: !cloudIsConfigured
          ? 'CONFIGURATION_REQUIRED'
          : checks.firestoreWriteStatus === 'ok'
            ? 'HEALTHY'
            : checks.firestoreWriteStatus === 'permission_denied'
              ? 'PERMISSION_DENIED'
              : checks.firestoreWriteStatus === 'unavailable'
                ? 'DEGRADED'
                : 'NOT_TESTED',
        configured: cloudIsConfigured && namedDbConfigured,
        connected: checks.firestoreWriteStatus === 'ok',
        connectivityVerified: checks.firestoreWriteStatus === 'ok',
        verifiedOperational: checks.firestoreWriteStatus === 'ok',
        summary: !cloudIsConfigured
          ? 'Live revision push disabled without server credentials; client falls back to periodic polling.'
          : checks.firestoreWriteStatus === 'ok'
            ? 'Server live revision signaling write succeeded.'
            : checks.firestoreWriteStatus === 'permission_denied'
              ? 'Service account lacks write permission to learnbitLive/learnbitBroadcast.'
              : checks.firestoreWriteStatus === 'unavailable'
                ? 'Last live signal write encountered a transient failure; clients use polling fallback.'
                : 'No live signal write executed in this process yet (tested on next mutation in production).',
        details: checks.firestoreWriteAt ? `Last write attempt: ${checks.firestoreWriteAt}` : undefined,
        recoveryHint:
          checks.firestoreWriteStatus === 'permission_denied'
            ? 'Grant roles/datastore.user to allow server revision writes to learnbitLive and learnbitBroadcast.'
            : undefined,
        checkedAt: nowIso,
      },
      {
        id: 'admin-blob-store',
        name: 'Admin Persistence Store',
        status: adminStoreHealthy
          ? adminStoreMode === 'netlify_blobs'
            ? 'HEALTHY'
            : 'DEGRADED'
          : 'UNAVAILABLE',
        configured: true,
        connected: adminStoreHealthy,
        connectivityVerified: adminStoreHealthy,
        verifiedOperational: adminStoreHealthy && adminStoreMode === 'netlify_blobs',
        summary: adminStoreHealthy
          ? `Connected (${adminStoreMode}).`
          : 'Unable to read from admin persistence backend.',
        details:
          adminStoreMode !== 'netlify_blobs'
            ? 'Local/memory backend active — use Netlify Blobs (learnbit-cert-production) in production.'
            : undefined,
        checkedAt: nowIso,
      },
      {
        id: 'cert-blob-store',
        name: 'Certification & Exam Store',
        status: certStoreHealthy
          ? certStoreMode === 'netlify_blobs'
            ? 'HEALTHY'
            : 'DEGRADED'
          : 'UNAVAILABLE',
        configured: true,
        connected: certStoreHealthy,
        connectivityVerified: certStoreHealthy,
        verifiedOperational: certStoreHealthy && certStoreMode === 'netlify_blobs',
        summary: certStoreHealthy
          ? `Authoritative store reachable (${certStoreMode}).`
          : 'Unable to read certification store probe key.',
        checkedAt: nowIso,
      },
      {
        id: 'cert-pdf-blob-store',
        name: 'Certificate PDF Storage',
        status: pdfStorage === 'reachable' ? 'HEALTHY' : pdfStorage === 'unavailable' ? 'DEGRADED' : 'NOT_TESTED',
        configured: pdfStorage !== 'disabled',
        connected: pdfStorage === 'reachable',
        connectivityVerified: pdfStorage === 'reachable',
        summary: pdfStorage === 'reachable'
          ? 'Netlify Blobs read access verified for certificate PDFs.'
          : pdfStorage === 'unavailable'
            ? 'Netlify Blobs is unreachable. Downloads render PDFs on demand.'
            : 'Downloads render PDFs on demand in this environment.',
        checkedAt: nowIso,
      },
      {
        id: 'cert-signing-secret',
        name: 'Certificate HMAC Signing Secret',
        status: hasSigningSecret ? 'HEALTHY' : isProductionDurableRequired() ? 'CONFIGURATION_REQUIRED' : 'DEGRADED',
        configured: hasSigningSecret,
        connected: true,
        connectivityVerified: hasSigningSecret,
        verifiedOperational: hasSigningSecret,
        summary: hasSigningSecret
          ? 'Persistent certificate HMAC signing secret is configured.'
          : 'Using ephemeral/development signing secret; signed verification URL tokens require persistent secret.',
        recoveryHint: hasSigningSecret
          ? undefined
          : 'Set CERT_SIGNING_SECRET (>= 16 chars) in server environment variables.',
        checkedAt: nowIso,
      },
      {
        id: 'password-reset-sender',
        name: 'Password Reset Email Provider',
        status: hasResetProvider ? 'HEALTHY' : 'CONFIGURATION_REQUIRED',
        configured: hasResetProvider,
        connected: false,
        connectivityVerified: false,
        verifiedOperational: false,
        summary: hasResetProvider
          ? 'Firebase Identity Toolkit OOB reset sender API key is configured (no reset email sent during probe).'
          : 'Firebase Web API key is missing for password reset dispatch.',
        recoveryHint: hasResetProvider
          ? undefined
          : 'Ensure Firebase API key is configured in server env or firebase-applet-config.json.',
        checkedAt: nowIso,
      },
      {
        id: 'gemini-tutor',
        name: 'Ask Bitty AI Tutor Proxy',
        status: hasGemini ? 'NOT_TESTED' : 'CONFIGURATION_REQUIRED',
        configured: hasGemini,
        connected: false,
        connectivityVerified: false,
        verifiedOperational: false,
        summary: hasGemini
          ? 'Server Gemini API key is configured. Upstream model endpoint is intentionally not billed during health checks.'
          : 'GEMINI_API_KEY is not configured in this environment.',
        details: quotaUsageProbe ? `Quota limiter mode: ${quotaUsageProbe.persistenceMode}` : undefined,
        recoveryHint: hasGemini
          ? undefined
          : 'Configure GEMINI_API_KEY in server environment variables to enable Ask Bitty live responses.',
        checkedAt: nowIso,
      },
      {
        id: 'python-telemetry-store',
        name: 'Python Runtime Telemetry Store',
        status: pyTelemetryProbe.ok ? 'HEALTHY' : 'UNAVAILABLE',
        configured: true,
        connected: pyTelemetryProbe.ok,
        connectivityVerified: pyTelemetryProbe.ok,
        verifiedOperational: pyTelemetryProbe.ok,
        summary: pyTelemetryProbe.ok
          ? 'Python telemetry store reachable (privacy-safe timing & error categories only).'
          : 'Python telemetry store read probe failed.',
        checkedAt: nowIso,
      },
      {
        id: 'user-directory-sync',
        name: 'Multi-Source User Directory Sync',
        status: checks.auth && checks.firestore
          ? 'HEALTHY'
          : !cloudIsConfigured
            ? 'DEGRADED'
            : checks.authErrorCode === 'permission_denied' || checks.firestoreErrorCode === 'permission_denied'
              ? 'PERMISSION_DENIED'
              : 'DEGRADED',
        configured: true,
        connected: adminStoreHealthy && certStoreHealthy,
        connectivityVerified: adminStoreHealthy && certStoreHealthy,
        verifiedOperational: checks.auth && checks.firestore && adminStoreHealthy && certStoreHealthy,
        summary: checks.auth && checks.firestore
          ? 'Full Auth + Firestore + Blobs user discovery operational.'
          : 'Partial user discovery active using server Blobs & certification records.',
        details: this.lastSuccessfulSyncAt
          ? `Last successful sync: ${this.lastSuccessfulSyncAt}`
          : 'Sync executes when Admin Users or Dashboard telemetry is loaded.',
        checkedAt: nowIso,
      },
    ];

    let overallStatus: SystemServiceStatus = 'HEALTHY';
    if (services.some((s) => s.status === 'UNAVAILABLE')) {
      overallStatus = 'UNAVAILABLE';
    } else if (services.some((s) => s.status === 'CONFIGURATION_REQUIRED' && s.id === 'admin-bootstrap')) {
      overallStatus = 'CONFIGURATION_REQUIRED';
    } else if (
      services.some(
        (s) =>
          s.status === 'PERMISSION_DENIED' ||
          s.status === 'DEGRADED' ||
          s.status === 'CONFIGURATION_REQUIRED',
      )
    ) {
      overallStatus = 'DEGRADED';
    }

    return {
      overallStatus,
      timestamp: nowIso,
      timezone: 'Asia/Kolkata',
      namedDatabaseId,
      firebaseProjectId: authDiag.projectId || fbCfg.projectId || '',
      storagePersistenceMode: adminStoreMode,
      certStoragePersistenceMode: certStoreMode,
      services,
      runtime: {
        nodeVersion: process.version,
        platform: process.platform,
        uptimeSeconds: Math.floor(process.uptime()),
        memory: {
          rssMb: Math.round(mem.rss / (1024 * 1024)),
          heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
          heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        },
      },
    };
  }

  /**
   * Computes honest, zero-fabrication dashboard KPIs and telemetry in Asia/Kolkata.
   * Distinguishes real zero (0) from unavailable metrics (null).
   */
  async getDashboardData(
    range: MetricsTimeRange = '7d',
    customFrom?: string,
    customTo?: string,
  ): Promise<AdminDashboardResponse> {
    const { windowStartMs, windowEndMs, days } = this.resolveTimeWindow(range, customFrom, customTo);
    const { records: allUsers, certByUid, activityUids, authComplete, discoveryMessage } =
      await this.collectRealUsers({ includeAuth: false });

    const activeLearnersInWindow = allUsers.filter((u) => {
      const activeMs = Date.parse(u.lastActiveAt);
      return !Number.isNaN(activeMs) && activeMs >= windowStartMs && activeMs <= windowEndMs;
    });

    // Determine real earliest tracked timestamp if any records exist
    const timestamps: number[] = [];
    for (const u of allUsers) {
      const ms = Date.parse(u.createdAt);
      if (!Number.isNaN(ms)) timestamps.push(ms);
    }
    const trackingStartedAt =
      timestamps.length > 0 ? new Date(Math.min(...timestamps)).toISOString() : null;

    // Daily buckets in Asia/Kolkata
    const buckets: Record<
      string,
      {
        dateKey: string;
        label: string;
        activeUsers: number;
        examsAttempted: number;
        certificatesIssued: number;
      }
    > = {};

    const bucketCount = Math.min(days, 30);
    const dayStepMs = Math.max(86_400_000, Math.floor((windowEndMs - windowStartMs) / Math.max(1, bucketCount)));
    for (let t = windowStartMs; t <= windowEndMs; t += dayStepMs) {
      const dateKey = formatKolkataDate(t);
      if (!buckets[dateKey]) {
        buckets[dateKey] = {
          dateKey,
          label: formatKolkataLabel(dateKey),
          activeUsers: 0,
          examsAttempted: 0,
          certificatesIssued: 0,
        };
      }
    }
    const endKey = formatKolkataDate(windowEndMs);
    if (!buckets[endKey]) {
      buckets[endKey] = {
        dateKey: endKey,
        label: formatKolkataLabel(endKey),
        activeUsers: 0,
        examsAttempted: 0,
        certificatesIssued: 0,
      };
    }

    for (const u of activeLearnersInWindow) {
      const dKey = formatKolkataDate(Date.parse(u.lastActiveAt));
      if (buckets[dKey]) buckets[dKey].activeUsers += 1;
    }

    let examsAttemptedInWindow = 0;
    let examsPassedInWindow = 0;
    let examsExpiredInWindow = 0;
    let examsInProgress = 0;
    let certificatesIssuedInWindow = 0;
    let totalCertificatesIssued = 0;
    let totalServerLessonsCompleted = 0;
    let hasAnyServerLessonData = false;

    for (const certs of certByUid.values()) {
      for (const c of certs) {
        totalCertificatesIssued += 1;
        const cMs = Date.parse(c.issuedAt);
        if (!Number.isNaN(cMs) && cMs >= windowStartMs && cMs <= windowEndMs) {
          certificatesIssuedInWindow += 1;
          const dKey = formatKolkataDate(cMs);
          if (buckets[dKey]) buckets[dKey].certificatesIssued += 1;
        }
      }
    }

    await mapBounded([...activityUids], async uid => {
      const { attempts:history, progress } = await this.certStore.readLearningSnapshot(uid);
      if (progress?.completedLessonKeys?.length) {
        hasAnyServerLessonData = true;
        totalServerLessonsCompleted += progress.completedLessonKeys.length;
      }
        for (const att of history) {
          if (att.status === 'in_progress') examsInProgress += 1;
          const attMs = Date.parse(att.startedAt);
          if (!Number.isNaN(attMs) && attMs >= windowStartMs && attMs <= windowEndMs) {
            examsAttemptedInWindow += 1;
            if (att.passed) examsPassedInWindow += 1;
            if (att.status === 'expired_submitted') examsExpiredInWindow += 1;
            const dKey = formatKolkataDate(attMs);
            if (buckets[dKey]) buckets[dKey].examsAttempted += 1;
          }
        }
    });

    const [corrections, openTickets, recoveryReqs, activityRes, health] = await Promise.all([
      this.getCorrectionRequests({ status: 'pending' }).catch(() => []),
      this.getSupportTickets({ status: 'OPEN', page: 1, limit: 1 }).catch(() => ({ total: 0 })),
      this.getAccountRecoveryRequests('pending').catch(() => []),
      this.getActivityEvents({ page: 1, limit: 8 }).catch(() => ({ events: [] })),
      this.getSystemHealth(),
    ]);

    const passRateValue =
      examsAttemptedInWindow > 0
        ? Math.round((examsPassedInWindow / examsAttemptedInWindow) * 1000) / 10
        : null;

    return {
      timeRange: range,
      timezone: 'Asia/Kolkata',
      windowStart: new Date(windowStartMs).toISOString(),
      windowEnd: new Date(windowEndMs).toISOString(),
      trackingStartedAt,
      previousPeriodAvailable: false,
      kpis: {
        totalTrackedUsers: {
          value: allUsers.length,
          available: true,
          deltaPercent: null,
          trackingNote: discoveryMessage,
        },
        activeLearnersInWindow: {
          value: activeLearnersInWindow.length,
          available: true,
          deltaPercent: null,
          trackingNote: 'Prior-period comparison unavailable until historical snapshots accumulate.',
        },
        lessonsCompletedInWindow: {
          value: hasAnyServerLessonData ? totalServerLessonsCompleted : null,
          available: hasAnyServerLessonData,
          unavailableReason: hasAnyServerLessonData
            ? undefined
            : 'Per-user lesson progress lives in client Firestore; server-wide totals require Firestore IAM read permissions.',
          deltaPercent: null,
        },
        examsAttemptedInWindow: {
          value: examsAttemptedInWindow,
          available: true,
          deltaPercent: null,
        },
        examPassRatePercent: {
          value: passRateValue,
          available: passRateValue !== null,
          unavailableReason:
            passRateValue === null ? 'No formal exam attempts in selected window.' : undefined,
          deltaPercent: null,
        },
        certificatesIssuedInWindow: {
          value: certificatesIssuedInWindow,
          available: true,
          deltaPercent: null,
        },
        totalCertificatesIssued: {
          value: totalCertificatesIssued,
          available: true,
          deltaPercent: null,
        },
        aiQueriesInWindow: {
          value: null,
          available: false,
          unavailableReason: 'Global AI query aggregation is not yet persisted in server analytics storage.',
          deltaPercent: null,
        },
      },
      pendingActions: {
        pendingCorrectionRequests: corrections.length,
        openSupportTickets: openTickets.total || 0,
        pendingRecoveryRequests: recoveryReqs.length,
      },
      timeSeries: Object.values(buckets),
      moduleProgress: [],
      moduleProgressUnavailableReason:
        'Module-level completion aggregation requires server-side Firestore IAM read access or Phase 02 analytics rollups. No estimated numbers are shown.',
      examDistribution: {
        passed: examsPassedInWindow,
        failed: Math.max(0, examsAttemptedInWindow - examsPassedInWindow - examsExpiredInWindow),
        expired: examsExpiredInWindow,
        inProgress: examsInProgress,
      },
      recentActivity: activityRes.events || [],
      platformStatus: {
        overall: health.overallStatus,
        services: health.services.slice(0, 5).map((s) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          summary: s.summary,
        })),
      },
      dataSources: {
        userDirectory: {
          source: this.persistenceMode,
          totalRecords: allUsers.length,
          authListUsersAvailable: authComplete,
          note: discoveryMessage,
        },
        certificationStore: {
          mode: this.certStore.getPersistenceMode(),
          available: health.services.find((s) => s.id === 'cert-blob-store')?.connectivityVerified ?? false,
        },
        firestoreServerRead: {
          available: health.services.find((s) => s.id === 'named-firestore')?.connectivityVerified ?? false,
          note:
            health.services.find((s) => s.id === 'named-firestore')?.summary ||
            'Direct server-side Firestore aggregation requires IAM roles/datastore.viewer.',
        },
      },
    };
  }

  /**
   * Backward-compatible wrapper returning real non-fabricated metrics.
   */
  async getMetrics(
    range: MetricsTimeRange = '7d',
    customFrom?: string,
    customTo?: string,
  ): Promise<AdminMetricsResponse> {
    const dash = await this.getDashboardData(range, customFrom, customTo);
    const health = await this.getSystemHealth();

    return {
      timeRange: range,
      timezone: 'Asia/Kolkata',
      windowStart: dash.windowStart,
      windowEnd: dash.windowEnd,
      summary: {
        totalUsers: dash.kpis.totalTrackedUsers.value ?? 0,
        activeLearnersInWindow: dash.kpis.activeLearnersInWindow.value ?? 0,
        lessonsCompletedInWindow: dash.kpis.lessonsCompletedInWindow.value,
        totalExamsAttempted: dash.kpis.examsAttemptedInWindow.value ?? 0,
        totalExamsPassed: dash.examDistribution.passed,
        examPassRatePercent: dash.kpis.examPassRatePercent.value,
        totalCertificatesIssued: dash.kpis.totalCertificatesIssued.value ?? 0,
        totalAiQueriesInWindow: dash.kpis.aiQueriesInWindow.value,
        storagePersistenceMode: this.persistenceMode,
      },
      growth: {
        usersDeltaPercent: null,
        activeDeltaPercent: null,
        lessonsDeltaPercent: null,
        examsDeltaPercent: null,
      },
      timeSeries: dash.timeSeries.map((pt) => ({
        ...pt,
        lessonsCompleted: 0,
      })),
      moduleProgress: [],
      examDistribution: {
        passed: dash.examDistribution.passed,
        failed: dash.examDistribution.failed,
        expired: dash.examDistribution.expired,
      },
      systemHealth: {
        status:
          health.overallStatus === 'HEALTHY'
            ? 'healthy'
            : health.overallStatus === 'UNAVAILABLE'
              ? 'unavailable'
              : 'degraded',
        namedDatabaseId: health.namedDatabaseId,
        storagePersistenceMode: health.storagePersistenceMode,
        geminiStatus: process.env.GEMINI_API_KEY ? 'configured' : 'unconfigured',
        uptimeSeconds: health.runtime.uptimeSeconds,
        memoryUsageMb: health.runtime.memory.rssMb,
      },
    };
  }

  /**
   * Permission-aware server search for the Global Command Palette.
   */
  async searchAdminResources(
    query: string,
    options: { canReadUsers: boolean; canReadCerts: boolean; limit?: number },
  ): Promise<{
    users: Array<{ uid: string; displayName: string; email: string; role: string }>;
    certificates: Array<{ certificateId: string; verificationId: string; recipientName: string; uid: string; status: string }>;
  }> {
    const q = query.toLowerCase().trim();
    const max = Math.max(1, Math.min(10, options.limit || 6));
    if (!q || q.length < 2) {
      return { users: [], certificates: [] };
    }

    const { records, certByUid } = await this.collectRealUsers({ includeAuth: false });
    const users: Array<{ uid: string; displayName: string; email: string; role: string }> = [];
    const certificates: Array<{
      certificateId: string;
      verificationId: string;
      recipientName: string;
      uid: string;
      status: string;
    }> = [];

    if (options.canReadUsers) {
      for (const u of records) {
        if (
          u.uid.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q)
        ) {
          users.push({ uid: u.uid, displayName: u.displayName, email: u.email, role: u.role });
          if (users.length >= max) break;
        }
      }
    }

    if (options.canReadCerts) {
      for (const certs of certByUid.values()) {
        for (const c of certs) {
          if (
            c.certificateId.toLowerCase().includes(q) ||
            c.verificationId.toLowerCase().includes(q) ||
            c.recipientName.toLowerCase().includes(q)
          ) {
            certificates.push({
              certificateId: c.certificateId,
              verificationId: c.verificationId,
              recipientName: c.recipientName,
              uid: c.uid,
              status: c.status,
            });
            if (certificates.length >= max) break;
          }
        }
        if (certificates.length >= max) break;
      }
    }

    return { users, certificates };
  }

  // ==========================================
  // USER ACCOUNT MANAGEMENT OPERATIONS
  // ==========================================

  async setUserStatus(
    uid: string,
    status: 'active' | 'suspended',
    reason?: string,
    actorUid?: string,
    actor?: { email?: string; role?: string },
  ): Promise<RegisteredUserRecord | null> {
    if (status === 'suspended' && this.getSuperAdminUid() && uid === this.getSuperAdminUid()) {
      throw new Error('Bootstrap Super Admin cannot be suspended.');
    }
    const user = await this.changeUser(uid, user => {
      if (!user) return;
      user.status = status;
      user.suspensionReason = status === 'suspended' ? reason || undefined : undefined;
      if (status === 'suspended') {
        markUidTokensRevokedLocally(uid);
        user.revokedSessionsAt = new Date().toISOString();
      }
      return user;
    });
    if (!user) return null;
    if (actorUid) {
      await this.logAuditEvent({
        timestamp: new Date().toISOString(),
        actorUid,
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'UNKNOWN',
        action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        targetType: 'user',
        targetId: uid,
        metadata: {
          field: 'status',
          newStatus: status,
          reason: reason || null,
        },
      });
    }
    return user;
  }

  async isUserSuspended(uid: string): Promise<{ suspended: boolean; reason?: string }> {
    if (!uid) return { suspended: false };
    const dir = await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey());
    const user = dir?.users[uid];
    if (user && user.status === 'suspended') {
      return { suspended: true, reason: user.suspensionReason };
    }
    return { suspended: false };
  }

  async flagUser(
    uid: string,
    flagged: boolean,
    reason?: string,
    actorUid?: string,
    actor?: { email?: string; role?: string },
  ): Promise<RegisteredUserRecord | null> {
    const user = await this.changeUser(uid, user => {
      if (!user) return;
      user.flagged = flagged;
      user.flagReason = flagged ? reason || 'Flagged for administrative review' : undefined;
      return user;
    });
    if (!user) return null;
    if (actorUid) {
      await this.logAuditEvent({
        timestamp: new Date().toISOString(),
        actorUid,
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'UNKNOWN',
        action: flagged ? 'USER_FLAGGED' : 'USER_UNFLAGGED',
        targetType: 'user',
        targetId: uid,
        metadata: {
          field: 'flagged',
          flagged,
          reason: reason || null,
        },
      });
    }
    return user;
  }

  async addUserNote(
    uid: string,
    content: string,
    authorUid: string,
    authorName: string,
  ): Promise<AdminUserNote> {
    const note: AdminUserNote = {
      noteId: `adm_note_${crypto.randomBytes(6).toString('hex')}`,
      uid,
      authorUid,
      authorName,
      content: content.trim().slice(0, 1000),
      createdAt: new Date().toISOString(),
      archived: false,
      history: [],
    };
    const current = (await this.backend.getJSON<{ notes: AdminUserNote[] }>(this.userNotesKey(uid))) || {
      notes: [],
    };
    const notes = Array.isArray(current.notes) ? current.notes : [];
    notes.unshift(note);
    await this.backend.setJSON(this.userNotesKey(uid), { notes: notes.slice(0, 100) });
    await this.logAuditEvent({
      timestamp: note.createdAt,
      actorUid: authorUid,
      actorEmail: '',
      actorRole: 'ADMIN',
      action: 'USER_NOTE_ADDED',
      targetType: 'user',
      targetId: uid,
      metadata: { noteId: note.noteId },
    });
    return note;
  }

  async updateUserNote(
    uid: string,
    noteId: string,
    content: string,
    actorUid: string,
    isSuperAdmin = false,
  ): Promise<AdminUserNote> {
    const current = (await this.backend.getJSON<{ notes: AdminUserNote[] }>(this.userNotesKey(uid))) || {
      notes: [],
    };
    const notes = Array.isArray(current.notes) ? current.notes : [];
    const target = notes.find((n) => n.noteId === noteId);
    if (!target) throw new Error('Note not found.');
    if (target.authorUid !== actorUid && !isSuperAdmin) {
      throw new Error('Only the note author or a Super Admin can edit this note.');
    }
    const nowIso = new Date().toISOString();
    target.history = [
      ...(target.history || []),
      { at: target.updatedAt || target.createdAt, authorUid: target.authorUid, content: target.content },
    ].slice(-10);
    target.content = content.trim().slice(0, 1000);
    target.updatedAt = nowIso;
    await this.backend.setJSON(this.userNotesKey(uid), { notes });
    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: '',
      actorRole: 'ADMIN',
      action: 'USER_NOTE_UPDATED',
      targetType: 'user',
      targetId: uid,
      metadata: { noteId },
    });
    return target;
  }

  async archiveUserNote(uid: string, noteId: string, actorUid: string): Promise<AdminUserNote> {
    const current = (await this.backend.getJSON<{ notes: AdminUserNote[] }>(this.userNotesKey(uid))) || {
      notes: [],
    };
    const notes = Array.isArray(current.notes) ? current.notes : [];
    const target = notes.find((n) => n.noteId === noteId);
    if (!target) throw new Error('Note not found.');
    const nowIso = new Date().toISOString();
    target.archived = true;
    target.archivedAt = nowIso;
    target.archivedBy = actorUid;
    await this.backend.setJSON(this.userNotesKey(uid), { notes });
    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: '',
      actorRole: 'ADMIN',
      action: 'USER_NOTE_ARCHIVED',
      targetType: 'user',
      targetId: uid,
      metadata: { noteId },
    });
    return target;
  }

  async getUserNotes(uid: string): Promise<AdminUserNote[]> {
    const current = await this.backend.getJSON<{ notes: AdminUserNote[] }>(this.userNotesKey(uid));
    return Array.isArray(current?.notes) ? current.notes : [];
  }

  // ==========================================
  // DURABLE ACCOUNT RESTRICTIONS (Auto-expiring)
  // ==========================================

  async addAccountRestriction(params: {
    uid: string;
    category: AccountRestrictionCategory;
    durationPreset: '1h' | '24h' | '3d' | '7d' | '30d' | 'custom' | 'manual';
    customExpiresAt?: string | null;
    internalReason: string;
    studentReason: string;
    actorUid: string;
    actorEmail?: string;
    actorRole: AdminRole;
  }): Promise<AccountRestriction> {
    const bootstrapUid = this.getSuperAdminUid();
    if (bootstrapUid && params.uid === bootstrapUid) {
      throw new Error('Bootstrap Super Admin cannot be restricted or suspended.');
    }
    const targetMembership = await this.getAdminMembership(params.uid);
    if (targetMembership && targetMembership.status === 'ACTIVE' && params.actorRole !== 'SUPER_ADMIN') {
      throw new Error('Only Super Admin can restrict an active administrator account.');
    }
    if (!params.internalReason || params.internalReason.trim().length < 5) {
      throw new Error('Internal reason must be at least 5 characters.');
    }
    if (!params.studentReason || params.studentReason.trim().length < 5) {
      throw new Error('Student-visible explanation must be at least 5 characters.');
    }

    const nowMs = Date.now();
    const durationMap: Record<string, number> = {
      '1h': 3600_000,
      '24h': 24 * 3600_000,
      '3d': 3 * 24 * 3600_000,
      '7d': 7 * 24 * 3600_000,
      '30d': 30 * 24 * 3600_000,
    };
    let expiresAt: string | null = null;
    if (params.durationPreset in durationMap) {
      expiresAt = new Date(nowMs + durationMap[params.durationPreset]).toISOString();
    } else if (params.durationPreset === 'custom' && params.customExpiresAt) {
      const parsed = Date.parse(params.customExpiresAt);
      if (!Number.isFinite(parsed) || parsed <= nowMs) {
        throw new Error('Custom expiration time must be in the future.');
      }
      expiresAt = new Date(parsed).toISOString();
    }

    const nowIso = new Date(nowMs).toISOString();
    const restriction: AccountRestriction = {
      restrictionId: `rst_${crypto.randomBytes(8).toString('hex')}`,
      uid: params.uid,
      category: params.category,
      internalReason: params.internalReason.trim().slice(0, 500),
      studentReason: params.studentReason.trim().slice(0, 400),
      effectiveAt: nowIso,
      expiresAt,
      status: 'active',
      createdBy: params.actorUid,
      createdAt: nowIso,
    };

    const current =
      (await this.backend.getJSON<{ restrictions: AccountRestriction[] }>(
        this.restrictionsKey(params.uid),
      )) || { restrictions: [] };
    const list = Array.isArray(current.restrictions) ? current.restrictions : [];
    list.unshift(restriction);
    await this.backend.setJSON(this.restrictionsKey(params.uid), {
      restrictions: list.slice(0, 100),
    });

    if (params.category === 'suspension' || params.category === 'temporary_restriction') {
      markUidTokensRevokedLocally(params.uid);
    }

    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail || '',
      actorRole: params.actorRole,
      action: 'USER_RESTRICTED',
      targetType: 'restriction',
      targetId: restriction.restrictionId,
      metadata: {
        uid: params.uid,
        category: params.category,
        expiresAt: expiresAt || 'manual',
      },
    });

    await this.notifyStudentEvent({
      uid: params.uid,
      type: 'IMPORTANT',
      category: 'account',
      title: 'Account restriction notice',
      message: restriction.studentReason,
      linkUrl: '/support',
      linkText: 'Contact Support',
      dedupeKey: `restriction:${restriction.restrictionId}`,
    });

    return restriction;
  }

  async getAccountRestrictions(uid: string): Promise<AccountRestriction[]> {
    const current = await this.backend.getJSON<{ restrictions: AccountRestriction[] }>(
      this.restrictionsKey(uid),
    );
    return Array.isArray(current?.restrictions) ? current.restrictions : [];
  }

  async getActiveRestrictions(uid: string, nowMs = Date.now()): Promise<AccountRestriction[]> {
    const all = await this.getAccountRestrictions(uid);
    return all.filter((r) => {
      if (r.status !== 'active') return false;
      if (r.expiresAt && Date.parse(r.expiresAt) <= nowMs) return false;
      return true;
    });
  }

  async isUserFeatureRestricted(
    uid: string,
    category: AccountRestrictionCategory,
    nowMs = Date.now(),
  ): Promise<{ restricted: boolean; studentReason?: string; expiresAt?: string | null; category?: AccountRestrictionCategory }> {
    const active = await this.getActiveRestrictions(uid, nowMs);
    const hit = active.find(
      (r) =>
        r.category === category ||
        r.category === 'suspension' ||
        r.category === 'temporary_restriction',
    );
    if (hit) {
      return {
        restricted: true,
        studentReason: hit.studentReason,
        expiresAt: hit.expiresAt,
        category: hit.category,
      };
    }
    return { restricted: false };
  }

  async revokeAccountRestriction(
    uid: string,
    restrictionId: string,
    reason: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<AccountRestriction> {
    if (!reason || reason.trim().length < 5) {
      throw new Error('Mandatory reason (min 5 characters) is required to remove a restriction.');
    }
    const current =
      (await this.backend.getJSON<{ restrictions: AccountRestriction[] }>(
        this.restrictionsKey(uid),
      )) || { restrictions: [] };
    const list = Array.isArray(current.restrictions) ? current.restrictions : [];
    const target = list.find((r) => r.restrictionId === restrictionId);
    if (!target) throw new Error('Restriction record not found.');
    const nowIso = new Date().toISOString();
    target.status = 'revoked';
    target.revokedAt = nowIso;
    target.revokedBy = actorUid;
    target.revokeReason = reason.trim().slice(0, 300);
    await this.backend.setJSON(this.restrictionsKey(uid), { restrictions: list });

    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'USER_RESTRICTION_REVOKED',
      targetType: 'restriction',
      targetId: restrictionId,
      metadata: { uid, category: target.category, reason: target.revokeReason },
    });

    await this.notifyStudentEvent({
      uid,
      type: 'INFO',
      category: 'account',
      title: 'Account restriction lifted',
      message: 'A restriction on your Learnbit account has been removed. You can continue learning normally.',
      linkUrl: '/learn',
      linkText: 'Continue Learning',
      dedupeKey: `restriction_lifted:${restrictionId}`,
    });

    return target;
  }

  async updateUserProfile(
    uid: string,
    updates: {
      displayName?: string;
      institution?: string;
      course?: string;
      yearOfStudy?: string;
      learningObjective?: string;
      experienceLevel?: string;
      preferredLanguage?: string;
      dailyLearningGoal?: number;
    },
    actorUid?: string,
    actor?: { email?: string; role?: string },
  ): Promise<RegisteredUserRecord | null> {
    const user = await this.changeUser(uid, user => {
      if (!user) return;
      if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
        user.displayName = updates.displayName.trim();
      }
      if (typeof updates.institution === 'string') user.institution = updates.institution.trim();
      if (typeof updates.course === 'string') user.course = updates.course.trim();
      if (typeof updates.yearOfStudy === 'string') user.yearOfStudy = updates.yearOfStudy.trim();
      if (typeof updates.learningObjective === 'string') user.learningObjective = updates.learningObjective.trim();
      if (typeof updates.experienceLevel === 'string') user.experienceLevel = updates.experienceLevel.trim();
      if (typeof updates.preferredLanguage === 'string') user.preferredLanguage = updates.preferredLanguage.trim();
      if (typeof updates.dailyLearningGoal === 'number' && updates.dailyLearningGoal > 0) {
        user.dailyLearningGoal = updates.dailyLearningGoal;
      }
      return user;
    });
    if (!user) return null;
    if (actorUid) {
      await this.logAuditEvent({
        timestamp: new Date().toISOString(),
        actorUid,
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'UNKNOWN',
        action: 'SETTINGS_UPDATE',
        targetType: 'user',
        targetId: uid,
        metadata: {
          field: 'profile_updated',
          displayName: user.displayName,
        },
      });
    }
    return user;
  }

  async setUserAiRestricted(
    uid: string,
    restricted: boolean,
    actorUid?: string,
    actor?: { email?: string; role?: string },
  ): Promise<boolean> {
    const user = await this.changeUser(uid, user => {
      if (!user) return;
      user.aiRestricted = restricted;
      return user;
    });
    if (!user) return false;

    if (actorUid) {
      await this.logAuditEvent({
        timestamp: new Date().toISOString(),
        actorUid,
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'UNKNOWN',
        action: 'SETTINGS_UPDATE',
        targetType: 'user',
        targetId: uid,
        metadata: {
          field: 'aiRestricted',
          restricted,
        },
      });
    }
    return restricted;
  }

  async isUserAiRestricted(uid: string): Promise<boolean> {
    if (!uid) return false;
    const settings = await this.getPlatformSettings();
    if (!settings.allowAiTutor) return true;
    if (Array.isArray(settings.restrictedAiUids) && settings.restrictedAiUids.includes(uid)) {
      return true;
    }
    const dir = await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey());
    return Boolean(dir?.users[uid]?.aiRestricted);
  }

  async revokeUserSessions(
    uid: string,
    actorUid?: string,
    actor?: { email?: string; role?: string },
  ): Promise<void> {
    markUidTokensRevokedLocally(uid);
    await this.changeUser(uid, user => user && ({...user, revokedSessionsAt:new Date().toISOString()}));
    if (actorUid) {
      await this.logAuditEvent({
        timestamp: new Date().toISOString(),
        actorUid,
        actorEmail: actor?.email || '',
        actorRole: actor?.role || 'UNKNOWN',
        action: 'USER_SESSIONS_REVOKED',
        targetType: 'user',
        targetId: uid,
        metadata: {
          action: 'revoke_sessions',
          revokedAt: new Date().toISOString(),
        },
      });
    }
  }

  // ==========================================
  // CERTIFICATE MANAGEMENT OPERATIONS
  // ==========================================

  async getAllCertificates(options?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<{
    certificates: AdminCertificateListItem[];
    total: number;
    page: number;
    totalPages: number;
    summary: {
      total: number;
      valid: number;
      revoked: number;
      superseded: number;
      pendingCorrections: number;
    };
  }> {
    const dir = (await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey())) || {
      users: {},
    };
    const userMap = dir.users;

    // Read authoritative records directly. An unavailable registry must not appear empty.
    const storage=this.certStore.getBackend();
    const keys=await storage.list('cert/');
    const certList=(await mapBounded(keys,k=>storage.getJSON<StoredCertificate>(k)))
      .filter((c): c is StoredCertificate=>!!c && !c.isSample);

    // Transform to AdminCertificateListItem
    let mapped: AdminCertificateListItem[] = certList.map((c) => {
      const owner = userMap[c.uid];
      return {
        certificateId: c.certificateId,
        verificationId: c.verificationId,
        uid: c.uid,
        recipientName: c.recipientName,
        userEmail: owner?.email,
        courseId: c.courseId,
        courseTitle: c.courseTitle,
        scorePercent: c.scorePercent,
        status: c.status,
        issuedAt: c.issuedAt,
        revokedAt: c.revokedAt,
        revocationReason: c.revocationReason,
        supersededByCertificateId: c.supersededByCertificateId,
        supersededByVerificationId: c.supersededByVerificationId,
        reissuedFromCertificateId: c.reissuedFromCertificateId,
        correctionRequestPending: Boolean(c.correctionRequestPending),
        showScorePublicly: c.showScorePublicly,
      };
    });

    const summary = {
      total: mapped.length,
      valid: mapped.filter((c) => c.status === 'valid').length,
      revoked: mapped.filter((c) => c.status === 'revoked').length,
      superseded: mapped.filter((c) => c.status === 'superseded').length,
      pendingCorrections: mapped.filter((c) => c.correctionRequestPending).length,
    };

    // Filter by status
    if (options?.status && options.status !== 'all') {
      if (options.status === 'pending_correction') {
        mapped = mapped.filter((c) => c.correctionRequestPending);
      } else {
        mapped = mapped.filter((c) => c.status === options.status);
      }
    }

    // Search filter
    if (options?.search) {
      const s = options.search.toLowerCase().trim();
      mapped = mapped.filter(
        (c) =>
          c.certificateId.toLowerCase().includes(s) ||
          c.verificationId.toLowerCase().includes(s) ||
          c.recipientName.toLowerCase().includes(s) ||
          (c.userEmail && c.userEmail.toLowerCase().includes(s)) ||
          c.uid.toLowerCase().includes(s),
      );
    }

    // Sort descending by issuedAt
    mapped.sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));

    const total = mapped.length;
    const page = Math.max(1, options?.page || 1);
    const limit = Math.max(1, Math.min(100, options?.limit || 20));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    return {
      certificates: mapped.slice(offset, offset + limit),
      total,
      page,
      totalPages,
      summary,
    };
  }

  async getCertificateDetailAdmin(certificateId: string): Promise<{
    certificate: AdminCertificateListItem;
    owner: { uid: string; displayName: string; email: string } | null;
    corrections: AdminCorrectionRequestItem[];
    relatedCertificates: AdminCertificateListItem[];
    auditTrail: AdminAuditEvent[];
  } | null> {
    const cleanId = certificateId.trim().toUpperCase();
    const cert = await this.certStore.getCertificateByIdAny(cleanId);
    if (!cert || cert.isSample) return null;

    const dir = (await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey())) || {
      users: {},
    };
    const ownerRec = dir.users[cert.uid];
    const [allCorrections, userCerts, auditRes] = await Promise.all([
      this.getCorrectionRequests().catch(() => []),
      this.certStore.listUserCertificates(cert.uid).catch(() => []),
      this.getAuditLogs({ page: 1, limit: 50, targetType: 'certificate' }).catch(() => ({ events: [] })),
    ]);

    const toItem = (c: StoredCertificate): AdminCertificateListItem => ({
      certificateId: c.certificateId,
      verificationId: c.verificationId,
      uid: c.uid,
      recipientName: c.recipientName,
      userEmail: ownerRec?.email,
      courseId: c.courseId,
      courseTitle: c.courseTitle,
      scorePercent: c.scorePercent,
      status: c.status,
      issuedAt: c.issuedAt,
      originalIssuedAt: c.originalIssuedAt || c.issuedAt,
      reissuedAt: c.reissuedAt || null,
      revokedAt: c.revokedAt,
      revocationReason: c.revocationReason,
      supersededByCertificateId: c.supersededByCertificateId,
      supersededByVerificationId: c.supersededByVerificationId,
      reissuedFromCertificateId: c.reissuedFromCertificateId,
      correctionRequestPending: Boolean(c.correctionRequestPending),
      showScorePublicly: c.showScorePublicly,
    });

    const relatedIds = new Set(
      [
        cert.certificateId,
        cert.reissuedFromCertificateId,
        cert.supersededByCertificateId,
      ].filter((x): x is string => Boolean(x)),
    );

    return {
      certificate: toItem(cert),
      owner: ownerRec
        ? { uid: ownerRec.uid, displayName: ownerRec.displayName, email: ownerRec.email }
        : { uid: cert.uid, displayName: cert.recipientName, email: '' },
      corrections: allCorrections.filter(
        (r) => r.certificateId === cert.certificateId || r.newCertificateId === cert.certificateId,
      ),
      relatedCertificates: userCerts
        .filter((c) => !c.isSample && c.certificateId !== cert.certificateId && (relatedIds.has(c.certificateId) || c.courseId === cert.courseId))
        .map(toItem),
      auditTrail: auditRes.events.filter((e) => e.targetId === cert.certificateId),
    };
  }

  async getNavCounts(): Promise<{
    pendingCorrections: number;
    openSupportTickets: number;
    pendingRecoveryRequests: number;
  }> {
    const [corrections, tickets, recovery] = await Promise.all([
      this.getCorrectionRequests().catch(() => []),
      this.getSupportTickets({ page: 1, limit: 1 }).catch(() => ({ summary: { open: 0, inReview: 0, resolved: 0, total: 0 } })),
      this.getAccountRecoveryRequests('pending').catch(() => []),
    ]);
    const activeCorrections = corrections.filter((r) =>
      ['pending', 'in_review', 'information_required', 'failed_retryable'].includes(r.status),
    ).length;
    return {
      pendingCorrections: activeCorrections,
      openSupportTickets: (tickets.summary?.open || 0) + (tickets.summary?.inReview || 0),
      pendingRecoveryRequests: recovery.length,
    };
  }

  async getCorrectionRequests(options?: {
    status?: string;
  }): Promise<AdminCorrectionRequestItem[]> {
    const list: AdminCorrectionRequestItem[] = [];
    const dir = (await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey())) || {
      users: {},
    };
    const userMap = dir.users;

    try {
      const keys = await this.certStore.getBackend().list('correction/');
      for (const k of keys) {
        if (k.startsWith('correction/')) {
          const raw = await this.certStore
            .getBackend()
            .getJSON<StoredCorrectionRequest & { reviewedAt?: string; reviewedBy?: string; rejectionReason?: string; newCertificateId?: string }>(k);
          if (raw) {
            const owner = userMap[raw.uid];
            list.push({
              requestId: raw.requestId,
              certificateId: raw.certificateId,
              uid: raw.uid,
              userEmail: owner?.email,
              currentName: raw.currentName,
              requestedName: raw.requestedName,
              reason: raw.reason,
              status: raw.status,
              createdAt: raw.createdAt,
              reviewedAt: raw.reviewedAt,
              reviewedBy: raw.reviewedBy,
              assignedTo: raw.assignedTo,
              rejectionReason: raw.rejectionReason,
              infoRequestMessage: raw.infoRequestMessage,
              studentReply: raw.studentReply,
              studentRepliedAt: raw.studentRepliedAt,
              internalNote: raw.internalNote,
              newCertificateId: raw.newCertificateId,
              newVerificationId: raw.newVerificationId,
              timeline: raw.timeline,
            });
          }
        }
      }
    } catch {
      // Safe fallback
    }

    list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    if (options?.status && options.status !== 'all') {
      return list.filter((r) => r.status === options.status);
    }
    return list;
  }

  /**
   * Concurrency-safe, idempotent correction approval using compare-and-set
   * transition (`pending|in_review|information_required|failed_retryable -> processing`).
   * Guarantees concurrent double-approvals create EXACTLY ONE replacement credential.
   */
  async approveCorrectionRequest(
    requestId: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<{
    success: boolean;
    alreadyApproved?: boolean;
    newCertificateId: string;
    newVerificationId?: string;
    oldCertificateId: string;
  }> {
    const reqKey = `correction/${requestId}`;
    const certBackend = this.certStore.getBackend();

    let claimed: StoredCorrectionRequest | null = null;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const existing = await certBackend.getWithETag<StoredCorrectionRequest>(reqKey);
      if (!existing) throw new Error('Correction request not found.');
      const cur = existing.data;

      if (cur.status === 'approved' && cur.newCertificateId) {
        return {
          success: true,
          alreadyApproved: true,
          newCertificateId: cur.newCertificateId,
          newVerificationId: cur.newVerificationId,
          oldCertificateId: cur.certificateId,
        };
      }
      if (cur.status === 'processing') {
        throw new Error('This correction request is already being processed by another administrator.');
      }
      if (!['pending', 'in_review', 'information_required', 'failed_retryable'].includes(cur.status)) {
        throw new Error(`Correction request is already ${cur.status}.`);
      }

      const next: StoredCorrectionRequest = {
        ...cur,
        status: 'processing',
        operationId: cur.operationId || `op_${crypto.randomBytes(6).toString('hex')}`,
        assignedTo: actorUid,
      };
      const writeRes = await certBackend.setJSON(reqKey, next, { onlyIfMatch: existing.etag });
      if (writeRes.modified) {
        claimed = next;
        break;
      }
    }

    if (!claimed) {
      throw new Error('Correction request is experiencing concurrent updates. Please retry.');
    }

    let replacement: StoredCertificate;
    try {
      replacement = await this.certStore.reissueCertificate(
        claimed.certificateId,
        claimed.requestedName,
        actorUid,
      );
    } catch (err) {
      const failed: StoredCorrectionRequest = {
        ...claimed,
        status: 'failed_retryable',
        timeline: [
          ...(claimed.timeline || []),
          {
            at: new Date().toISOString(),
            actorRole: 'system',
            action: 'processing_failed',
            message: err instanceof Error ? err.message : 'Reissue interrupted.',
          },
        ],
      };
      await certBackend.setJSON(reqKey, failed);
      throw err;
    }

    const nowIso = new Date().toISOString();
    const completed: StoredCorrectionRequest = {
      ...claimed,
      status: 'approved',
      reviewedAt: nowIso,
      reviewedBy: actorUid,
      newCertificateId: replacement.certificateId,
      newVerificationId: replacement.verificationId,
      timeline: [
        ...(claimed.timeline || []),
        {
          at: nowIso,
          actorRole: 'admin',
          action: 'approved',
          message: `Approved and reissued as ${replacement.certificateId}. Original achievement date preserved.`,
        },
      ],
    };
    await certBackend.setJSON(reqKey, completed);

    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'CORRECTION_APPROVED',
      targetType: 'certificate',
      targetId: claimed.certificateId,
      metadata: {
        requestId,
        newCertificateId: replacement.certificateId,
        newVerificationId: replacement.verificationId,
        newRecipientName: claimed.requestedName,
      },
    });

    await this.notifyStudentEvent({
      uid: claimed.uid,
      type: 'ACHIEVEMENT',
      category: 'certificate',
      title: 'Certificate name correction approved',
      message: `Your updated certificate (${replacement.certificateId}) with the corrected name "${claimed.requestedName}" is ready to download.`,
      linkUrl: '/certificates/my-certificates',
      linkText: 'View Certificates',
      dedupeKey: `correction_approved:${requestId}`,
    });

    return {
      success: true,
      newCertificateId: replacement.certificateId,
      newVerificationId: replacement.verificationId,
      oldCertificateId: claimed.certificateId,
    };
  }

  async requestCorrectionInfo(
    requestId: string,
    message: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<StoredCorrectionRequest> {
    const clean = message.trim().slice(0, 600);
    if (clean.length < 5) {
      throw new Error('Please enter a specific question (min 5 characters).');
    }
    const reqKey = `correction/${requestId}`;
    const certBackend = this.certStore.getBackend();
    const cur = await certBackend.getJSON<StoredCorrectionRequest>(reqKey);
    if (!cur) throw new Error('Correction request not found.');
    if (!['pending', 'in_review', 'information_required'].includes(cur.status)) {
      throw new Error(`Cannot request information while status is ${cur.status}.`);
    }
    const nowIso = new Date().toISOString();
    const next: StoredCorrectionRequest = {
      ...cur,
      status: 'information_required',
      assignedTo: actorUid,
      infoRequestMessage: clean,
      timeline: [
        ...(cur.timeline || []),
        { at: nowIso, actorRole: 'admin', action: 'information_requested', message: clean },
      ],
    };
    await certBackend.setJSON(reqKey, next);

    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'CORRECTION_INFO_REQUESTED',
      targetType: 'certificate',
      targetId: cur.certificateId,
      metadata: { requestId },
    });

    await this.notifyStudentEvent({
      uid: cur.uid,
      type: 'IMPORTANT',
      category: 'certificate',
      title: 'More information needed for certificate correction',
      message: clean,
      linkUrl: '/certificates/my-certificates',
      linkText: 'Reply Now',
      dedupeKey: `correction_info:${requestId}:${nowIso.slice(0, 16)}`,
    });

    return next;
  }

  async rejectCorrectionRequest(
    requestId: string,
    reason: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<{ success: boolean }> {
    if (!reason || reason.trim().length < 5) {
      throw new Error('Mandatory rejection reason must be at least 5 characters.');
    }
    const reqKey = `correction/${requestId}`;
    const certBackend = this.certStore.getBackend();
    const req = await certBackend.getJSON<StoredCorrectionRequest>(reqKey);
    if (!req) throw new Error('Correction request not found.');
    if (!['pending', 'in_review', 'information_required', 'failed_retryable'].includes(req.status)) {
      throw new Error(`Correction request is already ${req.status}.`);
    }

    const nowIso = new Date().toISOString();
    const next: StoredCorrectionRequest = {
      ...req,
      status: 'rejected',
      reviewedAt: nowIso,
      reviewedBy: actorUid,
      rejectionReason: reason.trim(),
      timeline: [
        ...(req.timeline || []),
        { at: nowIso, actorRole: 'admin', action: 'rejected', message: reason.trim() },
      ],
    };
    await certBackend.setJSON(reqKey, next);

    // Clear pending flag on certificate
    try {
      const certKey = `cert/${req.certificateId.trim().toUpperCase()}`;
      const cert = await certBackend.getJSON<StoredCertificate>(certKey);
      if (cert) {
        cert.correctionRequestPending = false;
        await certBackend.setJSON(certKey, cert);
      }
    } catch {
      // Safe fallback
    }

    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'CORRECTION_REJECTED',
      targetType: 'certificate',
      targetId: req.certificateId,
      metadata: {
        requestId,
        reason: reason.trim(),
      },
    });

    await this.notifyStudentEvent({
      uid: req.uid,
      type: 'INFO',
      category: 'certificate',
      title: 'Certificate name correction update',
      message: `Your name correction request was declined: ${reason.trim()}`,
      linkUrl: '/certificates/my-certificates',
      linkText: 'View Certificates',
      dedupeKey: `correction_rejected:${requestId}`,
    });

    return { success: true };
  }

  async revokeCertificateAdmin(
    certificateId: string,
    reason: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<StoredCertificate> {
    if (!reason || reason.trim().length < 5) {
      throw new Error('Mandatory revocation reason must be at least 5 characters.');
    }
    const revoked = await this.certStore.revokeCertificate(certificateId, reason.trim(), actorUid);
    await this.logAuditEvent({
      timestamp: new Date().toISOString(),
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'CERT_REVOKED',
      targetType: 'certificate',
      targetId: certificateId,
      metadata: {
        reason: reason.trim(),
      },
    });
    await this.notifyStudentEvent({
      uid: revoked.uid,
      type: 'IMPORTANT',
      category: 'certificate',
      title: 'Certificate revoked',
      message: `Certificate ${revoked.certificateId} has been revoked: ${reason.trim()}`,
      linkUrl: '/certificates/my-certificates',
      linkText: 'View Certificates',
      dedupeKey: `cert_revoked:${revoked.certificateId}`,
    });
    return revoked;
  }

  async restoreCertificateAdmin(
    certificateId: string,
    reason: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<StoredCertificate> {
    if (!reason || reason.trim().length < 5) {
      throw new Error('Mandatory restoration reason must be at least 5 characters.');
    }
    const restored = await this.certStore.restoreCertificate(certificateId, reason.trim(), actorUid);
    await this.logAuditEvent({
      timestamp: new Date().toISOString(),
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'CERT_RESTORED',
      targetType: 'certificate',
      targetId: certificateId,
      metadata: {
        reason: reason.trim(),
      },
    });
    await this.notifyStudentEvent({
      uid: restored.uid,
      type: 'INFO',
      category: 'certificate',
      title: 'Certificate restored',
      message: `Certificate ${restored.certificateId} has been restored to valid status.`,
      linkUrl: '/certificates/my-certificates',
      linkText: 'View Certificates',
      dedupeKey: `cert_restored:${restored.certificateId}:${new Date().toISOString().slice(0, 13)}`,
    });
    return restored;
  }

  // ==========================================
  // EXAMINATION MANAGEMENT OPERATIONS
  // ==========================================

  async getAllExamAttempts(options?: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    attempts: AdminExamAttemptListItem[];
    summary: {
      totalAttempts: number;
      passedCount: number;
      passRatePercent: number;
      avgScorePercent: number;
      interruptedCount: number;
    };
    total: number;
    page: number;
    totalPages: number;
  }> {
    const dir = (await this.backend.getJSON<UserDirectoryRecord>(this.usersDirectoryKey())) || {
      users: {},
    };
    const userMap = dir.users;
    let list: AdminExamAttemptListItem[] = [];

    const keys=await this.certStore.getBackend().list('user-exams/');
    const uids=[...new Set(keys.map(k=>k.split('/')[1]).filter(uid=>/^[a-zA-Z0-9_-]{1,128}$/.test(uid)))];
    await mapBounded(uids, async uid => {
      const u=userMap[uid];
      const {attempts:history}=await this.certStore.readLearningSnapshot(uid);
        for (const e of history) {
          const prog = getProgramById(e.courseId);
          list.push({
            attemptId: e.attemptId,
            uid,
            userEmail: u?.email,
            recipientName: u?.displayName || e.confirmedName || 'Learner',
            courseId: e.courseId,
            courseTitle: prog?.title || 'Machine Learning Foundations',
            status: e.status,
            scorePercent: e.scorePercent,
            marksEarned: e.marksEarned,
            totalMarks: e.totalMarks,
            passed: e.passed,
            startedAt: e.startedAt,
            submittedAt: e.submittedAt,
            expiresAt:e.expiresAt, answeredCount:e.answeredCount, totalQuestions:e.totalQuestions,
          });
        }
    });

    const totalAttempts = list.length;
    const passedCount = list.filter((a) => a.passed === true).length;
    const passRatePercent =
      totalAttempts > 0 ? Math.round((passedCount / totalAttempts) * 1000) / 10 : 0;
    const scoredAttempts = list.filter((a) => typeof a.scorePercent === 'number');
    const avgScorePercent =
      scoredAttempts.length > 0
        ? Math.round(
            (scoredAttempts.reduce((sum, a) => sum + (a.scorePercent || 0), 0) /
              scoredAttempts.length) *
              10,
          ) / 10
        : 0;
    const interruptedCount = list.filter((a) => a.status === 'in_progress').length;

    // Filter
    if (options?.status && options.status !== 'all') {
      list = list.filter((a) => a.status === options.status);
    }
    if (options?.search) {
      const s = options.search.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.attemptId.toLowerCase().includes(s) ||
          a.uid.toLowerCase().includes(s) ||
          (a.userEmail && a.userEmail.toLowerCase().includes(s)) ||
          (a.recipientName && a.recipientName.toLowerCase().includes(s)),
      );
    }

    // Sort descending by startedAt
    list.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

    const total = list.length;
    const page = Math.max(1, options?.page || 1);
    const limit = Math.max(1, Math.min(100, options?.limit || 20));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    return {
      attempts: list.slice(offset, offset + limit),
      summary: {
        totalAttempts,
        passedCount,
        passRatePercent,
        avgScorePercent,
        interruptedCount,
      },
      total,
      page,
      totalPages,
    };
  }

  async resolveInterruptedAttempt(
    attemptId: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ) {
    const ref=await this.certStore.getBackend().getJSON<{uid:string}>('attempt-ref/'+encodeURIComponent(attemptId));
    const targetUid=ref?.uid;
    if (!targetUid) {
      throw new Error('Attempt not found or belongs to unknown user.');
    }

    const res = await this.certStore.submitAttempt(targetUid, attemptId);
    await this.logAuditEvent({
      timestamp: new Date().toISOString(),
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'EXAM_ATTEMPT_RESOLVED',
      targetType: 'exam',
      targetId: attemptId,
      metadata: {
        uid: targetUid,
        passed: res.attempt.passed,
        scorePercent: res.attempt.scorePercent,
      },
    });
    await this.notifyStudentEvent({
      uid: targetUid,
      type: 'INFO',
      category: 'examination',
      title: 'Examination attempt finalized',
      message: `Your interrupted examination attempt (${attemptId}) has been finalized using your saved answers.`,
      linkUrl: '/certificates',
      linkText: 'View Results',
      dedupeKey: `exam_resolved:${attemptId}`,
    });

    return res;
  }

  async resetExamCooldown(
    uid: string,
    courseId: string,
    reason: string,
    actorUid: string,
    actor?: { email?: string; role?: string },
  ): Promise<{ success: boolean; resetCount: number }> {
    if (!reason || reason.trim().length < 5) {
      throw new Error('Mandatory exception reason must be at least 5 characters.');
    }
    const res = await this.certStore.resetExamCooldown(uid, courseId, reason.trim(), actorUid);
    await this.logAuditEvent({
      timestamp: new Date().toISOString(),
      actorUid,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'UNKNOWN',
      action: 'EXAM_COOLDOWN_RESET',
      targetType: 'exam',
      targetId: uid,
      metadata: {
        courseId,
        reason: reason.trim(),
        resetCount: res.resetCount,
      },
    });
    await this.notifyStudentEvent({
      uid,
      type: 'INFO',
      category: 'examination',
      title: 'Exam cooldown updated',
      message: 'An administrator has granted you early access to retry the certification examination.',
      linkUrl: '/certificates',
      linkText: 'Check Eligibility',
      dedupeKey: `cooldown_reset:${uid}:${courseId}:${new Date().toISOString().slice(0, 13)}`,
    });
    return { success: true, resetCount: res.resetCount };
  }

  // ==========================================
  // SUPPORT & HELP DESK OPERATIONS
  // ==========================================

  private async editTickets(edit: (tickets: Record<string,SupportTicket>)=>SupportTicket) {
    const key = this.supportTicketsKey();
    for (let i=0; i<8; i++) {
      const old=await this.backend.getWithETag<{tickets: Record<string,SupportTicket>}>(key);
      const tickets=old?.data.tickets || {};
      const result=edit(tickets);
      const write=await this.backend.setJSON(key,{tickets},old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
      if(write.modified) return result;
    }
    throw new Error('Conversation updated concurrently. Please retry.');
  }

  async createSupportTicket(data: {
    uid: string;
    studentEmail: string;
    studentName: string;
    subject: string;
    category: SupportCategory;
    priority: SupportPriority;
    message: string;
  }): Promise<SupportTicket> {


    const nowIso = new Date().toISOString();
    const ticketId = `sup_${crypto.randomBytes(8).toString('hex')}`;
    const initialMessage = {
      messageId: `msg_${crypto.randomBytes(6).toString('hex')}`,
      senderUid: data.uid,
      senderRole: 'student' as const,
      senderName: data.studentName,
      message: data.message.trim(),
      createdAt: nowIso,
    };

    const ticket: SupportTicket = {
      ticketId,
      uid: data.uid,
      studentEmail: data.studentEmail,
      studentName: data.studentName,
      subject: data.subject.trim(),
      category: data.category,
      priority: data.priority,
      status: 'OPEN',
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: [initialMessage],
      internalNotes: [],
    };

    await this.editTickets(tickets => { tickets[ticketId] = ticket; return ticket; });

    await this.signalStaff('support');
    return ticket;
  }

  async getSupportTickets(options?: {
    status?: string;
    category?: string;
    priority?: string;
    uid?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    tickets: SupportTicket[];
    total: number;
    page: number;
    totalPages: number;
    summary: {
      open: number;
      inReview: number;
      resolved: number;
      total: number;
    };
  }> {
    const dir = (await this.backend.getJSON<{ tickets: Record<string, SupportTicket> }>(
      this.supportTicketsKey(),
    )) || { tickets: {} };
    let list = Object.values(dir.tickets);

    const summary = {
      open: list.filter((t) => t.status === 'OPEN').length,
      inReview: list.filter((t) => t.status === 'IN_REVIEW' || t.status === 'WAITING_ON_STUDENT').length,
      resolved: list.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length,
      total: list.length,
    };

    if (options?.uid) {
      list = list.filter((t) => t.uid === options.uid);
    }
    if (options?.status && options.status !== 'all') {
      list = list.filter((t) => t.status === options.status);
    }
    if (options?.category && options.category !== 'all') {
      list = list.filter((t) => t.category === options.category);
    }
    if (options?.priority && options.priority !== 'all') {
      list = list.filter((t) => t.priority === options.priority);
    }
    if (options?.search) {
      const s = options.search.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t.ticketId.toLowerCase().includes(s) ||
          t.subject.toLowerCase().includes(s) ||
          t.studentEmail.toLowerCase().includes(s) ||
          t.studentName.toLowerCase().includes(s),
      );
    }

    list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

    const total = list.length;
    const page = Math.max(1, options?.page || 1);
    const limit = Math.max(1, Math.min(100, options?.limit || 20));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    return {
      tickets: list.slice(offset, offset + limit),
      total,
      page,
      totalPages,
      summary,
    };
  }

  async getSupportTicketById(ticketId: string): Promise<SupportTicket | null> {
    const dir = (await this.backend.getJSON<{ tickets: Record<string, SupportTicket> }>(
      this.supportTicketsKey(),
    )) || { tickets: {} };
    return dir.tickets[ticketId] || null;
  }

  async addTicketMessage(
    ticketId: string,
    message: {
      senderUid: string;
      senderRole: 'student' | 'admin';
      senderName: string;
      message: string;
    },
  ): Promise<SupportTicket> {
    const nowIso = new Date().toISOString();
    const ticket = await this.editTickets(tickets => {
      const ticket = tickets[ticketId];
      if (!ticket) throw new Error('Support ticket not found.');


      ticket.messages.push({
        messageId: `msg_${crypto.randomBytes(6).toString('hex')}`,
        senderUid: message.senderUid,
        senderRole: message.senderRole,
        senderName: message.senderName,
        message: message.message.trim(),
        createdAt: nowIso,
      });
      ticket.updatedAt = nowIso;
      if (message.senderRole === 'admin') {
        ticket.status = 'WAITING_ON_STUDENT';
      } else {
        ticket.status = 'IN_REVIEW';
      }

      return ticket;
    });
    if (message.senderRole === 'admin') {
      await this.logAuditEvent({
        timestamp: nowIso,
        actorUid: message.senderUid,
        actorEmail: '',
        actorRole: 'ADMIN',
        action: 'SUPPORT_TICKET_REPLIED',
        targetType: 'support',
        targetId: ticketId,
      });
      await this.notifyStudentEvent({
        uid: ticket.uid,
        type: 'UPDATE',
        category: 'support',
        title: `New reply on ticket: ${ticket.subject.slice(0, 60)}`,
        message: `${message.senderName} replied to your support request.`,
        linkUrl: `/support/${ticketId}`,
        linkText: 'View Reply',
        dedupeKey: `ticket_reply:${ticketId}:${ticket.messages.at(-1)?.messageId}`,
      });
    }
    await this.signalStaff('support');
    return ticket;
  }

  async addTicketInternalNote(
    ticketId: string,
    note: {
      authorUid: string;
      authorName: string;
      note: string;
    },
  ): Promise<SupportTicket> {
    const nowIso = new Date().toISOString();
    const ticket = await this.editTickets(tickets => {
      const ticket = tickets[ticketId];
      if (!ticket) throw new Error('Support ticket not found.');


      ticket.internalNotes.push({
        noteId: `inote_${crypto.randomBytes(6).toString('hex')}`,
        authorUid: note.authorUid,
        authorName: note.authorName,
        note: note.note.trim(),
        createdAt: nowIso,
      });
      ticket.updatedAt = nowIso;
      return ticket;
    });
    await this.signalStaff('support');
    return ticket;
  }

  async updateTicketStatus(
    ticketId: string,
    status: SupportTicketStatus,
    actorUid: string,
  ): Promise<SupportTicket> {
    const nowIso = new Date().toISOString();
    const ticket = await this.editTickets(tickets => {
      const ticket = tickets[ticketId];
      if (!ticket) throw new Error('Support ticket not found.');


      ticket.status = status;
      ticket.updatedAt = nowIso;
      if (status === 'RESOLVED' || status === 'CLOSED') {
        ticket.resolvedAt = nowIso;
        ticket.resolvedBy = actorUid;
      }

      return ticket;
    });
    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: '',
      actorRole: 'ADMIN',
      action: 'SUPPORT_TICKET_STATUS_UPDATED',
      targetType: 'support',
      targetId: ticketId,
      metadata: { status },
    });
    if (status === 'RESOLVED' || status === 'CLOSED') {
      await this.notifyStudentEvent({
        uid: ticket.uid,
        type: 'INFO',
        category: 'support',
        title: `Support ticket ${status === 'RESOLVED' ? 'resolved' : 'closed'}`,
        message: `Your request "${ticket.subject.slice(0, 70)}" has been marked as ${status.toLowerCase()}.`,
        linkUrl: `/support/${ticketId}`,
        linkText: 'View Ticket',
        dedupeKey: `ticket_status:${ticketId}:${status}`,
      });
    }
    await this.signalStaff('support');
    return ticket;
  }

  async resolveTicketWithRating(
    ticketId: string,
    uid: string,
    rating: number,
  ): Promise<SupportTicket> {
    const nowIso = new Date().toISOString();
    const ticket = await this.editTickets(tickets => {
      const ticket = tickets[ticketId];
      if (!ticket) throw new Error('Support ticket not found.');
      if (ticket.uid !== uid) throw new Error('Forbidden.');


      ticket.status = 'RESOLVED';
      ticket.satisfactionRating = Math.max(1, Math.min(5, Math.round(rating)));
      ticket.resolvedAt = nowIso;
      ticket.updatedAt = nowIso;

      return ticket;
    });
    await this.signalStaff('support');
    return ticket;
  }

  // ==========================================
  // ACCOUNT RECOVERY OPERATIONS
  // ==========================================

  async createAccountRecoveryRequest(req: {
    email: string;
    fullName?: string;
    institution?: string;
    category?: RecoveryCategory;
    description: string;
  }): Promise<AccountRecoveryRequest> {
    const list =
      (await this.backend.getJSON<{ requests: AccountRecoveryRequest[] }>(
        this.recoveryRequestsKey(),
      )) || { requests: [] };
    const requests = Array.isArray(list.requests) ? list.requests : [];

    const record: AccountRecoveryRequest = {
      requestId: `rec_${crypto.randomBytes(8).toString('hex')}`,
      email: req.email.toLowerCase().trim(),
      fullName: req.fullName?.trim().slice(0, 120),
      institution: req.institution?.trim().slice(0, 160),
      category: req.category || 'UNABLE_TO_ACCESS',
      description: req.description.trim().slice(0, 1200),
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    requests.unshift(record);
    await this.backend.setJSON(this.recoveryRequestsKey(), { requests: requests.slice(0, 500) });
    return record;
  }

  async getAccountRecoveryRequests(status?: string): Promise<AccountRecoveryRequest[]> {
    const list =
      (await this.backend.getJSON<{ requests: AccountRecoveryRequest[] }>(
        this.recoveryRequestsKey(),
      )) || { requests: [] };
    let requests = Array.isArray(list.requests) ? list.requests : [];
    if (status && status !== 'all') {
      requests = requests.filter((r) => r.status === status);
    }
    return requests;
  }

  async resolveAccountRecoveryRequest(
    requestId: string,
    actorUid: string,
    markEmailDispatched = true,
    options?: { status?: 'resolved' | 'dismissed'; resolutionNote?: string },
  ): Promise<AccountRecoveryRequest> {
    const list =
      (await this.backend.getJSON<{ requests: AccountRecoveryRequest[] }>(
        this.recoveryRequestsKey(),
      )) || { requests: [] };
    const requests = Array.isArray(list.requests) ? list.requests : [];
    const item = requests.find((r) => r.requestId === requestId);
    if (!item) throw new Error('Recovery request not found.');

    item.status = options?.status || 'resolved';
    item.resolvedAt = new Date().toISOString();
    item.resolvedBy = actorUid;
    if (options?.resolutionNote !== undefined) {
      item.resolutionNote = options.resolutionNote;
    }
    if (markEmailDispatched) {
      item.resetEmailDispatched = true;
    }

    await this.backend.setJSON(this.recoveryRequestsKey(), { requests });
    return item;
  }

  // ==========================================
  // NOTIFICATION & ANNOUNCEMENT OPERATIONS
  // ==========================================

  async notifyStudentEvent(params: {
    uid: string;
    type: PlatformNotification['type'];
    category: PlatformNotification['category'];
    title: string;
    message: string;
    linkUrl?: string;
    linkText?: string;
    dedupeKey: string;
  }): Promise<PlatformNotification> {
    const list =
      (await this.backend.getJSON<{ notifications: PlatformNotification[] }>(
        this.notificationsKey(),
      )) || { notifications: [] };
    const notifications = Array.isArray(list.notifications) ? list.notifications : [];
    const existing = notifications.find((n) => n.dedupeKey === params.dedupeKey);
    if (existing) return existing;

    const fullNotice: PlatformNotification = {
      notificationId: `notif_${crypto.randomBytes(8).toString('hex')}`,
      targetAudience: 'USER',
      targetUid: params.uid,
      type: params.type,
      category: params.category,
      title: params.title.slice(0, 140),
      message: params.message.slice(0, 600),
      linkUrl: sanitizeInternalLinkUrl(params.linkUrl),
      linkText: params.linkText?.slice(0, 48),
      createdAt: new Date().toISOString(),
      createdBy: 'SYSTEM',
      status: 'published',
      displayMode: 'inbox',
      version: 1,
      dedupeKey: params.dedupeKey,
    };

    notifications.unshift(fullNotice);
    await this.backend.setJSON(this.notificationsKey(), {
      notifications: notifications.slice(0, 250),
    });
    if (fullNotice.targetAudience === 'USER') {
      await this.cloud.signalChange([fullNotice.targetUid || '', ...(fullNotice.targetUids || [])], fullNotice.category || 'notification');
    } else if (fullNotice.status === 'published') await this.cloud.signalChange([], 'platform', true);
    return fullNotice;
  }

  async checkAndRecordResetRateLimit(params: {
    adminUid: string;
    targetEmail: string;
    nowMs?: number;
  }): Promise<{ allowed: boolean; reason?: string }> {
    const nowMs = params.nowMs ?? Date.now();
    const state = (await this.backend.getJSON<{
      byEmail: Record<string, number>;
      byAdmin: Record<string, number[]>;
    }>(this.resetRateKey())) || { byEmail: {}, byAdmin: {} };

    const emailKey = params.targetEmail.toLowerCase().trim();
    const lastForEmail = state.byEmail[emailKey] || 0;
    if (nowMs - lastForEmail < 5 * 60_000) {
      return {
        allowed: false,
        reason: 'A password reset email was already requested for this account within the last 5 minutes.',
      };
    }

    const adminWindow = (state.byAdmin[params.adminUid] || []).filter((ts) => nowMs - ts < 3600_000);
    if (adminWindow.length >= 10) {
      return {
        allowed: false,
        reason: 'Administrator password reset rate limit reached (max 10 per hour).',
      };
    }

    state.byEmail[emailKey] = nowMs;
    adminWindow.push(nowMs);
    state.byAdmin[params.adminUid] = adminWindow;
    await this.backend.setJSON(this.resetRateKey(), state);
    return { allowed: true };
  }

  async recordPasswordResetAttempt(params: {
    requestId?: string;
    email: string;
    status: PasswordResetAttemptStatus;
    actorUid: string;
    actorEmail?: string;
    actorRole?: string;
    reason: string;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail || '',
      actorRole: params.actorRole || 'UNKNOWN',
      action: 'PASSWORD_RESET_REQUESTED',
      targetType: 'recovery',
      targetId: params.requestId || 'direct_reset',
      outcome: params.status === 'REQUEST_ACCEPTED' ? 'SUCCESS' : 'ERROR',
      metadata: {
        status: params.status,
        reason: params.reason.slice(0, 200),
      },
    });
    if (params.requestId) {
      const list =
        (await this.backend.getJSON<{ requests: AccountRecoveryRequest[] }>(
          this.recoveryRequestsKey(),
        )) || { requests: [] };
      const item = list.requests.find((r) => r.requestId === params.requestId);
      if (item) {
        item.lastResetStatus = params.status;
        item.lastResetAt = nowIso;
        if (params.status === 'REQUEST_ACCEPTED') {
          item.resetEmailDispatched = true;
          item.status = 'resolved';
          item.resolvedAt = nowIso;
          item.resolvedBy = params.actorUid;
        }
        await this.backend.setJSON(this.recoveryRequestsKey(), { requests: list.requests });
      }
    }
  }

  async createNotification(
    notice: Omit<PlatformNotification, 'notificationId' | 'createdAt'>,
  ): Promise<PlatformNotification> {
    const list =
      (await this.backend.getJSON<{ notifications: PlatformNotification[] }>(
        this.notificationsKey(),
      )) || { notifications: [] };
    const notifications = Array.isArray(list.notifications) ? list.notifications : [];
    const nowIso = new Date().toISOString();

    const fullNotice: PlatformNotification = {
      ...notice,
      linkUrl: sanitizeInternalLinkUrl(notice.linkUrl),
      status: notice.status || 'published',
      displayMode: notice.displayMode || 'inbox',
      version: notice.version || 1,
      notificationId: `notif_${crypto.randomBytes(8).toString('hex')}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    notifications.unshift(fullNotice);
    await this.backend.setJSON(this.notificationsKey(), {
      notifications: notifications.slice(0, 250),
    });
    if (fullNotice.targetAudience === 'USER') {
      await this.cloud.signalChange([fullNotice.targetUid || '', ...(fullNotice.targetUids || [])], fullNotice.category || 'notification');
    } else if (fullNotice.status === 'published') await this.cloud.signalChange([], 'platform', true);
    return fullNotice;
  }

  async updateNotification(
    notificationId: string,
    updates: Partial<PlatformNotification>,
    actorUid: string,
  ): Promise<PlatformNotification> {
    const list =
      (await this.backend.getJSON<{ notifications: PlatformNotification[] }>(
        this.notificationsKey(),
      )) || { notifications: [] };
    const item = list.notifications.find((n) => n.notificationId === notificationId);
    if (!item) throw new Error('Announcement or notification not found.');
    const nowIso = new Date().toISOString();
    Object.assign(item, updates, {
      linkUrl:
        updates.linkUrl !== undefined
          ? sanitizeInternalLinkUrl(updates.linkUrl)
          : item.linkUrl,
      version: (item.version || 1) + 1,
      updatedAt: nowIso,
      updatedBy: actorUid,
    });
    await this.backend.setJSON(this.notificationsKey(), { notifications: list.notifications });
    await this.cloud.signalChange([], 'platform', true);
    return item;
  }

  async getActiveAnnouncements(nowMs = Date.now()): Promise<PlatformNotification[]> {
    const all = await this.getAllNotifications();
    return all.filter((n) => {
      if (n.targetAudience !== 'ALL') return false;
      if (n.displayMode !== 'banner' && n.displayMode !== 'dialog' && !n.pinned) return false;
      if (n.status && n.status !== 'published') return false;
      if (n.publishAt && Date.parse(n.publishAt) > nowMs) return false;
      if (n.expiresAt && Date.parse(n.expiresAt) <= nowMs) return false;
      return true;
    });
  }

  async getAllNotifications(): Promise<PlatformNotification[]> {
    const list = await this.backend.getJSON<{ notifications: PlatformNotification[] }>(
      this.notificationsKey(),
    );
    return Array.isArray(list?.notifications) ? list.notifications : [];
  }

  async deleteNotification(notificationId: string): Promise<void> {
    const list =
      (await this.backend.getJSON<{ notifications: PlatformNotification[] }>(
        this.notificationsKey(),
      )) || { notifications: [] };
    let notifications = Array.isArray(list.notifications) ? list.notifications : [];
    notifications = notifications.filter((n) => n.notificationId !== notificationId);
    await this.backend.setJSON(this.notificationsKey(), { notifications });
  }

  async getUserNotifications(
    uid: string,
    isCertified: boolean,
    isActive: boolean,
    nowMs = Date.now(),
  ): Promise<UserNotificationItem[]> {
    const all = await this.getAllNotifications();
    const receipts = (await this.backend.getJSON<{ readIds: Record<string, string> }>(
      this.userNotificationsKey(uid),
    )) || { readIds: {} };

    const matching = all.filter((n) => {
      if (n.status && n.status !== 'published') return false;
      if (n.publishAt && Date.parse(n.publishAt) > nowMs) return false;
      if (n.expiresAt && Date.parse(n.expiresAt) <= nowMs) return false;
      if (n.targetAudience === 'ALL') return true;
      if (n.targetAudience === 'CERTIFIED' && isCertified) return true;
      if (n.targetAudience === 'ACTIVE' && isActive) return true;
      if (n.targetAudience === 'USER' && (n.targetUid === uid || n.targetUids?.includes(uid))) return true;
      return false;
    });

    return matching.map((n) => ({
      ...n,
      read: Boolean(receipts.readIds[n.notificationId]),
      readAt: receipts.readIds[n.notificationId],
    }));
  }

  async markNotificationRead(uid: string, notificationId: string): Promise<void> {
    const receipts = (await this.backend.getJSON<{ readIds: Record<string, string> }>(
      this.userNotificationsKey(uid),
    )) || { readIds: {} };
    receipts.readIds[notificationId] = new Date().toISOString();
    await this.backend.setJSON(this.userNotificationsKey(uid), receipts);
  }

  async markAllNotificationsRead(uid: string, notificationIds: string[]): Promise<void> {
    const receipts = (await this.backend.getJSON<{ readIds: Record<string, string> }>(
      this.userNotificationsKey(uid),
    )) || { readIds: {} };
    const nowIso = new Date().toISOString();
    for (const nid of notificationIds) {
      receipts.readIds[nid] = nowIso;
    }
    await this.backend.setJSON(this.userNotificationsKey(uid), receipts);
  }

  // ==========================================
  // CURRICULUM OVERRIDES OPERATIONS
  // ==========================================

  async getLessonOverrides(): Promise<LessonContentOverride[]> {
    const current = await this.backend.getJSON<{ overrides: Record<string, LessonContentOverride> }>(
      this.contentOverridesKey(),
    );
    return current?.overrides ? Object.values(current.overrides) : [];
  }

  async saveLessonOverride(
    override: Omit<LessonContentOverride, 'version' | 'publishedAt' | 'publishedBy' | 'history'>,
    actorUid: string,
  ): Promise<LessonContentOverride> {
    const current = (await this.backend.getJSON<{ overrides: Record<string, LessonContentOverride> }>(
      this.contentOverridesKey(),
    )) || { overrides: {} };
    const existing = current.overrides[override.lessonId];
    const version = (existing?.version || 0) + 1;
    const nowIso = new Date().toISOString();
    const status = override.status || 'published';

    const prevHistory = Array.isArray(existing?.history) ? [...existing.history] : [];
    if (existing) {
      prevHistory.unshift({
        version: existing.version,
        titleOverride: existing.titleOverride,
        summaryOverride: existing.summaryOverride,
        additionalNotesOverride: existing.additionalNotesOverride,
        status: existing.status || (existing.active ? 'published' : 'archived'),
        savedAt: existing.publishedAt,
        savedBy: existing.publishedBy,
      });
    }

    const fullOverride: LessonContentOverride = {
      ...override,
      status,
      hidden: Boolean(override.hidden),
      version,
      publishedAt: nowIso,
      publishedBy: actorUid,
      active: status === 'published' && !override.hidden,
      history: prevHistory.slice(0, 15),
    };

    current.overrides[override.lessonId] = fullOverride;
    await this.backend.setJSON(this.contentOverridesKey(), current);
    await this.logAuditEvent({
      timestamp: nowIso,
      actorUid,
      actorEmail: '',
      actorRole: 'ADMIN',
      action: status === 'published' ? 'CONTENT_OVERRIDE_PUBLISHED' : 'CONTENT_OVERRIDE_SAVED',
      targetType: 'content',
      targetId: override.lessonId,
      metadata: { moduleId: override.moduleId, status, version, hidden: Boolean(override.hidden) },
    });
    return fullOverride;
  }

  async restoreLessonOverrideVersion(
    lessonId: string,
    targetVersion: number,
    actorUid: string,
  ): Promise<LessonContentOverride> {
    const current = (await this.backend.getJSON<{ overrides: Record<string, LessonContentOverride> }>(
      this.contentOverridesKey(),
    )) || { overrides: {} };
    const existing = current.overrides[lessonId];
    if (!existing) throw new Error('Lesson override not found.');
    const snap = (existing.history || []).find((h) => h.version === targetVersion);
    if (!snap) throw new Error('Requested version snapshot was not found.');

    return this.saveLessonOverride(
      {
        lessonId: existing.lessonId,
        moduleId: existing.moduleId,
        titleOverride: snap.titleOverride,
        summaryOverride: snap.summaryOverride,
        additionalNotesOverride: snap.additionalNotesOverride,
        status: 'published',
        hidden: false,
        active: true,
      },
      actorUid,
    );
  }

  async deleteLessonOverride(lessonId: string, actorUid: string): Promise<void> {
    const current = (await this.backend.getJSON<{ overrides: Record<string, LessonContentOverride> }>(
      this.contentOverridesKey(),
    )) || { overrides: {} };
    if (current.overrides[lessonId]) {
      delete current.overrides[lessonId];
      await this.backend.setJSON(this.contentOverridesKey(), current);
      await this.logAuditEvent({
        timestamp: new Date().toISOString(),
        actorUid,
        actorEmail: '',
        actorRole: 'ADMIN',
        action: 'CONTENT_OVERRIDE_ARCHIVED',
        targetType: 'content',
        targetId: lessonId,
      });
    }
  }

  async getActiveContentOverrides(): Promise<
    Record<string, { title?: string; summary?: string; additionalNotes?: string; hidden?: boolean }>
  > {
    const settings = await this.getPlatformSettings();
    if (!settings.allowContentOverrides) return {};
    const current = await this.backend.getJSON<{ overrides: Record<string, LessonContentOverride> }>(
      this.contentOverridesKey(),
    );
    const out: Record<string, { title?: string; summary?: string; additionalNotes?: string; hidden?: boolean }> = {};
    if (current?.overrides) {
      for (const [k, v] of Object.entries(current.overrides)) {
        const isPublished = (v.status || (v.active ? 'published' : 'archived')) === 'published';
        if (isPublished && (v.active || v.hidden)) {
          out[k] = {
            title: v.titleOverride,
            summary: v.summaryOverride,
            additionalNotes: v.additionalNotesOverride,
            hidden: Boolean(v.hidden),
          };
        }
      }
    }
    return out;
  }

  // ==========================================
  // PYTHON WORKER TELEMETRY OPERATIONS
  // ==========================================

  async logPythonExecution(
    log: Omit<PythonExecutionTelemetryLog, 'logId' | 'timestamp'>,
  ): Promise<void> {
    try {
      const current = (await this.backend.getJSON<{ logs: PythonExecutionTelemetryLog[] }>(
        this.pythonTelemetryKey(),
      )) || { logs: [] };
      const logs = Array.isArray(current.logs) ? current.logs : [];
      logs.unshift({
        ...log,
        logId: `py_${crypto.randomBytes(6).toString('hex')}`,
        timestamp: new Date().toISOString(),
      });
      await this.backend.setJSON(this.pythonTelemetryKey(), { logs: logs.slice(0, 200) });
    } catch {
      // Non-blocking telemetry
    }
  }

  async getPythonExecutionTelemetry(limit = 50): Promise<{
    total: number;
    successRate: number;
    avgDurationMs: number;
    logs: PythonExecutionTelemetryLog[];
  }> {
    const current = await this.backend.getJSON<{ logs: PythonExecutionTelemetryLog[] }>(
      this.pythonTelemetryKey(),
    );
    const logs = Array.isArray(current?.logs) ? current.logs : [];
    const total = logs.length;
    const successes = logs.filter((l) => l.status === 'success').length;
    const successRate = total > 0 ? Math.round((successes / total) * 1000) / 10 : 100;
    const avgDurationMs =
      total > 0 ? Math.round(logs.reduce((sum, l) => sum + l.durationMs, 0) / total) : 0;
    return {
      total,
      successRate,
      avgDurationMs,
      logs: logs.slice(0, limit),
    };
  }
}

export const defaultAdminStore = new AdminStore();
