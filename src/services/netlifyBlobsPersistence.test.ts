import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import http from 'node:http';
import {
  FileBlobBackend,
  MemoryBlobBackend,
  NetlifyBlobsBackend,
  StorageUnavailableError,
  resolveBlobStoreName,
  type LegacyPersistedShapeV1,
} from '../server/blobAdapter';
import { CertificationStore, SAMPLE_VERIFICATION_ID } from '../server/certStore';
import { createTutorApp } from '../server/apiApp';
import { QuotaStore } from '../server/quotaStore';
import { ML_FOUNDATIONS_COURSE_ID, RETEST_COOLDOWN_MS } from '../server/exam/programs';
import { getServerQuestionById } from '../server/exam/questionBank';
import { createWebRequestBridge } from '../../netlify/functions/tutor';

function pickAnswers(
  attempt: Awaited<ReturnType<CertificationStore['startExamAttempt']>>['attempt'],
  correctCount: number,
) {
  return attempt.assignments.map((a, idx) => {
    const q = getServerQuestionById(a.questionId)!;
    const correctSlot = a.optionOrder.indexOf(q.correctOptionIndex);
    const wrongSlot = (correctSlot + 1) % 4;
    return {
      questionId: a.questionId,
      selectedIndex: idx < correctCount ? correctSlot : wrongSlot,
      flagged: idx === 0,
    };
  });
}

test('resolveBlobStoreName strictly isolates production, deploy-preview, branch-deploy, and local dev stores', () => {
  assert.equal(resolveBlobStoreName({ CONTEXT: 'production', NETLIFY: 'true' }), 'learnbit-cert-production');
  assert.equal(
    resolveBlobStoreName({ CONTEXT: 'deploy-preview', REVIEW_ID: '42', NETLIFY: 'true' }),
    'learnbit-cert-preview-42',
  );
  assert.equal(
    resolveBlobStoreName({ CONTEXT: 'branch-deploy', BRANCH: 'feat/netlify-blobs', NETLIFY: 'true' }),
    'learnbit-cert-branch-feat-netlify-blobs',
  );
  assert.equal(resolveBlobStoreName({ CONTEXT: 'dev', NETLIFY_DEV: 'true' }), 'learnbit-cert-dev');
  assert.notEqual(
    resolveBlobStoreName({ CONTEXT: 'deploy-preview', REVIEW_ID: '42' }),
    resolveBlobStoreName({ CONTEXT: 'production' }),
  );
});

test('production runtime refuses /tmp, local JSON, or memory fallback and returns HTTP 503 when Netlify Blobs is unavailable', async () => {
  const prevNetlify = process.env.NETLIFY;
  const prevContext = process.env.CONTEXT;
  const prevBlobsCtx = process.env.NETLIFY_BLOBS_CONTEXT;
  const prevGlobal = (globalThis as Record<string, unknown>).netlifyBlobsContext;

  try {
    process.env.NETLIFY = 'true';
    process.env.CONTEXT = 'production';
    delete process.env.NETLIFY_BLOBS_CONTEXT;
    delete (globalThis as Record<string, unknown>).netlifyBlobsContext;

    assert.throws(
      () => new FileBlobBackend(path.join(os.tmpdir(), 'forbidden-tmp.json')),
      (err) => err instanceof StorageUnavailableError && err.statusCode === 503,
    );

    assert.throws(
      () => new CertificationStore({ filePath: null }),
      (err) => err instanceof StorageUnavailableError && err.statusCode === 503,
    );

    const prodStore = new CertificationStore({ signingSecret: 'prod-secret-key-0123456789' });
    assert.equal(prodStore.getPersistenceMode(), 'netlify_blobs');
    assert.equal(prodStore.getStoreName(), 'learnbit-cert-production');

    await assert.rejects(
      () => prodStore.verifyPublicById('VRF-ABCDEF234567'),
      (err) => err instanceof StorageUnavailableError && err.statusCode === 503,
    );

    // Public sample preview never fabricates storage and returns watermarked preview without needing DB write
    const sample = await prodStore.verifyPublicById(SAMPLE_VERIFICATION_ID);
    assert.equal(sample.state, 'sample');
    assert.equal(sample.verified, false);

    // Router returns clean HTTP 503 on public verify when Blobs is unconfigured/down
    const app = createTutorApp(new QuotaStore({ filePath: null }), prodStore);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const port = (server.address() as AddressInfo).port;
      const res = await fetch(`http://127.0.0.1:${port}/api/verify/VRF-ABCDEF234567`);
      assert.equal(res.status, 503);
      const body = (await res.json()) as { state: string; verified: boolean };
      assert.equal(body.state, 'unavailable');
      assert.equal(body.verified, false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    if (prevNetlify === undefined) delete process.env.NETLIFY;
    else process.env.NETLIFY = prevNetlify;
    if (prevContext === undefined) delete process.env.CONTEXT;
    else process.env.CONTEXT = prevContext;
    if (prevBlobsCtx === undefined) delete process.env.NETLIFY_BLOBS_CONTEXT;
    else process.env.NETLIFY_BLOBS_CONTEXT = prevBlobsCtx;
    if (prevGlobal === undefined) delete (globalThis as Record<string, unknown>).netlifyBlobsContext;
    else (globalThis as Record<string, unknown>).netlifyBlobsContext = prevGlobal;
  }
});

test('NetlifyBlobsBackend always requests site-wide store with strong consistency and wraps errors as 503', async () => {
  const capturedCalls: Array<{ name: string; consistency: string }> = [];
  const backend = new NetlifyBlobsBackend({
    storeName: 'learnbit-cert-production',
    storeFactory: (opts) => {
      capturedCalls.push(opts);
      return {
        async getWithMetadata() {
          throw new Error('Upstream Blobs timeout');
        },
        async setJSON() {
          return { modified: true, etag: 'e1' };
        },
        async delete() {},
        async list() {
          return { blobs: [] };
        },
      };
    },
  });

  await assert.rejects(
    () => backend.getJSON('cert/LBT-1'),
    (err) => err instanceof StorageUnavailableError && err.statusCode === 503,
  );
  assert.deepEqual(capturedCalls, [{ name: 'learnbit-cert-production', consistency: 'strong' }]);
});

test('restart persistence, cooldown, 78% fail vs 80% pass, authoritative registry, and revocation survival across instances', async () => {
  const sharedBlobs = new MemoryBlobBackend({
    mode: 'netlify_blobs',
    storeName: 'learnbit-cert-production',
  });
  const secret = 'persistent-signing-secret-123456';
  const uid = 'student-restart-01';
  const t0 = Date.UTC(2026, 11, 22, 9, 0, 0);

  // Instance #1: Confirm pre-exam name without consuming attempt, fail with 78% (39/50)
  const store1 = new CertificationStore({ blobBackend: sharedBlobs, signingSecret: secret });
  await store1.confirmCertificateName(uid, ML_FOUNDATIONS_COURSE_ID, 'Ananya Deshpande');
  const elig0 = await store1.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, t0);
  assert.equal(elig0.attemptCount, 0);
  assert.equal(elig0.storagePersistenceMode, 'netlify_blobs');

  const { attempt: a1 } = await store1.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true, t0);
  // Batched save 38 answers, leave 1 more via finalUpdates on submit -> 39/50 = 78%
  const all39 = pickAnswers(a1, 39);
  await store1.saveAnswersBatch(uid, a1.attemptId, all39.slice(0, 38), t0 + 10_000);
  const sub1 = await store1.submitAttempt(uid, a1.attemptId, t0 + 20_000, all39.slice(38));
  assert.equal(sub1.attempt.scorePercent, 78);
  assert.equal(sub1.attempt.passed, false);

  // Simulate cold restart -> construct Instance #2
  const store2 = new CertificationStore({ blobBackend: sharedBlobs, signingSecret: secret });
  const cooldownCheck = await store2.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, t0 + 5 * 60_000);
  assert.equal(cooldownCheck.eligible, false);
  assert.equal(cooldownCheck.reasonCode, 'cooldown_active');
  assert.equal(cooldownCheck.confirmedCertificateName, 'Ananya Deshpande');

  // After 30m cooldown -> attempt #2 scores 80% (40/50) & issues certificate
  const t2 = t0 + RETEST_COOLDOWN_MS + 60_000;
  const { attempt: a2 } = await store2.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true, t2);
  await store2.saveAnswersBatch(uid, a2.attemptId, pickAnswers(a2, 40), t2 + 10_000);
  const sub2 = await store2.submitAttempt(uid, a2.attemptId, t2 + 30_000);
  assert.equal(sub2.attempt.scorePercent, 80);
  assert.equal(sub2.attempt.passed, true);

  const issued = await store2.issueCertificateForAttempt(uid, true, a2.attemptId, {
    showScorePublicly: true,
  });
  const sigToken = store2.signCredentialToken(issued.certificate)!;
  assert.ok(sigToken);

  // Simulate cold restart -> Instance #3 verifies issued certificate & enforces Blobs existence
  const store3 = new CertificationStore({ blobBackend: sharedBlobs, signingSecret: secret });
  const vValid = await store3.verifyPublicById(issued.certificate.verificationId);
  assert.equal(vValid.state, 'valid');
  assert.equal(vValid.verified, true);
  assert.equal(vValid.recipientName, 'Ananya Deshpande');

  // In authoritative netlify_blobs mode, an unrecorded cert signed with the same secret MUST NOT verify!
  const fakeCert = {
    ...issued.certificate,
    certificateId: 'LBT-2026-UNRECORDED',
    verificationId: 'VRF-UNRECORDED99',
  };
  const unrecordedToken = store3.signCredentialToken(fakeCert)!;
  const vUnrecorded = await store3.verifyPublicById('VRF-UNRECORDED99', unrecordedToken);
  assert.equal(vUnrecorded.state, 'invalid');
  assert.equal(vUnrecorded.verified, false);

  // Revoke certificate in Instance #3 -> Instance #4 (post-restart) enforces revocation over valid sigToken!
  await store3.revokeCertificate(issued.certificate.certificateId, 'Restart survival revocation test');
  const store4 = new CertificationStore({ blobBackend: sharedBlobs, signingSecret: secret });
  const vRevoked = await store4.verifyPublicById(issued.certificate.verificationId, sigToken);
  assert.equal(vRevoked.state, 'revoked');
  assert.equal(vRevoked.verified, false);

  const eligAfterRevoke = await store4.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID, t2 + 60_000);
  assert.equal(eligAfterRevoke.eligible, false);
  assert.equal(eligAfterRevoke.reasonCode, 'revoked_certificate');
});

test('concurrent certificate issuance creates strictly 1 certificate and interrupted writes self-heal deterministically', async () => {
  const blobs = new MemoryBlobBackend({
    mode: 'netlify_blobs',
    storeName: 'learnbit-cert-production',
  });
  const store = new CertificationStore({ blobBackend: blobs, signingSecret: 'conc-secret-1234567890' });
  const uid = 'student-concurrent-01';

  await store.confirmCertificateName(uid, ML_FOUNDATIONS_COURSE_ID, 'Rohan Verma');
  const { attempt } = await store.startExamAttempt(uid, true, ML_FOUNDATIONS_COURSE_ID, true);
  await store.saveAnswersBatch(uid, attempt.attemptId, pickAnswers(attempt, 46));
  await store.submitAttempt(uid, attempt.attemptId);

  // Fire 10 simultaneous issuance calls
  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      store.issueCertificateForAttempt(uid, true, attempt.attemptId, {
        confirmedName: 'Attempted Post-Exam Change',
        showScorePublicly: true,
      }),
    ),
  );
  const uniqueIds = new Set(results.map((r) => r.certificate.certificateId));
  assert.equal(uniqueIds.size, 1, 'Concurrent calls MUST mint strictly one certificate ID');
  assert.equal(results.filter((r) => !r.alreadyIssued).length, 1);
  assert.equal(results.filter((r) => r.alreadyIssued).length, 9);
  assert.equal(results[0].certificate.recipientName, 'Rohan Verma');
  assert.equal((await store.listUserCertificates(uid)).length, 1);

  // Interrupted partial multi-key write recovery test:
  const partialBlobs = new MemoryBlobBackend({
    mode: 'netlify_blobs',
    storeName: 'learnbit-cert-production',
  });
  const storePartial = new CertificationStore({
    blobBackend: partialBlobs,
    signingSecret: 'conc-secret-1234567890',
  });
  const uid2 = 'student-partial-02';
  await storePartial.confirmCertificateName(uid2, ML_FOUNDATIONS_COURSE_ID, 'Meera Nair');
  const { attempt: a2 } = await storePartial.startExamAttempt(uid2, true, ML_FOUNDATIONS_COURSE_ID, true);
  await storePartial.saveAnswersBatch(uid2, a2.attemptId, pickAnswers(a2, 44));
  await storePartial.submitAttempt(uid2, a2.attemptId);

  // Simulate crash right as cert/... is about to be written (AFTER cert-owner lock succeeded)
  partialBlobs.setBeforeSetHook((key) => {
    if (key.startsWith('cert/')) {
      throw new StorageUnavailableError('Simulated mid-flight crash after ownership claim');
    }
  });

  await assert.rejects(
    () => storePartial.issueCertificateForAttempt(uid2, true, a2.attemptId, {}),
    (err) => err instanceof StorageUnavailableError,
  );

  // Recover on retry -> preserves exact original locked certificate ID without creating a duplicate
  partialBlobs.setBeforeSetHook(undefined);
  const recovered1 = await storePartial.issueCertificateForAttempt(uid2, true, a2.attemptId, {});
  const recovered2 = await storePartial.listUserCertificates(uid2);
  assert.equal(recovered2.length, 1);
  assert.equal(recovered2[0].certificateId, recovered1.certificate.certificateId);
  assert.equal(recovered2[0].verificationId, recovered1.certificate.verificationId);
  const pubCheck = await storePartial.verifyPublicById(recovered1.certificate.verificationId);
  assert.equal(pubCheck.state, 'valid');
  assert.equal(pubCheck.verified, true);
});

test('importLegacySnapshot safely and idempotently migrates existing records without fabricating missing ones', async () => {
  const blobs = new MemoryBlobBackend({ mode: 'netlify_blobs', storeName: 'learnbit-cert-production' });
  const store = new CertificationStore({ blobBackend: blobs, signingSecret: 'mig-secret-0123456789' });

  const snapshot: LegacyPersistedShapeV1 = {
    version: 1,
    progress: {
      'uid-legacy-1::ml-foundations-and-applications': {
        completedLessonKeys: ['m01-intro-ai/what-is-ai'],
        completedActivityIds: [],
        legacyCheckpointSyncedAt: null,
        confirmedCertificateName: 'Kabir Mehta',
        nameUpdatedAt: '2026-03-01T00:00:00.000Z',
      },
    },
    attempts: {},
    certificates: {
      'LML-2026-LEGACY9999': {
        certificateId: 'LML-2026-LEGACY9999',
        verificationId: 'VRF-LEGACY9999AA',
        uid: 'uid-legacy-1',
        attemptId: 'att_legacy_1',
        courseId: ML_FOUNDATIONS_COURSE_ID,
        courseTitle: 'Machine Learning Foundations and Applications',
        recipientName: 'Kabir Mehta',
        issuerName: 'Learnbit',
        issuerSignatory: 'Mulla Tahoor Irfan',
        issuerTitle: 'Creator & Developer, Learnbit',
        scorePercent: 88,
        marksEarned: 88,
        totalMarks: 100,
        passingScorePercent: 80,
        issuedAt: '2026-03-01T00:05:00.000Z',
        status: 'valid',
        showScorePublicly: true,
        templateVersion: 'v2.0.0',
        examConfigVersion: 'v1.0.0',
        disclaimer: 'Issued by Learnbit.',
        unproctoredNotice: 'Online exam.',
        integritySeal: 'legacy-seal',
        reissuedFromCertificateId: null,
        supersededByCertificateId: null,
        supersededByVerificationId: null,
        revocationReason: null,
        revokedAt: null,
      },
      // Sample / incomplete record must never be fabricated into a real credential
      'SAMPLE-IGNORE': {
        certificateId: 'SAMPLE-IGNORE',
        verificationId: 'VRF-SAMPLE-PREVIEW-01',
        uid: 'uid-sample',
        isSample: true,
      },
    },
    correctionRequests: [],
    auditLogs: [],
  };

  const first = await store.importLegacySnapshot(snapshot, 'test-legacy-v1');
  assert.equal(first.alreadyMigrated, false);
  assert.equal(first.importedCertificates, 1);

  const second = await store.importLegacySnapshot(snapshot, 'test-legacy-v1');
  assert.equal(second.alreadyMigrated, true);

  const verified = await store.verifyPublicById('VRF-LEGACY9999AA');
  assert.equal(verified.state, 'valid');
  assert.equal(verified.certificateId, 'LML-2026-LEGACY9999');

  const sampleStill = await store.verifyPublicById(SAMPLE_VERIFICATION_ID);
  assert.equal(sampleStill.state, 'sample');
  assert.equal(sampleStill.verified, false);
});

test('Netlify Functions v2 web request bridge handles health, public verify 404/sample/503 cleanly', async () => {
  const blobs = new MemoryBlobBackend({ mode: 'netlify_blobs', storeName: 'learnbit-cert-production' });
  const store = new CertificationStore({ blobBackend: blobs, signingSecret: 'fn-bridge-secret-123456' });
  const app = createTutorApp(new QuotaStore({ filePath: null }), store);
  const handle = createWebRequestBridge(app);

  const healthRes = await handle(new Request('https://learnbitofficial.netlify.app/api/tutor/health'));
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as { storagePersistenceMode: string };
  assert.equal(healthJson.storagePersistenceMode, 'netlify_blobs');

  const sampleRes = await handle(
    new Request(`https://learnbitofficial.netlify.app/api/verify/${SAMPLE_VERIFICATION_ID}`),
  );
  assert.equal(sampleRes.status, 200);
  const sampleJson = (await sampleRes.json()) as { state: string; verified: boolean };
  assert.equal(sampleJson.state, 'sample');
  assert.equal(sampleJson.verified, false);

  const notFoundRes = await handle(
    new Request('https://learnbitofficial.netlify.app/api/verify/VRF-DOESNOTEXIST9'),
  );
  assert.equal(notFoundRes.status, 404);
  const nfJson = (await notFoundRes.json()) as { state: string; verified: boolean };
  assert.equal(nfJson.state, 'invalid');
  assert.equal(nfJson.verified, false);
});
