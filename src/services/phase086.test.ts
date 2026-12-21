import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXAM_TOPIC_QUOTAS,
  MANDATORY_ACTIVITIES,
  ML_FOUNDATIONS_COURSE_ID,
  ML_FOUNDATIONS_PROGRAM,
  buildVerificationUrl,
} from '../server/exam/programs';
import {
  FORMAL_EXAM_QUESTION_BANK,
  getQuestionBankStats,
  getServerQuestionById,
} from '../server/exam/questionBank';
import {
  buildExamAssignments,
  gradeAttempt,
  toActiveExamPayload,
  validateCertificateDisplayName,
} from '../server/exam/examEngine';
import { CertificationStore } from '../server/certStore';
import {
  buildCertificateFilename,
  generateCertificatePdfBuffer,
} from '../server/exam/certificatePdf';
import {
  getMobileHeaderMeta,
  isFormalExamPath,
  shouldShowMobileBottomNav,
} from '../components/mobile/mobileRoutes';

const ALL_LESSONS = ML_FOUNDATIONS_PROGRAM.requiredLessonKeys;
const ALL_ACTIVITIES = MANDATORY_ACTIVITIES.map((a) => a.id);

function createMemoryStore() {
  return new CertificationStore({ filePath: null, signingSecret: 'unit-test-secret-0123456789' });
}

test('question bank has >= 200 unique valid questions covering exact blueprint', () => {
  const stats = getQuestionBankStats();
  assert.ok(stats.totalQuestions >= 200, `Expected >= 200 questions, got ${stats.totalQuestions}`);
  assert.equal(stats.uniqueIds, stats.totalQuestions, 'All question IDs must be unique');
  assert.equal(stats.reviewStatus, 'draft_automated_check');

  for (const q of FORMAL_EXAM_QUESTION_BANK) {
    assert.equal(q.options.length, 4, `Question ${q.id} must have 4 options`);
    assert.ok(
      q.correctOptionIndex >= 0 && q.correctOptionIndex <= 3,
      `Question ${q.id} invalid correctOptionIndex`,
    );
    assert.ok(q.prompt.trim().length > 10, `Question ${q.id} prompt too short`);
    assert.ok(q.explanation.trim().length > 10, `Question ${q.id} explanation too short`);
  }

  for (const quota of EXAM_TOPIC_QUOTAS) {
    const b = FORMAL_EXAM_QUESTION_BANK.filter(
      (q) => q.topicId === quota.topicId && q.difficulty === 'Beginner',
    ).length;
    const i = FORMAL_EXAM_QUESTION_BANK.filter(
      (q) => q.topicId === quota.topicId && q.difficulty === 'Intermediate',
    ).length;
    const a = FORMAL_EXAM_QUESTION_BANK.filter(
      (q) => q.topicId === quota.topicId && q.difficulty === 'Advanced',
    ).length;
    assert.ok(b >= quota.beginner, `Not enough Beginner Qs for ${quota.topicId}`);
    assert.ok(i >= quota.intermediate, `Not enough Intermediate Qs for ${quota.topicId}`);
    assert.ok(a >= quota.advanced, `Not enough Advanced Qs for ${quota.topicId}`);
  }
});

test('blueprint selection produces 50 unique questions with zero answer leakage to client payload', () => {
  const assignments = buildExamAssignments('test-seed-alpha-123');
  assert.equal(assignments.length, 50);

  const uniqueIds = new Set(assignments.map((a) => a.questionId));
  assert.equal(uniqueIds.size, 50);

  const diffCounts = { Beginner: 0, Intermediate: 0, Advanced: 0 };
  const topicCounts: Record<string, number> = {};
  for (const a of assignments) {
    const q = getServerQuestionById(a.questionId)!;
    diffCounts[q.difficulty] += 1;
    topicCounts[q.topicId] = (topicCounts[q.topicId] || 0) + 1;
    assert.deepEqual([...a.optionOrder].sort(), [0, 1, 2, 3]);
  }
  assert.deepEqual(diffCounts, { Beginner: 20, Intermediate: 20, Advanced: 10 });
  for (const quota of EXAM_TOPIC_QUOTAS) {
    assert.equal(topicCounts[quota.topicId], quota.total);
  }

  const now = new Date().toISOString();
  const payload = toActiveExamPayload({
    attemptId: 'att_test',
    uid: 'u1',
    courseId: ML_FOUNDATIONS_COURSE_ID,
    courseTitle: ML_FOUNDATIONS_PROGRAM.title,
    examConfigVersion: 'v1.0.0',
    status: 'in_progress',
    seed: 'test-seed-alpha-123',
    honourPledgeAcceptedAt: now,
    startedAt: now,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    submittedAt: null,
    assignments,
    answers: {},
    flaggedIds: [],
    marksEarned: null,
    totalMarks: 100,
    scorePercent: null,
    correctCount: null,
    incorrectCount: null,
    unansweredCount: null,
    passed: null,
    topicBreakdown: null,
    cooldownEndsAt: null,
    certificateId: null,
    verificationId: null,
  });

  const forbiddenKeys = new Set(['correctOptionIndex', 'explanation', 'reviewStatus']);
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      assert.equal(forbiddenKeys.has(key), false, `Forbidden key leaked: ${key}`);
      walk(val);
    }
  };
  walk(payload);
  assert.equal(JSON.stringify(payload).includes('"correctOptionIndex":'), false);
  assert.equal(JSON.stringify(payload).includes('"explanation":'), false);
  assert.equal(JSON.stringify(payload).includes('"reviewStatus":'), false);
});

test('flexible eligibility allows immediate assessment at 0%-100% progress while tracking optional completion', async () => {
  const store = createMemoryStore();
  const uid = 'student-elig-1';

  // 0% unverified is eligible under flexible certification
  let el = await store.checkEligibility(uid, false, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(el.eligible, true);
  assert.equal(el.reasonCode, 'eligible');
  assert.equal(el.completedLessonsCount, 0);
  assert.equal(el.attemptsRemainingIn24h, 3);

  // 0% verified is eligible
  el = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(el.eligible, true);
  assert.equal(el.reasonCode, 'eligible');

  // Partial lesson progress is still tracked accurately (optional)
  await store.recordLessonCompletion(uid, ML_FOUNDATIONS_COURSE_ID, ALL_LESSONS.slice(0, 10));
  el = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(el.completedLessonsCount, 10);
  assert.equal(el.eligible, true);

  // Full lesson & activity completion tracked accurately
  await store.recordLessonCompletion(uid, ML_FOUNDATIONS_COURSE_ID, ALL_LESSONS);
  await store.recordActivityCompletion(uid, ML_FOUNDATIONS_COURSE_ID, ALL_ACTIVITIES);
  el = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(el.completedLessonsCount, ALL_LESSONS.length);
  assert.equal(el.completedActivityIds.length, ALL_ACTIVITIES.length);
  assert.equal(el.eligible, true);

  // Confirming name saves normalized display name cleanly
  await store.confirmCertificateName(uid, ML_FOUNDATIONS_COURSE_ID, 'José Álvarez');
  el = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(el.eligible, true);
  assert.equal(el.reasonCode, 'eligible');
  assert.equal(el.confirmedCertificateName, 'José Álvarez');
});

test('grading enforces exact pass boundary: 78 fails with cooldown, 80 passes, 0/100 handled', () => {
  const assignments = buildExamAssignments('boundary-seed');
  const baseAttempt = {
    attemptId: 'att_b',
    uid: 'u1',
    courseId: ML_FOUNDATIONS_COURSE_ID,
    courseTitle: ML_FOUNDATIONS_PROGRAM.title,
    examConfigVersion: 'v1.0.0',
    status: 'in_progress' as const,
    seed: 'boundary-seed',
    honourPledgeAcceptedAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    submittedAt: null,
    assignments,
    answers: {} as Record<string, number>,
    flaggedIds: [],
    marksEarned: null,
    totalMarks: 100,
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

  // Unanswered = 0%
  const zeroRes = gradeAttempt(baseAttempt);
  assert.equal(zeroRes.scorePercent, 0);
  assert.equal(zeroRes.unansweredCount, 50);
  assert.equal(zeroRes.passed, false);
  assert.ok(zeroRes.cooldownEndsAt);

  const pickCorrect = (count: number) => {
    const ans: Record<string, number> = {};
    for (let i = 0; i < count; i++) {
      const a = assignments[i];
      const q = getServerQuestionById(a.questionId)!;
      ans[q.id] = a.optionOrder.indexOf(q.correctOptionIndex);
    }
    return ans;
  };

  // 39 correct = 78% FAIL
  const fail78 = gradeAttempt({ ...baseAttempt, answers: pickCorrect(39) });
  assert.equal(fail78.marksEarned, 78);
  assert.equal(fail78.scorePercent, 78);
  assert.equal(fail78.passed, false);
  assert.ok(fail78.cooldownEndsAt);

  // 40 correct = 80% PASS
  const pass80 = gradeAttempt({ ...baseAttempt, answers: pickCorrect(40) });
  assert.equal(pass80.marksEarned, 80);
  assert.equal(pass80.scorePercent, 80);
  assert.equal(pass80.passed, true);
  assert.equal(pass80.cooldownEndsAt, null);

  // 41 correct = 82% PASS
  const pass82 = gradeAttempt({ ...baseAttempt, answers: pickCorrect(41) });
  assert.equal(pass82.scorePercent, 82);
  assert.equal(pass82.passed, true);

  // 50 correct = 100% PASS
  const pass100 = gradeAttempt({ ...baseAttempt, answers: pickCorrect(50) });
  assert.equal(pass100.scorePercent, 100);
  assert.equal(pass100.passed, true);
});

test('full lifecycle: active exam blocks tutor, duplicate submit idempotent, cert issue/verify/revoke/reissue & allowlist privacy', async () => {
  const store = createMemoryStore();
  const uid = 'student-full-1';

  await store.recordLessonCompletion(uid, ML_FOUNDATIONS_COURSE_ID, ALL_LESSONS);
  await store.recordActivityCompletion(uid, ML_FOUNDATIONS_COURSE_ID, ALL_ACTIVITIES);
  await store.confirmCertificateName(
    uid,
    ML_FOUNDATIONS_COURSE_ID,
    'Aarav Chandrasekhar Subramanian-Kulkarni',
  );

  // Start exam
  const { attempt, resumed } = await store.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true);
  assert.equal(resumed, false);
  assert.equal(store.isExamActiveForUser(uid), true, 'Active exam MUST pause AI tutor');

  // Re-starting resumes instead of creating duplicate
  const secondStart = await store.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true);
  assert.equal(secondStart.resumed, true);
  assert.equal(secondStart.attempt.attemptId, attempt.attemptId);

  // Answer 45 correctly (90%)
  for (let i = 0; i < 45; i++) {
    const a = attempt.assignments[i];
    const q = getServerQuestionById(a.questionId)!;
    const displaySlot = a.optionOrder.indexOf(q.correctOptionIndex);
    await store.saveAnswer(uid, attempt.attemptId, q.id, displaySlot);
  }

  // Submit twice — must be idempotent
  const sub1 = await store.submitAttempt(uid, attempt.attemptId);
  assert.equal(sub1.alreadySubmitted, false);
  assert.equal(sub1.attempt.passed, true);
  assert.equal(sub1.attempt.scorePercent, 90);
  assert.equal(store.isExamActiveForUser(uid), false, 'Submitted exam unlocks AI tutor');

  const sub2 = await store.submitAttempt(uid, attempt.attemptId);
  assert.equal(sub2.alreadySubmitted, true);
  assert.equal(sub2.attempt.scorePercent, 90);

  // Issue cert twice — idempotent
  const iss1 = await store.issueCertificateForAttempt(uid, true, attempt.attemptId, {
    showScorePublicly: false,
  });
  const iss2 = await store.issueCertificateForAttempt(uid, true, attempt.attemptId, {
    showScorePublicly: true,
  });
  assert.equal(iss1.certificate.certificateId, iss2.certificate.certificateId);
  assert.equal(iss2.alreadyIssued, true);

  // Public verification respects score privacy & NEVER leaks private UID/email/integritySeal
  const pub = await store.verifyPublicById(iss1.certificate.verificationId);
  assert.equal(pub.state, 'valid');
  assert.equal(pub.verified, true);
  assert.equal(pub.showScorePublicly, false);
  assert.equal(pub.scorePercent, null);
  const rawPub = JSON.stringify(pub);
  assert.equal(rawPub.includes(uid), false);
  assert.equal(rawPub.includes('integritySeal'), false);
  assert.equal(rawPub.includes('email'), false);

  // Invalid ID
  const inv = await store.verifyPublicById('VRF-DOESNOTEXIST99');
  assert.equal(inv.state, 'invalid');
  assert.equal(inv.verified, false);

  // Reissue supersedes old certificate cleanly
  const replacement = await store.reissueCertificate(
    iss1.certificate.certificateId,
    'Aarav C. Subramanian-Kulkarni',
  );
  const oldCheck = await store.verifyPublicById(iss1.certificate.verificationId);
  assert.equal(oldCheck.state, 'superseded');
  assert.equal(oldCheck.supersededByVerificationId, replacement.verificationId);

  // Revoke replacement
  await store.revokeCertificate(replacement.certificateId, 'Administrative audit test');
  const revCheck = await store.verifyPublicById(replacement.verificationId);
  assert.equal(revCheck.state, 'revoked');
  assert.equal(revCheck.verified, false);
});

test('vector PDF generator handles short, Unicode, and long names cleanly', async () => {
  const names = [
    'Mulla Tahoor Irfan',
    'José Álvarez Núñez',
    'Dr. Alexandrina Bartholomew-Montgomery de la Cruz Fernandez III',
  ];
  for (const name of names) {
    const res = await generateCertificatePdfBuffer({
      certificateId: 'LML-2026-SAMPLETEST',
      verificationId: 'VRF-SAMPLETEST99',
      recipientName: name,
      courseTitle: 'Machine Learning Foundations and Applications',
      issuedAt: '2026-12-21T00:00:00.000Z',
      scorePercent: 94,
      showScoreOnPdf: true,
      isSample: true,
      verificationBaseUrl: 'https://ml-learn.netlify.app',
    });
    assert.ok(res.buffer.length > 5000, `PDF too small for ${name}`);
    assert.equal(res.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(
      res.verificationUrl,
      buildVerificationUrl('VRF-SAMPLETEST99', 'https://ml-learn.netlify.app'),
    );
    assert.ok(res.filename.endsWith('.pdf'));
    assert.equal(buildCertificateFilename(name, 'LML-2026-ABC').includes(' '), false);
  }
});

test('display name validator rejects HTML/brackets and accepts Unicode', () => {
  assert.equal(validateCertificateDisplayName('José Álvarez').valid, true);
  assert.equal(validateCertificateDisplayName('<script>alert(1)</script>').valid, false);
  assert.equal(validateCertificateDisplayName('A').valid, false);
  assert.equal(validateCertificateDisplayName('x'.repeat(81)).valid, false);
});

test('formal exam mobile route hides global bottom nav cleanly', () => {
  assert.equal(isFormalExamPath('/certificates/final-exam/ml-foundations-and-applications'), true);
  assert.equal(
    shouldShowMobileBottomNav('/certificates/final-exam/ml-foundations-and-applications', true, false),
    false,
  );
  assert.equal(getMobileHeaderMeta('/verify/VRF-1234', false).title, 'Learnbit Verify');
  assert.equal(getMobileHeaderMeta('/certificates', true).showAskButton, false);
});

test('public verification rate limiter throttles bursts per IP', () => {
  const store = createMemoryStore();
  for (let i = 0; i < 30; i++) {
    assert.equal(store.checkVerifyRateLimit('203.0.113.10', 30, 1000), true);
  }
  assert.equal(store.checkVerifyRateLimit('203.0.113.10', 30, 1000), false);
  assert.equal(store.checkVerifyRateLimit('203.0.113.11', 30, 1000), true);
});
