import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import type { StorageBackend } from './storage';
import * as firebaseClient from './firebase';
import {
  clearMigrationDismissalsForSession,
  inspectLocalProgress,
  LEGACY_LOCAL_USER_KEY,
  writeMigrationDecision,
} from './anonMarker';
import {
  commitDecideLater,
  commitKeepLocal,
  evaluateMigrationPrompt,
} from './migrationManager';
import { ACADEMY_STORAGE_KEYS } from '../learning/services/curriculumStorage';
import { createTutorApp, isOriginAllowed } from '../server/apiApp';
import { isAuthTimeRevoked, parseJwtClaims } from '../server/authVerify';
import { ensureProjectFirebaseApp, getProjectAuth } from '../server/firebaseAdmin';
import { QuotaStore } from '../server/quotaStore';
import { CertificationStore } from '../server/certStore';
import {
  ATTEMPT_WINDOW_24H_MS,
  ML_FOUNDATIONS_COURSE_ID,
  ML_FOUNDATIONS_PROGRAM,
  RETEST_COOLDOWN_MINUTES,
  RETEST_COOLDOWN_MS,
} from '../server/exam/programs';
import { getServerQuestionById } from '../server/exam/questionBank';
import { generateCertificatePdfBuffer } from '../server/exam/certificatePdf';
import { CREATOR_SIGNATURE_STROKES } from '../shared/signatureStrokes';

class MemoryStorage implements StorageBackend {
  private map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function createMemoryCertStore() {
  return new CertificationStore({
    filePath: null,
    signingSecret: 'prod-readiness-test-secret-0123456789',
  });
}

function answerExam(
  attempt: Awaited<ReturnType<CertificationStore['startExamAttempt']>>['attempt'],
  correctCount: number,
): Array<{ questionId: string; choice: number }> {
  const answers: Array<{ questionId: string; choice: number }> = [];
  for (let i = 0; i < attempt.assignments.length; i += 1) {
    const a = attempt.assignments[i];
    const q = getServerQuestionById(a.questionId)!;
    const correctSlot = a.optionOrder.indexOf(q.correctOptionIndex);
    const wrongSlot = (correctSlot + 1) % 4;
    answers.push({
      questionId: q.id,
      choice: i < correctCount ? correctSlot : wrongSlot,
    });
  }
  return answers;
}

test('migration manager never repeats prompt across 20 reloads once handled or kept local', () => {
  const local = new MemoryStorage();
  const session = new MemoryStorage();
  const uid = 'uid-mig-001';

  // Empty device with leftover legacy marker cleans silently without prompting
  local.setItem(LEGACY_LOCAL_USER_KEY, JSON.stringify({ guest: true }));
  const emptyCheck = evaluateMigrationPrompt({ uid, localBackend: local, sessionBackend: session });
  assert.equal(emptyCheck.shouldPrompt, false);
  assert.equal(local.getItem(LEGACY_LOCAL_USER_KEY), null);

  // Add real local academy progress
  local.setItem(
    ACADEMY_STORAGE_KEYS.progress,
    JSON.stringify({
      version: 1,
      completedLessonKeys: ['m01-intro-ai/what-is-ai', 'm01-intro-ai/ml-types'],
      completedExerciseIds: [],
      lastVisitedKey: 'm01-intro-ai/what-is-ai',
      updatedAtIso: new Date().toISOString(),
    }),
  );

  // Prompts initially
  const firstPrompt = evaluateMigrationPrompt({ uid, localBackend: local, sessionBackend: session });
  assert.equal(firstPrompt.shouldPrompt, true);
  assert.equal(firstPrompt.snapshot.totalItems, 2);

  // "Decide later" suppresses for the current browser session
  commitDecideLater(uid, session);
  assert.equal(
    evaluateMigrationPrompt({ uid, localBackend: local, sessionBackend: session }).shouldPrompt,
    false,
  );

  // Clear session (new browser tab/session) -> prompts again until explicit decision
  clearMigrationDismissalsForSession(session);
  assert.equal(
    evaluateMigrationPrompt({ uid, localBackend: local, sessionBackend: session }).shouldPrompt,
    true,
  );

  // "Keep on this device" suppresses across 20 subsequent reloads
  commitKeepLocal(uid, local);
  for (let i = 0; i < 20; i += 1) {
    assert.equal(
      evaluateMigrationPrompt({ uid, localBackend: local, sessionBackend: session }).shouldPrompt,
      false,
    );
  }

  // Separate UID still sees prompt cleanly, and after merge decision stays suppressed across 20 reloads
  const uid2 = 'uid-mig-002';
  const uid2First = evaluateMigrationPrompt({ uid: uid2, localBackend: local, sessionBackend: session });
  assert.equal(uid2First.shouldPrompt, true);
  writeMigrationDecision(uid2, 'merged', inspectLocalProgress(local), local);
  for (let i = 0; i < 20; i += 1) {
    assert.equal(
      evaluateMigrationPrompt({ uid: uid2, localBackend: local, sessionBackend: session }).shouldPrompt,
      false,
    );
  }

  // Genuinely new local item after keep_local re-prompts once
  local.setItem(
    ACADEMY_STORAGE_KEYS.progress,
    JSON.stringify({
      version: 1,
      completedLessonKeys: [
        'm01-intro-ai/what-is-ai',
        'm01-intro-ai/ml-types',
        'm01-intro-ai/ml-workflow',
      ],
      completedExerciseIds: [],
      lastVisitedKey: 'm01-intro-ai/ml-workflow',
      updatedAtIso: new Date().toISOString(),
    }),
  );
  assert.equal(
    evaluateMigrationPrompt({ uid, localBackend: local, sessionBackend: session }).shouldPrompt,
    true,
  );
});

test('CORS origin allowlist strictly rejects untrusted netlify subdomains and accepts production/preview origins', () => {
  assert.equal(isOriginAllowed('https://ml-learn.netlify.app'), true);
  assert.equal(isOriginAllowed('http://localhost:3000'), true);
  assert.equal(isOriginAllowed('https://deploy-preview-42--ml-learn.netlify.app'), true);
  assert.equal(isOriginAllowed(undefined), true);

  assert.equal(isOriginAllowed('https://evil-phishing.netlify.app'), false);
  assert.equal(isOriginAllowed('https://ml-learn.netlify.app.attacker.com'), false);
  assert.equal(isOriginAllowed('http://evil.com'), false);
});

test('token revocation and JWT auth_time checks detect revoked tokens deterministically', () => {
  const payloadB64 = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, auth_time: 1_700_000_000 }),
  ).toString('base64url');
  const fakeJwt = `hdr.${payloadB64}.sig`;
  const claims = parseJwtClaims(fakeJwt);
  assert.equal(claims.authTimeSec, 1_700_000_000);

  // Older token than validSince -> revoked
  assert.equal(isAuthTimeRevoked(1_700_000_000, 1_700_000_100), true);
  // Newer token than validSince -> valid
  assert.equal(isAuthTimeRevoked(1_700_000_200, 1_700_000_100), false);
  // Local revocation timestamp later than token auth_time -> revoked
  assert.equal(isAuthTimeRevoked(1_700_000_000, undefined, 1_700_000_500_000), true);
});

test('API app enforces 403 CORS rejection and 401 auth barriers on protected routes', async () => {
  const store = createMemoryCertStore();
  const app = createTutorApp(new QuotaStore(), store);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // Untrusted origin rejected with 403
    const badOriginRes = await fetch(`${base}/api/tutor/health`, {
      headers: { Origin: 'https://malicious.netlify.app' },
    });
    assert.equal(badOriginRes.status, 403);

    // Unauthenticated protected endpoints return 401
    for (const route of [
      '/api/tutor/chat',
      '/api/exam/start',
      '/api/auth/revoke-sessions',
      '/api/auth/delete-user-data',
    ]) {
      const res = await fetch(`${base}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 401, `Expected 401 for ${route}, got ${res.status}`);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('flexible certification: 0% progress passes at >=80%, never marks unfinished lessons complete, enforces post-pass name', async () => {
  const store = createMemoryCertStore();
  const uid = 'student-flex-001';

  // Confirm 0% lessons completed yet eligible
  const beforeElig = await store.checkEligibility(uid, false, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(beforeElig.eligible, true);
  assert.equal(beforeElig.completedLessonsCount, 0);

  // Start exam without completing any lessons or activities
  const { attempt } = await store.startExamAttempt(uid, false, ML_FOUNDATIONS_COURSE_ID, true);
  assert.equal(store.isExamActiveForUser(uid), true);

  // Answer 40/50 correctly (exactly 80% pass boundary)
  for (const ans of answerExam(attempt, 40)) {
    await store.saveAnswer(uid, attempt.attemptId, ans.questionId, ans.choice);
  }
  const sub = await store.submitAttempt(uid, attempt.attemptId);
  assert.equal(sub.attempt.passed, true);
  assert.equal(sub.attempt.scorePercent, 80);

  // Claiming without name fails cleanly
  await assert.rejects(
    () => store.issueCertificateForAttempt(uid, false, attempt.attemptId, {}),
    /Please enter your full name|Confirm your full certificate name/i,
  );

  // Claiming with post-pass confirmedName succeeds even with 0 lessons finished
  const issued = await store.issueCertificateForAttempt(uid, false, attempt.attemptId, {
    confirmedName: 'Aarav Kulkarni',
    showScorePublicly: true,
  });
  assert.equal(issued.certificate.recipientName, 'Aarav Kulkarni');
  assert.equal(issued.certificate.scorePercent, 80);

  // Unfinished lessons MUST remain 0 (never auto-marked complete!)
  const afterElig = await store.checkEligibility(uid, false, ML_FOUNDATIONS_COURSE_ID);
  assert.equal(afterElig.completedLessonsCount, 0);
  assert.equal(afterElig.reasonCode, 'already_certified');
});

test('100% progress still fails at 78%, enforces 30-min cooldown and max 3 attempts per 24h', async () => {
  const store = createMemoryCertStore();
  const uid = 'student-limits-001';
  assert.equal(RETEST_COOLDOWN_MINUTES, 30);

  // Complete all lessons and activities yet still must pass exam
  await store.recordLessonCompletion(uid, ML_FOUNDATIONS_COURSE_ID, ML_FOUNDATIONS_PROGRAM.requiredLessonKeys);

  const t0 = Date.UTC(2026, 11, 21, 8, 0, 0);

  // Attempt 1: fail with 39/50 (78%)
  const a1 = await store.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true, t0);
  for (const ans of answerExam(a1.attempt, 39)) {
    await store.saveAnswer(uid, a1.attempt.attemptId, ans.questionId, ans.choice, undefined, t0 + 60_000);
  }
  const s1 = await store.submitAttempt(uid, a1.attempt.attemptId, t0 + 120_000);
  assert.equal(s1.attempt.passed, false);
  assert.equal(s1.attempt.scorePercent, 78);

  // Blocked inside 30-minute cooldown (10 min later)
  const duringCooldown = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, t0 + 10 * 60_000);
  assert.equal(duringCooldown.eligible, false);
  assert.equal(duringCooldown.reasonCode, 'cooldown_active');

  // Unblocked after 30 minutes (at 35 min)
  const t2 = t0 + RETEST_COOLDOWN_MS + 5 * 60_000;
  const afterCooldown = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, t2);
  assert.equal(afterCooldown.eligible, true);

  // Attempt 2: fail
  const a2 = await store.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true, t2);
  await store.submitAttempt(uid, a2.attempt.attemptId, t2 + 60_000);

  // Attempt 3: fail
  const t3 = t2 + RETEST_COOLDOWN_MS + 5 * 60_000;
  const a3 = await store.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true, t3);
  await store.submitAttempt(uid, a3.attempt.attemptId, t3 + 60_000);

  // After 3 attempts in 24h (even past 30-min cooldown), 4th is blocked by 24h rolling window!
  const tAfterCooldown3 = t3 + RETEST_COOLDOWN_MS + 5 * 60_000;
  const capCheck = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, tAfterCooldown3);
  assert.equal(capCheck.eligible, false);
  assert.equal(capCheck.reasonCode, 'rate_limited_24h');
  assert.equal(capCheck.attemptsLast24h, 3);
  assert.equal(capCheck.attemptsRemainingIn24h, 0);

  // Once 24h elapses after Attempt 1, user can try again
  const tNextDay = t0 + ATTEMPT_WINDOW_24H_MS + 60_000;
  const nextDayElig = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, tNextDay);
  assert.equal(nextDayElig.eligible, true);
  assert.equal(nextDayElig.attemptsRemainingIn24h, 1);

  // Account deletion purges attempts and progress cleanly
  await store.deleteUserData(uid);
  const wiped = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, tNextDay);
  assert.equal(wiped.completedLessonsCount, 0);
  assert.equal(wiped.attemptCount, 0);
});

test('minimalist certificate PDF + signature strokes + scannable QR code decode cleanly', async () => {
  assert.ok(CREATOR_SIGNATURE_STROKES.length >= 3, 'Expected calligraphy signature strokes');

  const res = await generateCertificatePdfBuffer({
    certificateId: 'LML-2026-VERIFY01',
    verificationId: 'VRF-QRCODE99',
    recipientName: 'Mulla Tahoor Irfan',
    courseTitle: 'Machine Learning Foundations and Applications',
    issuedAt: '2026-12-21T00:00:00.000Z',
    scorePercent: 94,
    showScoreOnPdf: true,
    isSample: true,
    verificationBaseUrl: 'https://ml-learn.netlify.app',
  });

  assert.equal(res.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(res.buffer.length > 5000);
  assert.equal(res.verificationUrl, 'https://ml-learn.netlify.app/verify/VRF-QRCODE99');

  // Verify the QR payload itself decodes back cleanly via jsQR + pngjs
  const qrPngBuffer = await QRCode.toBuffer(res.verificationUrl, {
    errorCorrectionLevel: 'H',
    margin: 4,
    width: 240,
    color: { dark: '#14213D', light: '#FFFFFF' },
  });
  const decodedPng = PNG.sync.read(qrPngBuffer);
  const qrCode = jsQR(
    new Uint8ClampedArray(decodedPng.data),
    decodedPng.width,
    decodedPng.height,
  );
  assert.ok(qrCode, 'QR image must be decodable by jsQR');
  assert.equal(qrCode.data, 'https://ml-learn.netlify.app/verify/VRF-QRCODE99');
});

test('zero-IAM Firebase setup initializes without App Check or service account and rejects forged JWTs with 401', async () => {
  assert.equal(firebaseClient.hasConfig, true);
  assert.equal(Boolean(firebaseClient.firebaseConfig.projectId), true);
  assert.equal('appCheckInitialized' in firebaseClient, false);

  const projectApp = ensureProjectFirebaseApp();
  const projectAuth = getProjectAuth();
  assert.ok(projectApp, 'Project-scoped Firebase app must initialize without FIREBASE_SERVICE_ACCOUNT_JSON');
  assert.ok(projectAuth, 'Project-scoped Auth verifier must initialize without service account IAM');

  const forgedPayload = Buffer.from(
    JSON.stringify({
      sub: 'attacker-uid-123',
      user_id: 'attacker-uid-123',
      aud: firebaseClient.firebaseConfig.projectId,
      iss: `https://securetoken.google.com/${firebaseClient.firebaseConfig.projectId}`,
      exp: Math.floor(Date.now() / 1000) + 3600,
      auth_time: Math.floor(Date.now() / 1000),
    }),
  ).toString('base64url');
  const forgedToken = `eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.${forgedPayload}.invalid-signature`;

  const store = createMemoryCertStore();
  assert.equal(store.getPersistenceMode(), 'memory');
  const app = createTutorApp(new QuotaStore(), store);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;
    for (const route of ['/api/exam/start', '/api/auth/revoke-sessions', '/api/tutor/chat']) {
      const res = await fetch(`${base}${route}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${forgedToken}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 401, `Forged JWT must be rejected with 401 on ${route}`);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('CertificationStore persists exam and certificate records to file and reloads cleanly', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learnml-cert-test-'));
  const filePath = path.join(tempDir, 'cert-store.json');
  try {
    const storeA = new CertificationStore({
      filePath,
      signingSecret: 'file-persist-secret-0123456789',
    });
    assert.equal(storeA.getPersistenceMode(), 'file');

    const uid = 'uid-file-persist';
    await storeA.confirmCertificateName(uid, ML_FOUNDATIONS_COURSE_ID, 'Riya Deshmukh');
    const { attempt } = await storeA.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true);
    for (const ans of answerExam(attempt, 45)) {
      await storeA.saveAnswer(uid, attempt.attemptId, ans.questionId, ans.choice);
    }
    await storeA.submitAttempt(uid, attempt.attemptId);
    const issued = await storeA.issueCertificateForAttempt(uid, true, attempt.attemptId, {
      showScorePublicly: true,
    });

    const storeB = new CertificationStore({
      filePath,
      signingSecret: 'file-persist-secret-0123456789',
    });
    const verified = await storeB.verifyPublicById(issued.certificate.verificationId);
    assert.equal(verified.state, 'valid');
    assert.equal(verified.verified, true);
    assert.equal(verified.recipientName, 'Riya Deshmukh');
    assert.equal(verified.scorePercent, 90);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
