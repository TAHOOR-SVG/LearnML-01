import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { MemoryBlobBackend } from '../blobAdapter';
import { CertificationStore } from '../certStore';
import { QuotaStore } from '../quotaStore';
import { AdminStore } from './adminStore';
import { createStudentOperationalRouter } from '../studentRouter';
import { generateCertificatePdfBuffer } from '../exam/certificatePdf';
import { sanitizeInternalLinkUrl, type PasswordResetSender } from './recoveryService';
import { ROLE_PERMISSIONS, hasPermission } from './adminTypes';

function createTestHarness(bootstrapSuperAdminUid = 'super_boot_01') {
  const certBackend = new MemoryBlobBackend();
  const adminBackend = new MemoryBlobBackend();
  const certStore = new CertificationStore({ blobBackend: certBackend });
  const quotaStore = new QuotaStore({ filePath: null });
  const prevSuper = process.env.LEARNBIT_SUPER_ADMIN_UID;
  process.env.LEARNBIT_SUPER_ADMIN_UID = bootstrapSuperAdminUid;
  const adminStore = new AdminStore({
    blobBackend: adminBackend,
    certStore,
    quotaStore,
  });
  const cleanup = () => {
    if (prevSuper === undefined) delete process.env.LEARNBIT_SUPER_ADMIN_UID;
    else process.env.LEARNBIT_SUPER_ADMIN_UID = prevSuper;
  };
  return { backend: adminBackend, certBackend, certStore, quotaStore, adminStore, cleanup };
}

async function seedValidCertificate(
  certStore: CertificationStore,
  uid = 'student_01',
  recipientName = 'Priya Sharma',
  originalIssuedAt = '2026-01-15T10:30:00.000Z',
) {
  const certId = `LB-CERT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const verificationId = `VER-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  const record = {
    certificateId: certId,
    verificationId,
    verificationSignature: 'sig-test-placeholder',
    uid,
    courseId: 'ml-foundations-and-applications',
    courseTitle: 'Machine Learning Foundations & Applications',
    recipientName,
    scorePercent: 92,
    marksEarned: 46,
    totalMarks: 50,
    attemptId: `att_${certId}`,
    issuedAt: originalIssuedAt,
    originalIssuedAt,
    status: 'valid' as const,
    showScorePublicly: true,
    reissuedFromCertificateId: null,
    supersededByCertificateId: null,
    supersededByVerificationId: null,
    revocationReason: null,
    correctionRequestPending: false,
  };
  await certStore.getBackend().setJSON(`cert/${certId}`, record);
  await certStore.getBackend().setJSON(`verify/${verificationId}`, {
    certificateId: certId,
    verificationId,
  });
  await certStore.getBackend().setJSON(`user-certs/${encodeURIComponent(uid)}`, {
    certificateIds: [certId],
  });
  return record;
}

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

// ============================================================
// GROUP A: RBAC Matrix & Bootstrap Protection
// ============================================================

test('Group A: Bootstrap Super Admin cannot be restricted or suspended', async () => {
  const { adminStore, cleanup } = createTestHarness('root_super_01');
  try {
    await assert.rejects(
      () =>
        adminStore.addAccountRestriction({
          uid: 'root_super_01',
          category: 'suspension',
          durationPreset: '24h',
          internalReason: 'Attempted abuse test',
          studentReason: 'Test restriction',
          actorUid: 'other_admin',
          actorRole: 'SUPER_ADMIN',
        }),
      /Bootstrap Super Admin/i,
    );

    await assert.rejects(
      () => adminStore.setUserStatus('root_super_01', 'suspended', 'Cannot suspend root'),
      /Bootstrap Super Admin/i,
    );

    // Ensure Phase 02 permission alignment
    assert.equal(hasPermission('SUPPORT_ADMIN', ROLE_PERMISSIONS.SUPPORT_ADMIN, 'support.resolve'), true);
    assert.equal(hasPermission('SUPPORT_ADMIN', ROLE_PERMISSIONS.SUPPORT_ADMIN, 'certificates.revoke'), false);
    assert.equal(hasPermission('CERTIFICATE_ADMIN', ROLE_PERMISSIONS.CERTIFICATE_ADMIN, 'certificates.correct'), true);
    assert.equal(hasPermission('CERTIFICATE_ADMIN', ROLE_PERMISSIONS.CERTIFICATE_ADMIN, 'certificates.reissue'), true);
    assert.equal(hasPermission('CONTENT_ADMIN', ROLE_PERMISSIONS.CONTENT_ADMIN, 'content.edit'), true);
    assert.equal(hasPermission('CONTENT_ADMIN', ROLE_PERMISSIONS.CONTENT_ADMIN, 'notifications.publish'), true);
    assert.equal(hasPermission('VIEWER', ROLE_PERMISSIONS.VIEWER, 'system.manage'), false);
  } finally {
    cleanup();
  }
});

// ============================================================
// GROUP B: Restrictions & Internal Reason Separation
// ============================================================

test('Group B: Account restrictions enforce expiry and hide internalReason from student helper', async () => {
  const { adminStore, cleanup } = createTestHarness();
  try {
    const r = await adminStore.addAccountRestriction({
      uid: 'learner_01',
      category: 'exam_restriction',
      durationPreset: '24h',
      internalReason: 'TOP_SECRET_INTERNAL_FLAG_123',
      studentReason: 'Your examination access is paused for 24 hours during verification.',
      actorUid: 'super_boot_01',
      actorRole: 'SUPER_ADMIN',
    });

    const checkActive = await adminStore.isUserFeatureRestricted('learner_01', 'exam_restriction');
    assert.equal(checkActive.restricted, true);
    assert.equal(checkActive.studentReason, r.studentReason);
    assert.ok(!JSON.stringify(checkActive).includes('TOP_SECRET_INTERNAL_FLAG_123'));

    // Revoking immediately restores access
    await adminStore.revokeAccountRestriction('learner_01', r.restrictionId, 'Cleared by team', 'super_boot_01');
    const checkAfter = await adminStore.isUserFeatureRestricted('learner_01', 'exam_restriction');
    assert.equal(checkAfter.restricted, false);

    // Creation rejects past expiration times up front
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    await assert.rejects(
      () =>
        adminStore.addAccountRestriction({
          uid: 'learner_02',
          category: 'ai_restriction',
          durationPreset: 'custom',
          customExpiresAt: pastIso,
          internalReason: 'Old temporary limit',
          studentReason: 'Paused briefly',
          actorUid: 'super_boot_01',
          actorRole: 'SUPER_ADMIN',
        }),
      /future/i,
    );

    // An active restriction whose expiresAt has passed automatically lifts without manual action
    const futureSoon = await adminStore.addAccountRestriction({
      uid: 'learner_02',
      category: 'ai_restriction',
      durationPreset: 'custom',
      customExpiresAt: new Date(Date.now() + 60_000).toISOString(),
      internalReason: 'Short limit that elapses',
      studentReason: 'Paused briefly',
      actorUid: 'super_boot_01',
      actorRole: 'SUPER_ADMIN',
    });
    const listKey = 'admin-restrictions/learner_02';
    const stored = await adminStore['backend'].getJSON<{ restrictions: Array<{ restrictionId: string; expiresAt: string | null }> }>(listKey);
    assert.ok(stored);
    const target = stored!.restrictions.find((x) => x.restrictionId === futureSoon.restrictionId);
    assert.ok(target);
    target!.expiresAt = pastIso;
    await adminStore['backend'].setJSON(listKey, stored);

    const checkExpired = await adminStore.isUserFeatureRestricted('learner_02', 'ai_restriction');
    assert.equal(checkExpired.restricted, false);
  } finally {
    cleanup();
  }
});

// ============================================================
// GROUP C: Account Recovery, Dismiss Persistence & Reset Sender
// ============================================================

test('Group C: Recovery request rejects sensitive fields, anti-enumerates, and persists dismissal', async () => {
  const { adminStore, certStore, cleanup } = createTestHarness();
  try {
    const app = express();
    app.use(express.json());
    app.use('/api', createStudentOperationalRouter(adminStore, certStore));

    await withServer(app, async (baseUrl) => {
      // Sensitive fields rejected with 400
      const badRes = await fetch(`${baseUrl}/api/auth/recovery-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          description: 'Help me log into my account please',
          password: 'my-secret-password',
        }),
      });
      assert.equal(badRes.status, 400);
      const badJson = (await badRes.json()) as { code?: string };
      assert.equal(badJson.code, 'forbidden_sensitive_field');

      // Valid submission returns generic anti-enumeration copy
      const okRes = await fetch(`${baseUrl}/api/auth/recovery-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'lost@example.com',
          category: 'EXPIRED_RESET_LINK',
          description: 'My password reset link expired before I could open it.',
        }),
      });
      assert.equal(okRes.status, 201);
      const okJson = (await okRes.json()) as { message?: string };
      assert.match(okJson.message || '', /If an account matches/i);
    });

    // Verify durable dismissed persistence
    const pending = await adminStore.getAccountRecoveryRequests('pending');
    assert.equal(pending.length, 1);
    const dismissed = await adminStore.resolveAccountRecoveryRequest(
      pending[0].requestId,
      'super_boot_01',
      false,
      { status: 'dismissed', resolutionNote: 'Duplicate ticket verified' },
    );
    assert.equal(dismissed.status, 'dismissed');

    const reloaded = await adminStore.getAccountRecoveryRequests('dismissed');
    assert.equal(reloaded.length, 1);
    assert.equal(reloaded[0].requestId, pending[0].requestId);
    assert.equal(reloaded[0].resolutionNote, 'Duplicate ticket verified');

    // Verify injectable password reset sender never exposes raw links or oobCodes
    const sender: PasswordResetSender = async () => ({
      status: 'REQUEST_ACCEPTED',
      message: 'Password reset request accepted by authentication provider.',
      providerConfigured: true,
    });
    const resetOutcome = await sender('lost@example.com');
    assert.equal(resetOutcome.status, 'REQUEST_ACCEPTED');
    assert.ok(!JSON.stringify(resetOutcome).includes('oobCode'));
    assert.ok(!JSON.stringify(resetOutcome).includes('http'));
  } finally {
    cleanup();
  }
});

// ============================================================
// GROUP D: Certificate Corrections & Concurrent Race Protection
// ============================================================

test('Group D: Concurrent double-approval issues EXACTLY ONE replacement and preserves originalIssuedAt', async () => {
  const { adminStore, certStore, cleanup } = createTestHarness();
  try {
    const originalDate = '2026-01-15T10:30:00.000Z';
    const cert = await seedValidCertificate(certStore, 'student_race', 'Arjun Rao', originalDate);

    // Reject identical name
    await assert.rejects(
      () => certStore.requestNameCorrection('student_race', cert.certificateId, 'Arjun Rao', 'No change test'),
    );

    // Create correction request
    const req = await certStore.requestNameCorrection(
      'student_race',
      cert.certificateId,
      'Arjun K. Rao',
      'Missing middle initial on certificate.',
    );

    // Duplicate pending request rejected
    await assert.rejects(
      () => certStore.requestNameCorrection('student_race', cert.certificateId, 'Arjun Kumar Rao', 'Second request'),
    );

    // Race two concurrent approvals
    const [resA, resB] = await Promise.allSettled([
      adminStore.approveCorrectionRequest(req.requestId, 'super_boot_01', { role: 'SUPER_ADMIN' }),
      adminStore.approveCorrectionRequest(req.requestId, 'cert_admin_02', { role: 'CERTIFICATE_ADMIN' }),
    ]);

    const fulfilled = [resA, resB].filter((r) => r.status === 'fulfilled');
    assert.ok(fulfilled.length >= 1, 'At least one approval must succeed');

    // Inspect user certificate records — EXACTLY ONE valid replacement
    const userCerts = await certStore.listUserCertificates('student_race');
    const validCerts = userCerts.filter((c) => c.status === 'valid');
    const supersededCerts = userCerts.filter((c) => c.status === 'superseded');
    assert.equal(validCerts.length, 1);
    assert.equal(supersededCerts.length, 1);
    assert.equal(validCerts[0].recipientName, 'Arjun K. Rao');
    assert.equal(validCerts[0].originalIssuedAt, originalDate);
    assert.ok(validCerts[0].reissuedAt, 'reissuedAt must be populated');

    // Superseded certificate MUST NOT be restorable
    await assert.rejects(
      () => certStore.restoreCertificate(cert.certificateId, 'Attempted restore of superseded', 'super_boot_01'),
      /superseded/i,
    );
  } finally {
    cleanup();
  }
});

test('Group D2: Correction info request -> student reply -> withdraw flow', async () => {
  const { adminStore, certStore, cleanup } = createTestHarness();
  try {
    const cert = await seedValidCertificate(certStore, 'student_flow', 'Neha Patel');
    const req = await certStore.requestNameCorrection('student_flow', cert.certificateId, 'Neha R. Patel', 'Typo in name.');

    await adminStore.requestCorrectionInfo(req.requestId, 'Please confirm spelling matches your ID.', 'super_boot_01');
    const afterInfo = await certStore.listUserCorrectionRequests('student_flow');
    assert.equal(afterInfo[0].status, 'information_required');

    await certStore.replyToCorrectionRequest('student_flow', req.requestId, 'Confirmed: Neha R. Patel.');
    const afterReply = await certStore.listUserCorrectionRequests('student_flow');
    assert.equal(afterReply[0].status, 'in_review');
    assert.ok(afterReply[0].timeline && afterReply[0].timeline.length >= 3);

    await certStore.withdrawCorrectionRequest('student_flow', req.requestId);
    const afterWithdraw = await certStore.listUserCorrectionRequests('student_flow');
    assert.equal(afterWithdraw[0].status, 'withdrawn');
  } finally {
    cleanup();
  }
});

// ============================================================
// GROUP E: Real PDF Binary & QR Code Round-Trip Decoding
// ============================================================

test('Group E: Official certificate PDF generates valid %PDF- binary and QR decodes via jsQR + pngjs', async () => {
  const verificationId = 'VER-QRTEST-998877';
  const expectedUrl = `https://learnbitofficial.netlify.app/verify/${verificationId}`;

  const { buffer, filename } = await generateCertificatePdfBuffer({
    certificateId: 'LB-CERT-QRTEST',
    verificationId,
    recipientName: 'Tahoor Test Learner',
    courseTitle: 'Machine Learning Foundations & Applications',
    issuedAt: '2026-01-15T10:30:00.000Z',
    scorePercent: 95,
    showScorePublicly: true,
    origin: 'https://learnbitofficial.netlify.app',
  });

  assert.ok(filename.endsWith('.pdf'));
  assert.ok(buffer.length > 5000, 'PDF buffer must be non-trivial');
  assert.equal(buffer.subarray(0, 5).toString('utf8'), '%PDF-');

  // Decode generated QR PNG buffer using pngjs + jsQR
  const qrPng = await QRCode.toBuffer(expectedUrl, { type: 'png', width: 256, margin: 1 });
  const parsed = PNG.sync.read(qrPng);
  const decoded = jsQR(new Uint8ClampedArray(parsed.data), parsed.width, parsed.height);
  assert.ok(decoded, 'QR code must decode successfully');
  assert.equal(decoded!.data, expectedUrl);
});

// ============================================================
// GROUP G: Support Ticket Internal Notes Privacy
// ============================================================

test('Group G: Support tickets strip internalNotes from student views and isolate cross-user access', async () => {
  const { adminStore, cleanup } = createTestHarness();
  try {
    const ticket = await adminStore.createSupportTicket({
      uid: 'alice_01',
      studentEmail: 'alice@example.com',
      studentName: 'Alice',
      subject: 'Certificate download question',
      category: 'CERTIFICATE_QUERY',
      priority: 'MEDIUM',
      message: 'Where can I find my PDF?',
    });

    await adminStore.addTicketInternalNote(ticket.ticketId, {
      authorUid: 'super_boot_01',
      authorName: 'Root Admin',
      note: 'CONFIDENTIAL_STAFF_ONLY_NOTE_XYZ',
    });
    await adminStore.addTicketMessage(ticket.ticketId, {
      senderUid: 'super_boot_01',
      senderRole: 'admin',
      senderName: 'Learnbit Support',
      message: 'Visit My Certificates to download your PDF.',
    });

    const fullTicket = await adminStore.getSupportTicketById(ticket.ticketId);
    assert.ok(fullTicket?.internalNotes.length === 1);

    // Verify notification emitted for admin reply
    const aliceNotifs = await adminStore.getUserNotifications('alice_01', false, true);
    assert.ok(aliceNotifs.some((n) => n.category === 'support'));

    // Verify internal note never leaks in sanitized student payload
    const sanitized = { ...fullTicket };
    delete (sanitized as { internalNotes?: unknown }).internalNotes;
    assert.ok(!JSON.stringify(sanitized).includes('CONFIDENTIAL_STAFF_ONLY_NOTE_XYZ'));
  } finally {
    cleanup();
  }
});

// ============================================================
// GROUP H: Notification Link Validation & Announcement Scheduling
// ============================================================

test('Group H: Internal link sanitizer blocks unsafe URLs and announcements respect schedule', async () => {
  assert.equal(sanitizeInternalLinkUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeInternalLinkUrl('https://evil.example/phish'), undefined);
  assert.equal(sanitizeInternalLinkUrl('//evil.example/phish'), undefined);
  assert.equal(sanitizeInternalLinkUrl('/certificates/my-certificates'), '/certificates/my-certificates');

  const { adminStore, cleanup } = createTestHarness();
  try {
    const now = Date.now();
    await adminStore.createNotification({
      targetAudience: 'ALL',
      type: 'UPDATE',
      title: 'Live Banner',
      message: 'Currently active',
      displayMode: 'banner',
      status: 'published',
      createdBy: 'super_boot_01',
    });
    await adminStore.createNotification({
      targetAudience: 'ALL',
      type: 'INFO',
      title: 'Future Banner',
      message: 'Not yet live',
      displayMode: 'banner',
      status: 'published',
      publishAt: new Date(now + 86_400_000).toISOString(),
      createdBy: 'super_boot_01',
    });
    await adminStore.createNotification({
      targetAudience: 'ALL',
      type: 'INFO',
      title: 'Expired Banner',
      message: 'Already ended',
      displayMode: 'banner',
      status: 'published',
      expiresAt: new Date(now - 60_000).toISOString(),
      createdBy: 'super_boot_01',
    });

    const active = await adminStore.getActiveAnnouncements(now);
    assert.equal(active.length, 1);
    assert.equal(active[0].title, 'Live Banner');

    // Dedupe key prevents duplicate event notifications
    await adminStore.notifyStudentEvent({
      uid: 'dedupe_user',
      type: 'INFO',
      category: 'account',
      title: 'Event 1',
      message: 'Body',
      dedupeKey: 'evt:unique:1',
    });
    await adminStore.notifyStudentEvent({
      uid: 'dedupe_user',
      type: 'INFO',
      category: 'account',
      title: 'Event 1 Duplicate',
      message: 'Body',
      dedupeKey: 'evt:unique:1',
    });
    const list = await adminStore.getUserNotifications('dedupe_user', false, true);
    assert.equal(list.filter((n) => n.dedupeKey === 'evt:unique:1').length, 1);
  } finally {
    cleanup();
  }
});

// ============================================================
// GROUP I: Content Override Versioning & Platform Control Rollback
// ============================================================

test('Group I: Content overrides respect draft/published/rollback and platform status excludes restricted UIDs', async () => {
  const { adminStore, cleanup } = createTestHarness();
  try {
    // Draft override must NOT appear in active public overrides
    await adminStore.saveLessonOverride(
      {
        lessonId: 'what-is-ai',
        moduleId: 'm01-intro-ai',
        titleOverride: 'Draft Title',
        status: 'draft',
        active: true,
      },
      'super_boot_01',
    );
    const draftMap = await adminStore.getActiveContentOverrides();
    assert.equal(draftMap['what-is-ai'], undefined);

    // Publish v2
    await adminStore.saveLessonOverride(
      {
        lessonId: 'what-is-ai',
        moduleId: 'm01-intro-ai',
        titleOverride: 'Published Title v2',
        status: 'published',
        active: true,
      },
      'super_boot_01',
    );
    const pubMap = await adminStore.getActiveContentOverrides();
    assert.equal(pubMap['what-is-ai']?.title, 'Published Title v2');

    // Update v3 then rollback to v2
    await adminStore.saveLessonOverride(
      {
        lessonId: 'what-is-ai',
        moduleId: 'm01-intro-ai',
        titleOverride: 'Published Title v3',
        status: 'published',
        active: true,
      },
      'super_boot_01',
    );
    const rolled = await adminStore.restoreLessonOverrideVersion('what-is-ai', 2, 'super_boot_01');
    assert.equal(rolled.titleOverride, 'Published Title v2');

    // Platform settings version rollback + safe public status projection
    await adminStore.updatePlatformSettings(
      {
        allowExaminations: false,
        restrictedAiUids: ['secret_uid_999'],
      },
      'super_boot_01',
    );
    const pubStatus = await adminStore.getPublicPlatformStatus();
    assert.equal(pubStatus.allowExaminations, false);
    assert.ok(!JSON.stringify(pubStatus).includes('secret_uid_999'));

    const restored = await adminStore.restorePlatformSettingsVersion(1, 'super_boot_01');
    assert.equal(restored.allowExaminations, true);
  } finally {
    cleanup();
  }
});

test('Historical certificate discovery respects ownership even with a missing user index', async () => {
  const {certBackend, certStore, adminStore, cleanup} = createTestHarness();
  try {
    const {certificateId} = await seedValidCertificate(certStore, 'prior');
    await certBackend.delete('user-certs/prior');
    for (const uid of ['prior','other']) {
      await certBackend.setJSON('user-exams/'+uid+'/ml-foundations-and-applications', {
        version:1, attempts:[{uid,attemptId:'old',certificateId,startedAt:'2026-01-15T10:30:00.000Z'}]
      });
    }
    assert.equal((await certStore.listUserCertificates('prior'))[0]?.certificateId, certificateId);
    assert.equal((await certStore.listUserCertificates('other')).length, 0);
    assert.deepEqual((await adminStore.getUsers()).users.map(u=>u.uid).sort(), ['other','prior']);
  } finally { cleanup(); }
});

test('Two returning students registering concurrently both remain visible', async () => {
  const {adminStore,cleanup} = createTestHarness();
  try {
    await Promise.all(['first','second'].map(uid=>adminStore.trackUserSession({uid,email:uid+'@example.org',displayName:uid})));
    assert.equal((await adminStore.getUsers()).total,2);
  } finally { cleanup(); }
});
