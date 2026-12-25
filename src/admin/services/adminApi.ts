import { auth } from '../../services/firebase';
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
  AdminMembershipStatus,
  AdminPreferences,
  AdminRole,
  AdminSessionResponse,
  AdminSystemHealthResponse,
  AdminUserDetailResponse,
  AdminUserNote,
  AdminUsersListResponse,
  CertificationReconciliationReport,
  LessonContentOverride,
  MetricsTimeRange,
  PlatformNotification,
  PlatformSettings,
  SupportTicket,
  SupportTicketStatus,
} from '../../server/admin/adminTypes';

export class AdminApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

export async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const user = auth?.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Allow server to return authoritative 401
    }
  }

  const url = path.startsWith('/api/') ? path : `/api/admin${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    if (isJson) {
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      throw new AdminApiError(
        body.error || `Request failed (${res.status}).`,
        res.status,
        body.code || 'request_failed',
      );
    }
    throw new AdminApiError(
      'Unable to reach the admin API service. Please try again.',
      res.status,
      'invalid_response',
    );
  }

  if (!isJson) {
    throw new AdminApiError(
      'Unexpected response format from admin API.',
      res.status,
      'non_json_response',
    );
  }

  return res.json() as Promise<T>;
}

export async function fetchAdminSession(): Promise<AdminSessionResponse> {
  return adminFetch<AdminSessionResponse>('/session');
}

export async function fetchAdminDashboard(
  range: MetricsTimeRange = '7d',
  from?: string,
  to?: string,
): Promise<AdminDashboardResponse> {
  const params = new URLSearchParams({ range });
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  return adminFetch<AdminDashboardResponse>(`/dashboard?${params.toString()}`);
}

export interface FetchAdminUsersParams {
  search?: string;
  role?: string;
  status?: string;
  certifiedOnly?: boolean;
  dateFrom?: string;
  dateTo?: string;
  cursor?: string;
  authStartPageToken?: string;
  page?: number;
  limit?: 10 | 25 | 50 | 100;
  sortBy?: 'createdAt' | 'lastActiveAt' | 'displayName';
  sortOrder?: 'asc' | 'desc';
}

export async function fetchAdminUsers(
  params: FetchAdminUsersParams = {},
): Promise<AdminUsersListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.role && params.role !== 'all') qs.set('role', params.role);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.certifiedOnly) qs.set('certifiedOnly', 'true');
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  if (params.cursor) qs.set('cursor', params.cursor);
  if (params.authStartPageToken) qs.set('authStartPageToken', params.authStartPageToken);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.sortOrder) qs.set('sortOrder', params.sortOrder);
  return adminFetch<AdminUsersListResponse>(`/users?${qs.toString()}`);
}

export async function fetchCertReconciliation(
  sampleLimit = 500,
): Promise<CertificationReconciliationReport> {
  const qs = new URLSearchParams({ sampleLimit: String(sampleLimit) });
  return adminFetch<CertificationReconciliationReport>(`/certificates/reconcile?${qs.toString()}`);
}

export async function fetchAdminUserDetail(uid: string): Promise<AdminUserDetailResponse> {
  return adminFetch<AdminUserDetailResponse>(`/users/${encodeURIComponent(uid)}`);
}

export async function fetchAdminActivity(params: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
} = {}): Promise<{
  events: AdminActivityEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  return adminFetch(`/activity?${qs.toString()}`);
}

export async function fetchAdminAuditLogs(params: {
  page?: number;
  limit?: number;
  action?: string;
  outcome?: string;
  targetType?: string;
  actorUid?: string;
  search?: string;
  from?: string;
  to?: string;
} = {}): Promise<{
  events: AdminAuditEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.action && params.action !== 'all') qs.set('action', params.action);
  if (params.outcome && params.outcome !== 'all') qs.set('outcome', params.outcome);
  if (params.targetType && params.targetType !== 'all') qs.set('targetType', params.targetType);
  if (params.actorUid?.trim()) qs.set('actorUid', params.actorUid.trim());
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  return adminFetch(`/audit?${qs.toString()}`);
}

export async function fetchAdminNotifications(): Promise<{
  notifications: AdminInAppNotification[];
  unreadCount: number;
}> {
  return adminFetch('/notifications');
}

export async function markAdminNotificationRead(notificationId: string): Promise<{ ok: boolean }> {
  return adminFetch(`/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'POST',
  });
}

export async function markAllAdminNotificationsRead(): Promise<{ ok: boolean; updatedCount: number }> {
  return adminFetch('/notifications/read-all', {
    method: 'POST',
  });
}

export async function fetchAdminSystemHealth(): Promise<AdminSystemHealthResponse> {
  return adminFetch<AdminSystemHealthResponse>('/system/health');
}

export async function fetchAdminPreferences(): Promise<{ preferences: AdminPreferences }> {
  return adminFetch('/preferences');
}

export async function updateAdminPreferences(
  updates: Partial<Pick<AdminPreferences, 'sidebarCollapsed' | 'defaultDateRange' | 'defaultPageSize' | 'compactTables'>>,
): Promise<{ ok: boolean; preferences: AdminPreferences }> {
  return adminFetch('/preferences', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export interface AdminSearchResponse {
  users: Array<{ uid: string; displayName: string; email: string; role: string }>;
  certificates: Array<{
    certificateId: string;
    verificationId: string;
    recipientName: string;
    uid: string;
    status: string;
  }>;
}

export async function searchAdminResources(query: string): Promise<AdminSearchResponse> {
  const qs = new URLSearchParams({ q: query });
  return adminFetch<AdminSearchResponse>(`/search?${qs.toString()}`);
}

// ============================================================
// PHASE 02 OPERATIONAL API METHODS
// ============================================================

// Phase 02 operational API methods

export interface AdminNavCounts {
  pendingCorrections: number;
  openSupportTickets: number;
  pendingRecoveryRequests: number;
}

export async function fetchAdminNavCounts(): Promise<AdminNavCounts> {
  return adminFetch<AdminNavCounts>('/nav-counts');
}

// User operations
export async function updateAdminUserProfile(
  uid: string,
  updates: Record<string, string | number | undefined>,
) {
  return adminFetch<{ ok: boolean }>(`/users/${encodeURIComponent(uid)}/profile`, {
    method: 'POST',
    body: JSON.stringify(updates),
  });
}

export async function setAdminUserStatus(uid: string, status: 'active' | 'suspended', reason?: string) {
  return adminFetch<{ ok: boolean }>(`/users/${encodeURIComponent(uid)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status, reason }),
  });
}

export async function setAdminUserFlag(uid: string, flagged: boolean, reason?: string) {
  return adminFetch<{ ok: boolean }>(`/users/${encodeURIComponent(uid)}/flag`, {
    method: 'POST',
    body: JSON.stringify({ flagged, reason }),
  });
}

export async function setAdminUserAiRestricted(uid: string, restricted: boolean) {
  return adminFetch<{ ok: boolean; aiRestricted: boolean }>(`/users/${encodeURIComponent(uid)}/ai-restrict`, {
    method: 'POST',
    body: JSON.stringify({ restricted }),
  });
}

export async function revokeAdminUserSessions(uid: string) {
  return adminFetch<{ ok: boolean; message: string }>(`/users/${encodeURIComponent(uid)}/revoke-sessions`, {
    method: 'POST',
  });
}

export async function fetchUserRestrictions(uid: string) {
  return adminFetch<{ restrictions: AccountRestriction[] }>(`/users/${encodeURIComponent(uid)}/restrictions`);
}

export async function createUserRestriction(
  uid: string,
  payload: {
    category: AccountRestrictionCategory;
    durationPreset: '1h' | '24h' | '3d' | '7d' | '30d' | 'custom' | 'manual';
    customExpiresAt?: string | null;
    internalReason: string;
    studentReason: string;
  },
) {
  return adminFetch<{ ok: boolean; restriction: AccountRestriction }>(
    `/users/${encodeURIComponent(uid)}/restrictions`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function revokeUserRestriction(uid: string, restrictionId: string, reason: string) {
  return adminFetch<{ ok: boolean; restriction: AccountRestriction }>(
    `/users/${encodeURIComponent(uid)}/restrictions/${encodeURIComponent(restrictionId)}/revoke`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export async function addAdminUserNote(uid: string, content: string) {
  return adminFetch<{ ok: boolean; note: AdminUserNote }>(`/users/${encodeURIComponent(uid)}/notes`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function updateAdminUserNote(uid: string, noteId: string, content: string) {
  return adminFetch<{ ok: boolean; note: AdminUserNote }>(
    `/users/${encodeURIComponent(uid)}/notes/${encodeURIComponent(noteId)}`,
    { method: 'PATCH', body: JSON.stringify({ content }) },
  );
}

export async function archiveAdminUserNote(uid: string, noteId: string) {
  return adminFetch<{ ok: boolean; note: AdminUserNote }>(
    `/users/${encodeURIComponent(uid)}/notes/${encodeURIComponent(noteId)}`,
    { method: 'DELETE' },
  );
}

// Account Recovery & Password Reset Assistance
export async function fetchRecoveryRequests(status?: string) {
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return adminFetch<{ requests: AccountRecoveryRequest[] }>(`/recovery-requests${qs}`);
}

export async function resolveRecoveryRequest(requestId: string) {
  return adminFetch<{ ok: boolean; request: AccountRecoveryRequest }>(
    `/recovery-requests/${encodeURIComponent(requestId)}/resolve`,
    { method: 'POST' },
  );
}

export async function dismissRecoveryRequest(requestId: string, note?: string) {
  return adminFetch<{ ok: boolean; request: AccountRecoveryRequest }>(
    `/recovery-requests/${encodeURIComponent(requestId)}/dismiss`,
    { method: 'POST', body: JSON.stringify({ note }) },
  );
}

export async function sendAdminPasswordReset(payload: {
  uid?: string;
  requestId?: string;
  reason: string;
}) {
  return adminFetch<{ ok: boolean; status: string; message: string }>('/recovery/send-reset', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Team Management
export async function fetchAdminTeam() {
  return adminFetch<{ members: AdminMembership[]; availableRoles: AdminRole[] }>('/team');
}

export async function createAdminTeamMember(payload: {
  uid: string;
  email: string;
  displayName?: string;
  role: AdminRole;
  status?: AdminMembershipStatus;
  notes?: string;
}) {
  return adminFetch<{ ok: boolean; member: AdminMembership }>('/team', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminTeamMember(
  uid: string,
  payload: { role?: AdminRole; status?: AdminMembershipStatus; displayName?: string; notes?: string },
) {
  return adminFetch<{ ok: boolean; member: AdminMembership }>(`/team/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function revokeAdminTeamMember(uid: string) {
  return adminFetch<{ ok: boolean; member: AdminMembership }>(`/team/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
  });
}

// Certificates & Corrections
export async function fetchAdminCertificates(params: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
} = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  return adminFetch<{
    certificates: AdminCertificateListItem[];
    total: number;
    page: number;
    totalPages: number;
    summary: { total: number; valid: number; revoked: number; superseded: number; pendingCorrections: number };
  }>(`/certificates?${qs.toString()}`);
}

export async function reconcileAdminCertificates() {
  return adminFetch<{
    ok: boolean;
    scannedCerts: number;
    scannedOwnerLocks: number;
    repairedUserIndexes: number;
    repairedVerifyLinks: number;
    repairedOwnerLocks: number;
    affectedUids: string[];
  }>('/certificates/reconcile', { method: 'POST' });
}

export async function fetchAdminCertificateDetail(certificateId: string) {
  return adminFetch<{
    certificate: AdminCertificateListItem;
    owner: { uid: string; displayName: string; email: string } | null;
    corrections: AdminCorrectionRequestItem[];
    relatedCertificates: AdminCertificateListItem[];
    auditTrail: AdminAuditEvent[];
  }>(`/certificates/${encodeURIComponent(certificateId)}`);
}

export async function downloadAdminCertificatePdf(certificateId: string): Promise<void> {
  const headers: Record<string, string> = {};
  const user = auth?.currentUser;
  if (user) {
    const token = await user.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api/admin/certificates/${encodeURIComponent(certificateId)}/pdf`, {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new AdminApiError('Unable to download official certificate PDF.', res.status, 'pdf_download_failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Learnbit-Certificate-${certificateId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function revokeAdminCertificate(certificateId: string, reason: string) {
  return adminFetch<{ ok: boolean; certificate: AdminCertificateListItem }>(
    `/certificates/${encodeURIComponent(certificateId)}/revoke`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export async function restoreAdminCertificate(certificateId: string, reason: string) {
  return adminFetch<{ ok: boolean; certificate: AdminCertificateListItem }>(
    `/certificates/${encodeURIComponent(certificateId)}/restore`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export async function fetchAdminCorrections(status?: string) {
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return adminFetch<{ requests: AdminCorrectionRequestItem[] }>(`/certificates/corrections${qs}`);
}

export async function approveAdminCorrection(requestId: string) {
  return adminFetch<{
    success: boolean;
    alreadyApproved?: boolean;
    newCertificateId: string;
    newVerificationId?: string;
    oldCertificateId: string;
  }>(`/certificates/corrections/${encodeURIComponent(requestId)}/approve`, { method: 'POST' });
}

export async function rejectAdminCorrection(requestId: string, reason: string) {
  return adminFetch<{ success: boolean }>(`/certificates/corrections/${encodeURIComponent(requestId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function requestAdminCorrectionInfo(requestId: string, message: string) {
  return adminFetch<{ ok: boolean; request: AdminCorrectionRequestItem }>(
    `/certificates/corrections/${encodeURIComponent(requestId)}/request-info`,
    { method: 'POST', body: JSON.stringify({ message }) },
  );
}

// Examinations
export async function fetchAdminExams(params: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
} = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  return adminFetch<{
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
  }>(`/exams?${qs.toString()}`);
}

export async function resolveAdminExamAttempt(attemptId: string) {
  return adminFetch<{ ok: boolean }>(`/exams/${encodeURIComponent(attemptId)}/resolve`, { method: 'POST' });
}

export async function resetAdminExamCooldown(uid: string, courseId: string, reason: string) {
  return adminFetch<{ success: boolean; resetCount: number }>('/exams/cooldown/reset', {
    method: 'POST',
    body: JSON.stringify({ uid, courseId, reason }),
  });
}

// Support Desk
export async function fetchAdminSupportTickets(params: {
  status?: string;
  category?: string;
  priority?: string;
  search?: string;
  page?: number;
  limit?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.priority && params.priority !== 'all') qs.set('priority', params.priority);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return adminFetch<{
    tickets: SupportTicket[];
    total: number;
    page: number;
    totalPages: number;
    summary: { open: number; inReview: number; resolved: number; total: number };
  }>(`/support/tickets?${qs.toString()}`);
}

export async function fetchAdminSupportTicketDetail(ticketId: string) {
  return adminFetch<{ ticket: SupportTicket }>(`/support/tickets/${encodeURIComponent(ticketId)}`);
}

export async function replyAdminSupportTicket(ticketId: string, message: string) {
  return adminFetch<{ ok: boolean; ticket: SupportTicket }>(
    `/support/tickets/${encodeURIComponent(ticketId)}/reply`,
    { method: 'POST', body: JSON.stringify({ message }) },
  );
}

export async function addAdminTicketInternalNote(ticketId: string, note: string) {
  return adminFetch<{ ok: boolean; ticket: SupportTicket }>(
    `/support/tickets/${encodeURIComponent(ticketId)}/note`,
    { method: 'POST', body: JSON.stringify({ note }) },
  );
}

export async function updateAdminTicketStatus(ticketId: string, status: SupportTicketStatus) {
  return adminFetch<{ ok: boolean; ticket: SupportTicket }>(
    `/support/tickets/${encodeURIComponent(ticketId)}/status`,
    { method: 'POST', body: JSON.stringify({ status }) },
  );
}

// Student Notifications & Global Announcements
export async function fetchAdminAnnouncements() {
  return adminFetch<{ notifications: PlatformNotification[] }>('/announcements');
}

export async function createAdminAnnouncement(payload: {
  targetAudience: 'ALL' | 'CERTIFIED' | 'ACTIVE' | 'USER';
  targetUid?: string;
  targetUids?: string[];
  type: PlatformNotification['type'];
  category?: PlatformNotification['category'];
  title: string;
  message: string;
  linkUrl?: string;
  linkText?: string;
  status?: 'draft' | 'published' | 'archived';
  displayMode?: 'inbox' | 'banner' | 'dialog';
  pinned?: boolean;
  publishAt?: string;
  expiresAt?: string;
}) {
  return adminFetch<{ ok: boolean; notification: PlatformNotification }>('/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminAnnouncement(
  notificationId: string,
  payload: Partial<PlatformNotification>,
) {
  return adminFetch<{ ok: boolean; notification: PlatformNotification }>(
    `/announcements/${encodeURIComponent(notificationId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function archiveAdminAnnouncement(notificationId: string) {
  return adminFetch<{ ok: boolean; notification: PlatformNotification }>(
    `/announcements/${encodeURIComponent(notificationId)}/archive`,
    { method: 'POST' },
  );
}

export async function deleteAdminAnnouncement(notificationId: string) {
  return adminFetch<{ ok: boolean }>(`/announcements/${encodeURIComponent(notificationId)}`, {
    method: 'DELETE',
  });
}

// Curriculum Content Overrides
export async function fetchAdminContentOverrides() {
  return adminFetch<{ overrides: LessonContentOverride[] }>('/content/overrides');
}

export async function saveAdminContentOverride(payload: {
  lessonId: string;
  moduleId: string;
  titleOverride?: string;
  summaryOverride?: string;
  additionalNotesOverride?: string;
  status?: 'draft' | 'published' | 'archived';
  hidden?: boolean;
}) {
  return adminFetch<{ ok: boolean; override: LessonContentOverride }>('/content/overrides', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function rollbackAdminContentOverride(lessonId: string, version: number) {
  return adminFetch<{ ok: boolean; override: LessonContentOverride }>(
    `/content/overrides/${encodeURIComponent(lessonId)}/rollback`,
    { method: 'POST', body: JSON.stringify({ version }) },
  );
}

export async function deleteAdminContentOverride(lessonId: string) {
  return adminFetch<{ ok: boolean }>(`/content/overrides/${encodeURIComponent(lessonId)}`, {
    method: 'DELETE',
  });
}

// Platform Settings & Version Restore
export async function fetchAdminPlatformSettings() {
  return adminFetch<PlatformSettings>('/settings');
}

export async function updateAdminPlatformSettings(payload: Partial<PlatformSettings>) {
  return adminFetch<{ ok: boolean; settings: PlatformSettings }>('/settings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function restoreAdminPlatformSettingsVersion(version: number) {
  return adminFetch<{ ok: boolean; settings: PlatformSettings }>('/platform/restore', {
    method: 'POST',
    body: JSON.stringify({ version }),
  });
}

// ============================================================
// PHASE 03: Analytics, AI Ops, Python Runtime, Security & Reports
// ============================================================

export type AdminAnalyticsPreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | '90d'
  | 'current_month'
  | 'previous_month'
  | 'custom';

export interface AdminAiOpsOverview {
  range: { preset: string; startDateIst: string; endDateIst: string; timezone: string };
  configuration: {
    aiEnabledEnv: boolean;
    hasApiKeyConfigured: boolean;
    configurationReady: boolean;
    connectivityVerified: boolean;
    model: string;
    maxInputLength: number;
    maxOutputTokens: number;
    dailyLimits: { chat: number; practice: number; interview: number };
    billingStatus: string;
  };
  controls: {
    allowAiTutor: boolean;
    allowPracticeGeneration: boolean;
    allowMockInterviews: boolean;
    maintenanceMode: boolean;
    restrictedUserCount: number;
  };
  todayRequests: number;
  totals: {
    totalRequests: number;
    successCount: number;
    failureCount: number;
    rateLimitedCount: number;
    avgLatencyMs: number | null;
    byFeature: Record<string, number>;
    byErrorCategory: Record<string, number>;
  };
  series: Array<{ dateIst: string; requests: number; success: number; failures: number; rateLimited: number }>;
  privacyNote: string;
  generatedAt: string;
}

export interface AdminPythonOverview {
  range: { preset: string; startDateIst: string; endDateIst: string; timezone: string };
  totals: {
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
    avgInitMs: number | null;
    avgExecMs: number | null;
    byBrowserFamily: Record<string, number>;
  };
  series: Array<{ dateIst: string; executions: number; studentErrors: number; platformErrors: number }>;
  recentEvents: Array<{
    eventId: string;
    timestamp: string;
    kind: string;
    classification: string;
    runtimeVersion: string;
    browserFamily: string;
    workspace: string;
    packageId?: string;
    errorCategory?: string;
    durationMs: number;
  }>;
  privacyNote: string;
  generatedAt: string;
}

export interface AdminAnalyticsResponse {
  range: { preset: string; startDateIst: string; endDateIst: string; timezone: string };
  dataCoverage: {
    source: string;
    timezone: string;
    retentionCohortsAvailable: boolean;
    retentionNote: string;
    generatedAt: string;
  };
  overview: {
    registeredAccounts: number;
    verifiedAccounts: number;
    verifiedPercent: number | null;
    newRegistrationsInRange: number;
    examAttempts: number;
    certificatesIssuedTotal: number;
    uniqueCertificateHolders: number;
    pendingCorrections: number;
    openSupportTickets: number;
    pendingRecoveryRequests: number;
  };
  growth: {
    series: Array<{ dateIst: string; registrations: number; exams: number; certificates: number }>;
    providerDistribution: Record<string, number>;
  };
  examinations: {
    uniqueCandidates: number;
    totalAttempts: number;
    passed: number;
    failed: number;
    interrupted: number;
    passRatePercent: number | null;
    averageScorePercent: number | null;
    scoreDistribution: Array<{ band: string; count: number }>;
  };
  certificates: {
    valid: number;
    reissued: number;
    superseded: number;
    revoked: number;
    uniqueAchievements: number;
    correctionTotal: number;
    correctionApproved: number;
    correctionRejected: number;
    correctionPending: number;
  };
  support: {
    totalTickets: number;
    open: number;
    inProgress: number;
    waiting: number;
    resolved: number;
    categories: Record<string, number>;
    avgSatisfaction: number | null;
    ratingCount: number;
  };
  ai: AdminAiOpsOverview;
  reliability: AdminPythonOverview;
}

export interface AdminSecurityOverview {
  summary: {
    adminLogins: number;
    accessDenials: number;
    roleChanges: number;
    suspensionsAndRestrictions: number;
    sessionRevocations: number;
    passwordResets: number;
    certRevocations: number;
    dataExports: number;
    openAlerts: number;
  };
  alerts: Array<{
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
  }>;
  events: Array<{
    logId: string;
    timestamp: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    outcome?: string;
  }>;
  generatedAt: string;
}

export interface AdminReportPreview {
  reportType: string;
  title: string;
  columns: Array<{ key: string; label: string }>;
  rows: Array<Record<string, unknown>>;
  range: { preset: string; startDateIst: string; endDateIst: string; timezone: string };
  truncated: boolean;
}

function buildRangeQuery(range: AdminAnalyticsPreset, startDate?: string, endDate?: string) {
  const qs = new URLSearchParams({ range });
  if (range === 'custom' && startDate && endDate) {
    qs.set('startDate', startDate);
    qs.set('endDate', endDate);
  }
  return qs.toString();
}

export async function fetchAdminAnalytics(range: AdminAnalyticsPreset = '30d', startDate?: string, endDate?: string) {
  return adminFetch<AdminAnalyticsResponse>(`/analytics?${buildRangeQuery(range, startDate, endDate)}`);
}

export async function fetchAdminAiOps(range: AdminAnalyticsPreset = '30d', startDate?: string, endDate?: string) {
  return adminFetch<AdminAiOpsOverview>(`/ai/overview?${buildRangeQuery(range, startDate, endDate)}`);
}

export async function fetchAdminPythonOverview(range: AdminAnalyticsPreset = '30d', startDate?: string, endDate?: string) {
  return adminFetch<AdminPythonOverview>(`/python/overview?${buildRangeQuery(range, startDate, endDate)}`);
}

export async function fetchAdminSecurityOverview() {
  return adminFetch<AdminSecurityOverview>('/security/overview');
}

export async function reviewAdminSecurityAlert(
  alertId: string,
  payload: { status: 'open' | 'reviewed' | 'resolved'; note?: string },
) {
  return adminFetch<{ ok: boolean }>(`/security/alerts/${encodeURIComponent(alertId)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminReportPreview(
  reportType: string,
  range: AdminAnalyticsPreset = '30d',
  startDate?: string,
  endDate?: string,
) {
  return adminFetch<AdminReportPreview>(
    `/reports/${encodeURIComponent(reportType)}?${buildRangeQuery(range, startDate, endDate)}`,
  );
}

export async function downloadAdminReportCsv(
  reportType: string,
  payload: { range: AdminAnalyticsPreset; startDate?: string; endDate?: string; columns?: string[] },
) {
  const headers: Record<string, string> = {
    Accept: 'text/csv',
    'Content-Type': 'application/json',
  };
  const user = auth?.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Allow server to return authoritative 401
    }
  }
  const response = await fetch(`/api/admin/reports/${encodeURIComponent(reportType)}/export`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  if (!response.ok) {
    const ct = response.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      throw new AdminApiError(
        body.error || `Export failed (${response.status}).`,
        response.status,
        body.code || 'export_failed',
      );
    }
    throw new AdminApiError(`Export failed (${response.status}).`, response.status, 'export_failed');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `learnbit-report-${reportType}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export interface AdminUserBillingSummary {
  uid: string;
  version: number;
  mode: 'open' | 'launch' | 'paid';
  price: number;
  access: 'open' | 'free' | 'waiting' | 'reserved' | 'grant' | 'paid' | 'checkout' | 'suspended';
  hasPaidReceipt: boolean;
  hasGrant: boolean;
  grantMeta: {
    grantedAt: number;
    grantedBy: string;
    reason: string;
    source: 'complimentary' | 'manual_payment' | 'razorpay_manual_link';
    paymentRef?: string;
    amount?: number;
  } | null;
  isSuspended: boolean;
  suspendedMeta: { at: number; by: string; reason: string } | null;
  hold: { uid: string; at: number; until: number; passed?: boolean; certificate?: string } | null;
  quotes: Array<{ ref: string; uid: string; amount: number; at: number; code: string; page: string }>;
  receipts: Array<{
    ref: string;
    id: string;
    amount: number;
    at: number;
    status: 'captured' | 'failed' | 'review';
    refunded: number;
    source?: 'webhook' | 'razorpay_lookup' | 'razorpay_manual_link' | 'manual_offline';
    note?: string;
  }>;
  connection: { webhook: boolean; lookup: boolean };
  eligibility: {
    eligible: boolean;
    reasonCode: string;
    statusMessage: string;
    cooldownUntil: string | null;
  } | null;
}

export interface InspectedRazorpayPayment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
  refunded: number;
  email: string;
  notes: Record<string, string>;
  alreadyLinkedUid: string | null;
  alreadyRecordedStatus: string | null;
}

export async function fetchAdminUserBilling(uid: string): Promise<AdminUserBillingSummary> {
  return adminFetch<AdminUserBillingSummary>(`/billing/user/${encodeURIComponent(uid)}`);
}


