import { manageBilling, manageBillingUser } from '../billingRouter';
import express, { type Request, type Response, type Router } from 'express';
import { requireAdminPermission, verifyAdminRequest, type PrincipalVerifier } from './adminAuth';
import { sendAuthFailureResponse } from '../authVerify';
import { defaultAdminStore, type AdminStore } from './adminStore';
import {
  ALL_GRANULAR_PERMISSIONS,
  hasPermission,
  type AccountRestrictionCategory,
  type AdminMembership,
  type AdminMembershipStatus,
  type AdminPermission,
  type AdminRole,
  type MetricsTimeRange,
} from './adminTypes';
import { defaultPasswordResetSender, type PasswordResetSender } from './recoveryService';
import { defaultCertStore, type CertificationStore } from '../certStore';
import { defaultQuotaStore, type QuotaStore } from '../quotaStore';
import {
  NetlifyBlobsBackend,
  hasExplicitNetlifyBlobsEnv,
  isStorageUnavailableError,
  resolveBlobStoreName,
} from '../blobAdapter';
import { cloudEnabled } from './cloudDirectory';
import {
  DualReadMigrationBackend,
  FirestoreBlobBackend,
  migrateLegacyToFirestore,
} from '../firestoreBlobBackend';
import { ML_FOUNDATIONS_COURSE_ID, resolvePublicSiteUrl } from '../exam/programs';
import { generateCertificatePdfBuffer } from '../exam/certificatePdf';
import {
  AdminPhase03Store,
  formatCsvReport,
  type AnalyticsRangePreset,
  type ReportType,
} from './adminPhase03Store';

type AdminAuthedRequest = Request & {
  adminPrincipal?: {
    uid: string;
    email?: string;
    displayName?: string;
    membership: AdminMembership;
  };
};

const VALID_TIME_RANGES: MetricsTimeRange[] = ['today', 'yesterday', '7d', '30d', '90d', 'custom'];
const ALLOWED_PREFERENCE_KEYS = new Set([
  'sidebarCollapsed',
  'defaultDateRange',
  'defaultPageSize',
  'compactTables',
]);
const FORBIDDEN_AUTH_KEYS = new Set([
  'role',
  'roles',
  'permissions',
  'status',
  'uid',
  'isAdmin',
  'isSuperAdmin',
  'assignedBy',
  'email',
  'emailVerified',
]);

function getActorMeta(req: Request): { uid: string; email: string; role: string; displayName: string } {
  const m = (req as AdminAuthedRequest).adminPrincipal?.membership;
  return {
    uid: m?.uid || 'UNKNOWN',
    email: m?.email || '',
    role: m?.role || 'UNKNOWN',
    displayName: m?.displayName || 'Administrator',
  };
}

function safeParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return String(value[0] || '').trim();
  return String(value || '').trim();
}

function sendAdminRouteError(
  res: Response,
  err: unknown,
  status: number,
  fallbackMessage: string,
  code: string,
) {
  if (isStorageUnavailableError(err)) {
    return res.status(503).json({
      error: err instanceof Error ? err.message : 'Persistent backend storage is currently unavailable.',
      code: 'storage_unavailable',
    });
  }
  return res.status(status).json({
    error: fallbackMessage,
    code,
  });
}

const REPORT_RESOURCE_READ_PERMISSION: Record<ReportType, AdminPermission> = {
  registered_users: 'users.read',
  account_verification: 'users.read',
  learning_progress: 'content.read',
  examination_performance: 'examinations.read',
  certificate_issuance: 'certificates.read',
  certificate_corrections: 'certificates.read',
  certificate_revocations: 'certificates.read',
  support_tickets: 'support.read',
  support_response: 'support.read',
  platform_usage: 'system.read',
  ai_usage: 'system.read',
  python_reliability: 'system.read',
  admin_audit: 'audit.read',
};

function getReportPreviewPermissions(reportType: ReportType): AdminPermission[] {
  return ['analytics.read', REPORT_RESOURCE_READ_PERMISSION[reportType]];
}

function getReportExportPermissions(reportType: ReportType): AdminPermission[] {
  const perms: AdminPermission[] = ['analytics.export', REPORT_RESOURCE_READ_PERMISSION[reportType]];
  if (reportType === 'registered_users' || reportType === 'account_verification') {
    perms.push('users.export');
  } else if (reportType === 'admin_audit') {
    perms.push('audit.export');
  }
  return perms;
}

function requireAllAdminPermissions(
  requiredPermissions: AdminPermission[],
  adminStore: AdminStore,
  principalVerifier?: PrincipalVerifier,
) {
  return async (req: Request, res: Response, next: express.NextFunction) => {
    try {
      const primary = requiredPermissions[0] || 'dashboard.read';
      const check = await verifyAdminRequest(req, primary, adminStore, principalVerifier);
      if (!check.isAuthorized || !check.membership) {
        if (check.principal.isAuthenticated && check.principal.uid && check.status === 403) {
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: check.principal.uid,
            actorEmail: check.principal.email || '',
            actorRole: check.membership?.role || 'NONE',
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: req.path.slice(0, 128),
            outcome: 'DENIED',
            metadata: { requiredPermission: String(primary), reason: check.code || 'forbidden' },
            dedupeKey: `denied:${check.principal.uid}:${req.path}:${check.code || 'forbidden'}`,
            ip: req.ip || (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim(),
          });
        }
        if (check.status === 401 || !check.principal.isAuthenticated) {
          return sendAuthFailureResponse(
            res,
            check.principal,
            check.error || 'Please sign in with administrator credentials.',
          );
        }
        return res.status(check.status || 403).json({
          error: check.error || 'Access denied.',
          code: check.code || 'forbidden',
          requiresAdmin: check.status !== 503,
        });
      }

      for (const perm of requiredPermissions) {
        if (!hasPermission(check.membership.role, check.membership.permissions, perm)) {
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: check.principal.uid || 'UNKNOWN',
            actorEmail: check.principal.email || '',
            actorRole: check.membership.role,
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: req.path.slice(0, 128),
            outcome: 'DENIED',
            metadata: { requiredPermission: String(perm), reason: 'insufficient_permissions' },
            dedupeKey: `denied:${check.principal.uid}:${req.path}:${String(perm)}`,
            ip: req.ip || (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim(),
          });
          return res.status(403).json({
            error: 'Insufficient permissions for this administrative resource.',
            code: 'insufficient_permissions',
            requiresAdmin: true,
          });
        }
      }

      (req as Request & { adminPrincipal: unknown }).adminPrincipal = check;
      next();
    } catch {
      return res.status(503).json({
        error: 'Unable to verify administrator authorization right now.',
        code: 'admin_auth_unavailable',
      });
    }
  };
}

export function createAdminRouter(
  adminStore: AdminStore = defaultAdminStore,
  certStore: CertificationStore = defaultCertStore,
  _quotaStore: QuotaStore = defaultQuotaStore,
  passwordResetSender: PasswordResetSender = defaultPasswordResetSender,
  phase03Store?: AdminPhase03Store,
  principalVerifier?: PrincipalVerifier,
): Router {
  const router = express.Router();
  const requirePerm = (perm: AdminPermission, store: AdminStore) =>
    requireAdminPermission(perm, store, principalVerifier);
  const p03 =
    phase03Store ||
    new AdminPhase03Store({
      backend: adminStore.getBackend(),
      adminStore,
      certStore,
    });

  router.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ------------------------------------------------------------------
  // SESSION VERIFICATION (/session and backward-compatible /me alias)
  // ------------------------------------------------------------------
  const billingHandler = (req: Request, res: Response) => {
    const actor = (req as AdminAuthedRequest).adminPrincipal;
    if (actor?.membership.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Super Admin access required.' });
    }
    return manageBilling(req, res, certStore, actor.membership.uid, adminStore, actor.membership.email);
  };
  router.get('/billing', requirePerm('system.manage', adminStore), billingHandler);
  router.post('/billing', requirePerm('system.manage', adminStore), billingHandler);
  router.get('/billing/user/:uid', requirePerm('system.manage', adminStore), async (req: Request, res: Response) => {
    const actor = (req as AdminAuthedRequest).adminPrincipal;
    if (actor?.membership.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Super Admin access required.' });
    }
    const uid = safeParam(req.params.uid);
    return manageBillingUser(req, res, certStore, uid);
  });

  async function handleSession(req: Request, res: Response) {
    const verified = await verifyAdminRequest(req, 'dashboard.read', adminStore, principalVerifier);
    if (!verified.isAuthorized || !verified.membership) {
      if (verified.status === 403) {
        void adminStore.logAuditEvent(
          {
            timestamp: new Date().toISOString(),
            actorUid: verified.principal.uid || 'ANONYMOUS',
            actorEmail: verified.principal.email || '',
            actorRole: verified.membership?.role || 'UNKNOWN',
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: req.originalUrl?.split('?')[0] || '/api/admin/session',
            outcome: 'DENIED',
            dedupeKey: `denied:${verified.principal.uid || 'anon'}:${verified.code || 'forbidden'}:session`,
            metadata: { code: verified.code || 'admin_forbidden' },
          },
          60_000,
        );
      }
      return res.status(verified.status || 401).json({
        error: verified.error || 'Admin authentication required.',
        code: verified.code || 'auth_required',
        authenticated: Boolean(verified.principal.isAuthenticated),
        isAdmin: false,
      });
    }

    const m = verified.membership;
    const isSuperAdmin = m.role === 'SUPER_ADMIN';
    const permissions = isSuperAdmin ? [...ALL_GRANULAR_PERMISSIONS] : m.permissions;

    void adminStore.logAuditEvent(
      {
        timestamp: new Date().toISOString(),
        actorUid: m.uid,
        actorEmail: m.email || verified.principal.email || '',
        actorRole: m.role,
        action: 'ADMIN_SESSION_VERIFIED',
        targetType: 'system',
        targetId: 'admin_session',
        outcome: 'SUCCESS',
        dedupeKey: `session:${m.uid}`,
        ip: req.ip || (req.headers['x-forwarded-for'] as string)?.split(',')[0],
        userAgent: req.headers['user-agent']?.slice(0, 150),
      },
      300_000,
    );

    const preferences = await adminStore.getAdminPreferences(m.uid);

    return res.json({
      authenticated: true,
      isAdmin: true,
      isSuperAdmin,
      uid: m.uid,
      email: m.email || verified.principal.email || '',
      displayName: m.displayName || verified.principal.displayName || 'Administrator',
      role: m.role,
      permissions,
      status: m.status,
      assignedAt: m.assignedAt,
      storagePersistenceMode: adminStore.getPersistenceMode(),
      preferences,
    });
  }

  router.get('/session', handleSession);
  router.get('/me', handleSession);

  // ------------------------------------------------------------------
  // DASHBOARD & METRICS (Zero fabrication)
  // ------------------------------------------------------------------
  router.get(
    '/dashboard',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const rawRange = String(req.query.range || '7d') as MetricsTimeRange;
        const range: MetricsTimeRange = VALID_TIME_RANGES.includes(rawRange) ? rawRange : '7d';
        const from = typeof req.query.from === 'string' ? req.query.from : undefined;
        const to = typeof req.query.to === 'string' ? req.query.to : undefined;

        const data = await adminStore.getDashboardData(range, from, to);
        return res.json(data);
      } catch (err) {
        console.error('[adminRouter] /dashboard error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to load dashboard telemetry.', 'dashboard_error');
      }
    },
  );

  router.get(
    '/metrics',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const rawRange = String(req.query.range || '7d') as MetricsTimeRange;
        const range: MetricsTimeRange = VALID_TIME_RANGES.includes(rawRange) ? rawRange : '7d';
        const from = typeof req.query.from === 'string' ? req.query.from : undefined;
        const to = typeof req.query.to === 'string' ? req.query.to : undefined;

        const metrics = await adminStore.getMetrics(range, from, to);
        return res.json(metrics);
      } catch (err) {
        console.error('[adminRouter] /metrics error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to aggregate platform metrics.', 'metrics_error');
      }
    },
  );

  // Live pending queue counts for collapsible sidebar badges
  router.get(
    '/nav-counts',
    requirePerm('dashboard.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const counts = await adminStore.getNavCounts();
        return res.json(counts);
      } catch (err) {
        if (isStorageUnavailableError(err)) {
          return sendAdminRouteError(res, err, 503, 'Persistent storage unavailable.', 'storage_unavailable');
        }
        return res.json({ pendingCorrections: 0, openSupportTickets: 0, pendingRecoveryRequests: 0 });
      }
    },
  );

  // ------------------------------------------------------------------
  // USERS DIRECTORY & READ-ONLY DETAIL WORKSPACE
  // ------------------------------------------------------------------
  router.get(
    '/users',
    requirePerm('users.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 128) : undefined;
        const role = typeof req.query.role === 'string' ? req.query.role : undefined;
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const certifiedOnly = req.query.certifiedOnly === 'true';
        const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined;
        const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined;
        const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
        const authStartPageToken =
          typeof req.query.authStartPageToken === 'string'
            ? req.query.authStartPageToken.slice(0, 512)
            : undefined;
        const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
        const rawLimit = req.query.limit ? parseInt(String(req.query.limit), 10) : 25;
        const allowedLimits = [10, 25, 50, 100];
        const limit = allowedLimits.includes(rawLimit)
          ? rawLimit
          : Math.max(1, Math.min(100, Number.isFinite(rawLimit) ? rawLimit : 25));

        const rawSortBy = String(req.query.sortBy || 'createdAt');
        const sortBy = (
          ['createdAt', 'lastActiveAt', 'displayName'].includes(rawSortBy) ? rawSortBy : 'createdAt'
        ) as 'createdAt' | 'lastActiveAt' | 'displayName';
        const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';

        const result = await adminStore.getUsers({
          includeAuth: canReadAuthDirectory(req),
          authStartPageToken,
          search,
          role,
          status,
          certifiedOnly,
          dateFrom,
          dateTo,
          cursor,
          page: Number.isFinite(page) ? page : 1,
          limit,
          sortBy,
          sortOrder,
        });

        return res.json(result);
      } catch (err) {
        console.error('[adminRouter] /users error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to load user directory.', 'users_load_failed');
      }
    },
  );

  router.get(
    '/users/:uid',
    requirePerm('users.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
          return res.status(400).json({ error: 'Invalid user ID format.', code: 'invalid_uid' });
        }

        const detail = await adminStore.getUserDetail(uid, canReadAuthDirectory(req));
        if (!detail) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }

        return res.json(detail);
      } catch (err) {
        console.error('[adminRouter] /users/:uid error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to load user details.', 'user_detail_error');
      }
    },
  );

  router.get(
    '/users/:uid/learning',
    requirePerm('users.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
          return res.status(400).json({ error: 'Invalid user ID format.', code: 'invalid_uid' });
        }
        const detail = await adminStore.getUserDetail(uid, canReadAuthDirectory(req));
        if (!detail) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }
        return res.json({ uid, learning: detail.learning, aiUsage: detail.aiUsage });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to load user learning progress.', 'user_learning_error');
      }
    },
  );

  router.get(
    '/users/:uid/examinations',
    requireAllAdminPermissions(['users.read', 'examinations.read'], adminStore, principalVerifier),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
          return res.status(400).json({ error: 'Invalid user ID format.', code: 'invalid_uid' });
        }
        const detail = await adminStore.getUserDetail(uid, canReadAuthDirectory(req));
        if (!detail) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }
        return res.json({ uid, exams: detail.exams });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to load user examinations.', 'user_exams_error');
      }
    },
  );

  router.get(
    '/users/:uid/certificates',
    requireAllAdminPermissions(['users.read', 'certificates.read'], adminStore, principalVerifier),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
          return res.status(400).json({ error: 'Invalid user ID format.', code: 'invalid_uid' });
        }
        const detail = await adminStore.getUserDetail(uid, canReadAuthDirectory(req));
        if (!detail) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }
        return res.json({ uid, certificates: detail.certificates });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to load user certificates.', 'user_certs_error');
      }
    },
  );

  // ------------------------------------------------------------------
  // PLATFORM ACTIVITY (Distinct from immutable security audit logs)
  // ------------------------------------------------------------------
  router.get(
    '/activity',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 25;
        const category = typeof req.query.category === 'string' ? req.query.category : undefined;
        const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 128) : undefined;

        const result = await adminStore.getActivityEvents({
          page: Number.isFinite(page) ? page : 1,
          limit: Number.isFinite(limit) ? limit : 25,
          category,
          search,
        });
        return res.json(result);
      } catch (err) {
        console.error('[adminRouter] /activity error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to load platform activity.', 'activity_load_failed');
      }
    },
  );

  // ------------------------------------------------------------------
  // IMMUTABLE SECURITY AUDIT LOGS (Server-generated only — NO POST /audit)
  // ------------------------------------------------------------------
  router.get(
    '/audit',
    requirePerm('audit.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 25;
        const action = typeof req.query.action === 'string' ? req.query.action : undefined;
        const actorUid = typeof req.query.actorUid === 'string' ? req.query.actorUid : undefined;
        const targetType = typeof req.query.targetType === 'string' ? req.query.targetType : undefined;
        const outcome = typeof req.query.outcome === 'string' ? req.query.outcome : undefined;
        const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 128) : undefined;
        const from = typeof req.query.from === 'string' ? req.query.from : undefined;
        const to = typeof req.query.to === 'string' ? req.query.to : undefined;

        const result = await adminStore.getAuditLogs({
          page: Number.isFinite(page) ? page : 1,
          limit: Number.isFinite(limit) ? limit : 25,
          action,
          actorUid,
          targetType,
          outcome,
          search,
          from,
          to,
        });

        return res.json(result);
      } catch (err) {
        console.error('[adminRouter] /audit error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to load audit logs.', 'audit_load_failed');
      }
    },
  );

  // ------------------------------------------------------------------
  // ADMIN-SCOPED IN-APP NOTIFICATIONS (Real unread counts & receipts)
  // ------------------------------------------------------------------
  router.get(
    '/notifications',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const actor = getActorMeta(req);
        const result = await adminStore.getAdminNotifications(actor.uid);
        return res.json(result);
      } catch (err) {
        console.error('[adminRouter] /notifications error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to load admin notifications.', 'admin_notif_load_failed');
      }
    },
  );

  router.post(
    '/notifications/read-all',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const actor = getActorMeta(req);
        const updatedCount = await adminStore.markAllAdminNotificationsRead(actor.uid);
        return res.json({ ok: true, updatedCount });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to mark notifications as read.', 'admin_notif_update_failed');
      }
    },
  );

  router.post(
    '/notifications/:notificationId/read',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const actor = getActorMeta(req);
        const notificationId = safeParam(req.params.notificationId);
        if (!notificationId || notificationId.length > 128) {
          return res.status(400).json({ error: 'Invalid notification ID.', code: 'invalid_id' });
        }
        await adminStore.markAdminNotificationRead(actor.uid, notificationId);
        return res.json({ ok: true });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to mark notification as read.', 'admin_notif_update_failed');
      }
    },
  );

  // ------------------------------------------------------------------
  // ISOLATED ADMIN UI PREFERENCES (Strictly rejects privilege fields)
  // ------------------------------------------------------------------
  router.get(
    '/preferences',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const actor = getActorMeta(req);
        const preferences = await adminStore.getAdminPreferences(actor.uid);
        return res.json({ preferences });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to load admin preferences.', 'preferences_load_failed');
      }
    },
  );

  router.patch(
    '/preferences',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const body = req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return res.status(400).json({ error: 'Invalid preferences payload.', code: 'invalid_input' });
        }

        const keys = Object.keys(body);
        const forbidden = keys.filter((k) => FORBIDDEN_AUTH_KEYS.has(k));
        if (forbidden.length > 0) {
          const actor = getActorMeta(req);
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: actor.uid,
            actorEmail: actor.email,
            actorRole: actor.role,
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: 'admin_preferences',
            outcome: 'DENIED',
            metadata: { reason: 'forbidden_auth_fields_in_preferences', fields: forbidden.join(', ') },
          });
          return res.status(422).json({
            error: 'Authorization and identity fields cannot be modified via preferences.',
            code: 'forbidden_fields',
          });
        }

        const unknown = keys.filter((k) => !ALLOWED_PREFERENCE_KEYS.has(k));
        if (unknown.length > 0) {
          return res.status(422).json({
            error: 'One or more preference fields are not permitted.',
            code: 'unknown_fields',
          });
        }

        const actor = getActorMeta(req);
        const updates: Record<string, unknown> = {};
        if ('sidebarCollapsed' in body) {
          if (typeof body.sidebarCollapsed !== 'boolean') {
            return res.status(422).json({ error: 'sidebarCollapsed must be a boolean.', code: 'invalid_field' });
          }
          updates.sidebarCollapsed = body.sidebarCollapsed;
        }
        if ('compactTables' in body) {
          if (typeof body.compactTables !== 'boolean') {
            return res.status(422).json({ error: 'compactTables must be a boolean.', code: 'invalid_field' });
          }
          updates.compactTables = body.compactTables;
        }
        if ('defaultDateRange' in body) {
          if (!['today', 'yesterday', '7d', '30d', '90d'].includes(String(body.defaultDateRange))) {
            return res.status(422).json({ error: 'Invalid defaultDateRange value.', code: 'invalid_field' });
          }
          updates.defaultDateRange = body.defaultDateRange;
        }
        if ('defaultPageSize' in body) {
          if (![10, 25, 50, 100].includes(Number(body.defaultPageSize))) {
            return res.status(422).json({ error: 'defaultPageSize must be 10, 25, 50, or 100.', code: 'invalid_field' });
          }
          updates.defaultPageSize = Number(body.defaultPageSize);
        }

        const preferences = await adminStore.updateAdminPreferences(actor.uid, updates);
        return res.json({ ok: true, preferences });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to update admin preferences.', 'preferences_update_failed');
      }
    },
  );

  // ------------------------------------------------------------------
  // PERMISSION-AWARE GLOBAL SEARCH (Command Palette)
  // ------------------------------------------------------------------
  router.get(
    '/search',
    requirePerm('dashboard.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
        const membership = (req as AdminAuthedRequest).adminPrincipal?.membership;
        const canReadUsers = Boolean(
          membership && hasPermission(membership.role, membership.permissions, 'users.read'),
        );
        const canReadCerts = Boolean(
          membership && hasPermission(membership.role, membership.permissions, 'certificates.read'),
        );

        const results = await adminStore.searchAdminResources(q, {
          canReadUsers,
          canReadCerts,
          limit: 6,
        });
        return res.json(results);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to complete search.', 'search_failed');
      }
    },
  );

  // ------------------------------------------------------------------
  // SYSTEM HEALTH READINESS (No secrets, honest states)
  // ------------------------------------------------------------------
  router.get(
    '/system/health',
    requirePerm('system.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const health = await adminStore.getSystemHealth();
        return res.json(health);
      } catch (err) {
        console.error('[adminRouter] /system/health error:', err instanceof Error ? err.message : err);
        return sendAdminRouteError(res, err, 500, 'Unable to check system readiness.', 'health_check_failed');
      }
    },
  );

  router.get(
    '/system/storage-status',
    requirePerm('system.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const adminBackend = adminStore.getBackend();
        const certBackend = certStore.getBackend();
        return res.json({
          adminMode: adminBackend.mode,
          adminStoreName: adminBackend.storeName,
          certMode: certBackend.mode,
          certStoreName: certBackend.storeName,
          dualReadBridgeActive:
            adminBackend instanceof DualReadMigrationBackend ||
            certBackend instanceof DualReadMigrationBackend,
          firestoreConfigured: cloudEnabled(),
          netlifyBlobsConfigured: hasExplicitNetlifyBlobsEnv(),
          legacyStoreName: process.env.LEARNBIT_LEGACY_BLOBS_STORE?.trim() || resolveBlobStoreName(),
        });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to inspect storage status.', 'storage_status_failed');
      }
    },
  );

  router.post(
    '/system/migrate-storage',
    requirePerm('system.manage', adminStore),
    async (req: Request, res: Response) => {
      const actor = (req as AdminAuthedRequest).adminPrincipal;
      if (actor?.membership.role !== 'SUPER_ADMIN') {
        return res.status(403).json({
          error: 'Super Admin access is required to run storage migration.',
          code: 'forbidden',
        });
      }
      try {
        const dryRun = req.body?.dryRun !== false;
        const prefix = typeof req.body?.prefix === 'string' ? req.body.prefix.trim().slice(0, 64) : undefined;
        const limit =
          typeof req.body?.limit === 'number' && Number.isFinite(req.body.limit)
            ? Math.max(1, Math.min(2000, Math.floor(req.body.limit)))
            : 500;
        if (!cloudEnabled()) {
          return res.status(400).json({
            error: 'Configure FIREBASE_SERVICE_ACCOUNT_JSON before migrating records to Firestore.',
            code: 'firestore_not_configured',
          });
        }
        if (!hasExplicitNetlifyBlobsEnv()) {
          return res.status(400).json({
            error: 'Legacy Netlify Blobs environment credentials are not available in this runtime.',
            code: 'blobs_not_configured',
          });
        }
        const adminBackend = adminStore.getBackend();
        const primary =
          adminBackend instanceof DualReadMigrationBackend
            ? adminBackend.primary
            : adminBackend instanceof FirestoreBlobBackend
              ? adminBackend
              : new FirestoreBlobBackend();
        const legacy = new NetlifyBlobsBackend({
          storeName: process.env.LEARNBIT_LEGACY_BLOBS_STORE?.trim() || resolveBlobStoreName(),
        });
        const report = await migrateLegacyToFirestore(primary, legacy, { dryRun, prefix, limit });
        if (!dryRun) {
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: actor.membership.uid,
            actorEmail: actor.email || '',
            actorRole: actor.membership.role,
            action: 'STORAGE_MIGRATION_EXECUTED',
            targetType: 'system',
            targetId: primary.storeName,
            outcome: report.failed === 0 ? 'SUCCESS' : 'ERROR',
            metadata: {
              scanned: report.scanned,
              migrated: report.migrated,
              skippedExisting: report.skippedExisting,
              failed: report.failed,
              prefix: report.prefix,
            },
          });
        }
        return res.json(report);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Storage migration failed.', 'migration_failed');
      }
    },
  );

  // ------------------------------------------------------------------
  // PLATFORM SETTINGS (Protected by granular permissions)
  // ------------------------------------------------------------------
  router.get(
    '/settings',
    requirePerm('system.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const settings = await adminStore.getPlatformSettings();
        return res.json(settings);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Unable to load platform settings.', 'settings_load_failed');
      }
    },
  );

  router.post(
    '/settings',
    requirePerm('system.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const actor = getActorMeta(req);
        const updated = await adminStore.updatePlatformSettings(req.body || {}, actor.uid);
        void adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'SETTINGS_UPDATED',
          targetType: 'settings',
          targetId: 'platform_settings',
          outcome: 'SUCCESS',
        });
        return res.json({ ok: true, settings: updated });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to update settings.',
          'settings_update_failed',
        );
      }
    },
  );

  router.post(
    '/platform/restore',
    requirePerm('system.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const version = Number(req.body?.version);
        if (!Number.isFinite(version) || version < 1) {
          return res.status(400).json({ error: 'Valid version number is required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const restored = await adminStore.restorePlatformSettingsVersion(version, actor.uid);
        void adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'SETTINGS_UPDATED',
          targetType: 'settings',
          targetId: 'platform_settings',
          outcome: 'SUCCESS',
          metadata: { restoredFromVersion: version },
        });
        return res.json({ ok: true, settings: restored });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to restore platform version.',
          'settings_restore_failed',
        );
      }
    },
  );

  // ------------------------------------------------------------------
  // PHASE 02 BACKEND ROUTES (Preserved, hardened with granular RBAC)
  // ------------------------------------------------------------------
  router.post(
    '/users/:uid/status',
    requirePerm('users.manage_access', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const { status, reason } = req.body || {};
        if (status !== 'active' && status !== 'suspended') {
          return res.status(400).json({
            error: 'Valid status ("active" or "suspended") is required.',
            code: 'invalid_input',
          });
        }
        const actor = getActorMeta(req);
        const updated = await adminStore.setUserStatus(uid, status, reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        if (!updated) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }
        return res.json({ ok: true, user: updated });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to update user status.',
          'status_update_error',
        );
      }
    },
  );

  router.post(
    '/users/:uid/flag',
    requirePerm('users.manage_access', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const { flagged, reason } = req.body || {};
        const actor = getActorMeta(req);
        const updated = await adminStore.flagUser(uid, Boolean(flagged), reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        if (!updated) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }
        return res.json({ ok: true, user: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to flag user.', 'flag_error');
      }
    },
  );

  router.get(
    '/users/:uid/restrictions',
    requirePerm('users.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const restrictions = await adminStore.getAccountRestrictions(uid);
        return res.json({ restrictions });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load restrictions.', 'restrictions_error');
      }
    },
  );

  router.post(
    '/users/:uid/restrictions',
    requirePerm('users.manage_access', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const { category, durationPreset, customExpiresAt, internalReason, studentReason } = req.body || {};
        const validCategories: AccountRestrictionCategory[] = [
          'temporary_restriction',
          'suspension',
          'exam_restriction',
          'certificate_restriction',
          'ai_restriction',
          'python_restriction',
          'review_flag',
        ];
        if (!validCategories.includes(category)) {
          return res.status(400).json({ error: 'Invalid restriction category.', code: 'invalid_input' });
        }
        const validPresets = ['1h', '24h', '3d', '7d', '30d', 'custom', 'manual'];
        const preset = validPresets.includes(durationPreset) ? durationPreset : 'manual';
        const actor = getActorMeta(req);
        const restriction = await adminStore.addAccountRestriction({
          uid,
          category,
          durationPreset: preset,
          customExpiresAt: typeof customExpiresAt === 'string' ? customExpiresAt : null,
          internalReason: String(internalReason || ''),
          studentReason: String(studentReason || ''),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role as AdminRole,
        });
        return res.status(201).json({ ok: true, restriction });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to apply restriction.',
          'restriction_create_error',
        );
      }
    },
  );

  router.post(
    '/users/:uid/restrictions/:restrictionId/revoke',
    requirePerm('users.manage_access', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const restrictionId = safeParam(req.params.restrictionId);
        const reason = String(req.body?.reason || '').trim();
        const actor = getActorMeta(req);
        const restriction = await adminStore.revokeAccountRestriction(uid, restrictionId, reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, restriction });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to lift restriction.',
          'restriction_revoke_error',
        );
      }
    },
  );

  router.post(
    '/users/:uid/notes',
    requirePerm('users.update_profile', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const { content } = req.body || {};
        if (!content || typeof content !== 'string' || content.trim().length < 2) {
          return res.status(400).json({ error: 'Note content is required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const note = await adminStore.addUserNote(uid, content.trim(), actor.uid, actor.displayName);
        return res.status(201).json({ ok: true, note });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to add note.', 'note_error');
      }
    },
  );

  router.patch(
    '/users/:uid/notes/:noteId',
    requirePerm('users.update_profile', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const noteId = safeParam(req.params.noteId);
        const content = String(req.body?.content || '').trim();
        if (content.length < 2) {
          return res.status(400).json({ error: 'Note content is required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const note = await adminStore.updateUserNote(
          uid,
          noteId,
          content,
          actor.uid,
          actor.role === 'SUPER_ADMIN',
        );
        return res.json({ ok: true, note });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update note.';
        return sendAdminRouteError(
          res,
          err,
          msg.includes('Only the note author') ? 403 : 400,
          msg,
          'note_update_error',
        );
      }
    },
  );

  router.delete(
    '/users/:uid/notes/:noteId',
    requirePerm('users.update_profile', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const noteId = safeParam(req.params.noteId);
        const actor = getActorMeta(req);
        const note = await adminStore.archiveUserNote(uid, noteId, actor.uid);
        return res.json({ ok: true, note });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to archive note.',
          'note_archive_error',
        );
      }
    },
  );

  router.post(
    '/users/:uid/profile',
    requirePerm('users.update_profile', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const actor = getActorMeta(req);
        const updated = await adminStore.updateUserProfile(uid, req.body || {}, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        if (!updated) {
          return res.status(404).json({ error: 'User record not found.', code: 'user_not_found' });
        }
        return res.json({ ok: true, user: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to update profile.', 'profile_error');
      }
    },
  );

  router.post(
    '/users/:uid/ai-restrict',
    requirePerm('users.manage_access', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const restricted = Boolean(req.body?.restricted);
        const actor = getActorMeta(req);
        const result = await adminStore.setUserAiRestricted(uid, restricted, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, aiRestricted: result });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to update AI restriction.', 'ai_restrict_error');
      }
    },
  );

  router.post(
    '/users/:uid/revoke-sessions',
    requirePerm('users.manage_sessions', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const actor = getActorMeta(req);
        await adminStore.revokeUserSessions(uid, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, message: 'Sessions revoked successfully.' });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to revoke sessions.', 'revoke_sessions_error');
      }
    },
  );

  // Certificates & Corrections
  router.get(
    '/certificates',
    requirePerm('certificates.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const result = await adminStore.getAllCertificates({ page, limit, status, search });
        return res.json(result);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load certificates.', 'certs_load_error');
      }
    },
  );

  router.post(
    '/certificates/reconcile',
    requirePerm('system.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const actor = getActorMeta(req);
        if (actor.role !== 'SUPER_ADMIN') {
          return res.status(403).json({
            error: 'Only Super Admin can run historical certificate reconciliation.',
            code: 'forbidden',
          });
        }
        const report = await certStore.reconcileAllHistoricalCertificates();
        await adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email || '',
          actorRole: actor.role as AdminRole,
          action: 'CERTIFICATES_RECONCILED',
          targetType: 'certificate',
          targetId: 'all',
          outcome: 'SUCCESS',
          metadata: {
            scannedCerts: report.scannedCerts,
            scannedOwnerLocks: report.scannedOwnerLocks,
            repairedUserIndexes: report.repairedUserIndexes,
            repairedVerifyLinks: report.repairedVerifyLinks,
            repairedOwnerLocks: report.repairedOwnerLocks,
            affectedUsers: report.affectedUids.length,
          },
        });
        // Trigger real-time refresh for admin & affected students
        if (report.affectedUids.length > 0) {
          await adminStore.signalStaff('certificate').catch(() => undefined);
          try {
            const { signalChange } = await import('./cloudDirectory');
            await signalChange(report.affectedUids, 'certificate', false);
          } catch {
            // Non-blocking live signal
          }
        }
        return res.json({ ok: true, ...report });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          500,
          err instanceof Error ? err.message : 'Certificate reconciliation failed.',
          'certs_reconcile_error',
        );
      }
    },
  );

  router.get(
    '/certificates/corrections',
    requirePerm('certificates.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const list = await adminStore.getCorrectionRequests({ status });
        return res.json({ requests: list });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load correction requests.', 'corrections_load_error');
      }
    },
  );

  router.post(
    '/certificates/corrections/:requestId/approve',
    requirePerm('certificates.correct', adminStore),
    async (req: Request, res: Response) => {
      try {
        const requestId = safeParam(req.params.requestId);
        const actor = getActorMeta(req);
        const result = await adminStore.approveCorrectionRequest(requestId, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json(result);
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to approve correction.',
          'correction_approve_error',
        );
      }
    },
  );

  router.post(
    '/certificates/corrections/:requestId/request-info',
    requirePerm('certificates.correct', adminStore),
    async (req: Request, res: Response) => {
      try {
        const requestId = safeParam(req.params.requestId);
        const message = String(req.body?.message || '').trim();
        const actor = getActorMeta(req);
        const request = await adminStore.requestCorrectionInfo(requestId, message, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, request });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to request information.',
          'correction_info_error',
        );
      }
    },
  );

  router.post(
    '/certificates/corrections/:requestId/reject',
    requirePerm('certificates.correct', adminStore),
    async (req: Request, res: Response) => {
      try {
        const requestId = safeParam(req.params.requestId);
        const reason = String(req.body?.reason || '').trim();
        const actor = getActorMeta(req);
        const result = await adminStore.rejectCorrectionRequest(requestId, reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json(result);
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          400,
          err instanceof Error ? err.message : 'Failed to reject correction.',
          'correction_reject_error',
        );
      }
    },
  );

  router.get(
    '/certificates/reconcile',
    requirePerm('certificates.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const rawLimit = req.query.sampleLimit ? parseInt(String(req.query.sampleLimit), 10) : 500;
        const report = await certStore.reconcileCertificationRecords({
          dryRun: true,
          sampleLimit: Number.isFinite(rawLimit) ? rawLimit : 500,
        });
        return res.json(report);
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          500,
          'Failed to run read-only certification reconciliation check.',
          'cert_reconcile_error',
        );
      }
    },
  );

  router.get(
    '/certificates/:certificateId',
    requirePerm('certificates.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const certificateId = safeParam(req.params.certificateId);
        const detail = await adminStore.getCertificateDetailAdmin(certificateId);
        if (!detail) {
          return res.status(404).json({ error: 'Certificate not found.', code: 'cert_not_found' });
        }
        return res.json(detail);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load certificate detail.', 'cert_detail_error');
      }
    },
  );

  router.get(
    '/certificates/:certificateId/pdf',
    requirePerm('certificates.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const certificateId = safeParam(req.params.certificateId).toUpperCase();
        const cert = await certStore.getCertificateByIdAny(certificateId);
        if (!cert || cert.isSample) {
          return res.status(404).json({ error: 'Certificate not found.', code: 'cert_not_found' });
        }
        const { buffer, filename } = await generateCertificatePdfBuffer({
          certificateId: cert.certificateId,
          verificationId: cert.verificationId,
          recipientName: cert.recipientName,
          courseTitle: cert.courseTitle,
          issuedAt: cert.originalIssuedAt || cert.issuedAt,
          scorePercent: cert.scorePercent,
          showScoreOnPdf: cert.showScorePublicly,
          issuerName: cert.issuerName,
          issuerTitle: cert.issuerTitle,
          disclaimer: cert.disclaimer,
          templateVersion: cert.templateVersion,
          isSample: false,
          verificationBaseUrl: resolvePublicSiteUrl(),
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(buffer);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to generate certificate PDF.', 'pdf_error');
      }
    },
  );

  router.post(
    '/certificates/:certificateId/revoke',
    requirePerm('certificates.revoke', adminStore),
    async (req: Request, res: Response) => {
      try {
        const certificateId = safeParam(req.params.certificateId);
        const reason = String(req.body?.reason || '').trim();
        const actor = getActorMeta(req);
        const updated = await adminStore.revokeCertificateAdmin(certificateId, reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, certificate: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to revoke certificate.', 'revoke_error');
      }
    },
  );

  router.post(
    '/certificates/:certificateId/restore',
    requirePerm('certificates.reissue', adminStore),
    async (req: Request, res: Response) => {
      try {
        const certificateId = safeParam(req.params.certificateId);
        const reason = String(req.body?.reason || '').trim();
        const actor = getActorMeta(req);
        const updated = await adminStore.restoreCertificateAdmin(certificateId, reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, certificate: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to restore certificate.', 'restore_error');
      }
    },
  );

  // Examinations
  router.get(
    '/exams',
    requirePerm('examinations.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const result = await adminStore.getAllExamAttempts({ page, limit, status, search });
        return res.json(result);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load exam attempts.', 'exams_load_error');
      }
    },
  );

  router.post(
    '/exams/:attemptId/resolve',
    requirePerm('examinations.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const attemptId = safeParam(req.params.attemptId);
        const actor = getActorMeta(req);
        const result = await adminStore.resolveInterruptedAttempt(attemptId, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json({ ok: true, ...result });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to resolve exam attempt.', 'exam_resolve_error');
      }
    },
  );

  router.post(
    '/exams/cooldown/reset',
    requirePerm('examinations.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = String(req.body?.uid || '').trim();
        const courseId = String(req.body?.courseId || ML_FOUNDATIONS_COURSE_ID).trim();
        const reason = String(req.body?.reason || '').trim();
        const actor = getActorMeta(req);
        if (!uid) {
          return res.status(400).json({ error: 'UID is required.', code: 'invalid_input' });
        }
        const result = await adminStore.resetExamCooldown(uid, courseId, reason, actor.uid, {
          email: actor.email,
          role: actor.role,
        });
        return res.json(result);
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to reset cooldown.', 'cooldown_reset_error');
      }
    },
  );

  // Support & Recovery
  router.get(
    '/support/tickets',
    requirePerm('support.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const category = typeof req.query.category === 'string' ? req.query.category : undefined;
        const priority = typeof req.query.priority === 'string' ? req.query.priority : undefined;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;
        const result = await adminStore.getSupportTickets({ status, category, priority, search, page, limit });
        return res.json(result);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load support tickets.', 'tickets_load_error');
      }
    },
  );

  router.get(
    '/support/tickets/:ticketId',
    requirePerm('support.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const ticketId = safeParam(req.params.ticketId);
        const ticket = await adminStore.getSupportTicketById(ticketId);
        if (!ticket) {
          return res.status(404).json({ error: 'Support ticket not found.', code: 'ticket_not_found' });
        }
        return res.json({ ticket });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load ticket.', 'ticket_error');
      }
    },
  );

  router.post(
    '/support/tickets/:ticketId/reply',
    requirePerm('support.reply', adminStore),
    async (req: Request, res: Response) => {
      try {
        const ticketId = safeParam(req.params.ticketId);
        const message = String(req.body?.message || '').trim();
        if (!message) {
          return res.status(400).json({ error: 'Message content is required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const updated = await adminStore.addTicketMessage(ticketId, {
          senderUid: actor.uid,
          senderRole: 'admin',
          senderName: actor.displayName,
          message,
        });
        return res.json({ ok: true, ticket: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to send reply.', 'ticket_reply_error');
      }
    },
  );

  router.post(
    '/support/tickets/:ticketId/note',
    requirePerm('support.reply', adminStore),
    async (req: Request, res: Response) => {
      try {
        const ticketId = safeParam(req.params.ticketId);
        const note = String(req.body?.note || '').trim();
        if (!note) {
          return res.status(400).json({ error: 'Note content is required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const updated = await adminStore.addTicketInternalNote(ticketId, {
          authorUid: actor.uid,
          authorName: actor.displayName,
          note,
        });
        return res.json({ ok: true, ticket: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to add internal note.', 'ticket_note_error');
      }
    },
  );

  router.post(
    '/support/tickets/:ticketId/status',
    requirePerm('support.resolve', adminStore),
    async (req: Request, res: Response) => {
      try {
        const ticketId = safeParam(req.params.ticketId);
        const status = req.body?.status;
        const actor = getActorMeta(req);
        const updated = await adminStore.updateTicketStatus(ticketId, status, actor.uid);
        return res.json({ ok: true, ticket: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to update ticket status.', 'ticket_status_error');
      }
    },
  );

  router.get(
    '/recovery-requests',
    requirePerm('support.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const requests = await adminStore.getAccountRecoveryRequests(status);
        return res.json({ requests });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load recovery requests.', 'recovery_load_error');
      }
    },
  );

  router.post(
    '/recovery-requests/:requestId/resolve',
    requirePerm('support.resolve', adminStore),
    async (req: Request, res: Response) => {
      try {
        const requestId = safeParam(req.params.requestId);
        const actor = getActorMeta(req);
        const resolved = await adminStore.resolveAccountRecoveryRequest(requestId, actor.uid, false);
        return res.json({ ok: true, request: resolved });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to resolve recovery request.', 'recovery_resolve_error');
      }
    },
  );

  router.post(
    '/recovery-requests/:requestId/dismiss',
    requirePerm('support.resolve', adminStore),
    async (req: Request, res: Response) => {
      try {
        const requestId = safeParam(req.params.requestId);
        const note = String(req.body?.note || '').trim().slice(0, 300);
        const list = await adminStore.getAccountRecoveryRequests();
        const target = list.find((r) => r.requestId === requestId);
        if (!target) {
          return res.status(404).json({ error: 'Recovery request not found.', code: 'not_found' });
        }
        const actor = getActorMeta(req);
        const updated = await adminStore.resolveAccountRecoveryRequest(requestId, actor.uid, false, {
          status: 'dismissed',
          resolutionNote: note || 'Dismissed by support team',
        });
        return res.json({ ok: true, request: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to dismiss request.', 'recovery_dismiss_error');
      }
    },
  );

  // Server-only password reset dispatch (NEVER exposes reset link or oobCode)
  router.post(
    '/recovery/send-reset',
    requirePerm('users.manage_access', adminStore),
    async (req: Request, res: Response) => {
      try {
        const { uid, requestId, reason } = req.body || {};
        const cleanReason = String(reason || '').trim();
        if (cleanReason.length < 5) {
          return res.status(400).json({
            error: 'A brief administrative reason (min 5 characters) is required.',
            code: 'invalid_input',
          });
        }

        // Resolve target email strictly from trusted server records (never arbitrary request body email)
        let targetEmail = '';
        let linkedRequestId: string | undefined;
        if (typeof requestId === 'string' && requestId.trim()) {
          const requests = await adminStore.getAccountRecoveryRequests();
          const rec = requests.find((r) => r.requestId === requestId.trim());
          if (!rec) {
            return res.status(404).json({ error: 'Recovery request not found.', code: 'not_found' });
          }
          targetEmail = rec.email;
          linkedRequestId = rec.requestId;
        } else if (typeof uid === 'string' && uid.trim()) {
          const detail = await adminStore.getUserDetail(uid.trim(), true);
          if (!detail || !detail.profile.email) {
            return res.status(404).json({ error: 'No verified email found for this user.', code: 'user_email_not_found' });
          }
          targetEmail = detail.profile.email;
        } else {
          return res.status(400).json({
            error: 'Provide a valid user UID or recovery request ID.',
            code: 'invalid_input',
          });
        }

        const actor = getActorMeta(req);
        const rateCheck = await adminStore.checkAndRecordResetRateLimit({
          adminUid: actor.uid,
          targetEmail,
        });
        if (!rateCheck.allowed) {
          await adminStore.recordPasswordResetAttempt({
            requestId: linkedRequestId,
            email: targetEmail,
            status: 'RATE_LIMITED',
            actorUid: actor.uid,
            actorEmail: actor.email,
            actorRole: actor.role,
            reason: cleanReason,
          });
          return res.status(429).json({
            ok: false,
            status: 'RATE_LIMITED',
            message: rateCheck.reason || 'Rate limit exceeded.',
          });
        }

        const dispatch = await passwordResetSender(targetEmail);
        await adminStore.recordPasswordResetAttempt({
          requestId: linkedRequestId,
          email: targetEmail,
          status: dispatch.status,
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          reason: cleanReason,
        });

        const httpStatus = dispatch.status === 'REQUEST_ACCEPTED' ? 200 : dispatch.status === 'PROVIDER_UNAVAILABLE' ? 503 : 400;
        return res.status(httpStatus).json({
          ok: dispatch.status === 'REQUEST_ACCEPTED',
          status: dispatch.status,
          message: dispatch.message,
        });
      } catch (err) {
        return sendAdminRouteError(
          res,
          err,
          500,
          err instanceof Error ? err.message : 'Unable to process password reset request.',
          'reset_dispatch_error',
        );
      }
    },
  );

  // Admin Team Management (Super Admin only)
  router.get(
    '/team',
    requirePerm('admins.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const members = await adminStore.listAdminMemberships();
        return res.json({
          members,
          availableRoles: ['SUPER_ADMIN', 'SUPPORT_ADMIN', 'CERTIFICATE_ADMIN', 'CONTENT_ADMIN', 'VIEWER'],
        });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load admin team.', 'team_load_error');
      }
    },
  );

  router.post(
    '/team',
    requirePerm('admins.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const { uid, email, displayName, role, status, notes, reason } = req.body || {};
        if (!uid || typeof uid !== 'string' || !email || typeof email !== 'string' || !role) {
          return res.status(400).json({ error: 'UID, email, and role are required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const auditReason =
          typeof reason === 'string' && reason.trim().length >= 5
            ? reason.trim()
            : 'Added administrator via Admin Team panel.';
        const member = await adminStore.upsertAdminMembership({
          actorUid: actor.uid,
          actorRole: actor.role as AdminRole,
          actorEmail: actor.email,
          targetUid: uid.trim(),
          email: email.trim().toLowerCase(),
          displayName: typeof displayName === 'string' && displayName.trim() ? displayName.trim() : email.split('@')[0],
          role: role as AdminRole,
          status: (status as AdminMembershipStatus) || 'ACTIVE',
          notes: typeof notes === 'string' ? notes.trim().slice(0, 300) : undefined,
          reason: auditReason,
        });
        return res.status(201).json({ ok: true, member });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to save admin member.', 'team_save_error');
      }
    },
  );

  router.patch(
    '/team/:uid',
    requirePerm('admins.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const existing = await adminStore.getAdminMembership(uid);
        if (!existing) {
          return res.status(404).json({ error: 'Admin member not found.', code: 'member_not_found' });
        }
        const actor = getActorMeta(req);
        const auditReason =
          typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 5
            ? req.body.reason.trim()
            : 'Updated administrator via Admin Team panel.';
        const member = await adminStore.upsertAdminMembership({
          actorUid: actor.uid,
          actorRole: actor.role as AdminRole,
          actorEmail: actor.email,
          targetUid: uid,
          email: existing.email,
          displayName: typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : existing.displayName,
          role: (req.body?.role as AdminRole) || existing.role,
          status: (req.body?.status as AdminMembershipStatus) || existing.status,
          notes: typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 300) : existing.notes,
          reason: auditReason,
        });
        return res.json({ ok: true, member });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to update admin member.', 'team_update_error');
      }
    },
  );

  router.delete(
    '/team/:uid',
    requirePerm('admins.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const uid = safeParam(req.params.uid);
        const actor = getActorMeta(req);
        const auditReason =
          typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 5
            ? req.body.reason.trim()
            : 'Revoked administrator access via Admin Team panel.';
        const member = await adminStore.revokeAdminMembership({
          actorUid: actor.uid,
          actorRole: actor.role as AdminRole,
          actorEmail: actor.email,
          targetUid: uid,
          reason: auditReason,
        });
        return res.json({ ok: true, member });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to revoke admin member.', 'team_revoke_error');
      }
    },
  );

  // Student broadcast announcements & notifications (separated from admin-scoped /notifications)
  router.get(
    '/announcements',
    requirePerm('notifications.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const notifications = await adminStore.getAllNotifications();
        return res.json({ notifications });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load announcements.', 'announcements_load_error');
      }
    },
  );

  router.post(
    '/announcements',
    requirePerm('notifications.create', adminStore),
    async (req: Request, res: Response) => {
      try {
        const {
          targetAudience,
          targetUid,
          targetUids,
          type,
          category,
          title,
          message,
          linkUrl,
          linkText,
          status,
          displayMode,
          pinned,
          publishAt,
          expiresAt,
        } = req.body || {};
        if (!title || !message) {
          return res.status(400).json({ error: 'Title and message are required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const created = await adminStore.createNotification({
          targetAudience: targetAudience || 'ALL',
          targetUid: typeof targetUid === 'string' && targetUid.trim() ? targetUid.trim() : undefined,
          targetUids: Array.isArray(targetUids)
            ? targetUids.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).slice(0, 100)
            : undefined,
          type: type || 'INFO',
          category: category || (displayMode === 'banner' ? 'announcement' : undefined),
          title: String(title).trim().slice(0, 140),
          message: String(message).trim().slice(0, 1000),
          linkUrl: typeof linkUrl === 'string' ? linkUrl.trim() : undefined,
          linkText: typeof linkText === 'string' ? linkText.trim().slice(0, 48) : undefined,
          status: status === 'draft' || status === 'archived' ? status : 'published',
          displayMode: displayMode === 'banner' || displayMode === 'dialog' ? displayMode : 'inbox',
          pinned: Boolean(pinned),
          publishAt: typeof publishAt === 'string' && publishAt.trim() ? publishAt.trim() : undefined,
          expiresAt: typeof expiresAt === 'string' && expiresAt.trim() ? expiresAt.trim() : undefined,
          createdBy: actor.uid,
        });
        void adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: created.displayMode === 'banner' || created.displayMode === 'dialog' ? 'ANNOUNCEMENT_PUBLISHED' : 'NOTIFICATION_PUBLISHED',
          targetType: created.displayMode === 'banner' ? 'announcement' : 'notification',
          targetId: created.notificationId,
          metadata: { audience: created.targetAudience, status: created.status || 'published' },
        });
        return res.status(201).json({ ok: true, notification: created });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to create announcement.', 'announcement_create_error');
      }
    },
  );

  router.patch(
    '/announcements/:notificationId',
    requirePerm('notifications.publish', adminStore),
    async (req: Request, res: Response) => {
      try {
        const notificationId = safeParam(req.params.notificationId);
        const actor = getActorMeta(req);
        const allowed: Record<string, unknown> = {};
        for (const k of ['title', 'message', 'type', 'status', 'displayMode', 'pinned', 'linkUrl', 'linkText', 'publishAt', 'expiresAt', 'targetAudience']) {
          if (k in (req.body || {})) {
            allowed[k] = req.body[k];
          }
        }
        const updated = await adminStore.updateNotification(notificationId, allowed, actor.uid);
        void adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: updated.status === 'archived' ? 'ANNOUNCEMENT_ARCHIVED' : 'ANNOUNCEMENT_PUBLISHED',
          targetType: 'announcement',
          targetId: notificationId,
        });
        return res.json({ ok: true, notification: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to update announcement.', 'announcement_update_error');
      }
    },
  );

  router.post(
    '/announcements/:notificationId/archive',
    requirePerm('notifications.publish', adminStore),
    async (req: Request, res: Response) => {
      try {
        const notificationId = safeParam(req.params.notificationId);
        const actor = getActorMeta(req);
        const updated = await adminStore.updateNotification(notificationId, { status: 'archived', pinned: false }, actor.uid);
        void adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'ANNOUNCEMENT_ARCHIVED',
          targetType: 'announcement',
          targetId: notificationId,
        });
        return res.json({ ok: true, notification: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to archive announcement.', 'announcement_archive_error');
      }
    },
  );

  router.delete(
    '/announcements/:notificationId',
    requirePerm('notifications.publish', adminStore),
    async (req: Request, res: Response) => {
      try {
        const notificationId = safeParam(req.params.notificationId);
        await adminStore.deleteNotification(notificationId);
        return res.json({ ok: true });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, 'Failed to delete announcement.', 'announcement_delete_error');
      }
    },
  );

  // Content overrides (versioned with draft/publish/hide/rollback)
  router.get(
    '/content/overrides',
    requirePerm('content.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const overrides = await adminStore.getLessonOverrides();
        return res.json({ overrides });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load lesson overrides.', 'overrides_load_error');
      }
    },
  );

  router.post(
    '/content/overrides',
    requirePerm('content.edit', adminStore),
    async (req: Request, res: Response) => {
      try {
        const { lessonId, moduleId, titleOverride, summaryOverride, additionalNotesOverride, status, hidden } = req.body || {};
        if (!lessonId || !moduleId) {
          return res.status(400).json({ error: 'Lesson ID and Module ID are required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const normalizedStatus = status === 'draft' || status === 'archived' ? status : 'published';
        const saved = await adminStore.saveLessonOverride(
          {
            lessonId: String(lessonId).trim(),
            moduleId: String(moduleId).trim(),
            titleOverride: typeof titleOverride === 'string' ? titleOverride.trim() : undefined,
            summaryOverride: typeof summaryOverride === 'string' ? summaryOverride.trim() : undefined,
            additionalNotesOverride:
              typeof additionalNotesOverride === 'string' ? additionalNotesOverride.trim() : undefined,
            status: normalizedStatus,
            hidden: Boolean(hidden),
            active: normalizedStatus === 'published' && !hidden,
          },
          actor.uid,
        );
        return res.status(201).json({ ok: true, override: saved });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to save lesson override.', 'override_save_error');
      }
    },
  );

  router.post(
    '/content/overrides/:lessonId/rollback',
    requirePerm('content.publish', adminStore),
    async (req: Request, res: Response) => {
      try {
        const lessonId = safeParam(req.params.lessonId);
        const targetVersion = Number(req.body?.version);
        if (!Number.isFinite(targetVersion) || targetVersion < 1) {
          return res.status(400).json({ error: 'Valid target version is required.', code: 'invalid_input' });
        }
        const actor = getActorMeta(req);
        const saved = await adminStore.restoreLessonOverrideVersion(lessonId, targetVersion, actor.uid);
        return res.json({ ok: true, override: saved });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, err instanceof Error ? err.message : 'Failed to rollback lesson override.', 'override_rollback_error');
      }
    },
  );

  router.delete(
    '/content/overrides/:lessonId',
    requirePerm('content.publish', adminStore),
    async (req: Request, res: Response) => {
      try {
        const lessonId = safeParam(req.params.lessonId);
        const actor = getActorMeta(req);
        await adminStore.deleteLessonOverride(lessonId, actor.uid);
        return res.json({ ok: true });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, 'Failed to delete lesson override.', 'override_delete_error');
      }
    },
  );

  // Python telemetry
  router.get(
    '/telemetry/python',
    requirePerm('analytics.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 50;
        const stats = await adminStore.getPythonExecutionTelemetry(
          Number.isFinite(limit) ? limit : 50,
        );
        return res.json(stats);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load telemetry.', 'telemetry_error');
      }
    },
  );

  // ==================================================================
  // PHASE 03: ANALYTICS, AI OPS, PYTHON RUNTIME, SECURITY & REPORTS
  // ==================================================================
  const VALID_P03_RANGES = new Set<AnalyticsRangePreset>([
    'today',
    'yesterday',
    '7d',
    '30d',
    '90d',
    'current_month',
    'previous_month',
    'custom',
  ]);
  const VALID_REPORT_TYPES = new Set<ReportType>([
    'registered_users',
    'account_verification',
    'learning_progress',
    'examination_performance',
    'certificate_issuance',
    'certificate_corrections',
    'certificate_revocations',
    'support_tickets',
    'support_response',
    'platform_usage',
    'ai_usage',
    'python_reliability',
    'admin_audit',
  ]);

  const parseRange = (req: Request) => {
    const raw = String(req.query.range || req.body?.range || '30d');
    const preset: AnalyticsRangePreset = VALID_P03_RANGES.has(raw as AnalyticsRangePreset)
      ? (raw as AnalyticsRangePreset)
      : '30d';
    const startDate = typeof (req.query.startDate || req.body?.startDate) === 'string'
      ? String(req.query.startDate || req.body?.startDate)
      : undefined;
    const endDate = typeof (req.query.endDate || req.body?.endDate) === 'string'
      ? String(req.query.endDate || req.body?.endDate)
      : undefined;
    return { preset, startDate, endDate };
  };

  router.get(
    '/analytics',
    requirePerm('analytics.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const { preset, startDate, endDate } = parseRange(req);
        const report = await p03.buildAnalyticsReport(preset, startDate, endDate);
        return res.json(report);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load analytics report.', 'analytics_error');
      }
    },
  );

  router.get(
    '/ai/overview',
    requirePerm('system.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const { preset, startDate, endDate } = parseRange(req);
        const overview = await p03.getAiOpsOverview(preset, startDate, endDate);
        return res.json(overview);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load AI operations overview.', 'ai_ops_error');
      }
    },
  );

  router.get(
    '/python/overview',
    requirePerm('system.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const { preset, startDate, endDate } = parseRange(req);
        const overview = await p03.getPythonRuntimeOverview(preset, startDate, endDate);
        return res.json(overview);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load Python runtime overview.', 'python_ops_error');
      }
    },
  );

  router.get(
    '/security/overview',
    requirePerm('audit.read', adminStore),
    async (_req: Request, res: Response) => {
      try {
        const overview = await p03.getSecurityOverview();
        return res.json(overview);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to load security overview.', 'security_ops_error');
      }
    },
  );

  router.post(
    '/security/alerts/:alertId/review',
    requirePerm('system.manage', adminStore),
    async (req: Request, res: Response) => {
      try {
        const alertId = safeParam(req.params.alertId);
        if (!alertId || !/^[a-zA-Z0-9_-]{1,64}$/.test(alertId)) {
          return res.status(400).json({ error: 'Invalid security alert ID.', code: 'invalid_alert_id' });
        }
        const rawStatus = String(req.body?.status || 'reviewed');
        if (rawStatus !== 'open' && rawStatus !== 'reviewed' && rawStatus !== 'resolved') {
          return res.status(400).json({
            error: 'Status must be "open", "reviewed", or "resolved".',
            code: 'invalid_alert_status',
          });
        }
        const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
        const actor = getActorMeta(req);
        const updated = await p03.reviewSecurityAlert(alertId, rawStatus, note, actor.uid);
        await adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'SETTINGS_UPDATED',
          targetType: 'system',
          targetId: alertId,
          outcome: 'SUCCESS',
          metadata: { securityAlertStatus: rawStatus },
        });
        return res.json({ ok: true, alert: updated });
      } catch (err) {
        return sendAdminRouteError(res, err, 400, 'Unable to update alert review.', 'alert_review_error');
      }
    },
  );

  router.get(
    '/reports/:reportType',
    requirePerm('analytics.read', adminStore),
    async (req: Request, res: Response) => {
      try {
        const rawType = safeParam(req.params.reportType) as ReportType;
        if (!VALID_REPORT_TYPES.has(rawType)) {
          return res.status(400).json({ error: 'Invalid report type.', code: 'invalid_report_type' });
        }
        const membership = (req as AdminAuthedRequest).adminPrincipal?.membership;
        const required = getReportPreviewPermissions(rawType);
        const missing = required.find(
          (perm) => !membership || !hasPermission(membership.role, membership.permissions, perm),
        );
        if (missing) {
          const actor = getActorMeta(req);
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: actor.uid,
            actorEmail: actor.email,
            actorRole: actor.role,
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: `/reports/${rawType}`,
            outcome: 'DENIED',
            metadata: { requiredPermission: String(missing), reportType: rawType },
          });
          return res.status(403).json({
            error: `Insufficient permissions to preview "${rawType}" report.`,
            code: 'insufficient_permissions',
            requiresAdmin: true,
          });
        }

        const { preset, startDate, endDate } = parseRange(req);
        const data = await p03.generateReportData(rawType, preset, startDate, endDate);
        return res.json({ reportType: rawType, ...data });
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to generate report.', 'report_error');
      }
    },
  );

  router.post(
    '/reports/:reportType/export',
    requirePerm('analytics.export', adminStore),
    async (req: Request, res: Response) => {
      try {
        const rawType = safeParam(req.params.reportType) as ReportType;
        if (!VALID_REPORT_TYPES.has(rawType)) {
          return res.status(400).json({ error: 'Invalid report type.', code: 'invalid_report_type' });
        }
        const membership = (req as AdminAuthedRequest).adminPrincipal?.membership;
        const required = getReportExportPermissions(rawType);
        const missing = required.find(
          (perm) => !membership || !hasPermission(membership.role, membership.permissions, perm),
        );
        if (missing) {
          const actor = getActorMeta(req);
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: actor.uid,
            actorEmail: actor.email,
            actorRole: actor.role,
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: `/reports/${rawType}/export`,
            outcome: 'DENIED',
            metadata: { requiredPermission: String(missing), reportType: rawType },
          });
          return res.status(403).json({
            error: `Insufficient export and resource permissions for "${rawType}" report.`,
            code: 'insufficient_permissions',
            requiresAdmin: true,
          });
        }

        const { preset, startDate, endDate } = parseRange(req);
        const data = await p03.generateReportData(rawType, preset, startDate, endDate);
        const requestedCols = Array.isArray(req.body?.columns)
          ? new Set(req.body.columns.map(String))
          : null;
        const selectedCols = requestedCols
          ? data.columns.filter((c) => requestedCols.has(c.key))
          : data.columns;
        const finalCols = selectedCols.length > 0 ? selectedCols : data.columns;
        const csv = formatCsvReport(finalCols, data.rows);
        const actor = getActorMeta(req);
        await adminStore.logAuditEvent({
          timestamp: new Date().toISOString(),
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'USER_EXPORT',
          targetType: 'system',
          targetId: rawType,
          outcome: 'SUCCESS',
          metadata: { rowCount: data.rows.length, reportType: rawType },
        });
        const safeFile = `learnbit-report-${rawType}-${data.range.endDateIst}.csv`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`);
        return res.status(200).send(csv);
      } catch (err) {
        return sendAdminRouteError(res, err, 500, 'Failed to export report CSV.', 'report_export_error');
      }
    },
  );

  return router;
}

function canReadAuthDirectory(req: Request) {
  const m = (req as AdminAuthedRequest).adminPrincipal?.membership;
  return !!m && hasPermission(m.role, m.permissions, 'users.read_sensitive');
}
