import {mountBilling} from './billingRouter';
import express, { type Request, type Response, type Router } from 'express';
import cors from 'cors';
import {
  markUidTokensRevokedLocally,
  sendAuthFailureResponse,
  verifyRequestPrincipal,
} from './authVerify';
import { getFirebaseAdminDiagnostic } from './firebaseAdmin';
import { defaultQuotaStore, type QuotaStore } from './quotaStore';
import {
  generateChatReply,
  generateCodeReview,
  generateInterviewResponse,
  generatePracticeQuestions,
  generateProgressiveHint,
  getTutorConfig,
  TutorError,
  type HistoryTurn,
  type ServerTutorContext,
} from './geminiTutor';
import { isStorageUnavailableError } from './blobAdapter';
import { defaultCertStore, type CertificationStore } from './certStore';
import {
  createCertificatesRouter,
  createExamRouter,
  createVerifyRouter,
} from './certRouter';
import { createAdminRouter } from './admin/adminRouter';
import { defaultAdminStore, type AdminStore } from './admin/adminStore';
import { createStudentOperationalRouter } from './studentRouter';
import { AdminPhase03Store, type AiErrorCategory, type AiFeatureBucket } from './admin/adminPhase03Store';

function sanitizeFlatRecord(
  input: unknown,
  maxKeys = 16,
): Record<string, string | number | boolean | null> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
  const entries = Object.entries(input as Record<string, unknown>).slice(0, maxKeys);
  for (const [k, v] of entries) {
    const safeKey = String(k).slice(0, 48);
    if (/token|key|secret|password|email|phone|rows|dataset|raw/i.test(safeKey)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[safeKey] = Number(v.toFixed(4));
    else if (typeof v === 'boolean') out[safeKey] = v;
    else if (v === null) out[safeKey] = null;
    else if (typeof v === 'string') out[safeKey] = v.slice(0, 120);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeContext(raw: unknown): ServerTutorContext {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const c = raw as Record<string, unknown>;
  const language = c.language === 'hinglish' ? 'hinglish' : 'english';
  const experienceLevel =
    c.experienceLevel === 'intermediate' || c.experienceLevel === 'advanced'
      ? c.experienceLevel
      : 'beginner';

  const refs = Array.isArray(c.curriculumRefs)
    ? c.curriculumRefs
        .filter((r): r is { title: string; route: string; kind: string } => {
          return (
            Boolean(r) &&
            typeof r === 'object' &&
            typeof (r as { title?: unknown }).title === 'string' &&
            typeof (r as { route?: unknown }).route === 'string' &&
            (r as { route: string }).route.startsWith('/')
          );
        })
        .slice(0, 6)
        .map((r) => ({
          title: r.title.slice(0, 100),
          route: r.route.slice(0, 120),
          kind: String(r.kind || 'lesson').slice(0, 32),
        }))
    : undefined;

  return {
    pageType: typeof c.pageType === 'string' ? c.pageType.slice(0, 40) : 'general',
    route: typeof c.route === 'string' && c.route.startsWith('/') ? c.route.slice(0, 120) : undefined,
    moduleId: typeof c.moduleId === 'string' ? c.moduleId.slice(0, 64) : undefined,
    moduleTitle: typeof c.moduleTitle === 'string' ? c.moduleTitle.slice(0, 120) : undefined,
    lessonId: typeof c.lessonId === 'string' ? c.lessonId.slice(0, 64) : undefined,
    lessonTitle: typeof c.lessonTitle === 'string' ? c.lessonTitle.slice(0, 120) : undefined,
    algorithm: typeof c.algorithm === 'string' ? c.algorithm.slice(0, 80) : undefined,
    language,
    experienceLevel,
    learningObjective:
      typeof c.learningObjective === 'string' ? c.learningObjective.slice(0, 240) : undefined,
    parameters: sanitizeFlatRecord(c.parameters),
    metrics: sanitizeFlatRecord(c.metrics ?? c.modelMetrics),
    codeSnippet: typeof c.codeSnippet === 'string' ? c.codeSnippet.slice(0, 2200) : undefined,
    errorMessage: typeof c.errorMessage === 'string' ? c.errorMessage.slice(0, 600) : undefined,
    outputExcerpt: typeof c.outputExcerpt === 'string' ? c.outputExcerpt.slice(0, 600) : undefined,
    curriculumRefs: refs,
  };
}

function sanitizeHistory(raw: unknown): HistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { role: 'user' | 'model'; text: string } =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as { role?: unknown }).role === 'user' || (item as { role?: unknown }).role === 'model') &&
        typeof (item as { text?: unknown }).text === 'string' &&
        (item as { text: string }).text.trim().length > 0,
    )
    .slice(-10)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 1200) }));
}

export function buildAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    'https://learnbitofficial.netlify.app',
    'https://ml-learn.netlify.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  for (const envUrl of [
    process.env.PUBLIC_SITE_URL,
    process.env.APP_URL,
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    process.env.DEPLOY_URL,
  ]) {
    if (envUrl) {
      try {
        allowed.add(new URL(envUrl).origin);
      } catch {
        // Ignore malformed URL
      }
    }
  }
  return allowed;
}

const NETLIFY_DEPLOY_PREVIEW_RE = /^https:\/\/deploy-preview-\d+--(?:learnbitofficial|ml-learn)\.netlify\.app$/i;

export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: Set<string> = buildAllowedOrigins(),
): boolean {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  if (NETLIFY_DEPLOY_PREVIEW_RE.test(origin)) return true;
  return false;
}

function sendError(res: Response, err: unknown) {
  if (err instanceof TutorError) {
    return res.status(err.status).json({
      error: err.message,
      code: err.code,
      unavailable: err.code === 'ai_unavailable',
    });
  }
  console.error('Learnbit Tutor API error:', err instanceof Error ? err.message : err);
  return res.status(500).json({
    error: 'Unexpected error while handling your tutor request.',
    code: 'upstream_error',
  });
}

export function createAuthRouter(certStore: CertificationStore = defaultCertStore): Router {
  const router = express.Router();

  router.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, private');
    next();
  });

  router.post('/revoke-sessions', async (req: Request, res: Response) => {
    const principal = await verifyRequestPrincipal(req);
    if (!principal.isAuthenticated || !principal.uid) {
      return sendAuthFailureResponse(res, principal, 'Please sign in to manage sessions.');
    }

    markUidTokensRevokedLocally(principal.uid);
    return res.json({
      ok: true,
      mode: 'local_and_process',
      revokedAt: new Date().toISOString(),
    });
  });

  router.post('/delete-user-data', async (req: Request, res: Response) => {
    try {
      const principal = await verifyRequestPrincipal(req);
      if (!principal.isAuthenticated || !principal.uid) {
        return sendAuthFailureResponse(res, principal, 'Please sign in to remove account records.');
      }

      markUidTokensRevokedLocally(principal.uid);
      await certStore.deleteUserData(principal.uid);
      return res.json({ ok: true });
    } catch (err) {
      if (isStorageUnavailableError(err)) {
        return res.status(503).json({
          error: err.message,
          code: 'storage_unavailable',
        });
      }
      return res.status(500).json({
        error: 'Unable to delete account certification records.',
        code: 'delete_failed',
      });
    }
  });

  return router;
}

export function createTutorRouter(
  quotaStore: QuotaStore = defaultQuotaStore,
  certStore: CertificationStore = defaultCertStore,
  adminStore: AdminStore = defaultAdminStore,
  phase03Store?: AdminPhase03Store,
): Router {
  const router = express.Router();
  const mapTutorErrorCode = (err: unknown): AiErrorCategory => {
    if (!(err instanceof TutorError)) return 'upstream_error';
    if (err.code === 'ai_unavailable') return 'unavailable';
    if (err.code === 'rate_limited') return 'rate_limited';
    if (err.code === 'timeout') return 'timeout';
    if (err.code === 'invalid_input') return 'invalid_input';
    return 'upstream_error';
  };
  const trackAi = (
    feature: AiFeatureBucket,
    startedAt: number,
    success: boolean,
    errorCategory?: AiErrorCategory,
    dedupeKey?: string,
  ) => {
    if (!phase03Store) return;
    void phase03Store.recordAiRequestMetric({
      feature,
      success,
      latencyMs: Date.now() - startedAt,
      errorCategory,
      dedupeKey,
    });
  };

  router.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get('/health', (_req: Request, res: Response) => {
    const cfg = getTutorConfig();
    const authDiag = getFirebaseAdminDiagnostic();
    res.json({
      ok: true,
      status: cfg.available ? 'ready' : 'unavailable',
      aiEnabled: cfg.aiEnabled,
      hasApiKey: cfg.hasApiKey,
      model: cfg.model,
      maxInputLength: cfg.maxInputLength,
      maxOutputTokens: cfg.maxOutputTokens,
      authConfigured: authDiag.hasProjectId || authDiag.hasApiKey,
      storagePersistenceMode: certStore.getPersistenceMode(),
      timestamp: new Date().toISOString(),
    });
  });

  async function requireAuth(
    req: Request,
    res: Response,
    blockDuringExam = true,
    feature: 'chat' | 'practice' | 'interview' = 'chat',
  ) {
    const principal = await verifyRequestPrincipal(req);
    if (!principal.isAuthenticated || !principal.uid) {
      sendAuthFailureResponse(res, principal, 'Please sign in to use Ask Bitty.');
      return null;
    }
    const settings = await adminStore.getPlatformSettings();
    if (settings.maintenanceMode || !settings.allowAiTutor) {
      res.status(503).json({
        error: settings.maintenanceMessage || 'Ask Bitty live tutoring is temporarily paused.',
        code: 'ai_paused',
        unavailable: true,
      });
      return null;
    }
    if (feature === 'practice' && !settings.allowPracticeGeneration) {
      res.status(503).json({
        error: 'AI practice generation is temporarily paused. Switch to curated Learnbit questions.',
        code: 'practice_paused',
        unavailable: true,
      });
      return null;
    }
    if (feature === 'interview' && !settings.allowMockInterviews) {
      res.status(503).json({
        error: 'AI mock interviews are temporarily paused.',
        code: 'interview_paused',
        unavailable: true,
      });
      return null;
    }
    const aiRestricted = await adminStore.isUserFeatureRestricted(principal.uid, 'ai_restriction');
    if (aiRestricted.restricted) {
      res.status(403).json({
        error: aiRestricted.studentReason || 'AI tutoring access is currently restricted for this account.',
        code: 'account_restricted',
        studentReason: aiRestricted.studentReason,
        expiresAt: aiRestricted.expiresAt ?? null,
      });
      return null;
    }
    if (await adminStore.isUserAiRestricted(principal.uid)) {
      res.status(403).json({
        error: 'AI tutoring access is currently restricted for this account.',
        code: 'ai_restricted',
      });
      return null;
    }
    if (blockDuringExam) {
      try {
        if (await certStore.isExamActiveForUserAsync(principal.uid)) {
          res.status(403).json({
            error:
              'Ask Bitty is paused while your formal final examination is in progress. Submit your exam to resume tutoring.',
            code: 'exam_active',
            examActive: true,
          });
          return null;
        }
      } catch (err) {
        if (isStorageUnavailableError(err)) {
          res.status(503).json({
            error: err.message,
            code: 'storage_unavailable',
          });
          return null;
        }
        throw err;
      }
    }
    return principal;
  }

  router.get('/usage', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res, false);
      if (!principal) return;
      const usage = await quotaStore.getUsage(principal.clientKey);
      const cfg = getTutorConfig();
      res.json({
        usage,
        available: cfg.available,
        model: cfg.model,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/chat', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res);
      if (!principal) return;

      const cfg = getTutorConfig();
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (!prompt) {
        return res.status(400).json({ error: 'Please enter a question.', code: 'invalid_input' });
      }
      if (prompt.length > cfg.maxInputLength) {
        return res.status(400).json({
          error: `Your question is too long (maximum ${cfg.maxInputLength} characters).`,
          code: 'invalid_input',
        });
      }

      if (!cfg.available) {
        return res.status(503).json({
          error: cfg.aiEnabled
            ? 'Ask Bitty live tutoring is temporarily unavailable. Please explore the related Learnbit learning resources below.'
            : 'Ask Bitty live tutoring is temporarily paused.',
          code: 'ai_unavailable',
          unavailable: true,
        });
      }

      const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
      const quota = await quotaStore.reserve(principal.clientKey, 'chat', requestId);
      if (!quota.allowed) {
        return res.status(quota.duplicate ? 409 : 429).json({
          error: quota.reason,
          code: quota.duplicate ? 'duplicate_request' : 'rate_limited',
          limitReached: !quota.duplicate,
          usage: quota.usage,
        });
      }

      const startedAt = Date.now();
      try {
        const context = sanitizeContext(req.body?.context);
        const history = sanitizeHistory(req.body?.chatHistory);
        const reply = await generateChatReply(prompt, context, history);
        trackAi('chat', startedAt, true, 'none', requestId);
        res.json({ reply, usage: quota.usage, model: cfg.model });
      } catch (err) {
        quota.rollback();
        trackAi('chat', startedAt, false, mapTutorErrorCode(err), requestId);
        sendError(res, err);
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/explain', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res);
      if (!principal) return;

      const cfg = getTutorConfig();
      const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 300) : '';
      if (!topic) {
        return res.status(400).json({ error: 'Topic is required.', code: 'invalid_input' });
      }
      if (!cfg.available) {
        return res.status(503).json({
          error: 'Live explanations are temporarily unavailable. Explore the related Learnbit learning resources below.',
          code: 'ai_unavailable',
          unavailable: true,
        });
      }

      const explainRequestId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
      const quota = await quotaStore.reserve(
        principal.clientKey,
        'chat',
        explainRequestId,
      );
      if (!quota.allowed) {
        return res.status(quota.duplicate ? 409 : 429).json({
          error: quota.reason,
          limitReached: !quota.duplicate,
          usage: quota.usage,
        });
      }

      const startedAt = Date.now();
      try {
        const context = sanitizeContext(req.body?.context);
        if (req.body?.language === 'hinglish') context.language = 'hinglish';
        const reply = await generateChatReply(
          `Explain "${topic}" simply with an everyday example based on what I am viewing.`,
          context,
          [],
        );
        trackAi('explain', startedAt, true, 'none', explainRequestId);
        res.json({ reply, usage: quota.usage });
      } catch (err) {
        quota.rollback();
        trackAi('explain', startedAt, false, mapTutorErrorCode(err), explainRequestId);
        sendError(res, err);
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/hint', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res);
      if (!principal) return;

      const cfg = getTutorConfig();
      const taskDescription =
        typeof req.body?.taskDescription === 'string' ? req.body.taskDescription.trim().slice(0, 1000) : '';
      if (!taskDescription) {
        return res.status(400).json({ error: 'Task description is required.', code: 'invalid_input' });
      }
      const rawLevel = Number(req.body?.hintLevel);
      const hintLevel = ([1, 2, 3, 4].includes(rawLevel) ? rawLevel : 1) as 1 | 2 | 3 | 4;

      if (!cfg.available) {
        return res.status(503).json({
          error: 'Live hints are currently unavailable. Use built-in step hints or Learnbit learning resources.',
          code: 'ai_unavailable',
          unavailable: true,
        });
      }

      const hintRequestId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
      const quota = await quotaStore.reserve(
        principal.clientKey,
        'chat',
        hintRequestId,
      );
      if (!quota.allowed) {
        return res.status(quota.duplicate ? 409 : 429).json({
          error: quota.reason,
          limitReached: !quota.duplicate,
          usage: quota.usage,
        });
      }

      const startedAt = Date.now();
      try {
        const reply = await generateProgressiveHint({
          taskDescription,
          hintLevel,
          codeSnippet: typeof req.body?.codeSnippet === 'string' ? req.body.codeSnippet.slice(0, 1800) : undefined,
          errorMessage: typeof req.body?.errorMessage === 'string' ? req.body.errorMessage.slice(0, 500) : undefined,
          language: req.body?.language === 'hinglish' ? 'hinglish' : 'english',
          experienceLevel:
            req.body?.experienceLevel === 'intermediate' || req.body?.experienceLevel === 'advanced'
              ? req.body.experienceLevel
              : 'beginner',
        });
        trackAi('hint', startedAt, true, 'none', hintRequestId);
        res.json({ reply, hintLevel, usage: quota.usage });
      } catch (err) {
        quota.rollback();
        trackAi('hint', startedAt, false, mapTutorErrorCode(err), hintRequestId);
        sendError(res, err);
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/code-review', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res);
      if (!principal) return;

      const cfg = getTutorConfig();
      const modeRaw = String(req.body?.mode || 'review_solution');
      const mode = (
        ['explain_code', 'explain_error', 'review_solution', 'explain_output'].includes(modeRaw)
          ? modeRaw
          : 'review_solution'
      ) as 'explain_code' | 'explain_error' | 'review_solution' | 'explain_output';

      const codeSnippet = typeof req.body?.codeSnippet === 'string' ? req.body.codeSnippet.slice(0, 2200) : undefined;
      const errorMessage = typeof req.body?.errorMessage === 'string' ? req.body.errorMessage.slice(0, 600) : undefined;
      const outputExcerpt =
        typeof req.body?.outputExcerpt === 'string' ? req.body.outputExcerpt.slice(0, 600) : undefined;

      if (!codeSnippet && !errorMessage && !outputExcerpt) {
        return res.status(400).json({
          error: 'Please share a code excerpt, error message, or output snippet.',
          code: 'invalid_input',
        });
      }
      if (!cfg.available) {
        return res.status(503).json({
          error: 'Live AI code mentoring is not connected yet.',
          code: 'ai_unavailable',
          unavailable: true,
        });
      }

      const reviewRequestId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
      const quota = await quotaStore.reserve(
        principal.clientKey,
        'chat',
        reviewRequestId,
      );
      if (!quota.allowed) {
        return res.status(quota.duplicate ? 409 : 429).json({
          error: quota.reason,
          limitReached: !quota.duplicate,
          usage: quota.usage,
        });
      }

      const startedAt = Date.now();
      try {
        const reply = await generateCodeReview({
          mode,
          codeSnippet,
          errorMessage,
          outputExcerpt,
          taskDescription:
            typeof req.body?.taskDescription === 'string' ? req.body.taskDescription.slice(0, 600) : undefined,
          language: req.body?.language === 'hinglish' ? 'hinglish' : 'english',
          experienceLevel:
            req.body?.experienceLevel === 'intermediate' || req.body?.experienceLevel === 'advanced'
              ? req.body.experienceLevel
              : 'beginner',
        });
        trackAi('code_review', startedAt, true, 'none', reviewRequestId);
        res.json({ reply, mode, usage: quota.usage });
      } catch (err) {
        quota.rollback();
        trackAi('code_review', startedAt, false, mapTutorErrorCode(err), reviewRequestId);
        sendError(res, err);
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/generate-practice', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res, true, 'practice');
      if (!principal) return;

      const cfg = getTutorConfig();
      const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 120) : 'Machine Learning';
      const difficulty = (
        req.body?.difficulty === 'intermediate' || req.body?.difficulty === 'advanced'
          ? req.body.difficulty
          : 'beginner'
      ) as 'beginner' | 'intermediate' | 'advanced';
      const rawCount = Number(req.body?.count);
      const count = (rawCount === 10 ? 10 : rawCount === 15 ? 15 : 5) as 5 | 10 | 15;
      const allowedTypes = [
        'mixed',
        'mcq',
        'true_false',
        'numerical',
        'scenario',
        'predict_output',
        'identify_mistake',
      ];
      const questionType = (
        allowedTypes.includes(String(req.body?.questionType)) ? String(req.body?.questionType) : 'mixed'
      ) as 'mixed' | 'mcq' | 'true_false' | 'numerical' | 'scenario' | 'predict_output' | 'identify_mistake';

      if (!cfg.available) {
        return res.status(503).json({
          error: 'Live practice generation is temporarily unavailable. Switch to curated Learnbit questions.',
          code: 'ai_unavailable',
          unavailable: true,
        });
      }

      const practiceRequestId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
      const quota = await quotaStore.reserve(
        principal.clientKey,
        'practice',
        practiceRequestId,
      );
      if (!quota.allowed) {
        return res.status(quota.duplicate ? 409 : 429).json({
          error: quota.reason,
          limitReached: !quota.duplicate,
          usage: quota.usage,
        });
      }

      const startedAt = Date.now();
      try {
        const questions = await generatePracticeQuestions({
          topic,
          difficulty,
          count,
          questionType,
          language: req.body?.language === 'hinglish' ? 'hinglish' : 'english',
        });
        trackAi('practice', startedAt, true, 'none', practiceRequestId);
        res.json({
          questions,
          label: 'AI-generated practice',
          usage: quota.usage,
        });
      } catch (err) {
        quota.rollback();
        trackAi('practice', startedAt, false, mapTutorErrorCode(err), practiceRequestId);
        sendError(res, err);
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/interview', async (req: Request, res: Response) => {
    try {
      const principal = await requireAuth(req, res, true, 'interview');
      if (!principal) return;

      const cfg = getTutorConfig();
      const actionRaw = String(req.body?.action || 'next_question');
      const action = (
        ['next_question', 'evaluate_answer', 'final_summary'].includes(actionRaw)
          ? actionRaw
          : 'next_question'
      ) as 'next_question' | 'evaluate_answer' | 'final_summary';

      const track = typeof req.body?.track === 'string' ? req.body.track.trim().slice(0, 100) : 'Beginner ML';
      const difficulty = (
        req.body?.difficulty === 'intermediate' || req.body?.difficulty === 'advanced'
          ? req.body.difficulty
          : 'beginner'
      ) as 'beginner' | 'intermediate' | 'advanced';
      const totalQuestions = Number(req.body?.totalQuestions) === 10 ? 10 : 5;
      const questionNumber = Math.max(1, Math.min(totalQuestions, Number(req.body?.questionNumber) || 1));

      if (!cfg.available) {
        return res.status(503).json({
          error: 'Live mock interviews are temporarily unavailable. You can still practice with curated quizzes and Smart Revision.',
          code: 'ai_unavailable',
          unavailable: true,
        });
      }

      let rollback: (() => void) | undefined;
      let usage = await quotaStore.getUsage(principal.clientKey);
      if (action === 'next_question' && questionNumber === 1) {
        const quota = await quotaStore.reserve(
          principal.clientKey,
          'interview',
          typeof req.body?.requestId === 'string' ? req.body.requestId : undefined,
        );
        if (!quota.allowed) {
          return res.status(quota.duplicate ? 409 : 429).json({
            error: quota.reason,
            code: quota.duplicate ? 'duplicate_request' : 'rate_limited',
            limitReached: !quota.duplicate,
            usage: quota.usage,
          });
        }
        rollback = quota.rollback;
        usage = quota.usage;
      }

      if (action === 'evaluate_answer') {
        const answer = typeof req.body?.studentAnswer === 'string' ? req.body.studentAnswer.trim() : '';
        if (!answer) {
          return res.status(400).json({ error: 'Please write an answer before submitting.', code: 'invalid_input' });
        }
      }

      const interviewRequestId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
      const startedAt = Date.now();
      try {
        const result = await generateInterviewResponse({
          action,
          track,
          difficulty,
          language: req.body?.language === 'hinglish' ? 'hinglish' : 'english',
          questionNumber,
          totalQuestions,
          previousQuestions: Array.isArray(req.body?.previousQuestions)
            ? req.body.previousQuestions.slice(0, 10).map(String)
            : [],
          currentQuestion:
            typeof req.body?.currentQuestion === 'string' ? req.body.currentQuestion.slice(0, 500) : undefined,
          studentAnswer:
            typeof req.body?.studentAnswer === 'string' ? req.body.studentAnswer.slice(0, 2000) : undefined,
          transcriptSummary: Array.isArray(req.body?.transcriptSummary)
            ? req.body.transcriptSummary.slice(0, 10)
            : undefined,
        });
        trackAi('interview', startedAt, true, 'none', interviewRequestId);
        res.json({ ...result, usage, guidanceLabel: 'Educational practice guidance' });
      } catch (err) {
        if (rollback) rollback();
        trackAi('interview', startedAt, false, mapTutorErrorCode(err), interviewRequestId);
        sendError(res, err);
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}

export function createTutorApp(
  quotaStore: QuotaStore = defaultQuotaStore,
  certStore: CertificationStore = defaultCertStore,
  adminStore: AdminStore = defaultAdminStore,
  principalVerifier?: typeof verifyRequestPrincipal,
) {
  const app = express();
  const allowedOrigins = buildAllowedOrigins();

  const apiCorsReject = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/.netlify/functions/') &&
      req.path !== '/tutor' &&
      !req.path.startsWith('/tutor/')
    ) {
      return next();
    }
    const origin = req.headers.origin;
    if (origin && !isOriginAllowed(origin, allowedOrigins)) {
      return res.status(403).json({
        error: 'Origin not allowed.',
        code: 'cors_rejected',
      });
    }
    return next();
  };

  app.use(apiCorsReject);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, allowedOrigins)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );

  mountBilling(app,certStore,adminStore,principalVerifier);
  app.use(express.json({ limit: '100kb' }));

  const phase03Store = new AdminPhase03Store({
    backend: adminStore.getBackend(),
    adminStore,
    certStore,
  });

  const tutorRouter = createTutorRouter(quotaStore, certStore, adminStore, phase03Store);
  const examRouter = createExamRouter(certStore, adminStore, principalVerifier);
  const certificatesRouter = createCertificatesRouter(certStore, adminStore, principalVerifier);
  const verifyRouter = createVerifyRouter(certStore);
  const authRouter = createAuthRouter(certStore);
  const adminRouter = createAdminRouter(adminStore, certStore, quotaStore, undefined, phase03Store, principalVerifier);
  const studentRouter = createStudentOperationalRouter(adminStore, certStore, phase03Store, principalVerifier);

  // Mount under both standard /api/* paths and Netlify Functions redirected paths
  app.use('/api/tutor', tutorRouter);
  app.use('/.netlify/functions/tutor/tutor', tutorRouter);
  app.use('/.netlify/functions/tutor', tutorRouter);
  app.use('/tutor', tutorRouter);

  app.use('/api/exam', examRouter);
  app.use('/.netlify/functions/tutor/exam', examRouter);

  app.use('/api/certificates', certificatesRouter);
  app.use('/.netlify/functions/tutor/certificates', certificatesRouter);

  app.use('/api/verify', verifyRouter);
  app.use('/.netlify/functions/tutor/verify', verifyRouter);

  app.use('/api/auth', authRouter);
  app.use('/.netlify/functions/tutor/auth', authRouter);

  app.use('/api/admin', adminRouter);
  app.use('/.netlify/functions/tutor/admin', adminRouter);

  app.use('/api', studentRouter);
  app.use('/.netlify/functions/tutor', studentRouter);

  // Guarantee JSON 404 for unmatched API and Netlify function paths
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (
      req.path.startsWith('/api/') ||
      req.path === '/api' ||
      req.path.startsWith('/.netlify/functions/')
    ) {
      return res.status(404).json({
        error: 'API endpoint not found.',
        code: 'not_found',
      });
    }
    return next();
  });

  // Guarantee sanitized JSON error responses for API routes (never HTML / stack traces)
  app.use(
    (err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (
        !req.path.startsWith('/api/') &&
        !req.path.startsWith('/.netlify/functions/') &&
        !req.path.startsWith('/tutor')
      ) {
        return next(err);
      }
      if (res.headersSent) {
        return next(err);
      }
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      if (safeStatus === 400 && (err as { type?: string })?.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON request body.', code: 'invalid_json' });
      }
      console.error('[apiApp] Unhandled API error:', err instanceof Error ? err.message : err);
      return res.status(safeStatus).json({
        error: 'An unexpected error occurred while processing the request.',
        code: 'internal_error',
      });
    },
  );

  return app;
}
