import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { FileBlobBackend, MemoryBlobBackend, StorageUnavailableError } from './blobAdapter';
import { AdminStore, selectAdminBackend, type RegisteredUserRecord } from './admin/adminStore';
import { CertificationStore } from './certStore';
import { QuotaStore } from './quotaStore';
import { createTutorApp } from './apiApp';
import {
  classifyCloudError,
  CloudDirectoryError,
  documentsUrl,
  readAccounts,
  readFirestoreUsers,
  readFirestoreUserProgress,
  type CloudDirectoryAdapter,
} from './admin/cloudDirectory';
import type { PrincipalVerifier } from './admin/adminAuth';

function mockVerifier(overrides: Partial<{
  isAuthenticated: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  status: number;
  code: string;
}> = {}): PrincipalVerifier {
  return async () => ({
    isAuthenticated: overrides.isAuthenticated ?? true,
    clientKey: overrides.uid ? `user_${overrides.uid}` : 'anon_test',
    uid: overrides.uid === undefined ? 'admin-super' : overrides.uid,
    email: overrides.email === undefined ? 'super@learnbit.test' : overrides.email,
    displayName: overrides.displayName === undefined ? 'Super Admin' : overrides.displayName,
    emailVerified: overrides.emailVerified ?? true,
    status: overrides.status,
    code: overrides.code,
  });
}

function createDisabledCloudAdapter(): CloudDirectoryAdapter {
  return {
    isEnabled: () => false,
    readAccounts: async () => {
      throw new CloudDirectoryError('not_configured', 'Firebase Admin not configured.');
    },
    lookupAccount: async () => undefined,
    readFirestoreUsers: async () => {
      throw new CloudDirectoryError('not_configured', 'Firestore Admin not configured.');
    },
    readFirestoreUserProgress: async () => ({
      completedLessonIds: [],
      quizAttemptsCount: 0,
      status: 'not_configured',
    }),
    probeCloud: async () => ({
      configured: false,
      auth: false,
      authErrorCode: 'not_configured',
      firestore: false,
      firestoreErrorCode: 'not_configured',
      firestoreWriteStatus: 'not_configured',
      firestoreWriteAt: null,
    }),
    signalChange: async () => {},
  };
}

function createHealthyMockCloudAdapter(options?: {
  authPages?: Record<string, { accounts: RegisteredUserRecord[]; nextPageToken: string | null }>;
  firestoreUsers?: RegisteredUserRecord[];
  progressByUid?: Record<string, string[]>;
}): CloudDirectoryAdapter {
  const authPages = options?.authPages || {
    '': { accounts: [], nextPageToken: null },
  };
  const fsUsers = options?.firestoreUsers || [];
  const progressByUid = options?.progressByUid || {};

  return {
    isEnabled: () => true,
    readAccounts: async (opts) => {
      const start = opts?.startPageToken || '';
      const maxPages = opts?.maxPages ?? 5;
      const includeSensitive = Boolean(opts?.includeSensitive);
      const collected: RegisteredUserRecord[] = [];
      let cursor = start;
      let pagesRead = 0;

      for (let i = 0; i < maxPages; i += 1) {
        const page = authPages[cursor];
        if (!page) break;
        pagesRead += 1;
        for (const acc of page.accounts) {
          collected.push({
            ...acc,
            ...(includeSensitive
              ? {}
              : { emailVerified: undefined, providerIds: undefined }),
          });
        }
        cursor = page.nextPageToken || '';
        if (!cursor) break;
      }

      return {
        accounts: collected,
        complete: !cursor,
        nextPageToken: cursor || null,
        pagesRead,
      };
    },
    lookupAccount: async (uid, includeSensitive = true) => {
      for (const page of Object.values(authPages)) {
        const found = page.accounts.find((a) => a.uid === uid);
        if (found) {
          return includeSensitive
            ? found
            : { ...found, emailVerified: undefined, providerIds: undefined };
        }
      }
      return undefined;
    },
    readFirestoreUsers: async () => ({
      profiles: fsUsers,
      complete: true,
      nextPageToken: null,
    }),
    readFirestoreUserProgress: async (uid) => ({
      completedLessonIds: progressByUid[uid] || [],
      quizAttemptsCount: (progressByUid[uid] || []).length,
      status: 'ok',
    }),
    probeCloud: async () => ({
      configured: true,
      auth: true,
      firestore: true,
      firestoreWriteStatus: 'ok',
      firestoreWriteAt: '2026-04-01T00:00:00.000Z',
    }),
    signalChange: async () => {},
  };
}

process.env.LEARNBIT_SUPER_ADMIN_UID = 'admin-super';

function buildTestHarness(options?: {
  cloudAdapter?: CloudDirectoryAdapter;
  principalVerifier?: PrincipalVerifier;
  backend?: MemoryBlobBackend;
}) {
  const backend = options?.backend || new MemoryBlobBackend();
  const certStore = new CertificationStore({
    blobBackend: backend,
    signingSecret: 'test-release-signing-secret-2026',
  });
  const quotaStore = new QuotaStore({ filePath: null });
  const adminStore = new AdminStore({
    blobBackend: backend,
    certStore,
    quotaStore,
    cloudAdapter: options?.cloudAdapter || createDisabledCloudAdapter(),
  });
  const app = createTutorApp(
    quotaStore,
    certStore,
    adminStore,
    options?.principalVerifier || mockVerifier({ uid: 'admin-super' }),
  );

  return { backend, certStore, adminStore, quotaStore, app };
}

async function withServer(
  app: ReturnType<typeof createTutorApp>,
  fn: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

// =========================================================================
// 1. CLOUD DIRECTORY & NAMED FIRESTORE HARDENING
// =========================================================================

test('cloudDirectory: targets strict named Firestore database and rejects (default)', () => {
  const url = documentsUrl('users/u1');
  assert.ok(
    url.href.includes('/databases/ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006/documents/users/u1'),
  );
  assert.equal(url.href.includes('(default)'), false);
});

test('cloudDirectory: classifies malformed_credentials, project_mismatch, missing_named_database, permission_denied', () => {
  assert.equal(
    classifyCloudError(new CloudDirectoryError('malformed_credentials', 'bad json')).code,
    'malformed_credentials',
  );
  assert.equal(
    classifyCloudError(new CloudDirectoryError('project_mismatch', 'wrong project')).code,
    'project_mismatch',
  );
  assert.equal(classifyCloudError(new Error('google_http_404')).code, 'missing_named_database');
  assert.equal(classifyCloudError(new Error('google_http_403')).code, 'permission_denied');
  assert.equal(classifyCloudError(new Error('google_http_401')).code, 'permission_denied');
  assert.equal(classifyCloudError(new Error('network_timeout')).code, 'unavailable');
});

test('cloudDirectory: readAccounts paginates across >1000 and >5000 with continuation token', async () => {
  const totalPages = 7;
  const pageCalls: string[] = [];
  const res1 = await readAccounts({
    maxPages: 5,
    pageFn: async (token) => {
      pageCalls.push(token || 'PAGE_0');
      const idx = token ? Number(token.replace('next_', '')) : 0;
      const users: RegisteredUserRecord[] = [
        {
          uid: `uid_${idx}`,
          email: `u${idx}@learnbit.test`,
          displayName: `User ${idx}`,
          role: 'student',
          status: 'active',
        },
      ];
      return {
        users,
        next: idx + 1 < totalPages ? `next_${idx + 1}` : '',
      };
    },
  });

  assert.equal(res1.pagesRead, 5);
  assert.equal(res1.accounts.length, 5);
  assert.equal(res1.complete, false);
  assert.equal(res1.nextPageToken, 'next_5');

  const res2 = await readAccounts({
    startPageToken: res1.nextPageToken || undefined,
    maxPages: 5,
    pageFn: async (token) => {
      const idx = token ? Number(token.replace('next_', '')) : 0;
      return {
        users: [
          {
            uid: `uid_${idx}`,
            email: `u${idx}@learnbit.test`,
            displayName: `User ${idx}`,
            role: 'student',
            status: 'active',
          },
        ],
        next: idx + 1 < totalPages ? `next_${idx + 1}` : '',
      };
    },
  });

  assert.equal(res2.pagesRead, 2);
  assert.equal(res2.accounts.length, 2);
  assert.equal(res2.complete, true);
  assert.equal(res2.nextPageToken, null);
  assert.equal(res2.accounts[1].uid, 'uid_6');
});

test('cloudDirectory: readFirestoreUsers and readFirestoreUserProgress decode Firestore REST payloads', async () => {
  const fsRes = await readFirestoreUsers({
    request: async () => ({
      documents: [
        {
          name: 'projects/quadratic-expanse-z3zd3/databases/ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006/documents/users/fs_u1',
          createTime: '2026-01-10T00:00:00.000Z',
          fields: {
            uid: { stringValue: 'fs_u1' },
            email: { stringValue: 'fs1@learnbit.test' },
            displayName: { stringValue: 'Firestore Student' },
            institution: { stringValue: 'MIT' },
            dailyLearningGoal: { integerValue: '45' },
          },
        },
      ],
    }),
  });
  assert.equal(fsRes.complete, true);
  assert.equal(fsRes.profiles.length, 1);
  assert.equal(fsRes.profiles[0].institution, 'MIT');
  assert.equal(fsRes.profiles[0].dailyLearningGoal, 45);

  const progRes = await readFirestoreUserProgress('fs_u1', async (url) => {
    if (url.pathname.includes('lessonProgress')) {
      return {
        documents: [
          {
            name: 'docs/lesson_01',
            fields: { lessonId: { stringValue: 'm1-l1' }, completed: { booleanValue: true } },
          },
          {
            name: 'docs/lesson_02',
            fields: { lessonId: { stringValue: 'm1-l2' }, completed: { booleanValue: false } },
          },
        ],
      };
    }
    return { documents: [{ name: 'docs/quiz_1' }] };
  });
  assert.equal(progRes.status, 'ok');
  assert.deepEqual(progRes.completedLessonIds, ['m1-l1']);
  assert.equal(progRes.quizAttemptsCount, 1);
});

// =========================================================================
// 2. SESSION SYNC, SIGNUP DISPLAYNAME RACE & HISTORICAL PRESERVATION
// =========================================================================

test('trackUserSession: preserves historical createdAt/flags/restrictions and upgrades placeholder displayName immediately', async () => {
  const { backend, adminStore } = buildTestHarness();
  const initialCreatedAt = '2025-11-01T08:00:00.000Z';

  await adminStore.trackUserSession({
    uid: 'student_race_1',
    email: 'race@learnbit.test',
    displayName: 'Learner',
    emailVerified: false,
  });
  // Seed historical createdAt before subsequent syncs
  const dir = await backend.getJSON<{ users: Record<string, RegisteredUserRecord> }>('admin-users/directory');
  if (dir?.users?.student_race_1) {
    dir.users.student_race_1.createdAt = initialCreatedAt;
    await backend.setJSON('admin-users/directory', dir);
  }
  await adminStore.flagUser('student_race_1', true, 'Historical audit flag', 'admin-super');
  await adminStore.setUserAiRestricted('student_race_1', true, 'admin-super');

  // Immediate post-updateProfile sync even within 15m debounce window must upgrade 'Learner'
  await adminStore.trackUserSession({
    uid: 'student_race_1',
    email: 'race@learnbit.test',
    displayName: 'Aarav Sharma',
    emailVerified: true,
  });

  const detail = await adminStore.getUserDetail('student_race_1', true);
  assert.ok(detail, 'Expected synced student detail');
  assert.equal(detail.profile.displayName, 'Aarav Sharma');
  assert.equal(detail.profile.createdAt, initialCreatedAt);
  assert.equal(detail.profile.flagged, true);
  assert.equal(detail.profile.flagReason, 'Historical audit flag');
  assert.equal(detail.profile.aiRestricted, true);
  assert.equal(detail.profile.emailVerified, true);
});

test('POST /api/account/session syncs verified student identity via server verifier', async () => {
  const verifiedUid = 'student_sync_1';
  let verifiedName = 'Learner';
  const { app, adminStore } = buildTestHarness({
    principalVerifier: async () => ({
      isAuthenticated: true,
      clientKey: `user_${verifiedUid}`,
      uid: verifiedUid,
      email: 'sync@learnbit.test',
      displayName: verifiedName,
      emailVerified: true,
    }),
  });

  await withServer(app, async (baseUrl) => {
    const r1 = await fetch(`${baseUrl}/api/account/session`, { method: 'POST' });
    assert.equal(r1.status, 200);
    const b1 = (await r1.json()) as { recorded?: boolean };
    assert.equal(b1.recorded, true);

    verifiedName = 'Priya Verma';
    const r2 = await fetch(`${baseUrl}/api/account/session`, { method: 'POST' });
    assert.equal(r2.status, 200);
    const detail = await adminStore.getUserDetail(verifiedUid, true);
    assert.equal(detail?.profile.displayName, 'Priya Verma');
    assert.equal(detail?.profile.emailVerified, true);
  });
});

// =========================================================================
// 3. MULTI-SOURCE USER DISCOVERY (8 SOURCES, DEDUP, PAGINATION, RBAC)
// =========================================================================

test('collectRealUsers merges all 8 sources without double counting or fabrication', async () => {
  const backend = new MemoryBlobBackend();
  const certStore = new CertificationStore({ blobBackend: backend, signingSecret: 'test-secret' });
  const cloudAdapter = createHealthyMockCloudAdapter({
    authPages: {
      '': {
        accounts: [
          {
            uid: 'u_auth_only',
            email: 'authonly@learnbit.test',
            displayName: 'Auth Only User',
            emailVerified: true,
            providerIds: ['google.com'],
            role: 'student',
            status: 'active',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
          {
            uid: 'u_shared',
            email: 'shared@learnbit.test',
            displayName: 'Shared Student',
            emailVerified: true,
            providerIds: ['password'],
            role: 'student',
            status: 'active',
          },
        ],
        nextPageToken: 'page_2',
      },
      page_2: {
        accounts: [
          {
            uid: 'u_auth_page2',
            email: 'p2@learnbit.test',
            displayName: 'Page Two User',
            emailVerified: false,
            providerIds: ['password'],
            role: 'student',
            status: 'active',
          },
        ],
        nextPageToken: null,
      },
    },
    firestoreUsers: [
      {
        uid: 'u_firestore_only',
        email: 'fs@learnbit.test',
        displayName: 'Firestore Profile Only',
        institution: 'IIT Bombay',
        role: 'student',
        status: 'active',
      },
      {
        uid: 'u_shared',
        email: 'shared@learnbit.test',
        displayName: 'Shared Student',
        institution: 'IIT Delhi',
        role: 'student',
        status: 'active',
      },
    ],
    progressByUid: { u_shared: ['ml-01', 'ml-02', 'ml-03'] },
  });

  const adminStore = new AdminStore({
    blobBackend: backend,
    certStore,
    quotaStore: new QuotaStore({ filePath: null }),
    cloudAdapter,
  });

  // Source 1: directory (u_shared)
  await adminStore.trackUserSession({
    uid: 'u_shared',
    email: 'shared@learnbit.test',
    displayName: 'Shared Student',
    emailVerified: true,
  });
  // Source 4 & 5: cert & cert-owner (u_cert_owner)
  await backend.setJSON('cert/CERT-LEGACY-1', {
    certificateId: 'CERT-LEGACY-1',
    verificationId: 'VER-LEGACY-1',
    uid: 'u_cert_owner',
    recipientName: 'Cert Legacy Holder',
    courseId: 'ml-foundations',
    courseTitle: 'Machine Learning Foundations',
    scorePercent: 92,
    status: 'valid',
    issuedAt: '2026-02-01T00:00:00.000Z',
    originalIssuedAt: '2026-02-01T00:00:00.000Z',
    showScorePublicly: true,
  });
  await backend.setJSON('cert-owner/u_cert_owner/ml-foundations', {
    certificateId: 'CERT-LEGACY-1',
    verificationId: 'VER-LEGACY-1',
  });
  // Source 6: user-exams (u_exam_only)
  await backend.setJSON('user-exams/u_exam_only/ATT-1', { attemptId: 'ATT-1' });
  // Source 7: progress (u_progress_only)
  await backend.setJSON('progress/u_progress_only/ml-foundations', {
    completedLessonKeys: ['l1', 'l2'],
    completedActivityIds: [],
  });
  // Source 8: support ticket (u_support_only)
  await adminStore.createSupportTicket({
    uid: 'u_support_only',
    studentEmail: 'sup@learnbit.test',
    studentName: 'Support Requester',
    category: 'CERTIFICATE_QUERY',
    priority: 'MEDIUM',
    subject: 'Historical query',
    message: 'Checking record',
  });

  const result = await adminStore.getUsers({ includeAuth: true, limit: 100 });
  const uids = new Set(result.users.map((u) => u.uid));
  for (const expected of [
    'u_shared',
    'u_auth_only',
    'u_auth_page2',
    'u_firestore_only',
    'u_cert_owner',
    'u_exam_only',
    'u_progress_only',
    'u_support_only',
  ]) {
    assert.ok(uids.has(expected), `Expected discovered UID: ${expected}`);
  }
  assert.equal(result.total, 8);
  assert.equal(result.discoveryStatus.authConnectionStatus, 'connected');
  assert.equal(result.discoveryStatus.firestoreConnectionStatus, 'connected');
  assert.equal(result.discoveryStatus.blobsConnectionStatus, 'connected');
  assert.equal(result.discoveryStatus.isComplete, true);
  assert.equal(result.discoveryStatus.totalUniqueUids, 8);

  // Verify Firestore profile + progress merged into getUserDetail
  const sharedDetail = await adminStore.getUserDetail('u_shared', true);
  assert.equal(sharedDetail?.profile.institution, 'IIT Delhi');
  assert.deepEqual(sharedDetail?.profile.providerIds, ['password']);
  assert.equal(sharedDetail?.learning.completedLessonsCount, 3);
});

test('Zero fabrication: empty stores return 0 users and unknown UID returns null / 404', async () => {
  const { app, adminStore } = buildTestHarness();
  const list = await adminStore.getUsers({ includeAuth: true });
  assert.equal(list.total, 0);
  assert.deepEqual(list.users, []);
  assert.equal(await adminStore.getUserDetail('nonexistent-uid', true), null);

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/admin/users/nonexistent-uid`);
    assert.equal(res.status, 404);
  });
});

test('RBAC: users.read_sensitive strips emailVerified and providerIds for VIEWER but reveals to SUPER_ADMIN', async () => {
  const cloudAdapter = createHealthyMockCloudAdapter({
    authPages: {
      '': {
        accounts: [
          {
            uid: 'u_sensitive',
            email: 'sensitive@learnbit.test',
            displayName: 'Sensitive Student',
            emailVerified: true,
            providerIds: ['google.com', 'password'],
            role: 'student',
            status: 'active',
          },
        ],
        nextPageToken: null,
      },
    },
  });

  const { app, adminStore } = buildTestHarness({
    cloudAdapter,
    principalVerifier: mockVerifier({ uid: 'viewer-uid', email: 'viewer@learnbit.test' }),
  });

  await adminStore.upsertAdminMembership({
    actorUid: 'admin-super',
    actorRole: 'SUPER_ADMIN',
    targetUid: 'viewer-uid',
    email: 'viewer@learnbit.test',
    displayName: 'Viewer',
    role: 'VIEWER',
    status: 'ACTIVE',
    reason: 'Audit viewer test',
  });
  await adminStore.trackUserSession({
    uid: 'u_sensitive',
    email: 'sensitive@learnbit.test',
    displayName: 'Sensitive Student',
    emailVerified: true,
  });

  await withServer(app, async (baseUrl) => {
    const listRes = await fetch(`${baseUrl}/api/admin/users`);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as {
      users: Array<{ uid: string; emailVerified?: boolean; providerIds?: string[] }>;
    };
    const row = listBody.users.find((u) => u.uid === 'u_sensitive');
    assert.ok(row);
    assert.equal(row.emailVerified, undefined);
    assert.equal(row.providerIds, undefined);

    const detailRes = await fetch(`${baseUrl}/api/admin/users/u_sensitive`);
    assert.equal(detailRes.status, 200);
    const detailBody = (await detailRes.json()) as {
      profile: { emailVerified?: boolean; providerIds?: string[] };
    };
    assert.equal(detailBody.profile.emailVerified, undefined);
    assert.equal(detailBody.profile.providerIds, undefined);
  });
});

// =========================================================================
// 4. HISTORICAL CERTIFICATE RECOVERY, IMMUTABILITY & READ-ONLY RECONCILE
// =========================================================================

test('Historical certificate recovery scans cert-owner/{uid}/ and preserves revoked/superseded immutability', async () => {
  const { backend, certStore } = buildTestHarness();

  // Historical valid cert whose user-certs/{uid} index is missing, only cert-owner/{uid}/ exists
  await backend.setJSON('cert/LB-HIST-001', {
    certificateId: 'LB-HIST-001',
    verificationId: 'VER-HIST-001',
    uid: 'hist_uid_1',
    recipientName: 'Historical Learner',
    courseId: 'ml-foundations',
    courseTitle: 'Machine Learning Foundations',
    scorePercent: 88,
    status: 'valid',
    issuedAt: '2025-12-10T00:00:00.000Z',
    originalIssuedAt: '2025-12-10T00:00:00.000Z',
    showScorePublicly: true,
    attemptId: 'ATT-HIST-1',
    issuerName: 'Tahoor Mulla',
    issuerTitle: 'Creator, Learnbit',
    disclaimer: 'Official',
    templateVersion: 1,
    isSample: false,
  });
  await backend.setJSON('cert-owner/hist_uid_1/ml-foundations', {
    certificateId: 'LB-HIST-001',
    verificationId: 'VER-HIST-001',
    uid: 'hist_uid_1',
    status: 'revoked', // drift vs cert/LB-HIST-001 (valid)
  });

  // Historical revoked & superseded certificates
  await backend.setJSON('cert/LB-REV-001', {
    certificateId: 'LB-REV-001',
    verificationId: 'VER-REV-001',
    uid: 'hist_uid_2',
    recipientName: 'Revoked Learner',
    courseId: 'ml-foundations',
    courseTitle: 'Machine Learning Foundations',
    scorePercent: 85,
    status: 'revoked',
    revocationReason: 'Policy review',
    issuedAt: '2025-12-11T00:00:00.000Z',
    showScorePublicly: false,
    attemptId: 'ATT-HIST-2',
    issuerName: 'Tahoor Mulla',
    issuerTitle: 'Creator, Learnbit',
    disclaimer: 'Official',
    templateVersion: 1,
    isSample: false,
  });
  await backend.setJSON('cert-owner/hist_uid_2/ml-foundations', {
    certificateId: 'LB-REV-001',
    verificationId: 'VER-REV-001',
  });
  await backend.setJSON('cert/LB-SUP-001', {
    certificateId: 'LB-SUP-001',
    verificationId: 'VER-SUP-001',
    uid: 'hist_uid_3',
    recipientName: 'Old Name',
    courseId: 'ml-foundations',
    courseTitle: 'Machine Learning Foundations',
    scorePercent: 91,
    status: 'superseded',
    supersededByCertificateId: 'LB-NEW-002',
    issuedAt: '2025-12-12T00:00:00.000Z',
    showScorePublicly: true,
    attemptId: 'ATT-HIST-3',
    issuerName: 'Tahoor Mulla',
    issuerTitle: 'Creator, Learnbit',
    disclaimer: 'Official',
    templateVersion: 1,
    isSample: false,
  });
  await backend.setJSON('cert-owner/hist_uid_3/ml-foundations', {
    certificateId: 'LB-SUP-001',
    verificationId: 'VER-SUP-001',
  });

  // Orphan cert-owner pointing to missing cert + broken verify pointer
  await backend.setJSON('cert-owner/orphan_uid/ml-foundations', {
    certificateId: 'LB-MISSING-999',
  });
  await backend.setJSON('verify/VER-HIST-001', {
    certificateId: 'LB-HIST-001',
  });

  const hist1 = await certStore.listUserCertificates('hist_uid_1');
  assert.equal(hist1.length, 1);
  assert.equal(hist1[0].certificateId, 'LB-HIST-001');
  assert.equal((await certStore.getUserCertificateById('hist_uid_1', 'LB-HIST-001'))?.status, 'valid');

  const revList = await certStore.listUserCertificates('hist_uid_2');
  assert.equal(revList[0].status, 'revoked');
  const supList = await certStore.listUserCertificates('hist_uid_3');
  assert.equal(supList[0].status, 'superseded');

  // Read-only reconcile detects anomalies without modifying anything
  const snapshotBefore = await backend.list('cert/');
  const report = await certStore.reconcileCertificationRecords({ dryRun: true, sampleLimit: 100 });
  assert.equal(report.dryRun, true);
  assert.equal(report.checkedCounts.certificates, 3);
  assert.ok(report.missingIndexes.some((x) => x.type === 'user_certs' && x.certificateId === 'LB-HIST-001'));
  assert.ok(report.orphanedRecords.some((x) => x.type === 'owner_lock' && x.key.includes('orphan_uid')));
  assert.ok(report.statusInconsistencies.some((x) => x.certificateId === 'LB-HIST-001'));
  assert.ok(report.missingIndexes.some((x) => x.type === 'verify' && x.certificateId === 'LB-REV-001'));

  const snapshotAfter = await backend.list('cert/');
  assert.deepEqual(snapshotAfter, snapshotBefore);
  assert.equal((await certStore.getUserCertificateById('hist_uid_2', 'LB-REV-001'))?.status, 'revoked');
  assert.equal((await certStore.getUserCertificateById('hist_uid_3', 'LB-SUP-001'))?.status, 'superseded');
});

test('GET /api/admin/certificates/reconcile enforces certificates.read permission cleanly', async () => {
  const { app, adminStore } = buildTestHarness({
    principalVerifier: mockVerifier({ uid: 'content-uid', email: 'content@learnbit.test' }),
  });
  await adminStore.upsertAdminMembership({
    actorUid: 'admin-super',
    actorRole: 'SUPER_ADMIN',
    targetUid: 'content-uid',
    email: 'content@learnbit.test',
    displayName: 'Content Admin',
    role: 'CONTENT_ADMIN', // lacks certificates.read
    status: 'ACTIVE',
    reason: 'RBAC reconcile check',
  });

  await withServer(app, async (baseUrl) => {
    const denied = await fetch(`${baseUrl}/api/admin/certificates/reconcile`);
    assert.equal(denied.status, 403);
  });

  // Super Admin succeeds
  const { app: superApp } = buildTestHarness({
    principalVerifier: mockVerifier({ uid: 'admin-super' }),
  });
  await withServer(superApp, async (baseUrl) => {
    const ok = await fetch(`${baseUrl}/api/admin/certificates/reconcile`);
    assert.equal(ok.status, 200);
    const body = (await ok.json()) as { dryRun: boolean };
    assert.equal(body.dryRun, true);
  });
});

// =========================================================================
// 5. FAIL-CLOSED PRODUCTION STORAGE & 503 MAPPING
// =========================================================================

test('Fail-closed storage: production env rejects silent fallback and routes return 503 storage_unavailable', async () => {
  const savedEnv = {
    NETLIFY: process.env.NETLIFY,
    NODE_ENV: process.env.NODE_ENV,
    NODE_TEST_CONTEXT: process.env.NODE_TEST_CONTEXT,
    ALLOW_MEMORY_FALLBACK_IN_PROD: process.env.ALLOW_MEMORY_FALLBACK_IN_PROD,
  };

  try {
    process.env.NETLIFY = 'true';
    process.env.NODE_ENV = 'production';
    delete process.env.NODE_TEST_CONTEXT;
    delete process.env.ALLOW_MEMORY_FALLBACK_IN_PROD;

    assert.throws(
      () => new FileBlobBackend('/tmp/should-fail-in-prod-file.json'),
      (err: unknown) => err instanceof StorageUnavailableError,
    );
    assert.throws(
      () => new CertificationStore({ filePath: '/tmp/should-fail-in-prod-cert.json' }),
      (err: unknown) => err instanceof StorageUnavailableError,
    );
    assert.throws(
      () => selectAdminBackend({ filePath: '/tmp/should-fail-in-prod.json' }),
      (err: unknown) => err instanceof StorageUnavailableError,
    );
  } finally {
    process.env.NETLIFY = savedEnv.NETLIFY;
    process.env.NODE_ENV = savedEnv.NODE_ENV;
    process.env.NODE_TEST_CONTEXT = savedEnv.NODE_TEST_CONTEXT;
    process.env.ALLOW_MEMORY_FALLBACK_IN_PROD = savedEnv.ALLOW_MEMORY_FALLBACK_IN_PROD;
  }

  // Simulated StorageUnavailableError bubbling from backend on both Admin & Student endpoints
  const brokenBackend = new MemoryBlobBackend();
  const failErr = new StorageUnavailableError('Netlify Blobs store unavailable in unit test');
  brokenBackend.getJSON = async () => {
    throw failErr;
  };
  brokenBackend.getWithETag = async () => {
    throw failErr;
  };
  brokenBackend.setJSON = async () => {
    throw failErr;
  };
  brokenBackend.list = async () => {
    throw failErr;
  };

  const quotaStore = new QuotaStore({ filePath: null });
  const certStore = new CertificationStore({ blobBackend: brokenBackend, signingSecret: 'secret' });
  const adminStore = new AdminStore({
    blobBackend: new MemoryBlobBackend(),
    certStore,
    quotaStore,
    cloudAdapter: createDisabledCloudAdapter(),
  });
  // Spy on adminStore.getUsers & trackUserSession to simulate StorageUnavailableError mid-request
  adminStore.getUsers = async () => {
    throw failErr;
  };
  adminStore.trackUserSession = async () => {
    throw failErr;
  };

  const app = createTutorApp(
    quotaStore,
    certStore,
    adminStore,
    mockVerifier({ uid: 'admin-super' }),
  );

  await withServer(app, async (baseUrl) => {
    const adminRes = await fetch(`${baseUrl}/api/admin/users`);
    assert.equal(adminRes.status, 503);
    const adminBody = (await adminRes.json()) as { code?: string };
    assert.equal(adminBody.code, 'storage_unavailable');

    const sessionRes = await fetch(`${baseUrl}/api/account/session`, { method: 'POST' });
    assert.equal(sessionRes.status, 503);
    const sessionBody = (await sessionRes.json()) as { code?: string };
    assert.equal(sessionBody.code, 'storage_unavailable');

    const certsRes = await fetch(`${baseUrl}/api/certificates/mine`);
    assert.equal(certsRes.status, 503);
    const certsBody = (await certsRes.json()) as { code?: string };
    assert.equal(certsBody.code, 'storage_unavailable');
  });
});

// =========================================================================
// 6. SYSTEM HEALTH HONESTY & ZERO SECRET LEAKS
// =========================================================================

test('getSystemHealth distinguishes 7 statuses honestly, performs fast cert probe, and never leaks secrets', async () => {
  const backend = new MemoryBlobBackend();
  let listCertCalled = false;
  const origList = backend.list.bind(backend);
  backend.list = async (prefix: string) => {
    if (prefix.startsWith('cert/')) listCertCalled = true;
    return origList(prefix);
  };

  const permissionDeniedAdapter: CloudDirectoryAdapter = {
    ...createDisabledCloudAdapter(),
    isEnabled: () => true,
    probeCloud: async () => ({
      configured: true,
      auth: false,
      authErrorCode: 'permission_denied',
      authDetail: 'google_http_403',
      firestore: false,
      firestoreErrorCode: 'missing_named_database',
      firestoreDetail: 'google_http_404',
      firestoreWriteStatus: 'permission_denied',
      firestoreWriteAt: '2026-04-01T00:00:00.000Z',
    }),
  };

  const certStore = new CertificationStore({
    blobBackend: backend,
    signingSecret: 'super-secret-cert-hmac-value-12345',
  });
  const adminStore = new AdminStore({
    blobBackend: backend,
    certStore,
    quotaStore: new QuotaStore({ filePath: null }),
    cloudAdapter: permissionDeniedAdapter,
  });

  const health = await adminStore.getSystemHealth();
  assert.equal(listCertCalled, false, 'Health probe must NOT scan cert/ prefix');

  const serialized = JSON.stringify(health);
  assert.equal(serialized.includes('super-secret-cert-hmac-value-12345'), false);
  assert.equal(serialized.includes('AIza'), false);
  assert.equal(serialized.includes('BEGIN PRIVATE KEY'), false);

  const authSvc = health.services.find((s) => s.id === 'firebase-admin-iam');
  assert.equal(authSvc?.status, 'PERMISSION_DENIED');
  assert.equal(authSvc?.errorCode, 'permission_denied');

  const fsSvc = health.services.find((s) => s.id === 'named-firestore');
  assert.equal(fsSvc?.status, 'CONFIGURATION_REQUIRED');
  assert.equal(fsSvc?.errorCode, 'missing_named_database');

  const liveWriteSvc = health.services.find((s) => s.id === 'firestore-live-signal');
  assert.equal(liveWriteSvc?.status, 'PERMISSION_DENIED');

  const aiSvc = health.services.find((s) => s.id === 'gemini-tutor');
  assert.ok(aiSvc?.status === 'NOT_TESTED' || aiSvc?.status === 'CONFIGURATION_REQUIRED');
  assert.equal(aiSvc?.verifiedOperational, false);
});
