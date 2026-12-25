export type AdminRole =
  | 'SUPER_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'CERTIFICATE_ADMIN'
  | 'CONTENT_ADMIN'
  | 'VIEWER';

/**
 * Granular dot-notation permissions for Learnbit Admin Panel (Phase 01-03).
 */
export type GranularAdminPermission =
  | 'dashboard.read'
  | 'users.read'
  | 'users.read_sensitive'
  | 'users.update_profile'
  | 'users.manage_access'
  | 'users.manage_sessions'
  | 'users.export'
  | 'certificates.read'
  | 'certificates.review'
  | 'certificates.correct'
  | 'certificates.reissue'
  | 'certificates.revoke'
  | 'examinations.read'
  | 'examinations.manage'
  | 'support.read'
  | 'support.reply'
  | 'support.assign'
  | 'support.resolve'
  | 'notifications.read'
  | 'notifications.create'
  | 'notifications.publish'
  | 'content.read'
  | 'content.edit'
  | 'content.publish'
  | 'analytics.read'
  | 'analytics.export'
  | 'system.read'
  | 'system.manage'
  | 'audit.read'
  | 'audit.export'
  | 'admins.read'
  | 'admins.manage';

/**
 * Legacy colon-notation permissions retained solely for internal compatibility
 * with pre-existing backend helpers.
 */
export type LegacyAdminPermission =
  | 'users:read'
  | 'users:write'
  | 'certs:read'
  | 'certs:manage'
  | 'audit:read'
  | 'settings:read'
  | 'settings:manage'
  | 'metrics:read';

export type AdminPermission = GranularAdminPermission | LegacyAdminPermission | '*';

export const ALL_GRANULAR_PERMISSIONS: readonly GranularAdminPermission[] = [
  'dashboard.read',
  'users.read',
  'users.read_sensitive',
  'users.update_profile',
  'users.manage_access',
  'users.manage_sessions',
  'users.export',
  'certificates.read',
  'certificates.review',
  'certificates.correct',
  'certificates.reissue',
  'certificates.revoke',
  'examinations.read',
  'examinations.manage',
  'support.read',
  'support.reply',
  'support.assign',
  'support.resolve',
  'notifications.read',
  'notifications.create',
  'notifications.publish',
  'content.read',
  'content.edit',
  'content.publish',
  'analytics.read',
  'analytics.export',
  'system.read',
  'system.manage',
  'audit.read',
  'audit.export',
  'admins.read',
  'admins.manage',
] as const;

const LEGACY_TO_GRANULAR: Record<LegacyAdminPermission, GranularAdminPermission> = {
  'users:read': 'users.read',
  'users:write': 'users.manage_access',
  'certs:read': 'certificates.read',
  'certs:manage': 'certificates.revoke',
  'audit:read': 'audit.read',
  'settings:read': 'system.read',
  'settings:manage': 'system.manage',
  'metrics:read': 'dashboard.read',
};

export const ROLE_PERMISSIONS: Record<AdminRole, GranularAdminPermission[]> = {
  SUPER_ADMIN: [...ALL_GRANULAR_PERMISSIONS],
  SUPPORT_ADMIN: [
    'dashboard.read',
    'users.read',
    'users.update_profile',
    'users.manage_access',
    'users.manage_sessions',
    'certificates.read',
    'examinations.read',
    'support.read',
    'support.reply',
    'support.assign',
    'support.resolve',
    'notifications.read',
    'audit.read',
  ],
  CERTIFICATE_ADMIN: [
    'dashboard.read',
    'users.read',
    'certificates.read',
    'certificates.review',
    'certificates.correct',
    'certificates.reissue',
    'certificates.revoke',
    'examinations.read',
    'examinations.manage',
    'notifications.read',
    'analytics.read',
    'audit.read',
  ],
  CONTENT_ADMIN: [
    'dashboard.read',
    'content.read',
    'content.edit',
    'content.publish',
    'notifications.read',
    'notifications.create',
    'notifications.publish',
    'analytics.read',
    'system.read',
  ],
  VIEWER: [
    'dashboard.read',
    'users.read',
    'certificates.read',
    'examinations.read',
    'support.read',
    'notifications.read',
    'content.read',
    'analytics.read',
    'system.read',
    'audit.read',
  ],
};

export const ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  SUPPORT_ADMIN: 'Support Admin',
  CERTIFICATE_ADMIN: 'Certificate Admin',
  CONTENT_ADMIN: 'Content Admin',
  VIEWER: 'Viewer',
};

export function normalizePermission(perm: AdminPermission): GranularAdminPermission | '*' {
  if (perm === '*') return '*';
  if (perm in LEGACY_TO_GRANULAR) {
    return LEGACY_TO_GRANULAR[perm as LegacyAdminPermission];
  }
  return perm as GranularAdminPermission;
}

const VALID_GRANULAR_PERMISSION_SET = new Set<string>(ALL_GRANULAR_PERMISSIONS);

const DEPRECATED_ROLE_BASELINE: Record<string, GranularAdminPermission[]> = {
  // Historical AUDITOR maps to read-only VIEWER scoped only to core audit/analytics/system read
  AUDITOR: ['dashboard.read', 'analytics.read', 'system.read', 'audit.read'],
  // Historical OPERATIONS_ADMIN must never silently gain SUPER_ADMIN or privileged mutations
  OPERATIONS_ADMIN: ['dashboard.read', 'analytics.read', 'system.read'],
};

/**
 * Resolves stored or historical administrative role strings into the single
 * authoritative 5-role / 32-permission system without silently granting
 * additional permissions beyond what the historical record previously held.
 */
export function resolveHistoricalAdminMembership(
  rawRole: string | undefined | null,
  rawPermissions: AdminPermission[] | undefined,
): { role: AdminRole; permissions: GranularAdminPermission[]; isHistoricalAlias: boolean } | null {
  if (!rawRole || typeof rawRole !== 'string') return null;
  const normalizedRole = rawRole.trim().toUpperCase();

  if (normalizedRole in ROLE_PERMISSIONS) {
    const canonicalRole = normalizedRole as AdminRole;
    if (canonicalRole === 'SUPER_ADMIN') {
      return {
        role: 'SUPER_ADMIN',
        permissions: [...ALL_GRANULAR_PERMISSIONS],
        isHistoricalAlias: false,
      };
    }
    const sanitized = Array.isArray(rawPermissions)
      ? Array.from(
          new Set(
            rawPermissions
              .map((p) => normalizePermission(p))
              .filter((p): p is GranularAdminPermission => p !== '*' && VALID_GRANULAR_PERMISSION_SET.has(p)),
          ),
        )
      : [];
    return {
      role: canonicalRole,
      permissions: sanitized.length > 0 ? sanitized : [...ROLE_PERMISSIONS[canonicalRole]],
      isHistoricalAlias: false,
    };
  }

  if (normalizedRole in DEPRECATED_ROLE_BASELINE) {
    const baseline = DEPRECATED_ROLE_BASELINE[normalizedRole];
    const sanitizedStored = Array.isArray(rawPermissions)
      ? Array.from(
          new Set(
            rawPermissions
              .map((p) => normalizePermission(p))
              .filter(
                (p): p is GranularAdminPermission =>
                  p !== '*' &&
                  VALID_GRANULAR_PERMISSION_SET.has(p) &&
                  // Never allow historical aliases to carry admin team management
                  p !== 'admins.read' &&
                  p !== 'admins.manage' &&
                  // AUDITOR must remain strictly read-only
                  (normalizedRole !== 'AUDITOR' || p.endsWith('.read')),
              ),
          ),
        )
      : [];
    return {
      role: 'VIEWER',
      permissions: sanitizedStored.length > 0 ? sanitizedStored : [...baseline],
      isHistoricalAlias: true,
    };
  }

  return null;
}

/**
 * Evaluates permission strictly on the server (fail-closed).
 * Only SUPER_ADMIN satisfies wildcard '*' automatically.
 * When explicit customPermissions are provided, evaluation is strictly bounded
 * to that list (never widened back to full role defaults).
 */
export function hasPermission(
  userRole: AdminRole | undefined | null,
  customPermissions: AdminPermission[] | undefined,
  requiredPermission: AdminPermission,
): boolean {
  if (!userRole || !(userRole in ROLE_PERMISSIONS)) return false;
  if (userRole === 'SUPER_ADMIN') return true;
  if (requiredPermission === '*') return false;

  const target = normalizePermission(requiredPermission);
  if (target === '*') return false;

  if (customPermissions && customPermissions.length > 0) {
    for (const p of customPermissions) {
      if (p === '*') continue; // Only SUPER_ADMIN may hold implicit wildcard access
      if (normalizePermission(p) === target) return true;
    }
    return false;
  }

  const roleDefaults = ROLE_PERMISSIONS[userRole];
  return roleDefaults.includes(target);
}

/**
 * Protects against self-promotion and unauthorized modification of bootstrap Super Admin.
 */
export function canModifyAdminMembership(params: {
  actorUid: string;
  actorRole: AdminRole;
  targetUid: string;
  bootstrapSuperAdminUid: string | null;
  requestedRole?: AdminRole;
  requestedStatus?: AdminMembershipStatus;
}): { allowed: boolean; reason?: string } {
  if (params.actorRole !== 'SUPER_ADMIN') {
    return { allowed: false, reason: 'Only Super Admin can manage administrator roles.' };
  }
  if (params.bootstrapSuperAdminUid && params.targetUid === params.bootstrapSuperAdminUid) {
    if (params.requestedRole && params.requestedRole !== 'SUPER_ADMIN') {
      return { allowed: false, reason: 'Bootstrap Super Admin cannot be demoted.' };
    }
    if (params.requestedStatus && params.requestedStatus !== 'ACTIVE') {
      return { allowed: false, reason: 'Bootstrap Super Admin cannot be suspended or revoked.' };
    }
  }
  if (params.actorUid === params.targetUid && params.requestedRole && params.requestedRole !== params.actorRole) {
    return { allowed: false, reason: 'Administrators cannot modify their own role.' };
  }
  return { allowed: true };
}

export type AdminMembershipStatus = 'ACTIVE' | 'SUSPENDED' | 'REVOKED';

export interface AdminMembership {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: AdminPermission[];
  assignedAt: string;
  assignedBy: string;
  status: AdminMembershipStatus;
  notes?: string;
}

export type SystemServiceStatus =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'UNAVAILABLE'
  | 'CONFIGURATION_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'NOT_TESTED'
  | 'UNKNOWN';

export interface SystemServiceCheck {
  id: string;
  name: string;
  status: SystemServiceStatus;
  configured: boolean;
  connected?: boolean;
  connectivityVerified: boolean;
  verifiedOperational?: boolean;
  errorCode?: string;
  summary: string;
  details?: string;
  recoveryHint?: string;
  checkedAt: string;
}

export interface AdminSystemHealthResponse {
  overallStatus: SystemServiceStatus;
  timestamp: string;
  timezone: 'Asia/Kolkata';
  namedDatabaseId: string;
  firebaseProjectId: string;
  storagePersistenceMode: string;
  certStoragePersistenceMode: string;
  services: SystemServiceCheck[];
  runtime: {
    nodeVersion: string;
    platform: string;
    uptimeSeconds: number;
    memory: {
      rssMb: number;
      heapTotalMb: number;
      heapUsedMb: number;
    };
  };
}

export interface AdminSessionResponse {
  authenticated: true;
  isAdmin: true;
  uid: string;
  email: string;
  displayName: string;
  emailVerified?: boolean;
  role: AdminRole;
  roleLabel?: string;
  permissions: GranularAdminPermission[];
  status: AdminMembershipStatus;
  isSuperAdmin: boolean;
  bootstrapConfigured?: boolean;
  assignedAt?: string;
  sessionIssuedAt?: string | null;
  sessionExpiresAt?: string | null;
  storagePersistenceMode: string;
  preferences?: AdminPreferences;
}

export interface AdminAuditEvent {
  logId: string;
  timestamp: string;
  epochMs: number;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action:
    | 'ADMIN_LOGIN'
    | 'ADMIN_SESSION_VERIFIED'
    | 'ADMIN_LOGOUT'
    | 'ADMIN_ACCESS_DENIED'
    | 'USER_VIEW'
    | 'USER_SEARCH'
    | 'USER_EXPORT'
    | 'USER_UPDATE'
    | 'USER_SUSPENDED'
    | 'USER_REACTIVATED'
    | 'METRICS_QUERY'
    | 'DASHBOARD_VIEW'
    | 'CERT_VIEW'
    | 'CERT_VERIFY_CHECK'
    | 'CERT_UPDATE'
    | 'EXAM_UPDATE'
    | 'SETTINGS_VIEW'
    | 'SETTINGS_UPDATE'
    | 'SETTINGS_UPDATED'
    | 'PREFERENCES_UPDATE'
    | 'AUDIT_VIEW'
    | 'ACTIVITY_VIEW'
    | 'HEALTH_CHECK'
    | 'SEARCH_QUERY'
    | 'USER_RESTRICTED'
    | 'USER_RESTRICTION_REVOKED'
    | 'USER_FLAGGED'
    | 'USER_UNFLAGGED'
    | 'USER_NOTE_ADDED'
    | 'USER_NOTE_UPDATED'
    | 'USER_NOTE_ARCHIVED'
    | 'USER_SESSIONS_REVOKED'
    | 'PASSWORD_RESET_REQUESTED'
    | 'CORRECTION_APPROVED'
    | 'CORRECTION_REJECTED'
    | 'CORRECTION_INFO_REQUESTED'
    | 'CERT_REVOKED'
    | 'CERT_RESTORED'
    | 'EXAM_ATTEMPT_RESOLVED'
    | 'EXAM_COOLDOWN_RESET'
    | 'SUPPORT_TICKET_REPLIED'
    | 'SUPPORT_TICKET_STATUS_UPDATED'
    | 'NOTIFICATION_PUBLISHED'
    | 'ANNOUNCEMENT_PUBLISHED'
    | 'ANNOUNCEMENT_ARCHIVED'
    | 'CONTENT_OVERRIDE_SAVED'
    | 'CONTENT_OVERRIDE_PUBLISHED'
    | 'CONTENT_OVERRIDE_ARCHIVED'
    | 'ADMIN_MEMBER_ADDED'
    | 'ADMIN_MEMBER_UPDATED'
    | 'ADMIN_MEMBER_REVOKED'
    | 'STORAGE_MIGRATION_EXECUTED'
    | 'CERTIFICATES_RECONCILED'
    | 'BILLING_ACCESS_UPDATED';
  targetType:
    | 'user'
    | 'system'
    | 'certificate'
    | 'exam'
    | 'settings'
    | 'audit'
    | 'preferences'
    | 'activity'
    | 'support'
    | 'notification'
    | 'announcement'
    | 'content'
    | 'recovery'
    | 'admin_member'
    | 'restriction';
  targetId: string;
  outcome?: 'SUCCESS' | 'DENIED' | 'ERROR';
  metadata?: Record<string, string | number | boolean | null>;
  ip?: string;
  userAgent?: string;
  dedupeKey?: string;
}

export interface AdminActivityEvent {
  eventId: string;
  timestamp: string;
  epochMs: number;
  category: 'ACCOUNT' | 'LEARNING' | 'EXAM' | 'CERTIFICATE' | 'SUPPORT' | 'SYSTEM';
  title: string;
  description: string;
  actorUid?: string | null;
  actorDisplayName?: string | null;
  targetType?: 'user' | 'certificate' | 'exam' | 'support' | 'system';
  targetId?: string | null;
  severity: 'info' | 'success' | 'warning';
}

export interface AdminInAppNotification {
  notificationId: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'alert';
  createdAt: string;
  read: boolean;
  readAt?: string | null;
  linkTo?: string | null;
  category: 'SECURITY' | 'SYSTEM' | 'CERTIFICATE' | 'SUPPORT' | 'AUDIT';
}

export interface AdminPreferences {
  sidebarCollapsed: boolean;
  defaultDateRange: MetricsTimeRange;
  defaultPageSize: 10 | 25 | 50 | 100;
  compactTables: boolean;
  updatedAt: string;
}

export interface PlatformSettingsVersionEntry {
  version: number;
  updatedAt: string;
  updatedBy: string;
  snapshot: Omit<PlatformSettings, 'history'>;
}

export interface PlatformSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceWindow?: {
    startIso?: string;
    endIso?: string;
  };
  allowRegistrations: boolean;
  allowExaminations: boolean;
  allowCertIssuance: boolean;
  allowCorrections?: boolean;
  allowSupportRequests?: boolean;
  allowAiTutor: boolean;
  allowPracticeGeneration?: boolean;
  allowMockInterviews?: boolean;
  allowPythonWorkspace?: boolean;
  allowContentOverrides?: boolean;
  restrictedAiUids?: string[];
  announcement: {
    active: boolean;
    message: string;
    level: 'info' | 'warning' | 'alert';
    linkText?: string;
    linkUrl?: string;
  };
  version?: number;
  history?: PlatformSettingsVersionEntry[];
  updatedAt: string;
  updatedBy: string;
}

export interface PublicPlatformStatus {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceWindow?: {
    startIso?: string;
    endIso?: string;
  };
  allowRegistrations: boolean;
  allowExaminations: boolean;
  allowCertIssuance: boolean;
  allowCorrections: boolean;
  allowSupportRequests: boolean;
  allowAiTutor: boolean;
  allowPracticeGeneration: boolean;
  allowMockInterviews: boolean;
  allowPythonWorkspace: boolean;
  announcement: {
    active: boolean;
    message: string;
    level: 'info' | 'warning' | 'alert';
    linkText?: string;
    linkUrl?: string;
  };
  updatedAt: string;
}

export type AccountRestrictionCategory =
  | 'temporary_restriction'
  | 'suspension'
  | 'exam_restriction'
  | 'certificate_restriction'
  | 'ai_restriction'
  | 'python_restriction'
  | 'review_flag';

export interface AccountRestriction {
  restrictionId: string;
  uid: string;
  category: AccountRestrictionCategory;
  internalReason: string;
  studentReason: string;
  effectiveAt: string;
  expiresAt: string | null;
  status: 'active' | 'revoked';
  createdBy: string;
  createdAt: string;
  revokedBy?: string;
  revokedAt?: string;
  revokeReason?: string;
}

export type MetricsTimeRange = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';

export interface MetricValue<T = number> {
  value: T | null;
  available: boolean;
  unavailableReason?: string;
  deltaPercent?: number | null;
  trackingNote?: string;
}

export interface AdminDashboardResponse {
  timeRange: MetricsTimeRange;
  timezone: 'Asia/Kolkata';
  windowStart: string;
  windowEnd: string;
  trackingStartedAt: string | null;
  previousPeriodAvailable: boolean;
  kpis: {
    totalTrackedUsers: MetricValue<number>;
    activeLearnersInWindow: MetricValue<number>;
    lessonsCompletedInWindow: MetricValue<number>;
    examsAttemptedInWindow: MetricValue<number>;
    examPassRatePercent: MetricValue<number>;
    certificatesIssuedInWindow: MetricValue<number>;
    totalCertificatesIssued: MetricValue<number>;
    aiQueriesInWindow: MetricValue<number>;
  };
  pendingActions: {
    pendingCorrectionRequests: number;
    openSupportTickets: number;
    pendingRecoveryRequests: number;
  };
  timeSeries: Array<{
    dateKey: string;
    label: string;
    activeUsers: number;
    examsAttempted: number;
    certificatesIssued: number;
  }>;
  moduleProgress: Array<{
    moduleId: string;
    moduleTitle: string;
    completedCount: number;
  }>;
  moduleProgressUnavailableReason: string | null;
  examDistribution: {
    passed: number;
    failed: number;
    expired: number;
    inProgress: number;
  };
  recentActivity: AdminActivityEvent[];
  platformStatus: {
    overall: SystemServiceStatus;
    services: Array<{
      id: string;
      name: string;
      status: SystemServiceStatus;
      summary: string;
    }>;
  };
  dataSources: {
    userDirectory: {
      source: string;
      totalRecords: number;
      authListUsersAvailable: boolean;
      note: string;
    };
    certificationStore: {
      mode: string;
      available: boolean;
    };
    firestoreServerRead: {
      available: boolean;
      note: string;
    };
  };
}

export interface AdminMetricsResponse {
  timeRange: MetricsTimeRange;
  timezone: string; // 'Asia/Kolkata'
  windowStart: string;
  windowEnd: string;
  summary: {
    totalUsers: number;
    activeLearnersInWindow: number;
    lessonsCompletedInWindow: number | null;
    totalExamsAttempted: number;
    totalExamsPassed: number;
    examPassRatePercent: number | null;
    totalCertificatesIssued: number;
    totalAiQueriesInWindow: number | null;
    storagePersistenceMode: string;
  };
  growth: {
    usersDeltaPercent: number | null;
    activeDeltaPercent: number | null;
    lessonsDeltaPercent: number | null;
    examsDeltaPercent: number | null;
  };
  timeSeries: Array<{
    dateKey: string;
    label: string;
    activeUsers: number;
    lessonsCompleted: number;
    examsAttempted: number;
    certificatesIssued: number;
  }>;
  moduleProgress: Array<{
    moduleId: string;
    moduleTitle: string;
    completedCount: number;
  }>;
  examDistribution: {
    passed: number;
    failed: number;
    expired: number;
  };
  systemHealth: {
    status: 'healthy' | 'degraded' | 'unavailable';
    namedDatabaseId: string;
    storagePersistenceMode: string;
    geminiStatus: string;
    uptimeSeconds: number;
    memoryUsageMb: number;
  };
}

export interface AdminUserListItem {
  uid: string;
  email: string;
  displayName: string;
  createdAt: string;
  lastActiveAt: string | null;
  role: 'student' | 'admin';
  status: 'active' | 'suspended';
  suspensionReason?: string;
  flagged?: boolean;
  flagReason?: string;
  emailVerified?: boolean;
  providerIds?: string[];
  completedLessonsCount: number;
  examAttemptsCount: number;
  certificatesCount: number;
  hasCertificate: boolean;
  source: 'directory' | 'certification_store';
}

export interface AdminUsersListResponse {
  users: AdminUserListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  nextCursor: string | null;
  hasMore: boolean;
  discoveryStatus: {
    blobDirectoryCount: number;
    certStoreDiscoveredUids: number;
    firebaseAuthListAvailable: boolean;
    message: string;
    environmentMode?: string;
    authAccountsCount?: number;
    firestoreUsersCount?: number;
    certOwnerCount?: number;
    examAttemptsUidsCount?: number;
    progressUidsCount?: number;
    supportTicketsUidsCount?: number;
    totalUniqueUids?: number;
    authConnectionStatus?: 'connected' | 'not_configured' | 'permission_denied' | 'unavailable';
    firestoreConnectionStatus?: 'connected' | 'not_configured' | 'permission_denied' | 'unavailable';
    blobsConnectionStatus?: 'connected' | 'unavailable';
    isComplete?: boolean;
    nextAuthPageToken?: string | null;
    lastAttemptedSyncAt?: string | null;
    lastSuccessfulSyncAt?: string | null;
    recoveryGuidance?: string;
  };
}

export interface AdminUserNote {
  noteId: string;
  uid: string;
  authorUid: string;
  authorName: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  history?: Array<{ at: string; authorUid: string; content: string }>;
}

export interface AdminUserDetailResponse {
  profile: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    institution?: string;
    course?: string;
    yearOfStudy?: string;
    learningObjective?: string;
    experienceLevel?: string;
    preferredLanguage?: string;
    dailyLearningGoal?: number;
    timezone?: string;
    emailVerified?: boolean;
    providerIds?: string[];
    role: 'student' | 'admin';
    status: 'active' | 'suspended';
    suspensionReason?: string;
    flagged?: boolean;
    flagReason?: string;
    aiRestricted?: boolean;
    createdAt?: string;
    updatedAt?: string;
    source: 'directory' | 'certification_store';
  };
  learning: {
    completedLessonsCount: number;
    requiredLessonsCount: number;
    completionPercent: number;
    completedLessonKeys: string[];
    completedActivityIds: string[];
    confirmedCertificateName: string | null;
    dataAvailabilityNote?: string;
  };
  exams: Array<{
    attemptId: string;
    courseId: string;
    courseTitle: string;
    status: string;
    scorePercent: number | null;
    marksEarned: number | null;
    totalMarks: number;
    passed: boolean | null;
    startedAt: string;
    submittedAt: string | null;
    expiresAt: string;
    answeredCount?: number;
  }>;
  certificates: Array<{
    certificateId: string;
    verificationId: string;
    courseTitle: string;
    recipientName: string;
    issuedAt: string;
    status: string;
    scorePercent: number;
    verificationUrl: string;
    revocationReason?: string | null;
    reissuedFromCertificateId?: string | null;
    supersededByCertificateId?: string | null;
    correctionRequestPending?: boolean;
  }>;
  aiUsage: {
    clientKey: string;
    dailyLimit: number;
    dailyUsed: number;
    dailyRemaining: number;
    recentInteractionsCount: number;
    isRestricted: boolean;
  };
  internalNotes: AdminUserNote[];
  auditTrail: Array<{
    eventId: string;
    timestamp: string;
    action: string;
    details: Record<string, string | number | boolean | null>;
  }>;
}

// Certificate Administration
export interface AdminCertificateListItem {
  certificateId: string;
  verificationId: string;
  uid: string;
  recipientName: string;
  userEmail?: string;
  courseId: string;
  courseTitle: string;
  scorePercent: number;
  status: 'valid' | 'revoked' | 'superseded';
  issuedAt: string;
  originalIssuedAt?: string;
  reissuedAt?: string | null;
  revokedAt?: string | null;
  revocationReason?: string | null;
  supersededByCertificateId?: string | null;
  supersededByVerificationId?: string | null;
  reissuedFromCertificateId?: string | null;
  correctionRequestPending?: boolean;
  showScorePublicly: boolean;
}

export interface AdminCorrectionRequestItem {
  requestId: string;
  certificateId: string;
  verificationId?: string;
  uid: string;
  userEmail?: string;
  currentName: string;
  requestedName: string;
  reason: string;
  status:
    | 'pending'
    | 'in_review'
    | 'information_required'
    | 'approved'
    | 'rejected'
    | 'withdrawn'
    | 'processing'
    | 'failed_retryable';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  assignedTo?: string | null;
  rejectionReason?: string;
  infoRequestMessage?: string;
  studentReply?: string;
  studentRepliedAt?: string;
  internalNote?: string;
  newCertificateId?: string;
  newVerificationId?: string;
  timeline?: Array<{ at: string; actorRole: 'student' | 'admin' | 'system'; action: string; message?: string }>;
}

// Examination Management
export interface AdminExamAttemptListItem {
  attemptId: string;
  uid: string;
  userEmail?: string;
  recipientName?: string;
  courseId: string;
  courseTitle: string;
  status: string;
  scorePercent: number | null;
  marksEarned: number | null;
  totalMarks: number;
  passed: boolean | null;
  startedAt: string;
  submittedAt: string | null;
  expiresAt: string;
  answeredCount: number;
  totalQuestions: number;
}

// Support & Help Desk
export type SupportCategory =
  | 'ACCOUNT_ACCESS'
  | 'EXAM_ISSUE'
  | 'CERTIFICATE_QUERY'
  | 'CURRICULUM_CONTENT'
  | 'TECHNICAL_BUG'
  | 'GENERAL';

export type SupportPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type SupportTicketStatus =
  | 'OPEN'
  | 'IN_REVIEW'
  | 'WAITING_ON_STUDENT'
  | 'RESOLVED'
  | 'CLOSED';

export interface SupportMessage {
  messageId: string;
  senderUid: string;
  senderRole: 'student' | 'admin';
  senderName: string;
  message: string;
  createdAt: string;
}

export interface SupportInternalNote {
  noteId: string;
  authorUid: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface SupportTicket {
  ticketId: string;
  uid: string;
  studentEmail: string;
  studentName: string;
  subject: string;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportTicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessage[];
  internalNotes: SupportInternalNote[];
  satisfactionRating?: number;
  resolvedAt?: string;
  resolvedBy?: string;
}

// Account Recovery Request
export type RecoveryCategory =
  | 'FORGOT_PASSWORD'
  | 'EXPIRED_RESET_LINK'
  | 'INVALID_RESET_LINK'
  | 'RESET_EMAIL_NOT_RECEIVED'
  | 'EMAIL_VERIFICATION'
  | 'GOOGLE_LOGIN_FAILURE'
  | 'LOGIN_SESSION_ISSUE'
  | 'ACCOUNT_RESTRICTED'
  | 'UNABLE_TO_ACCESS'
  | 'OTHER';

export type PasswordResetAttemptStatus =
  | 'REQUEST_ACCEPTED'
  | 'REQUEST_REJECTED'
  | 'RATE_LIMITED'
  | 'PROVIDER_UNAVAILABLE'
  | 'ACTION_REQUIRED';

export interface AccountRecoveryRequest {
  requestId: string;
  email: string;
  fullName?: string;
  institution?: string;
  category?: RecoveryCategory;
  description: string;
  createdAt: string;
  status: 'pending' | 'in_review' | 'resolved' | 'dismissed';
  resolvedAt?: string;
  resolvedBy?: string;
  resetEmailDispatched?: boolean;
  lastResetStatus?: PasswordResetAttemptStatus;
  lastResetAt?: string;
  resolutionNote?: string;
}

// Notification & Announcement Center
export interface PlatformNotification {
  notificationId: string;
  targetAudience: 'ALL' | 'CERTIFIED' | 'ACTIVE' | 'USER';
  targetUid?: string;
  targetUids?: string[];
  type: 'INFO' | 'IMPORTANT' | 'UPDATE' | 'MAINTENANCE' | 'ACHIEVEMENT';
  category?: 'account' | 'security' | 'support' | 'certificate' | 'examination' | 'learning' | 'announcement' | 'maintenance';
  title: string;
  message: string;
  linkUrl?: string;
  linkText?: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  expiresAt?: string;
  publishAt?: string;
  status?: 'draft' | 'published' | 'archived';
  displayMode?: 'inbox' | 'banner' | 'dialog';
  pinned?: boolean;
  version?: number;
  dedupeKey?: string;
}

export interface UserNotificationItem extends PlatformNotification {
  read: boolean;
  readAt?: string;
}

// Curriculum Overrides
export interface LessonOverrideHistoryEntry {
  version: number;
  titleOverride?: string;
  summaryOverride?: string;
  additionalNotesOverride?: string;
  status: 'draft' | 'published' | 'archived';
  savedAt: string;
  savedBy: string;
}

export interface LessonContentOverride {
  lessonId: string;
  moduleId: string;
  titleOverride?: string;
  summaryOverride?: string;
  additionalNotesOverride?: string;
  status?: 'draft' | 'published' | 'archived';
  hidden?: boolean;
  version: number;
  publishedAt: string;
  publishedBy: string;
  active: boolean;
  history?: LessonOverrideHistoryEntry[];
}

// Technical Health & Telemetry
export interface PythonExecutionTelemetryLog {
  logId: string;
  uid: string;
  timestamp: string;
  lessonKey?: string;
  status: 'success' | 'syntax_error' | 'runtime_error' | 'timeout';
  durationMs: number;
  sanitizedError?: string;
}

export interface CertificationReconciliationReport {
  dryRun: true;
  generatedAt: string;
  storagePersistenceMode: string;
  checkedCounts: {
    certificates: number;
    ownerLocks: number;
    verifyIndexes: number;
    userCertIndexes: number;
    examBuckets: number;
    attemptRefs: number;
  };
  missingIndexes: Array<{
    type: 'verify' | 'user_certs' | 'owner_lock' | 'attempt_ref';
    certificateId?: string;
    verificationId?: string;
    attemptId?: string;
    uid?: string;
    detail: string;
  }>;
  orphanedRecords: Array<{
    type: 'verify' | 'owner_lock' | 'user_cert_entry';
    key: string;
    detail: string;
  }>;
  duplicateReferences: Array<{
    key: string;
    detail: string;
  }>;
  brokenVerificationMappings: Array<{
    verificationId: string;
    expectedCertificateId: string;
    actualCertificateId?: string;
    detail: string;
  }>;
  ownershipConflicts: Array<{
    uid: string;
    courseId: string;
    lockCertificateId: string;
    conflictingCertificateId: string;
    detail: string;
  }>;
  statusInconsistencies: Array<{
    certificateId: string;
    detail: string;
  }>;
  summary: {
    healthy: boolean;
    totalFindings: number;
  };
}

