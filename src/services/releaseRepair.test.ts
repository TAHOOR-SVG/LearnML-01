import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  CertificationApiError,
  parseJsonOrThrow,
  parsePublicVerificationResponse,
} from './certificationApi';
import {
  buildExamAssignments,
  generateCertificateId,
  gradeAttempt,
  toActiveExamPayload,
  type StoredExamAttempt,
} from '../server/exam/examEngine';
import { getServerQuestionById } from '../server/exam/questionBank';
import { ML_FOUNDATIONS_COURSE_ID } from '../server/exam/programs';
import { CertificationStore } from '../server/certStore';
import { buildAllowedOrigins, isOriginAllowed } from '../server/apiApp';
import { resolveGeminiApiKeys, runWithKeyFailover } from '../server/geminiTutor';
import { loadAllCurriculumModules } from '../learning/curriculum';
import { deterministicShuffleOptions } from '../learning/components/InteractiveExercises';
import { generateCertificatePdfBuffer } from '../server/exam/certificatePdf';

function buildAttemptWithCorrectCount(targetCorrect: number): StoredExamAttempt {
  const assignments = buildExamAssignments(`qa-seed-${targetCorrect}`);
  const answers: Record<string, number> = {};
  for (let i = 0; i < assignments.length; i++) {
    const a = assignments[i];
    const q = getServerQuestionById(a.questionId);
    assert.ok(q, `Expected question ${a.questionId}`);
    const correctDisplayIdx = a.optionOrder.findIndex((origIdx) => origIdx === q.correctOptionIndex);
    assert.ok(correctDisplayIdx >= 0 && correctDisplayIdx <= 3);
    if (i < targetCorrect) {
      answers[a.questionId] = correctDisplayIdx;
    } else {
      answers[a.questionId] = (correctDisplayIdx + 1) % 4;
    }
  }
  const now = Date.now();
  return {
    attemptId: `att_qa_${targetCorrect}`,
    uid: 'qa-user-isolated',
    courseId: ML_FOUNDATIONS_COURSE_ID,
    courseTitle: 'Machine Learning Foundations and Applications',
    examConfigVersion: 'v1.0.0',
    status: 'in_progress',
    seed: `qa-seed-${targetCorrect}`,
    honourPledgeAcceptedAt: new Date(now).toISOString(),
    startedAt: new Date(now - 60_000).toISOString(),
    expiresAt: new Date(now + 3540_000).toISOString(),
    submittedAt: null,
    assignments,
    answers,
    flaggedIds: [],
    marksEarned: null,
    totalMarks: assignments.length * 2,
    scorePercent: null,
    correctCount: null,
    incorrectCount: null,
    unansweredCount: null,
    passed: null,
    topicBreakdown: null,
    cooldownEndsAt: null,
    certificateId: null,
    verificationId: null,
  };
}

test('parseJsonOrThrow rejects HTTP 200 HTML fallback instead of returning null', async () => {
  const htmlRes = new Response('<!doctype html><html><body>SPA</body></html>', {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
  await assert.rejects(
    () => parseJsonOrThrow(htmlRes),
    (err: unknown) =>
      err instanceof CertificationApiError && err.kind === 'html_response',
  );
});

test('parseJsonOrThrow rejects empty/malformed JSON and missing array shape', async () => {
  const emptyRes = new Response('', {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
  await assert.rejects(
    () => parseJsonOrThrow(emptyRes),
    (err: unknown) =>
      err instanceof CertificationApiError && err.kind === 'malformed_json',
  );

  const badShapeRes = new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
  await assert.rejects(
    () =>
      parseJsonOrThrow(
        badShapeRes,
        (v): v is { history: unknown[] } =>
          Boolean(v) && typeof v === 'object' && Array.isArray((v as { history?: unknown }).history),
      ),
    (err: unknown) =>
      err instanceof CertificationApiError && err.kind === 'invalid_shape',
  );
});

test('parseJsonOrThrow classifies 401/403 as unauthorized and 503 as service_unavailable', async () => {
  const unauth = new Response(JSON.stringify({ error: 'Token expired' }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  });
  await assert.rejects(
    () => parseJsonOrThrow(unauth),
    (err: unknown) =>
      err instanceof CertificationApiError && err.kind === 'unauthorized',
  );

  const down = new Response(JSON.stringify({ error: 'Down' }), {
    status: 503,
    headers: { 'content-type': 'application/json' },
  });
  await assert.rejects(
    () => parseJsonOrThrow(down),
    (err: unknown) =>
      err instanceof CertificationApiError && err.kind === 'service_unavailable',
  );
});

test('parsePublicVerificationResponse distinguishes invalid (404) from unavailable (HTML/503)', async () => {
  const notFound = new Response(
    JSON.stringify({
      state: 'invalid',
      verified: false,
      message: 'No certificate found.',
    }),
    { status: 404, headers: { 'content-type': 'application/json' } },
  );
  const resInvalid = await parsePublicVerificationResponse(notFound);
  assert.equal(resInvalid.state, 'invalid');
  assert.equal(resInvalid.verified, false);

  const spaHtml = new Response('<!DOCTYPE html><html></html>', {
    status: 200,
    headers: { 'content-type': 'text/html' },
  });
  const resUnavail = await parsePublicVerificationResponse(spaHtml);
  assert.equal(resUnavail.state, 'unavailable');
  assert.equal(resUnavail.verified, false);
});

test('CORS allows learnbitofficial.netlify.app and its deploy previews', () => {
  const allowed = buildAllowedOrigins();
  assert.equal(isOriginAllowed('https://learnbitofficial.netlify.app', allowed), true);
  assert.equal(
    isOriginAllowed('https://deploy-preview-42--learnbitofficial.netlify.app', allowed),
    true,
  );
  assert.equal(isOriginAllowed('https://evil.example.com', allowed), false);
});

test('new certificates use LBT prefix and historical LML IDs remain valid in lookup', async () => {
  const newId = generateCertificateId(new Date('2026-06-01T00:00:00Z'));
  assert.match(newId, /^LBT-2026-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/);

  const tmpFile = path.join(os.tmpdir(), `learnbit-legacy-cert-${Date.now()}.json`);
  try {
    const legacyShape = {
      version: 1,
      progress: {},
      attempts: {},
      certificates: {
        'LML-2026-ABCDE23456': {
          certificateId: 'LML-2026-ABCDE23456',
          verificationId: 'VRF-LEGACYTST234',
          uid: 'legacy-qa-uid',
          attemptId: 'att_legacy',
          courseId: ML_FOUNDATIONS_COURSE_ID,
          courseTitle: 'Machine Learning Foundations and Applications',
          recipientName: 'QA Historical Learner',
          issuerName: 'Learnbit',
          issuerSignatory: 'Mulla Tahoor Irfan',
          issuerTitle: 'Creator & Developer, Learnbit',
          scorePercent: 84,
          marksEarned: 84,
          totalMarks: 100,
          passingScorePercent: 80,
          issuedAt: '2026-01-10T00:00:00.000Z',
          status: 'valid',
          showScorePublicly: true,
          templateVersion: 'v2.0.0',
          examConfigVersion: 'v1.0.0',
          disclaimer: 'Issued by Learnbit as an independent certificate of course completion.',
          unproctoredNotice: 'Online unproctored examination completed under the Learnbit student honour pledge.',
          integritySeal: 'test-seal',
          reissuedFromCertificateId: null,
          supersededByCertificateId: null,
          supersededByVerificationId: null,
          revocationReason: null,
          revokedAt: null,
        },
      },
      correctionRequests: [],
      auditLogs: [],
    };
    fs.writeFileSync(tmpFile, JSON.stringify(legacyShape), 'utf8');
    const store = new CertificationStore({ filePath: tmpFile, signingSecret: 'qa-secret-1234567890' });
    const byVerify = await store.verifyPublicById('VRF-LEGACYTST234');
    assert.equal(byVerify.state, 'valid');
    assert.equal(byVerify.verified, true);
    assert.equal(byVerify.certificateId, 'LML-2026-ABCDE23456');

    const byLegacyId = await store.verifyPublicById('LML-2026-ABCDE23456');
    assert.equal(byLegacyId.state, 'valid');
    assert.equal(byLegacyId.verified, true);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('exam grading enforces 39/50 fail, 40/50 pass, 50/50 pass, 79% boundary, and strips answer keys', () => {
  const attempt39 = buildAttemptWithCorrectCount(39);
  const g39 = gradeAttempt(attempt39);
  assert.equal(g39.scorePercent, 78);
  assert.equal(g39.passed, false);
  assert.ok(g39.cooldownEndsAt);

  const attempt40 = buildAttemptWithCorrectCount(40);
  const g40 = gradeAttempt(attempt40);
  assert.equal(g40.scorePercent, 80);
  assert.equal(g40.passed, true);
  assert.equal(g40.cooldownEndsAt, null);

  // Rule-level 79% threshold check (must fail under 80% threshold)
  const g79Rule = gradeAttempt(attempt39, { passingScorePercent: 79 });
  assert.equal(g79Rule.passed, false);
  const g80Rule = gradeAttempt(attempt40, { passingScorePercent: 79 });
  assert.equal(g80Rule.passed, true);

  const attempt50 = buildAttemptWithCorrectCount(50);
  const g50 = gradeAttempt(attempt50);
  assert.equal(g50.scorePercent, 100);
  assert.equal(g50.passed, true);

  // Verify no answer keys leak to client exam payload
  const payload = toActiveExamPayload(attempt40);
  assert.equal(payload.questions.length, 50);
  assert.equal(new Set(payload.questions.map((q) => q.questionId)).size, 50);
  for (const q of payload.questions) {
    assert.equal('correctOptionIndex' in q, false);
    assert.equal('correctAnswer' in q, false);
    assert.equal('explanation' in q, false);
  }
});

test('resolveGeminiApiKeys parses comma-separated keys and runWithKeyFailover fails over on 429/401', async () => {
  const parsed = resolveGeminiApiKeys(
    'your_gemini_api_key_here, AIzaFakeKeyOne12345, AIzaFakeKeyTwo67890, AIzaFakeKeyOne12345',
  );
  assert.deepEqual(parsed, ['AIzaFakeKeyOne12345', 'AIzaFakeKeyTwo67890']);

  const attempts: string[] = [];
  const reply = await runWithKeyFailover(
    parsed,
    async (key) => {
      attempts.push(key);
      if (key === 'AIzaFakeKeyOne12345') {
        const err = new Error('Quota exceeded') as Error & { status?: number };
        err.status = 429;
        throw err;
      }
      return 'ok-from-key-2';
    },
    { retryDelayMs: 0 },
  );
  assert.equal(reply, 'ok-from-key-2');
  assert.deepEqual(attempts, ['AIzaFakeKeyOne12345', 'AIzaFakeKeyTwo67890']);

  const authFailAttempts: string[] = [];
  const reply2 = await runWithKeyFailover(
    parsed,
    async (key) => {
      authFailAttempts.push(key);
      if (key === 'AIzaFakeKeyOne12345') {
        const err = new Error('Unauthorized') as Error & { status?: number };
        err.status = 403;
        throw err;
      }
      return 'ok-after-403';
    },
    { retryDelayMs: 0 },
  );
  assert.equal(reply2, 'ok-after-403');
  assert.deepEqual(authFailAttempts, ['AIzaFakeKeyOne12345', 'AIzaFakeKeyTwo67890']);
});

test('deterministicShuffleOptions balances curriculum answer positions across 2- and 3-option items without breaking correctness', async () => {
  const modules = await loadAllCurriculumModules();
  const dist2 = [0, 0];
  const dist3 = [0, 0, 0];
  let checked2 = 0;
  let checked3 = 0;

  for (const mod of modules) {
    const items = [
      ...mod.lessons.flatMap((l) => l.knowledgeChecks),
      ...mod.moduleAssessment,
    ];
    for (const q of items) {
      const shuffled = deterministicShuffleOptions(q.id, q.options);
      assert.equal(shuffled.length, q.options.length);
      const origCorrect = q.options.find((o) => o.id === q.correctOptionId);
      const shufIdx = shuffled.findIndex((o) => o.id === q.correctOptionId);
      assert.ok(origCorrect && shufIdx >= 0);
      assert.equal(shuffled[shufIdx].text, origCorrect.text);

      const isTF =
        q.options.length === 2 &&
        q.options.every((o) => ['true', 'false'].includes(o.text.trim().toLowerCase()));
      if (isTF) continue;

      if (q.options.length === 2) {
        dist2[shufIdx]++;
        checked2++;
      } else if (q.options.length === 3) {
        dist3[shufIdx]++;
        checked3++;
      }
    }
  }

  assert.ok(checked2 >= 100, `Expected >= 100 2-option non-T/F items, got ${checked2}`);
  assert.ok(checked3 >= 60, `Expected >= 60 3-option items, got ${checked3}`);
  const share2A = dist2[0] / checked2;
  assert.ok(share2A >= 0.35 && share2A <= 0.65, `2-option balance skewed: ${JSON.stringify(dist2)}`);
  for (let slot = 0; slot < 3; slot++) {
    const share3 = dist3[slot] / checked3;
    assert.ok(
      share3 >= 0.18 && share3 <= 0.50,
      `3-option slot ${slot} skewed: ${JSON.stringify(dist3)}`,
    );
  }
});

test('QA sample certificate PDF renders valid PDF bytes for isolated sample fixture', async () => {
  const { buffer, filename, verificationUrl } = await generateCertificatePdfBuffer({
    certificateId: 'LBT-2026-QASAMPLE01',
    verificationId: 'VRF-QASAMPLE0001',
    recipientName: 'Sample Learner — QA Verification Fixture (Not Issued)',
    courseTitle: 'Machine Learning Foundations and Applications',
    issuedAt: '2026-12-22T00:00:00.000Z',
    scorePercent: 92,
    showScoreOnPdf: true,
    issuerName: 'Learnbit',
    issuerSignatory: 'Mulla Tahoor Irfan',
    issuerTitle: 'Creator & Developer, Learnbit',
    disclaimer: 'SAMPLE QA FIXTURE ONLY — NOT AN ISSUED CREDENTIAL.',
    templateVersion: 'v2.0.0',
    isSample: true,
    verificationBaseUrl: 'https://learnbitofficial.netlify.app',
  });

  assert.ok(Buffer.isBuffer(buffer));
  assert.ok(buffer.byteLength > 2000, `Expected non-trivial PDF, got ${buffer.byteLength} bytes`);
  assert.equal(buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.match(filename, /^Learnbit_Certificate_.*LBT-2026-QASAMPLE01\.pdf$/);
  assert.equal(
    verificationUrl,
    'https://learnbitofficial.netlify.app/verify/VRF-QASAMPLE0001',
  );
});
