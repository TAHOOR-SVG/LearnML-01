import { Billing, BillingError, configured } from './billing';
import express, { type Request, type Response, type Router } from 'express';
import {
  sendAuthFailureResponse,
  verifyRequestPrincipal,
  type VerifiedPrincipal,
} from './authVerify';
import { isStorageUnavailableError } from './blobAdapter';
import {
  defaultCertStore,
  type CertificationStore,
  type ExamAnswerUpdate,
} from './certStore';
import {
  ML_FOUNDATIONS_COURSE_ID,
  getProgramById,
  resolvePublicSiteUrl,
} from './exam/programs';
import {
  toActiveExamPayload,
  toExamResultSummary,
} from './exam/examEngine';
import { generateCertificatePdfBuffer } from './exam/certificatePdf';
import { defaultAdminStore, type AdminStore } from './admin/adminStore';

function setNoStore(res: Response) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Pragma', 'no-cache');
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function courseIdFrom(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().slice(0, 80);
  }
  return ML_FOUNDATIONS_COURSE_ID;
}

function rejectUnauthenticated(
  res: Response,
  principal: VerifiedPrincipal,
  fallbackMsg = 'Please sign in.',
) {
  return sendAuthFailureResponse(res, principal, fallbackMsg);
}

function sendRouteError(
  res: Response,
  err: unknown,
  statusCode: number,
  fallbackMsg: string,
  code: string,
) {
  if (err instanceof BillingError) return res.status(err.status).json({error:err.message,code:"billing_required"});
  if (isStorageUnavailableError(err)) {
    return res.status(503).json({
      error: err.message,
      code: 'storage_unavailable',
    });
  }
  return res.status(statusCode).json({
    error: err instanceof Error ? err.message : fallbackMsg,
    code,
  });
}

function parseAnswerUpdates(raw: unknown): ExamAnswerUpdate[] {
  if (!Array.isArray(raw)) return [];
  const out: ExamAnswerUpdate[] = [];
  for (const item of raw.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const questionId = typeof obj.questionId === 'string' ? obj.questionId.trim() : '';
    const selectedIndex =
      obj.selectedIndex === null
        ? null
        : typeof obj.selectedIndex === 'number'
          ? obj.selectedIndex
          : undefined;
    if (!questionId || selectedIndex === undefined) continue;
    out.push({
      questionId,
      selectedIndex,
      ...(typeof obj.flagged === 'boolean' ? { flagged: obj.flagged } : {}),
    });
  }
  return out;
}

export function createExamRouter(
  store: CertificationStore = defaultCertStore,
  adminStore: AdminStore = defaultAdminStore,
  verifyPrincipal: typeof verifyRequestPrincipal = verifyRequestPrincipal,
): Router {
  const router = express.Router();

  router.use((_req, res, next) => {
    setNoStore(res);
    next();
  });

  /**
   * GET /api/exam/eligibility?courseId=...
   * Server-verified eligibility status for the authenticated student.
   */
  router.get('/eligibility', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Please sign in to view your certification eligibility.');
      }
      const courseId = courseIdFrom(req.query.courseId);
      if (!getProgramById(courseId)) {
        return res.status(404).json({ error: 'Certification programme not found.', code: 'not_found' });
      }
      const data = await store.checkEligibility(principal.uid, principal.emailVerified, courseId);
      res.json(data);
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not check eligibility.', 'eligibility_error');
    }
  });

  /**
   * POST /api/exam/record-completion
   * Records lesson or mandatory activity completion events for the verified student.
   */
  router.post('/record-completion', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const courseId = courseIdFrom(req.body?.courseId);
      if (!getProgramById(courseId)) {
        return res.status(404).json({ error: 'Programme not found.', code: 'not_found' });
      }

      const lessonKeys = Array.isArray(req.body?.lessonKeys)
        ? req.body.lessonKeys.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      const activityIds = Array.isArray(req.body?.activityIds)
        ? req.body.activityIds.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      const source = req.body?.source === 'legacy_checkpoint' ? 'legacy_checkpoint' : 'event';

      let lessonResult = null;
      let activityResult = null;
      if (lessonKeys.length > 0) {
        lessonResult = await store.recordLessonCompletion(
          principal.uid,
          courseId,
          lessonKeys,
          source,
        );
      }
      if (activityIds.length > 0) {
        activityResult = await store.recordActivityCompletion(
          principal.uid,
          courseId,
          activityIds,
        );
      }
      const eligibility = await store.checkEligibility(
        principal.uid,
        principal.emailVerified,
        courseId,
      );
      res.json({ lessonResult, activityResult, eligibility });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not record completion.', 'record_error');
    }
  });

  /**
   * POST /api/exam/confirm-name
   * Saves the student's confirmed Unicode-safe certificate name before exam/issuance.
   */
  router.post('/confirm-name', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const courseId = courseIdFrom(req.body?.courseId);
      const saved = await store.confirmCertificateName(principal.uid, courseId, req.body?.fullName);
      res.json(saved);
    } catch (err) {
      sendRouteError(res, err, 400, 'Invalid certificate name.', 'invalid_name');
    }
  });

  /**
   * POST /api/exam/start
   * Starts a new formal 50-question attempt (or resumes an existing active one).
   * Never returns correctAnswer or explanations.
   */
  router.post('/start', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal);
      }
      const settings = await adminStore.getPlatformSettings();
      if (settings.maintenanceMode || !settings.allowExaminations) {
        return res.status(503).json({
          error: settings.maintenanceMessage || 'Examinations are temporarily paused for maintenance. Please try again later.',
          code: 'examinations_paused',
        });
      }
      const examRestriction = await adminStore.isUserFeatureRestricted(principal.uid, 'exam_restriction');
      if (examRestriction.restricted) {
        return res.status(403).json({
          error: examRestriction.studentReason || 'Examination access is currently restricted for this account.',
          code: 'account_restricted',
          studentReason: examRestriction.studentReason,
          expiresAt: examRestriction.expiresAt ?? null,
        });
      }
      if (!store.checkRouteRateLimit('exam_start', principal.uid, 12)) {
        return res.status(429).json({
          error: 'Too many assessment start attempts. Please wait a minute.',
          code: 'rate_limited',
        });
      }
      const courseId = courseIdFrom(req.body?.courseId);
      const honourPledgeAccepted = Boolean(req.body?.honourPledgeAccepted);
      const confirmedName =
        typeof req.body?.confirmedName === 'string' ? req.body.confirmedName : undefined;
      let started: Awaited<ReturnType<CertificationStore['startExamAttempt']>>;
      try {
        started = await store.startExamAttempt(
          principal.uid,
          principal.emailVerified,
          courseId,
          honourPledgeAccepted,
          Date.now(),
          confirmedName,
        );
      } catch (err) {
        if (err instanceof BillingError && err.status === 402 && configured().lookup) {
          const unlocked = await new Billing(store)
            .reconcileUserPayments(principal.uid, principal.email || '', undefined, undefined, {
              allowVerifiedEmailRecovery: Boolean(principal.emailVerified),
            })
            .catch(() => false);
          if (unlocked) {
            await adminStore.signalStaff('billing').catch(() => {});
            started = await store.startExamAttempt(
              principal.uid,
              principal.emailVerified,
              courseId,
              honourPledgeAccepted,
              Date.now(),
              confirmedName,
            );
          } else {
            throw err;
          }
        } else {
          throw err;
        }
      }
      res.status(started.resumed ? 200 : 201).json({
        resumed: started.resumed,
        exam: toActiveExamPayload(started.attempt),
      });
    } catch (err) {
      sendRouteError(res, err, 403, 'Cannot start examination.', 'cannot_start');
    }
  });

  /**
   * GET /api/exam/resume?courseId=...
   * Restores an active attempt cleanly after refresh or temporary disconnection.
   */
  router.get('/resume', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const courseId = courseIdFrom(req.query.courseId);
      const active = await store.getActiveAttempt(principal.uid, courseId);
      if (!active) {
        return res.status(404).json({ error: 'No active examination attempt.', code: 'no_active' });
      }
      res.json({ exam: toActiveExamPayload(active) });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not resume attempt.', 'resume_error');
    }
  });

  /**
   * POST /api/exam/save-answer
   * Persists a single question selection and optional flag server-side.
   */
  router.post('/save-answer', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const attemptId = typeof req.body?.attemptId === 'string' ? req.body.attemptId.trim() : '';
      const questionId = typeof req.body?.questionId === 'string' ? req.body.questionId.trim() : '';
      const selectedIndex =
        req.body?.selectedIndex === null
          ? null
          : typeof req.body?.selectedIndex === 'number'
            ? req.body.selectedIndex
            : undefined;
      const flagged = typeof req.body?.flagged === 'boolean' ? req.body.flagged : undefined;

      if (!attemptId || !questionId || selectedIndex === undefined) {
        return res.status(400).json({ error: 'Missing required answer fields.', code: 'invalid_input' });
      }

      const result = await store.saveAnswer(
        principal.uid,
        attemptId,
        questionId,
        selectedIndex,
        flagged,
      );
      if (result.expired) {
        return res.status(409).json({
          saved: false,
          expired: true,
          error: 'Time expired. Your attempt has been submitted automatically.',
          result: toExamResultSummary(result.attempt, resolvePublicSiteUrl()),
        });
      }
      res.json({
        saved: result.saved,
        expired: false,
        answeredCount: Object.keys(result.attempt.answers).length,
        serverNow: new Date().toISOString(),
        expiresAt: result.attempt.expiresAt,
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not save answer.', 'save_error');
    }
  });

  /**
   * POST /api/exam/save-answers
   * Persists a debounced batch of question selections and flags in one atomic write.
   */
  router.post('/save-answers', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const attemptId = typeof req.body?.attemptId === 'string' ? req.body.attemptId.trim() : '';
      const updates = parseAnswerUpdates(req.body?.updates);
      if (!attemptId || updates.length === 0) {
        return res.status(400).json({ error: 'Missing required answer updates.', code: 'invalid_input' });
      }

      const result = await store.saveAnswersBatch(principal.uid, attemptId, updates);
      if (result.expired) {
        return res.status(409).json({
          saved: false,
          expired: true,
          error: 'Time expired. Your attempt has been submitted automatically.',
          result: toExamResultSummary(result.attempt, resolvePublicSiteUrl()),
        });
      }
      res.json({
        saved: result.saved,
        expired: false,
        answeredCount: Object.keys(result.attempt.answers).length,
        serverNow: new Date().toISOString(),
        expiresAt: result.attempt.expiresAt,
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not save answers.', 'save_error');
    }
  });

  /**
   * POST /api/exam/submit
   * Grades the attempt strictly on the server. Completely idempotent on duplicate submits.
   * Never accepts client-submitted scores, percentages, timestamps, or passing flags.
   */
  router.post('/submit', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const attemptId = typeof req.body?.attemptId === 'string' ? req.body.attemptId.trim() : '';
      if (!attemptId) {
        return res.status(400).json({ error: 'Attempt ID is required.', code: 'invalid_input' });
      }
      const finalUpdates = parseAnswerUpdates(req.body?.finalUpdates);
      const { attempt, alreadySubmitted } = await store.submitAttempt(
        principal.uid,
        attemptId,
        Date.now(),
        finalUpdates,
      );
      await new Billing(store).settle(principal.uid,attempt.startedAt,!!attempt.passed).catch(()=>{});
      res.json({
        alreadySubmitted,
        result: toExamResultSummary(attempt, resolvePublicSiteUrl()),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not submit examination.', 'submit_error');
    }
  });

  /**
   * GET /api/exam/result?attemptId=...
   */
  router.get('/result', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const attemptId = typeof req.query.attemptId === 'string' ? req.query.attemptId.trim() : '';
      if (!attemptId) {
        return res.status(400).json({ error: 'Attempt ID is required.', code: 'invalid_input' });
      }
      const attempt = await store.getAttemptResult(principal.uid, attemptId);
      if (!attempt) {
        return res.status(404).json({ error: 'Completed attempt result not found.', code: 'not_found' });
      }
      res.json({ result: toExamResultSummary(attempt, resolvePublicSiteUrl()) });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not load exam result.', 'result_error');
    }
  });

  /**
   * GET /api/exam/history?courseId=...
   */
  router.get('/history', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const courseId =
        typeof req.query.courseId === 'string' && req.query.courseId.trim()
          ? req.query.courseId.trim().slice(0, 80)
          : undefined;
      const history = await store.getExamHistory(principal.uid, courseId);
      res.json({ history });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not load examination history.', 'history_error');
    }
  });

  return router;
}

export function createCertificatesRouter(
  store: CertificationStore = defaultCertStore,
  adminStore: AdminStore = defaultAdminStore,
  verifyPrincipal: typeof verifyRequestPrincipal = verifyRequestPrincipal,
): Router {
  const router = express.Router();

  router.use((_req, res, next) => {
    setNoStore(res);
    next();
  });

  /**
   * GET /api/certificates/mine
   * Lists certificates owned strictly by the verified authenticated student.
   */
  router.get('/mine', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const baseUrl = resolvePublicSiteUrl();
      const certs = await store.listUserCertificates(principal.uid);
      res.json({
        certificates: certs.map((c) => store.toStudentCertificateRecord(c, baseUrl)),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not load certificates.', 'cert_list_error');
    }
  });

  /**
   * POST /api/certificates/issue
   * Issues an immutable certificate for a verified passed attempt (>= 80%).
   * Fully idempotent on duplicate requests.
   */
  router.post('/issue', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal);
      }
      const settings = await adminStore.getPlatformSettings();
      if (settings.maintenanceMode || !settings.allowCertIssuance) {
        return res.status(503).json({
          error: settings.maintenanceMessage || 'New certificate issuance is temporarily paused for maintenance.',
          code: 'issuance_paused',
        });
      }
      const certRestriction = await adminStore.isUserFeatureRestricted(principal.uid, 'certificate_restriction');
      if (certRestriction.restricted) {
        return res.status(403).json({
          error: certRestriction.studentReason || 'Certificate issuance is currently restricted for this account.',
          code: 'account_restricted',
          studentReason: certRestriction.studentReason,
          expiresAt: certRestriction.expiresAt ?? null,
        });
      }
      if (!store.checkRouteRateLimit('cert_issue', principal.uid, 20)) {
        return res.status(429).json({
          error: 'Too many requests. Please wait a moment.',
          code: 'rate_limited',
        });
      }
      const attemptId = typeof req.body?.attemptId === 'string' ? req.body.attemptId.trim() : '';
      if (!attemptId) {
        return res.status(400).json({ error: 'Attempt ID is required.', code: 'invalid_input' });
      }
      const baseUrl = resolvePublicSiteUrl();
      const { certificate, alreadyIssued } = await store.issueCertificateForAttempt(
        principal.uid,
        principal.emailVerified,
        attemptId,
        {
          showScorePublicly: Boolean(req.body?.showScorePublicly),
          confirmedName:
            typeof req.body?.confirmedName === 'string' ? req.body.confirmedName : undefined,
          baseUrl,
        },
      );
      // A successful issuance remains downloadable even if analytics needs a later retry.
      try {
        const billing=new Billing(store);
        if((await billing.read()).holds.some(h=>h.uid===principal.uid&&!h.certificate)){
          const result=await store.getAttemptResult(principal.uid,attemptId);
          if(result?.passed) await billing.settle(principal.uid,result.startedAt,true,certificate.certificateId);
        }
      } catch { /* Reconciled from the exam snapshot on the next billing read. */ }
      if (!alreadyIssued) await adminStore.signalStaff('certificate');
      res.status(alreadyIssued ? 200 : 201).json({
        alreadyIssued,
        certificate: store.toStudentCertificateRecord(certificate, baseUrl),
      });
    } catch (err) {
      sendRouteError(res, err, 403, 'Could not issue certificate.', 'issue_error');
    }
  });

  /**
   * GET /api/certificates/:certificateId/pdf
   * Streams the genuine vector A4 Landscape PDF strictly to the certificate owner.
   */
  router.get('/:certificateId/pdf', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal);
      }
      if (!store.checkRouteRateLimit('cert_pdf', principal.uid, 30)) {
        return res.status(429).json({
          error: 'Too many PDF download requests. Please wait a minute.',
          code: 'rate_limited',
        });
      }
      const certId = String(req.params.certificateId || '').trim().toUpperCase();
      const cert = await store.getUserCertificateById(principal.uid, certId);
      if (!cert) {
        return res.status(404).json({ error: 'Certificate not found.', code: 'not_found' });
      }
      // Keep the printed QR compact. The public registry checks status by ID.
      const { buffer, filename } = await generateCertificatePdfBuffer({
        certificateId: cert.certificateId,
        verificationId: cert.verificationId,
        recipientName: cert.recipientName,
        courseTitle: cert.courseTitle,
        issuedAt: cert.issuedAt,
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
      res.send(buffer);
    } catch (err) {
      sendRouteError(res, err, 500, 'Could not generate certificate PDF.', 'pdf_error');
    }
  });

  /**
   * POST /api/certificates/:certificateId/visibility
   * Allows the owner to toggle whether their score is displayed on public verification.
   */
  router.post('/:certificateId/visibility', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const certId = String(req.params.certificateId || '').trim().toUpperCase();
      const showScorePublicly = Boolean(req.body?.showScorePublicly);
      const updated = await store.updateScoreVisibility(principal.uid, certId, showScorePublicly);
      res.json({
        certificate: store.toStudentCertificateRecord(updated, resolvePublicSiteUrl()),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not update visibility preference.', 'update_error');
    }
  });

  /**
   * POST /api/certificates/:certificateId/correction-request
   * Submits a logged name-correction request without mutating immutable issued snapshots.
   */
  router.post('/:certificateId/correction-request', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const settings = await adminStore.getPlatformSettings();
      if (!settings.allowCorrections) {
        return res.status(503).json({
          error: 'Certificate name correction requests are temporarily paused.',
          code: 'corrections_paused',
        });
      }
      const certId = String(req.params.certificateId || '').trim().toUpperCase();
      const request = await store.requestNameCorrection(
        principal.uid,
        certId,
        req.body?.requestedName,
        req.body?.reason,
      );
      await adminStore.signalStaff('certificate');
      res.status(201).json({ request: store.toStudentCorrectionRecord(request) });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not submit correction request.', 'correction_error');
    }
  });

  /**
   * GET /api/certificates/corrections
   * Lists the authenticated student's own certificate correction requests & timeline.
   */
  router.get('/corrections', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const requests = await store.listUserCorrectionRequests(principal.uid);
      res.json({ requests });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not load correction requests.', 'correction_list_error');
    }
  });

  /**
   * POST /api/certificates/corrections/:requestId/reply
   * Allows a student to reply when more information is requested.
   */
  router.post('/corrections/:requestId/reply', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const requestId = String(req.params.requestId || '').trim();
      const message = typeof req.body?.message === 'string' ? req.body.message : '';
      const request = await store.replyToCorrectionRequest(principal.uid, requestId, message);
      await adminStore.signalStaff('certificate');
      res.json({ ok: true, request });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not send reply.', 'correction_reply_error');
    }
  });

  /**
   * POST /api/certificates/corrections/:requestId/withdraw
   * Allows a student to withdraw an eligible pending correction request.
   */
  router.post('/corrections/:requestId/withdraw', async (req: Request, res: Response) => {
    try {
      const principal = await verifyPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return rejectUnauthenticated(res, principal, 'Sign in required.');
      }
      const requestId = String(req.params.requestId || '').trim();
      const request = await store.withdrawCorrectionRequest(principal.uid, requestId);
      await adminStore.signalStaff('certificate');
      res.json({ ok: true, request });
    } catch (err) {
      sendRouteError(res, err, 400, 'Could not withdraw request.', 'correction_withdraw_error');
    }
  });

  return router;
}

export function createVerifyRouter(store: CertificationStore = defaultCertStore): Router {
  const router = express.Router();

  router.use((_req, res, next) => {
    setNoStore(res);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    next();
  });

  /**
   * GET /api/verify/:verificationId
   * Intentional PUBLIC exact-ID verification endpoint.
   * Rate-limited, strict allowlist, zero UID/email/answer exposure, no directory listing.
   */
  router.get('/:verificationId', async (req: Request, res: Response) => {
    try {
      const ip = getClientIp(req);
      if (!store.checkVerifyRateLimit(ip, 30)) {
        return res.status(429).json({
          state: 'unavailable',
          verified: false,
          message: 'Too many verification checks from this network. Please wait a minute and try again.',
        });
      }
      const id = String(req.params.verificationId || '').trim();
      const sig = typeof req.query.sig === 'string' ? req.query.sig.trim() : undefined;
      const result = await store.verifyPublicById(id, sig);
      const httpStatus = result.state === 'invalid' ? 404 : 200;
      res.status(httpStatus).json(result);
    } catch {
      res.status(503).json({
        state: 'unavailable',
        verified: false,
        message: 'Verification registry is temporarily unavailable. Please try again shortly.',
      });
    }
  });

  return router;
}
