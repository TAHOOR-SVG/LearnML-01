import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import {
  buildCertificateFilename,
  generateCertificatePdfBuffer,
} from '../exam/certificatePdf';
import {
  buildExamAssignments,
  generateAttemptId,
  generateUnpredictableCode,
  gradeAttempt,
  isAttemptExpired,
  toActiveExamPayload,
  toExamResultSummary,
  validateCertificateDisplayName,
  type StoredExamAttempt,
} from '../exam/examEngine';
import {
  CERT_ISSUER_NAME,
  CERT_ISSUER_SIGNATORY,
  CERT_ISSUER_TITLE,
  CERTIFICATE_TEMPLATE_VERSION,
  EXAM_CONFIG_VERSION,
  EXAM_DURATION_MINUTES,
  EXAM_TOTAL_MARKS,
  ML_FOUNDATIONS_COURSE_ID,
  ML_FOUNDATIONS_PROGRAM,
  UNPROCTORED_EXAM_NOTICE,
  buildVerificationUrl,
  getPublicProgramSummary,
} from '../exam/programs';
import type {
  PublicVerificationResponse,
  StudentCertificateRecord,
} from '../../shared/certificationTypes';
import { buildQuestionBankExport } from './questionBankExport';
import {
  generateCompleteQuestionBankPdfBuffer,
  generateQaExamAnswerKeyPdfBuffer,
  generateQuickAnswerKeyPdfBuffer,
} from './questionBankPdf';

interface QaIssuedCertificate extends StudentCertificateRecord {
  signedToken: string;
}

const QA_DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getLocalOrigin(req: Request): string {
  const host = req.get('host') || 'localhost:3000';
  const proto = req.protocol || 'http';
  return `${proto}://${host}`;
}

function signQaToken(verificationId: string, certificateId: string): string {
  return crypto
    .createHmac('sha256', QA_DEV_EPHEMERAL_SECRET)
    .update(`${verificationId}:${certificateId}:qa`)
    .digest('hex')
    .slice(0, 24);
}

export function createOwnerReviewDevRouter(): express.Router {
  const router = express.Router();
  router.use(express.json({ limit: '1mb' }));

  const ownerDir = path.resolve(process.cwd(), 'owner-review');
  const qaAttempts = new Map<string, StoredExamAttempt>();
  const qaCertificatesById = new Map<string, QaIssuedCertificate>();
  const qaCertificatesByVerifyId = new Map<string, QaIssuedCertificate>();
  let latestQaAttemptId: string | null = null;
  let lastQaConfirmedName: string | null = null;

  const allowedStaticFiles = new Map<string, string>([
    ['Learnbit-Certificate-Preview.pdf', 'application/pdf'],
    ['Learnbit-Certificate-Preview.png', 'image/png'],
    ['Learnbit-Owner-Review.zip', 'application/zip'],
  ]);

  function assertValidPdfBuffer(buf: Buffer, label: string): Buffer {
    if (!Buffer.isBuffer(buf) || buf.length < 100) {
      throw new Error(`${label} produced an empty or truncated PDF buffer.`);
    }
    const header = buf.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new Error(`${label} did not start with %PDF- signature (got "${header}").`);
    }
    return buf;
  }

  function sendValidatedPdf(
    res: Response,
    buf: Buffer,
    filename: string,
    inline = false,
  ): void {
    const verified = assertValidPdfBuffer(buf, filename);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(verified.length));
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${filename}"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.end(verified);
  }

  // Pre-build Question Bank JSON metadata cleanly
  const cachedExport = buildQuestionBankExport();

  router.get('/question-bank', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(cachedExport);
  });

  router.get('/Learnbit-Complete-Question-Bank.pdf', (req: Request, res: Response) => {
    try {
      const diskPath = path.join(ownerDir, 'Learnbit-Complete-Question-Bank.pdf');
      let pdfBuf: Buffer | null = null;
      if (req.query.fresh !== '1' && fs.existsSync(diskPath)) {
        const diskBytes = fs.readFileSync(diskPath);
        if (diskBytes.length > 100 && diskBytes.subarray(0, 5).toString('ascii') === '%PDF-') {
          pdfBuf = diskBytes;
        }
      }
      if (!pdfBuf) {
        pdfBuf = generateCompleteQuestionBankPdfBuffer(cachedExport);
        fs.mkdirSync(ownerDir, { recursive: true });
        fs.writeFileSync(diskPath, pdfBuf);
      }
      sendValidatedPdf(
        res,
        pdfBuf,
        'Learnbit-Complete-Question-Bank.pdf',
        req.query.inline === '1',
      );
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate Question Bank PDF.',
      });
    }
  });

  router.get('/Learnbit-Answer-Key.pdf', (req: Request, res: Response) => {
    try {
      const diskPath = path.join(ownerDir, 'Learnbit-Answer-Key.pdf');
      let pdfBuf: Buffer | null = null;
      if (req.query.fresh !== '1' && fs.existsSync(diskPath)) {
        const diskBytes = fs.readFileSync(diskPath);
        if (diskBytes.length > 100 && diskBytes.subarray(0, 5).toString('ascii') === '%PDF-') {
          pdfBuf = diskBytes;
        }
      }
      if (!pdfBuf) {
        pdfBuf = generateQuickAnswerKeyPdfBuffer(cachedExport);
        fs.mkdirSync(ownerDir, { recursive: true });
        fs.writeFileSync(diskPath, pdfBuf);
      }
      sendValidatedPdf(
        res,
        pdfBuf,
        'Learnbit-Answer-Key.pdf',
        req.query.inline === '1',
      );
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate Answer Key PDF.',
      });
    }
  });

  router.get('/Learnbit-Certificate-Preview.pdf', async (req: Request, res: Response) => {
    try {
      const diskPath = path.join(ownerDir, 'Learnbit-Certificate-Preview.pdf');
      let pdfBuf: Buffer | null = null;
      if (req.query.fresh !== '1' && fs.existsSync(diskPath)) {
        const diskBytes = fs.readFileSync(diskPath);
        if (diskBytes.length > 100 && diskBytes.subarray(0, 5).toString('ascii') === '%PDF-') {
          pdfBuf = diskBytes;
        }
      }
      if (!pdfBuf) {
        const generated = await generateCertificatePdfBuffer({
          certificateId: 'LBT-SAMPLE-PREVIEW-0001',
          verificationId: 'VRF-SAMPLE-PREVIEW-01',
          recipientName: 'Mulla Tahoor Irfan',
          courseTitle: ML_FOUNDATIONS_PROGRAM.title,
          issuedAt: new Date().toISOString(),
          scorePercent: 96,
          showScoreOnPdf: true,
          isSample: true,
          verificationBaseUrl: 'https://learnbitofficial.netlify.app',
        });
        pdfBuf = generated.buffer;
        fs.mkdirSync(ownerDir, { recursive: true });
        fs.writeFileSync(diskPath, pdfBuf);
      }
      sendValidatedPdf(
        res,
        pdfBuf,
        'Learnbit-Certificate-Preview.pdf',
        req.query.inline === '1',
      );
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate Sample Certificate PDF.',
      });
    }
  });

  // =========================================================================
  // ISOLATED QA EXAMINATION ENDPOINTS (In-memory only, never touches student DB)
  // =========================================================================

  router.get('/qa/eligibility', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      eligible: true,
      program: getPublicProgramSummary(ML_FOUNDATIONS_PROGRAM),
      completedLessonsCount: ML_FOUNDATIONS_PROGRAM.requiredLessonKeys.length,
      totalRequiredLessons: ML_FOUNDATIONS_PROGRAM.requiredLessonKeys.length,
      missingLessons: [],
      completedActivities: ML_FOUNDATIONS_PROGRAM.mandatoryActivities.map((a) => a.id),
      missingActivities: [],
      activeAttemptId: null,
      cooldownEndsAt: null,
      attemptsUsedLast24h: 0,
      maxAttemptsPer24h: 99,
      alreadyCertified: false,
      existingCertificateId: null,
      existingVerificationId: null,
      confirmedCertificateName: lastQaConfirmedName,
      reasonCode: 'eligible',
      statusMessage: 'Isolated QA Examination ready for manual owner testing.',
    });
  });

  router.post('/qa/confirm-name', (req: Request, res: Response) => {
    const check = validateCertificateDisplayName(req.body?.fullName);
    if (!check.valid) {
      return res.status(400).json({ error: check.error || 'Invalid certificate name.' });
    }
    lastQaConfirmedName = check.normalized;
    return res.json({
      confirmedCertificateName: check.normalized,
      nameConfirmedAt: new Date().toISOString(),
    });
  });

  router.get('/qa/resume', (_req: Request, res: Response) => {
    // Only resume if explicit attempt exists & active — or return 404 so clicking Start QA Examination begins cleanly
    return res.status(404).json({ error: 'No active QA attempt.' });
  });

  router.post('/qa/start', (req: Request, res: Response) => {
    if (req.body?.honourPledgeAccepted !== true) {
      return res.status(400).json({
        error: 'Please accept the honour pledge before starting the QA assessment.',
      });
    }

    let confirmedName = lastQaConfirmedName || 'QA Owner Reviewer';
    if (typeof req.body?.confirmedName === 'string' && req.body.confirmedName.trim()) {
      const check = validateCertificateDisplayName(req.body.confirmedName);
      if (!check.valid) {
        return res.status(400).json({ error: check.error || 'Invalid certificate name.' });
      }
      confirmedName = check.normalized;
      lastQaConfirmedName = check.normalized;
    }

    const nowMs = Date.now();
    const attemptId = `qa_${generateAttemptId()}`;
    const seed = `qa:${attemptId}:${crypto.randomBytes(8).toString('hex')}`;
    const assignments = buildExamAssignments(seed);

    const attempt: StoredExamAttempt = {
      attemptId,
      uid: 'qa-owner-isolated',
      courseId: ML_FOUNDATIONS_COURSE_ID,
      courseTitle: ML_FOUNDATIONS_PROGRAM.title,
      examConfigVersion: EXAM_CONFIG_VERSION,
      status: 'in_progress',
      seed,
      honourPledgeAcceptedAt: new Date(nowMs).toISOString(),
      startedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + EXAM_DURATION_MINUTES * 60 * 1000).toISOString(),
      submittedAt: null,
      assignments,
      answers: {},
      flaggedIds: [],
      marksEarned: null,
      totalMarks: EXAM_TOTAL_MARKS,
      scorePercent: null,
      correctCount: null,
      incorrectCount: null,
      unansweredCount: null,
      passed: null,
      topicBreakdown: null,
      cooldownEndsAt: null,
      certificateId: null,
      verificationId: null,
      confirmedCertificateName: confirmedName,
      nameConfirmedAt: new Date(nowMs).toISOString(),
    };

    qaAttempts.set(attemptId, attempt);
    latestQaAttemptId = attemptId;

    return res.json({
      resumed: false,
      exam: toActiveExamPayload(attempt, nowMs),
    });
  });

  function applyAnswerPatch(
    attempt: StoredExamAttempt,
    questionId: string,
    selectedIndex: number | null,
    isFlagged?: boolean,
  ) {
    const validQuestion = attempt.assignments.some((a) => a.questionId === questionId);
    if (!validQuestion) return;

    if (selectedIndex === null) {
      delete attempt.answers[questionId];
    } else if (Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex <= 3) {
      attempt.answers[questionId] = selectedIndex;
    }

    if (typeof isFlagged === 'boolean') {
      const flagSet = new Set(attempt.flaggedIds);
      if (isFlagged) flagSet.add(questionId);
      else flagSet.delete(questionId);
      attempt.flaggedIds = Array.from(flagSet);
    }
  }

  function finalizeQaAttempt(
    attempt: StoredExamAttempt,
    expired: boolean,
    req: Request,
  ) {
    if (attempt.status === 'in_progress') {
      const outcome = gradeAttempt(attempt, {
        submittedAtMs: Date.now(),
        expired,
      });
      attempt.status = outcome.status;
      attempt.marksEarned = outcome.marksEarned;
      attempt.scorePercent = outcome.scorePercent;
      attempt.correctCount = outcome.correctCount;
      attempt.incorrectCount = outcome.incorrectCount;
      attempt.unansweredCount = outcome.unansweredCount;
      attempt.passed = outcome.passed;
      attempt.topicBreakdown = outcome.topicBreakdown;
      attempt.cooldownEndsAt = outcome.cooldownEndsAt;
      attempt.submittedAt = outcome.submittedAt;
    }
    return toExamResultSummary(attempt, getLocalOrigin(req));
  }

  router.post('/qa/save-answers', (req: Request, res: Response) => {
    const attemptId = String(req.body?.attemptId || '');
    const attempt = qaAttempts.get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'QA attempt not found.' });
    }
    const nowMs = Date.now();
    if (attempt.status !== 'in_progress' || isAttemptExpired(attempt, nowMs)) {
      const result = finalizeQaAttempt(attempt, true, req);
      return res.status(409).json({
        saved: false,
        expired: true,
        result,
      });
    }

    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    for (const u of updates) {
      if (u && typeof u.questionId === 'string') {
        applyAnswerPatch(
          attempt,
          u.questionId,
          u.selectedIndex === null ? null : Number(u.selectedIndex),
          typeof u.flagged === 'boolean' ? u.flagged : undefined,
        );
      }
    }

    return res.json({
      saved: true,
      expired: false,
      answeredCount: Object.keys(attempt.answers).length,
      serverNow: new Date(nowMs).toISOString(),
      expiresAt: attempt.expiresAt,
    });
  });

  router.post('/qa/submit', (req: Request, res: Response) => {
    const attemptId = String(req.body?.attemptId || '');
    const attempt = qaAttempts.get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'QA attempt not found.' });
    }

    if (attempt.status !== 'in_progress') {
      return res.json({
        alreadySubmitted: true,
        result: toExamResultSummary(attempt, getLocalOrigin(req)),
      });
    }

    const finalUpdates = Array.isArray(req.body?.finalUpdates) ? req.body.finalUpdates : [];
    for (const u of finalUpdates) {
      if (u && typeof u.questionId === 'string') {
        applyAnswerPatch(
          attempt,
          u.questionId,
          u.selectedIndex === null ? null : Number(u.selectedIndex),
          typeof u.flagged === 'boolean' ? u.flagged : undefined,
        );
      }
    }

    const result = finalizeQaAttempt(attempt, isAttemptExpired(attempt), req);
    return res.json({
      alreadySubmitted: false,
      result,
    });
  });

  router.get('/qa/result', (req: Request, res: Response) => {
    const attemptId = String(req.query.attemptId || '');
    const attempt = qaAttempts.get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'QA result not found.' });
    }
    return res.json({
      result: toExamResultSummary(attempt, getLocalOrigin(req)),
    });
  });

  router.get('/qa/latest-session', (_req: Request, res: Response) => {
    const attempt = latestQaAttemptId ? qaAttempts.get(latestQaAttemptId) : null;
    if (!attempt) {
      return res.json({ activeAttempt: null });
    }
    return res.json({
      activeAttempt: {
        attemptId: attempt.attemptId,
        status: attempt.status,
        candidateName: attempt.confirmedCertificateName || 'QA Owner Reviewer',
        startedAt: attempt.startedAt,
        totalQuestions: attempt.assignments.length,
        answeredCount: Object.keys(attempt.answers).length,
      },
    });
  });

  router.get('/qa/latest-answer-key.pdf', (req: Request, res: Response) => {
    try {
      const attempt = latestQaAttemptId ? qaAttempts.get(latestQaAttemptId) : null;
      if (!attempt) {
        return res.status(404).json({
          error: 'No active QA examination session. Start a QA examination first.',
        });
      }
      const buf = generateQaExamAnswerKeyPdfBuffer(attempt);
      sendValidatedPdf(
        res,
        buf,
        'Learnbit-QA-Exam-Answer-Key.pdf',
        req.query.inline === '1',
      );
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate QA Answer Key PDF.',
      });
    }
  });

  router.get('/qa/attempt/:attemptId/answer-key.pdf', (req: Request, res: Response) => {
    try {
      const attempt = qaAttempts.get(String(req.params.attemptId || ''));
      if (!attempt) {
        return res.status(404).json({ error: 'QA exam session not found.' });
      }
      const buf = generateQaExamAnswerKeyPdfBuffer(attempt);
      sendValidatedPdf(
        res,
        buf,
        'Learnbit-QA-Exam-Answer-Key.pdf',
        req.query.inline === '1',
      );
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate QA Answer Key PDF.',
      });
    }
  });

  router.post('/qa/issue', (req: Request, res: Response) => {
    const attemptId = String(req.body?.attemptId || '');
    const attempt = qaAttempts.get(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'QA attempt not found.' });
    }
    if (!attempt.passed) {
      return res.status(400).json({ error: 'QA attempt did not reach the 80% passing score.' });
    }

    if (attempt.certificateId) {
      const existing = qaCertificatesById.get(attempt.certificateId);
      if (existing) {
        return res.json({ alreadyIssued: true, certificate: existing });
      }
    }

    const nameCheck = validateCertificateDisplayName(
      req.body?.confirmedName || attempt.confirmedCertificateName || 'QA Owner Reviewer',
    );
    if (!nameCheck.valid) {
      return res.status(400).json({ error: nameCheck.error || 'Invalid certificate name.' });
    }

    const issuedAt = new Date().toISOString();
    const year = new Date().getUTCFullYear();
    const certificateId = `LBT-QA-${year}-${generateUnpredictableCode(8)}`;
    const verificationId = `VRF-QA-${generateUnpredictableCode(10)}`;
    const signedToken = signQaToken(verificationId, certificateId);
    const localOrigin = getLocalOrigin(req);
    const baseVerify = buildVerificationUrl(verificationId, localOrigin);
    const verificationUrl = `${baseVerify}?sig=${encodeURIComponent(signedToken)}`;

    const record: QaIssuedCertificate = {
      certificateId,
      verificationId,
      uid: attempt.uid,
      attemptId: attempt.attemptId,
      courseId: attempt.courseId,
      courseTitle: attempt.courseTitle,
      recipientName: nameCheck.normalized,
      issuerName: CERT_ISSUER_NAME,
      issuerSignatory: CERT_ISSUER_SIGNATORY,
      issuerTitle: CERT_ISSUER_TITLE,
      scorePercent: attempt.scorePercent ?? 100,
      showScorePublicly: req.body?.showScorePublicly !== false,
      issuedAt,
      templateVersion: CERTIFICATE_TEMPLATE_VERSION,
      examConfigVersion: attempt.examConfigVersion,
      status: 'valid',
      verificationUrl,
      signedToken,
    };

    attempt.certificateId = certificateId;
    attempt.verificationId = verificationId;
    qaCertificatesById.set(certificateId, record);
    qaCertificatesByVerifyId.set(verificationId.toUpperCase(), record);

    return res.json({ alreadyIssued: false, certificate: record });
  });

  router.get('/qa/certificate/:certificateId/pdf', async (req: Request, res: Response) => {
    try {
      const cert = qaCertificatesById.get(String(req.params.certificateId || ''));
      if (!cert) {
        return res.status(404).json({ error: 'QA certificate not found.' });
      }
      const { buffer } = await generateCertificatePdfBuffer({
        certificateId: cert.certificateId,
        verificationId: cert.verificationId,
        recipientName: cert.recipientName,
        courseTitle: cert.courseTitle,
        issuedAt: cert.issuedAt,
        scorePercent: cert.scorePercent,
        showScoreOnPdf: cert.showScorePublicly,
        verificationBaseUrl: getLocalOrigin(req),
        signedToken: cert.signedToken,
        disclaimer:
          'QA DEVELOPMENT TEST CERTIFICATE - ISSUED IN ISOLATED DEV MODE (NOT AN OFFICIAL CREDENTIAL).',
      });

      const filename = buildCertificateFilename(cert.recipientName, cert.certificateId);
      sendValidatedPdf(res, buffer, filename, req.query.inline === '1');
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate QA certificate PDF.',
      });
    }
  });

  router.get('/qa/verify/:verificationId', (req: Request, res: Response) => {
    const rawId = String(req.params.verificationId || '').trim().toUpperCase();
    const cert = qaCertificatesByVerifyId.get(rawId);
    if (!cert) {
      const payload: PublicVerificationResponse = {
        state: 'invalid',
        verified: false,
        message: 'QA test verification ID was not found in the active development session.',
      };
      return res.status(404).json(payload);
    }

    const payload: PublicVerificationResponse = {
      state: 'valid',
      verified: true,
      message:
        'QA Development Test Credential verified in the isolated local session (not a production student credential).',
      certificateId: cert.certificateId,
      verificationId: cert.verificationId,
      recipientName: cert.recipientName,
      courseTitle: cert.courseTitle,
      issuerName: cert.issuerName,
      issuedAt: cert.issuedAt,
      scorePercent: cert.showScorePublicly ? cert.scorePercent : null,
      showScorePublicly: cert.showScorePublicly,
      templateVersion: cert.templateVersion,
      examConfigVersion: cert.examConfigVersion,
      disclaimer:
        'Development-only QA verification record. Never stored in Learnbit production databases.',
      unproctoredNotice: UNPROCTORED_EXAM_NOTICE,
    };
    return res.json(payload);
  });

  // Static owner-review preview assets
  router.get('/:filename', (req: Request, res: Response) => {
    const name = path.basename(String(req.params.filename || ''));
    const mime = allowedStaticFiles.get(name);
    if (!mime) return res.status(404).type('text/plain').send('Not Found');
    const target = path.join(ownerDir, name);
    if (!fs.existsSync(target)) return res.status(404).type('text/plain').send('Asset missing');
    res.setHeader('Content-Type', mime);
    const inline = req.query.inline === '1';
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${name}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(target);
  });

  return router;
}
