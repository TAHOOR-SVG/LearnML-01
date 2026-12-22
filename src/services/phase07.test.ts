import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  buildPrivacySafePayload,
  extractPreviewSnippet,
  scrubSensitiveText,
} from '../tutor/contextSanitizer';
import {
  retrieveCurriculumRefs,
  validateInternalRoute,
} from '../tutor/curriculumIndex';
import {
  extractFirstPythonCodeBlock,
  getHintLevelLabel,
  getNextHintLevel,
  sanitizeMarkdownUrl,
  scorePracticeSession,
  validatePracticeQuestions,
} from '../tutor/validators';
import { buildPersonalisedRevisionPlan } from '../tutor/revisionEngine';
import { QuotaStore } from '../server/quotaStore';
import { createTutorApp } from '../server/apiApp';

test('contextSanitizer scrubs secrets, tokens, emails, phones, and sensitive keys', () => {
  const raw =
    'Contact me at student@example.com or +91 9876543210. Key AIzaSyABCDEFGHIJKLMNOPQRSTUVWX sk-1234567890abcdefghij Bearer eyJhbGciOiJIUzI1NiJ9.abc';
  const result = scrubSensitiveText(raw);
  assert.ok(!result.text.includes('student@example.com'));
  assert.ok(!result.text.includes('AIzaSyABCDEFGHIJKLMNOPQRSTUVWX'));
  assert.ok(!result.text.includes('sk-1234567890abcdefghij'));
  assert.ok(!result.text.includes('Bearer eyJhbGciOiJIUzI1NiJ9.abc'));
  assert.ok(result.redactedCount >= 4);

  const payload = buildPrivacySafePayload({
    pageType: 'studio',
    route: '/studio/workspace',
    algorithm: 'Random Forest',
    language: 'hinglish',
    experienceLevel: 'beginner',
    learningObjective: 'Check overfitting',
    parameters: {
      max_depth: 6,
      rawRows: 'secret data',
      api_key: 'AIza1234567890123456789012',
      email: 'alice@example.com',
      notes: 'private study note',
    } as Record<string, string | number | boolean | null>,
    metrics: {
      accuracy: 0.912345,
      f1: 0.88421,
      datasetRows: 500,
    } as Record<string, string | number | boolean | null>,
    codeSnippet: 'print("should stay excluded without allowCodeSnippet")',
  });

  assert.equal(payload.parameters?.max_depth, 6);
  assert.equal('rawRows' in (payload.parameters || {}), false);
  assert.equal('api_key' in (payload.parameters || {}), false);
  assert.equal('email' in (payload.parameters || {}), false);
  assert.equal('notes' in (payload.parameters || {}), false);
  assert.equal(payload.metrics?.accuracy, 0.9123);
  assert.equal('datasetRows' in (payload.metrics || {}), false);
  assert.equal(payload.codeSnippet, undefined);

  const withCode = buildPrivacySafePayload(
    {
      pageType: 'playground',
      language: 'english',
      experienceLevel: 'beginner',
      codeSnippet: 'print(1 + 2)',
    },
    { allowCodeSnippet: true },
  );
  assert.equal(withCode.codeSnippet, 'print(1 + 2)');

  const detached = buildPrivacySafePayload({
    pageType: 'lesson',
    moduleId: 'm01',
    lessonId: 'l01',
    language: 'english',
    experienceLevel: 'intermediate',
    contextDetached: true,
    codeSnippet: 'secret = 1',
  });
  assert.equal(detached.pageType, 'general');
  assert.equal(detached.moduleId, undefined);
  assert.equal(detached.codeSnippet, undefined);

  const longCode = Array.from({ length: 60 }, (_, i) => `line_${i} = ${i}`).join('\n');
  const preview = extractPreviewSnippet(`${longCode}\n# email@test.com`, 10);
  assert.equal(preview.text.split('\n').length, 10);
});

test('curriculumIndex retrieves relevant LearnML refs and strictly allowlists routes', () => {
  const linRegRefs = retrieveCurriculumRefs('linear regression slope intercept', 5);
  assert.ok(linRegRefs.length > 0);
  assert.ok(
    linRegRefs.some((r) => r.route.includes('linear-regression') || r.title.toLowerCase().includes('linear regression')),
  );

  const overfitRefs = retrieveCurriculumRefs('overfitting underfitting bias variance', 5);
  assert.ok(overfitRefs.length > 0);

  assert.equal(validateInternalRoute('/learn/m01-intro-ai/what-is-ai'), true);
  assert.equal(validateInternalRoute('/visualise/linear-regression'), true);
  assert.equal(validateInternalRoute('/practice/interview'), true);
  assert.equal(validateInternalRoute('/build/python'), true);

  assert.equal(validateInternalRoute('/nonexistent-fake-route'), false);
  assert.equal(validateInternalRoute('//evil.example.com'), false);
  assert.equal(validateInternalRoute('javascript:alert(1)'), false);
  assert.equal(validateInternalRoute('https://evil.example.com'), false);
});

test('validators check practice questions, scoring, hints, and safe markdown links', () => {
  const outcome = validatePracticeQuestions([
    {
      id: 'ok-1',
      type: 'mcq',
      topic: 'Overfitting',
      difficulty: 'beginner',
      question: 'Which symptom best indicates overfitting in a supervised ML model?',
      options: [
        'Low training error and high test error',
        'High training error and high test error',
        'Identical low error on train and test',
        'Zero training samples available',
      ],
      correctIndex: 0,
      explanation: 'Overfitting memorizes training noise, hurting unseen test performance.',
      hint: 'Compare training versus unseen test error.',
    },
    {
      id: 'ok-num',
      type: 'numerical',
      topic: 'Metrics',
      difficulty: 'beginner',
      question: 'If TP=8 and FN=2, what is the recall of the classifier?',
      options: ['0.2', '0.5', '0.8', '1.0'],
      correctIndex: 2,
      explanation: 'Recall = TP / (TP + FN) = 8 / 10 = 0.8.',
    },
    // Duplicates ok-1
    {
      id: 'dup-1',
      type: 'mcq',
      topic: 'Overfitting',
      question: 'Which symptom best indicates overfitting in a supervised ML model?',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanation: 'Duplicate prompt should be rejected.',
    },
    // Duplicate options
    {
      id: 'dup-opt',
      type: 'mcq',
      topic: 'Basics',
      question: 'Which option is duplicated here?',
      options: ['Same', 'same', 'Other'],
      correctIndex: 0,
      explanation: 'Should be rejected for duplicate options.',
    },
    // Out of bounds index
    {
      id: 'oob',
      type: 'mcq',
      topic: 'Basics',
      question: 'Which index is out of range for these options?',
      options: ['Yes', 'No'],
      correctIndex: 4,
      explanation: 'Should be rejected for out-of-range index.',
    },
    // Non-numeric numerical answer
    {
      id: 'bad-num',
      type: 'numerical',
      topic: 'Metrics',
      question: 'Compute the exact recall from TP=4 and FN=4.',
      options: ['Very high', 'Medium', 'Low'],
      correctIndex: 0,
      explanation: 'Should be rejected because correct answer lacks a number.',
    },
    // Missing explanation
    {
      id: 'no-exp',
      type: 'true_false',
      topic: 'Basics',
      question: 'Supervised learning always uses labeled examples.',
      options: ['True', 'False'],
      correctIndex: 0,
      explanation: '',
    },
  ]);

  assert.equal(outcome.validQuestions.length, 2);
  assert.equal(outcome.rejectedCount, 5);

  const scored = scorePracticeSession(
    [
      { id: 'q1', topic: 'Overfitting', correctIndex: 0 },
      { id: 'q2', topic: 'Overfitting', correctIndex: 1 },
      { id: 'q3', topic: 'Metrics', correctIndex: 2 },
    ],
    { q1: 1, q2: 0, q3: 2 },
  );
  assert.equal(scored.correctCount, 1);
  assert.equal(scored.totalQuestions, 3);
  assert.equal(scored.percentage, 33);
  assert.deepEqual(scored.weakTopics, ['Overfitting']);
  assert.deepEqual(scored.strongTopics, ['Metrics']);

  assert.equal(getNextHintLevel(0), 1);
  assert.equal(getNextHintLevel(1), 2);
  assert.equal(getNextHintLevel(2), 3);
  assert.equal(getNextHintLevel(3), 4);
  assert.equal(getNextHintLevel(4), 4);
  assert.match(getHintLevelLabel(4), /Guided Solution/);

  assert.equal(sanitizeMarkdownUrl('/learn/glossary').safe, true);
  assert.equal(sanitizeMarkdownUrl('/nonexistent').safe, false);
  assert.equal(sanitizeMarkdownUrl('javascript:alert(1)').safe, false);
  assert.equal(sanitizeMarkdownUrl('data:text/html,<script>').safe, false);
  assert.equal(sanitizeMarkdownUrl('//evil.com').safe, false);

  const py = extractFirstPythonCodeBlock('Try this:\n```python\nx = 2\nprint(x * 3)\n```');
  assert.equal(py, 'x = 2\nprint(x * 3)');
});

test('revisionEngine prioritises missed quiz topics and respects skipped IDs', () => {
  const plan = buildPersonalisedRevisionPlan({
    completedLessonIds: ['m01-intro-ai:what-is-ai'],
    weakTopics: ['overfitting'],
    recentQuizScores: [{ moduleId: 'm05-model-evaluation', score: 2, total: 5 }],
    skippedIds: [],
  });

  assert.ok(plan.length > 0);
  assert.equal(plan[0].priority, 'high');
  assert.equal(plan[0].kind, 'missed_quiz');

  const firstId = plan[0].id;
  const afterSkip = buildPersonalisedRevisionPlan({
    completedLessonIds: ['m01-intro-ai:what-is-ai'],
    weakTopics: ['overfitting'],
    recentQuizScores: [{ moduleId: 'm05-model-evaluation', score: 2, total: 5 }],
    skippedIds: [firstId],
  });
  assert.ok(!afterSkip.some((item) => item.id === firstId));
});

test('QuotaStore enforces authenticated limits, concurrency safety, idempotency, and rollback', async () => {
  const store = new QuotaStore({ filePath: null });

  // Concurrent chat limit = 20 under Promise.all(24)
  const concurrent = await Promise.all(
    Array.from({ length: 24 }, (_, i) => store.reserve('user:race', 'chat', `req-${i}`)),
  );
  const allowedCount = concurrent.filter((r) => r.allowed).length;
  assert.equal(allowedCount, 20);
  const usageAfterRace = await store.getUsage('user:race');
  assert.equal(usageAfterRace.chat.used, 20);
  assert.equal(usageAfterRace.chat.remaining, 0);

  // Idempotency duplicate guard
  const first = await store.reserve('user:dup', 'chat', 'same-id');
  const second = await store.reserve('user:dup', 'chat', 'same-id');
  assert.equal(first.allowed, true);
  assert.equal(second.allowed, false);
  assert.equal(second.duplicate, true);

  // Rollback refunds quota and clears idempotency key
  first.rollback();
  const usageAfterRollback = await store.getUsage('user:dup');
  assert.equal(usageAfterRollback.chat.used, 0);
  const retryAfterRollback = await store.reserve('user:dup', 'chat', 'same-id');
  assert.equal(retryAfterRollback.allowed, true);

  // Auth practice = 3, interview = 1
  const p1 = await store.reserve('user:a', 'practice');
  const p2 = await store.reserve('user:a', 'practice');
  const p3 = await store.reserve('user:a', 'practice');
  const p4 = await store.reserve('user:a', 'practice');
  assert.equal(p1.allowed && p2.allowed && p3.allowed, true);
  assert.equal(p4.allowed, false);

  const i1 = await store.reserve('user:a', 'interview');
  const i2 = await store.reserve('user:a', 'interview');
  assert.equal(i1.allowed, true);
  assert.equal(i2.allowed, false);
});

test('apiApp keeps /health public without leaking secrets and returns 401 when unauthenticated', async () => {
  const prevKey = process.env.GEMINI_API_KEYS;
  const prevModel = process.env.GEMINI_MODEL;
  delete process.env.GEMINI_API_KEYS;
  process.env.GEMINI_MODEL = 'AQ.NOT_A_REAL_MODEL_TOKEN_VALUE';

  const store = new QuotaStore({ filePath: null });
  const app = createTutorApp(store);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/tutor/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; hasApiKey: boolean; model: string };
    assert.equal(health.status, 'unavailable');
    assert.equal(health.hasApiKey, false);
    assert.equal(health.model, 'gemini-3.1-flash-lite');

    const usageRes = await fetch(`${base}/api/tutor/usage`);
    assert.equal(usageRes.status, 401);

    const chatRes = await fetch(`${base}/api/tutor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'What is overfitting?' }),
    });
    assert.equal(chatRes.status, 401);
    const chatBody = (await chatRes.json()) as { code: string; requiresAuth: boolean };
    assert.equal(chatBody.code, 'auth_required');
    assert.equal(chatBody.requiresAuth, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevKey !== undefined) process.env.GEMINI_API_KEYS = prevKey;
    if (prevModel !== undefined) process.env.GEMINI_MODEL = prevModel;
    else delete process.env.GEMINI_MODEL;
  }
});
