import express, { type Request, type Response, type Router } from 'express';
import { verifyRequestPrincipal } from './authVerify';
import { defaultAdminStore, type AdminStore } from './admin/adminStore';
import type { RecoveryCategory, SupportTicket } from './admin/adminTypes';
import { defaultCertStore, type CertificationStore } from './certStore';
import { isStorageUnavailableError } from './blobAdapter';
import {
  AdminPhase03Store,
  type PythonEventKind,
} from './admin/adminPhase03Store';

const ALLOWED_RECOVERY_CATEGORIES = new Set<RecoveryCategory>([
  'FORGOT_PASSWORD',
  'EXPIRED_RESET_LINK',
  'INVALID_RESET_LINK',
  'RESET_EMAIL_NOT_RECEIVED',
  'EMAIL_VERIFICATION',
  'GOOGLE_LOGIN_FAILURE',
  'LOGIN_SESSION_ISSUE',
  'ACCOUNT_RESTRICTED',
  'UNABLE_TO_ACCESS',
  'OTHER',
]);

const FORBIDDEN_RECOVERY_FIELDS = ['password', 'newPassword', 'otp', 'code', 'oobCode', 'token', 'resetUrl', 'resetLink'];

function sanitizeTicketForStudent(ticket: SupportTicket) {
  const { internalNotes: _omit, ...safe } = ticket;
  return safe;
}

const recoveryRateMap = new Map<string, number[]>();
function checkRecoveryRateLimit(key: string, maxPerHour = 5): boolean {
  const now = Date.now();
  const prev = (recoveryRateMap.get(key) || []).filter((ts) => now - ts < 3600_000);
  if (prev.length >= maxPerHour) return false;
  prev.push(now);
  recoveryRateMap.set(key, prev);
  return true;
}

const FORBIDDEN_PYTHON_FIELDS = ['code', 'source', 'sourceCode', 'stdout', 'stderr', 'output', 'dataset', 'notebook'];

const pythonTelemetryRateMap = new Map<string, number[]>();
function checkPythonTelemetryRate(key: string, maxPerMin = 60): boolean {
  const now = Date.now();
  const prev = (pythonTelemetryRateMap.get(key) || []).filter((ts) => now - ts < 60_000);
  if (prev.length >= maxPerMin) return false;
  prev.push(now);
  pythonTelemetryRateMap.set(key, prev);
  return true;
}

export function createStudentOperationalRouter(
  adminStore: AdminStore = defaultAdminStore,
  certStore: CertificationStore = defaultCertStore,
  phase03Store?: AdminPhase03Store,
  verifyPrincipal: typeof verifyRequestPrincipal = verifyRequestPrincipal,
): Router {
  const router = express.Router();
  const p03 =
    phase03Store ||
    new AdminPhase03Store({
      backend: adminStore.getBackend(),
      adminStore,
      certStore,
    });

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Public safe platform status (no restricted UIDs, no secrets)
  router.get('/platform/status', async (_req: Request, res: Response) => {
    try {
      const status = await adminStore.getPublicPlatformStatus();
      return res.json(status);
    } catch {
      return res.json({
        maintenanceMode: false,
        maintenanceMessage: '',
        allowExaminations: true,
        allowCertIssuance: true,
        allowCorrections: true,
        allowSupportRequests: true,
        allowAiTutor: true,
        allowPracticeGeneration: true,
        allowMockInterviews: true,
        allowPythonWorkspace: true,
        announcement: { active: false, message: '', level: 'info' },
        updatedAt: new Date().toISOString(),
      });
    }
  });

  // Public active global announcements for banners/notices
  router.get('/announcements/active', async (_req: Request, res: Response) => {
    try {
      const announcements = await adminStore.getActiveAnnouncements();
      return res.json({ announcements });
    } catch {
      return res.json({ announcements: [] });
    }
  });

  // Public recovery request (for users who cannot sign in) — always available during maintenance
  router.post('/auth/recovery-request', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      for (const badKey of FORBIDDEN_RECOVERY_FIELDS) {
        if (badKey in body && body[badKey]) {
          return res.status(400).json({
            error: 'Please do not submit passwords, OTPs, tokens, or reset links.',
            code: 'forbidden_sensitive_field',
          });
        }
      }

      const email = String(body.email || '').trim().toLowerCase();
      const fullName = String(body.fullName || '').trim();
      const institution = String(body.institution || '').trim();
      const rawCategory = String(body.category || 'UNABLE_TO_ACCESS') as RecoveryCategory;
      const category: RecoveryCategory = ALLOWED_RECOVERY_CATEGORIES.has(rawCategory)
        ? rawCategory
        : 'UNABLE_TO_ACCESS';
      const description = String(body.description || '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || description.length < 10) {
        return res.status(400).json({
          error: 'Please provide a valid email address and a brief description (min 10 characters).',
          code: 'invalid_input',
        });
      }

      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
      if (!checkRecoveryRateLimit(`ip:${ip}`, 8) || !checkRecoveryRateLimit(`email:${email}`, 4)) {
        return res.status(429).json({
          error: 'Too many recovery requests submitted recently. Please wait before trying again.',
          code: 'rate_limited',
        });
      }

      await adminStore.createAccountRecoveryRequest({
        email,
        fullName,
        institution,
        category,
        description,
      });

      // Generic anti-enumeration response — never reveals whether the account exists
      return res.status(201).json({
        ok: true,
        message: 'If an account matches your submission, our support team will review your request and follow up via email.',
      });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({
          error: 'Persistent storage is temporarily unavailable.',
          code: 'storage_unavailable',
        });
      }
      return res.status(500).json({
        error: 'Could not submit recovery request right now. Please try again later.',
        code: 'recovery_submit_error',
      });
    }
  });

  // Public active curriculum overrides (so student client renders updated lesson text)
  router.get('/content/overrides', async (_req: Request, res: Response) => {
    try {
      const overrides = await adminStore.getActiveContentOverrides();
      return res.json({ overrides });
    } catch {
      return res.json({ overrides: {} });
    }
  });

  // Python execution telemetry logging (privacy-preserving)
  router.post('/telemetry/python', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      const uid = principal.uid || 'anonymous';
      const { lessonKey, status, durationMs, sanitizedError } = req.body || {};

      if (!status || typeof durationMs !== 'number') {
        return res.status(400).json({ error: 'Invalid telemetry payload.', code: 'invalid_input' });
      }

      await adminStore.logPythonExecution({
        uid,
        lessonKey: typeof lessonKey === 'string' ? lessonKey.slice(0, 100) : undefined,
        status: status === 'success' || status === 'syntax_error' || status === 'runtime_error' || status === 'timeout' ? status : 'runtime_error',
        durationMs: Math.max(0, Math.min(60000, durationMs)),
        sanitizedError: typeof sanitizedError === 'string' ? sanitizedError.slice(0, 300) : undefined,
      });

      return res.json({ ok: true });
    } catch {
      return res.json({ ok: true }); // Non-blocking
    }
  });

  // Per-route auth middleware so unmatched /api/* routes fall through to JSON 404
  async function requireStudentAuth(
    req: Request,
    res: Response,
    next: express.NextFunction,
  ) {
    const principal = await verifyPrincipal(req);
    if (!principal.isAuthenticated || !principal.uid) {
      return res.status(401).json({
        error: 'Please sign in to access student operations.',
        code: 'auth_required',
      });
    }
    const restriction = await adminStore.isUserFeatureRestricted(principal.uid, 'suspension');
    if (restriction.restricted) {
      return res.status(403).json({
        error: restriction.studentReason || 'Your account access is currently restricted.',
        code: 'account_restricted',
        studentReason: restriction.studentReason,
        expiresAt: restriction.expiresAt ?? null,
      });
    }
    const suspension = await adminStore.isUserSuspended(principal.uid);
    if (suspension.suspended) {
      return res.status(403).json({
        error: suspension.reason || 'Your account has been suspended. Please contact support.',
        code: 'account_suspended',
      });
    }
    (req as Request & { studentUid: string; studentEmail?: string }).studentUid = principal.uid;
    (req as Request & { studentUid: string; studentEmail?: string }).studentEmail = principal.email;
    res.locals.studentPrincipal = principal;
    return next();
  }

  router.post('/account/session', requireStudentAuth, async (req: Request, res: Response) => {
    const principal = res.locals.studentPrincipal;
    try {
      await adminStore.trackUserSession({
        uid: principal.uid,
        email: principal.email || '',
        displayName: principal.displayName || '',
        emailVerified: typeof principal.emailVerified === 'boolean' ? principal.emailVerified : undefined,
      });
      return res.json({ recorded: true });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ code: 'storage_unavailable', error: 'Persistent directory storage unavailable.' });
      }
      return res.status(503).json({ code: 'directory_unavailable' });
    }
  });

  // Support Tickets (internalNotes STRICTLY stripped on all student responses)
  router.get('/support/tickets', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const uid = (req as Request & { studentUid: string }).studentUid;
      const result = await adminStore.getSupportTickets({ uid });
      return res.json({ tickets: result.tickets.map(sanitizeTicketForStudent) });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load tickets.', code: 'tickets_error' });
    }
  });

  router.get('/support/tickets/:ticketId', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const uid = (req as Request & { studentUid: string }).studentUid;
      const ticketId = String(req.params.ticketId || '').trim();
      const ticket = await adminStore.getSupportTicketById(ticketId);
      if (!ticket || ticket.uid !== uid) {
        return res.status(404).json({ error: 'Support ticket not found.', code: 'not_found' });
      }
      return res.json({ ticket: sanitizeTicketForStudent(ticket) });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(500).json({ error: 'Could not load support ticket.', code: 'ticket_error' });
    }
  });

  router.post('/support/tickets', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const settings = await adminStore.getPlatformSettings();
      if (!settings.allowSupportRequests) {
        return res.status(503).json({
          error: 'New support requests are temporarily paused. Please try again shortly.',
          code: 'support_paused',
        });
      }
      const studentReq = req as Request & { studentUid: string; studentEmail?: string };
      const uid = studentReq.studentUid;
      const { subject, category, priority, message, studentEmail, studentName } = req.body || {};

      if (!subject || !message || !category) {
        return res.status(400).json({ error: 'Subject, category, and message are required.', code: 'invalid_input' });
      }

      const ticket = await adminStore.createSupportTicket({
        uid,
        studentEmail: studentReq.studentEmail || studentEmail || '',
        studentName: studentName || 'Learnbit Learner',
        subject: String(subject).slice(0, 140),
        category,
        priority: priority || 'MEDIUM',
        message: String(message).slice(0, 2000),
      });

      return res.status(201).json({ ok: true, ticket: sanitizeTicketForStudent(ticket) });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Could not create ticket.', code: 'ticket_create_error' });
    }
  });

  router.post('/support/tickets/:ticketId/reply', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const uid = (req as Request & { studentUid: string }).studentUid;
      const ticketId = String(req.params.ticketId || '').trim();
      const message = String(req.body?.message || '').trim().slice(0, 2000);
      const studentName = String(req.body?.studentName || 'Learner').trim().slice(0, 80);

      if (!message) {
        return res.status(400).json({ error: 'Message content is required.', code: 'invalid_input' });
      }

      const ticket = await adminStore.getSupportTicketById(ticketId);
      if (!ticket || ticket.uid !== uid) {
        return res.status(404).json({ error: 'Support ticket not found.', code: 'not_found' });
      }

      const updated = await adminStore.addTicketMessage(ticketId, {
        senderUid: uid,
        senderRole: 'student',
        senderName: studentName,
        message,
      });

      return res.json({ ok: true, ticket: sanitizeTicketForStudent(updated) });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not send reply.', code: 'reply_error' });
    }
  });

  router.post('/support/tickets/:ticketId/resolve-rating', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const uid = (req as Request & { studentUid: string }).studentUid;
      const ticketId = String(req.params.ticketId || '').trim();
      const rating = Number(req.body?.rating || 5);

      const updated = await adminStore.resolveTicketWithRating(ticketId, uid, rating);
      return res.json({ ok: true, ticket: sanitizeTicketForStudent(updated) });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not resolve ticket.', code: 'resolve_error' });
    }
  });

  // Notifications
  router.get('/notifications', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const uid = (req as Request & { studentUid: string }).studentUid;
      const certs = await certStore.listUserCertificates(uid).catch(() => []);
      const isCertified = certs.some((c) => c.status === 'valid');
      const notifications = await adminStore.getUserNotifications(uid, isCertified, true);
      return res.json({ notifications });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Could not load notifications.', code: 'notif_error' });
    }
  });

  router.post('/notifications/read', requireStudentAuth, async (req: Request, res: Response) => {
    try {
      const uid = (req as Request & { studentUid: string }).studentUid;
      const { notificationId, notificationIds } = req.body || {};

      if (typeof notificationId === 'string' && notificationId.trim()) {
        await adminStore.markNotificationRead(uid, notificationId.trim());
      } else if (Array.isArray(notificationIds)) {
        await adminStore.markAllNotificationsRead(
          uid,
          notificationIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0),
        );
      }

      return res.json({ ok: true });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({ error: 'Persistent storage unavailable.', code: 'storage_unavailable' });
      }
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update notification state.', code: 'notif_read_error' });
    }
  });

  // Privacy-preserving Python runtime telemetry (no source code, stdout, datasets, or notebooks)
  router.post('/runtime/python-event', async (req: Request, res: Response) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({ error: 'Invalid telemetry payload.', code: 'invalid_input' });
      }
      for (const badKey of FORBIDDEN_PYTHON_FIELDS) {
        if (badKey in (body as Record<string, unknown>)) {
          return res.status(400).json({
            error: 'Source code, outputs, and datasets are not accepted by runtime monitoring.',
            code: 'forbidden_telemetry_field',
          });
        }
      }
      const ipKey = req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0] || 'anon';
      if (!checkPythonTelemetryRate(ipKey)) {
        return res.status(429).json({ error: 'Too many runtime telemetry events.', code: 'rate_limited' });
      }
      const result = await p03.recordPythonRuntimeEvent({
        kind: String(body.kind || '') as PythonEventKind,
        runtimeVersion: typeof body.runtimeVersion === 'string' ? body.runtimeVersion : undefined,
        browserFamily: typeof body.browserFamily === 'string' ? body.browserFamily : undefined,
        workspace: typeof body.workspace === 'string' ? body.workspace : undefined,
        packageId: typeof body.packageId === 'string' ? body.packageId : undefined,
        errorCategory: typeof body.errorCategory === 'string' ? body.errorCategory : undefined,
        durationMs: typeof body.durationMs === 'number' ? body.durationMs : undefined,
        eventId: typeof body.eventId === 'string' ? body.eventId : undefined,
      });
      return res.status(result.recorded ? 202 : 200).json({ ok: true, ...result });
    } catch {
      return res.status(500).json({ error: 'Unable to record runtime event.', code: 'telemetry_error' });
    }
  });

  return router;
}

