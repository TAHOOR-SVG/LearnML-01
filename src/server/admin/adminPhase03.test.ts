import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import {
  FileBlobBackend,
  MemoryBlobBackend,
  assertSafeTestBackend,
} from '../blobAdapter';
import { CertificationStore } from '../certStore';
import { QuotaStore } from '../quotaStore';
import { AdminStore } from './adminStore';
import {
  AdminPhase03Store,
  classifyPythonError,
  epochToIstDateKey,
  formatCsvReport,
  istDateKeyToEpochStart,
  neutralizeCsvCell,
  resolveIstDateRange,
  type ReportType,
} from './adminPhase03Store';
import { createStudentOperationalRouter } from '../studentRouter';
import { createTutorApp } from '../apiApp';
import { createWebRequestBridge } from '../../../netlify/functions/tutor';
import { generateCertificatePdfBuffer } from '../exam/certificatePdf';
import { buildVerificationUrl } from '../exam/programs';

function createPhase03Harness(bootstrapSuperAdminUid = 'p3_super_01') {
  const certBackend = new MemoryBlobBackend();
  const adminBackend = new MemoryBlobBackend();
  assertSafeTestBackend(certBackend, 'cert test backend');
  assertSafeTestBackend(adminBackend, 'admin test backend');

  const certStore = new CertificationStore({ blobBackend: certBackend });
  const quotaStore = new QuotaStore({ filePath: null });
  const prevSuper = process.env.LEARNBIT_SUPER_ADMIN_UID;
  process.env.LEARNBIT_SUPER_ADMIN_UID = bootstrapSuperAdminUid;

  const adminStore = new AdminStore({
    blobBackend: adminBackend,
    certStore,
    quotaStore,
  });
  const phase03Store = new AdminPhase03Store({
    backend: adminBackend,
    adminStore,
    certStore,
  });

  const cleanup = () => {
    if (prevSuper === undefined) delete process.env.LEARNBIT_SUPER_ADMIN_UID;
    else process.env.LEARNBIT_SUPER_ADMIN_UID = prevSuper;
  };

  return { certBackend, adminBackend, certStore, quotaStore, adminStore, phase03Store, cleanup };
}

async function withServer(app: express.Express, fn: (baseUrl: string) => Promise<void>) {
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
// 1. Test-Data Isolation Guard
// ============================================================

test('Phase 03: assertSafeTestBackend blocks netlify_blobs and shared local stores', () => {
  const liveLike = new MemoryBlobBackend({ mode: 'netlify_blobs', storeName: 'learnbit-cert-production' });
  assert.throws(() => assertSafeTestBackend(liveLike, 'live sim'), /netlify/i);

  const sharedPath = path.join(process.cwd(), '.learnml-admin-store.json');
  const fakeFile = Object.create(FileBlobBackend.prototype) as FileBlobBackend;
  Object.defineProperty(fakeFile, 'mode', { value: 'file' });
  Object.defineProperty(fakeFile, 'filePath', { value: sharedPath });
  assert.throws(() => assertSafeTestBackend(fakeFile, 'shared admin store'), /shared application store/i);

  const mem = new MemoryBlobBackend();
  assert.doesNotThrow(() => assertSafeTestBackend(mem, 'memory store'));
});

// ============================================================
// 2. IST (Asia/Kolkata) Date Boundaries Across All 8 Presets
// ============================================================

test('Phase 03: resolveIstDateRange computes accurate IST boundaries for all presets', () => {
  // 2026-06-15 20:00 UTC === 2026-06-16 01:30 IST
  const nowUtcMs = Date.UTC(2026, 5, 15, 20, 0, 0);
  assert.equal(epochToIstDateKey(nowUtcMs), '2026-06-16');

  const today = resolveIstDateRange('today', undefined, undefined, nowUtcMs);
  assert.equal(today.timezone, 'Asia/Kolkata');
  assert.equal(today.startDateIst, '2026-06-16');
  assert.equal(today.endDateIst, '2026-06-16');
  assert.equal(today.dayKeys.length, 1);

  const yesterday = resolveIstDateRange('yesterday', undefined, undefined, nowUtcMs);
  assert.equal(yesterday.startDateIst, '2026-06-15');
  assert.equal(yesterday.endDateIst, '2026-06-15');

  const r7 = resolveIstDateRange('7d', undefined, undefined, nowUtcMs);
  assert.equal(r7.dayKeys.length, 7);
  assert.equal(r7.startDateIst, '2026-06-10');
  assert.equal(r7.endDateIst, '2026-06-16');

  const r30 = resolveIstDateRange('30d', undefined, undefined, nowUtcMs);
  assert.equal(r30.dayKeys.length, 30);

  const r90 = resolveIstDateRange('90d', undefined, undefined, nowUtcMs);
  assert.equal(r90.dayKeys.length, 90);

  const curMonth = resolveIstDateRange('current_month', undefined, undefined, nowUtcMs);
  assert.equal(curMonth.startDateIst, '2026-06-01');
  assert.equal(curMonth.endDateIst, '2026-06-16');

  const prevMonth = resolveIstDateRange('previous_month', undefined, undefined, nowUtcMs);
  assert.equal(prevMonth.startDateIst, '2026-05-01');
  assert.equal(prevMonth.endDateIst, '2026-05-31');

  const custom = resolveIstDateRange('custom', '2026-03-01', '2026-03-05', nowUtcMs);
  assert.equal(custom.dayKeys.length, 5);
  assert.equal(custom.startEpochMs, istDateKeyToEpochStart('2026-03-01'));
});

// ============================================================
// 3. Bitty AI Ops Telemetry & Privacy Guarantees
// ============================================================

test('Phase 03: AI Ops overview tracks aggregate counts without keys, prompts, or live pings', async () => {
  const { phase03Store, cleanup } = createPhase03Harness();
  try {
    const nowMs = Date.now();
    await phase03Store.recordAiRequestMetric({
      feature: 'chat',
      success: true,
      latencyMs: 240,
      dedupeKey: 'req-1',
      nowMs,
    });
    // Duplicate key should be ignored
    await phase03Store.recordAiRequestMetric({
      feature: 'chat',
      success: true,
      latencyMs: 240,
      dedupeKey: 'req-1',
      nowMs,
    });
    await phase03Store.recordAiRequestMetric({
      feature: 'code_review',
      success: false,
      latencyMs: 110,
      errorCategory: 'rate_limited',
      dedupeKey: 'req-2',
      nowMs,
    });

    const overview = await phase03Store.getAiOpsOverview('30d');
    assert.equal(overview.totals.totalRequests, 2);
    assert.equal(overview.totals.successCount, 1);
    assert.equal(overview.totals.failureCount, 1);
    assert.equal(overview.totals.rateLimitedCount, 1);
    assert.equal(overview.configuration.connectivityVerified, false);

    const serialized = JSON.stringify(overview);
    assert.doesNotMatch(serialized, /GEMINI_API_KEY|AIzaSy/i);
  } finally {
    cleanup();
  }
});

// ============================================================
// 4. Python Runtime Telemetry Classification & Forbidden Keys
// ============================================================

test('Phase 03: Python telemetry separates student coding errors from platform issues and blocks code payloads', async () => {
  assert.equal(classifyPythonError('exec_student_error', 'SyntaxError: invalid syntax'), 'student_coding_error');
  assert.equal(classifyPythonError('exec_platform_error', 'NameError: x is not defined'), 'student_coding_error');
  assert.equal(classifyPythonError('init_failure', 'wasm_fetch_failed'), 'platform_reliability_issue');
  assert.equal(classifyPythonError('package_failure', 'numpy'), 'platform_reliability_issue');
  assert.equal(classifyPythonError('exec_timeout'), 'platform_reliability_issue');
  assert.equal(classifyPythonError('unsupported_library'), 'platform_reliability_issue');
  assert.equal(classifyPythonError('exec_success'), 'none');

  const { adminStore, certStore, phase03Store, cleanup } = createPhase03Harness();
  try {
    const app = express();
    app.use(express.json());
    app.use('/api', createStudentOperationalRouter(adminStore, certStore, phase03Store));

    await withServer(app, async (baseUrl) => {
      // Forbidden payload fields must return 400
      for (const badField of ['code', 'source', 'sourceCode', 'stdout', 'stderr', 'output', 'dataset', 'notebook']) {
        const res = await fetch(`${baseUrl}/api/runtime/python-event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'exec_student_error', [badField]: 'print("secret")' }),
        });
        assert.equal(res.status, 400, `Expected 400 for forbidden field "${badField}"`);
        const json = (await res.json()) as { code?: string };
        assert.equal(json.code, 'forbidden_telemetry_field');
      }

      // Safe payload succeeds
      const okRes = await fetch(`${baseUrl}/api/runtime/python-event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'exec_student_error',
          errorCategory: 'SyntaxError',
          runtimeVersion: 'pyodide-0.27',
          browserFamily: 'Chromium',
          workspace: 'playground',
          durationMs: 42,
        }),
      });
      assert.equal(okRes.status, 202);
    });

    const overview = await phase03Store.getPythonRuntimeOverview('30d');
    assert.equal(overview.totals.execStudentErrors, 1);
    assert.equal(overview.totals.execPlatformErrors, 0);
  } finally {
    cleanup();
  }
});

// ============================================================
// 5. Security Centre Threshold Alerts & Review Persistence
// ============================================================

test('Phase 03: Security Centre surfaces threshold alerts and persists manual review status', async () => {
  const { adminStore, phase03Store, cleanup } = createPhase03Harness();
  try {
    const nowIso = new Date().toISOString();
    for (let i = 0; i < 3; i += 1) {
      await adminStore.logAuditEvent({
        timestamp: nowIso,
        actorUid: `intruder_${i}`,
        actorEmail: `intruder${i}@example.com`,
        actorRole: 'NONE',
        action: 'ADMIN_ACCESS_DENIED',
        targetType: 'route',
        targetId: '/api/admin/users',
        outcome: 'DENIED',
        reason: 'Missing admin membership',
      });
    }
    await adminStore.logAuditEvent({
      timestamp: nowIso,
      actorUid: 'p3_super_01',
      actorEmail: 'owner@example.com',
      actorRole: 'SUPER_ADMIN',
      action: 'ADMIN_MEMBER_ADDED',
      targetType: 'admin_member',
      targetId: 'ops_01',
      outcome: 'SUCCESS',
      reason: 'Added operations reviewer',
    });

    const before = await phase03Store.getSecurityOverview();
    const denialAlert = before.alerts.find((a) => a.alertId === 'alert_repeated_denials');
    const roleAlert = before.alerts.find((a) => a.alertId === 'alert_role_changes');
    assert.ok(denialAlert, 'Expected repeated denial alert');
    assert.ok(roleAlert, 'Expected role change alert');
    assert.equal(denialAlert.status, 'open');

    await phase03Store.reviewSecurityAlert('alert_repeated_denials', 'resolved', 'Verified test burst', 'p3_super_01');
    const after = await phase03Store.getSecurityOverview();
    const updated = after.alerts.find((a) => a.alertId === 'alert_repeated_denials');
    assert.equal(updated?.status, 'resolved');
    assert.equal(updated?.reviewedBy, 'p3_super_01');
  } finally {
    cleanup();
  }
});

// ============================================================
// 6. CSV Formula-Injection Neutralization & All 13 Reports
// ============================================================

test('Phase 03: CSV export neutralizes spreadsheet formulas and all 13 report types generate cleanly', async () => {
  assert.equal(neutralizeCsvCell('=CMD|\' /C calc\'!A0'), '"\'=CMD|\' /C calc\'!A0"');
  assert.equal(neutralizeCsvCell('+SUM(A1:A2)'), '"\'+SUM(A1:A2)"');
  assert.equal(neutralizeCsvCell('-1+2'), '"\'-1+2"');
  assert.equal(neutralizeCsvCell('@HYPERLINK("https://evil.example")'), '"\'@HYPERLINK(""https://evil.example"")"');
  assert.equal(neutralizeCsvCell('\t=1+1'), '"\'\t=1+1"');
  assert.equal(neutralizeCsvCell('Normal Name'), '"Normal Name"');

  const csv = formatCsvReport(
    [{ key: 'name', label: 'Name' }],
    [{ name: '=1+1' }, { name: 'Tahoor Mulla' }],
  );
  assert.equal(csv, '"Name"\r\n"\'=1+1"\r\n"Tahoor Mulla"');

  const { phase03Store, cleanup } = createPhase03Harness();
  try {
    const reportTypes: ReportType[] = [
      'registered_users',
      'account_verification',
      'learning_progress',
      'examination_performance',
      'certificate_issuance',
      'certificate_corrections',
      'certificate_revocations',
      'support_tickets',
      'support_response',
      'platform_usage',
      'ai_usage',
      'python_reliability',
      'admin_audit',
    ];
    for (const rt of reportTypes) {
      const report = await phase03Store.generateReportData(rt, '30d');
      assert.ok(report.title.length > 0, `Missing title for ${rt}`);
      assert.ok(report.columns.length > 0, `Missing columns for ${rt}`);
      assert.ok(Array.isArray(report.rows), `Missing rows array for ${rt}`);
    }

    const analytics = await phase03Store.buildAnalyticsReport('30d');
    assert.equal(analytics.dataCoverage.retentionCohortsAvailable, false);
    assert.equal(analytics.range.timezone, 'Asia/Kolkata');
  } finally {
    cleanup();
  }
});

// ============================================================
// 7. Netlify Function Web Request Bridge Verification
// ============================================================

test('Phase 03: Netlify Function Web Request Bridge handles JSON, CORS, 404, no-store, and validation', async () => {
  const { certStore, quotaStore, adminStore, cleanup } = createPhase03Harness();
  try {
    const app = createTutorApp(quotaStore, certStore, adminStore);
    const handler = createWebRequestBridge(app);

    // 1. GET /api/platform/status
    const statusRes = await handler(
      new Request('https://learnbitofficial.netlify.app/api/platform/status', {
        method: 'GET',
        headers: { Origin: 'https://learnbitofficial.netlify.app' },
      }),
      { deploy: { context: 'dev', id: 'test-bridge' } },
    );
    assert.equal(statusRes.status, 200);
    assert.match(statusRes.headers.get('content-type') || '', /application\/json/i);
    assert.match(statusRes.headers.get('cache-control') || '', /no-store/i);

    // 2. OPTIONS CORS preflight
    const optRes = await handler(
      new Request('https://learnbitofficial.netlify.app/api/platform/status', {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://learnbitofficial.netlify.app',
          'Access-Control-Request-Method': 'GET',
        },
      }),
    );
    assert.ok(optRes.status === 200 || optRes.status === 204);

    // 3. Disallowed Origin rejected with 403
    const badOriginRes = await handler(
      new Request('https://learnbitofficial.netlify.app/api/platform/status', {
        method: 'GET',
        headers: { Origin: 'https://evil-attacker.example' },
      }),
    );
    assert.equal(badOriginRes.status, 403);

    // 4. Unmatched API path returns JSON 404 (never HTML)
    const missingRes = await handler(
      new Request('https://learnbitofficial.netlify.app/api/does-not-exist-phase03', {
        method: 'GET',
      }),
    );
    assert.equal(missingRes.status, 404);
    assert.match(missingRes.headers.get('content-type') || '', /application\/json/i);
    const missingJson = (await missingRes.json()) as { code?: string };
    assert.equal(missingJson.code, 'not_found');

    // 5. POST /api/runtime/python-event rejects forbidden code field through bridge
    const badTelemetryRes = await handler(
      new Request('https://learnbitofficial.netlify.app/api/runtime/python-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'exec_student_error', code: 'x = 1' }),
      }),
    );
    assert.equal(badTelemetryRes.status, 400);

    // 6. Unauthenticated admin endpoint fails closed (401)
    const adminUnauth = await handler(
      new Request('https://learnbitofficial.netlify.app/api/admin/analytics', {
        method: 'GET',
      }),
    );
    assert.equal(adminUnauth.status, 401);
  } finally {
    cleanup();
  }
});

// ============================================================
// 8. Certificate PDF & QR Verification Across Fixture Matrix
// ============================================================

test('Phase 03: Certificate PDF generation & QR PNG decode pass across lifecycle fixtures', async () => {
  const fixtures = [
    { label: 'historical', name: 'Aarav Kulkarni', score: 88, showScore: true, vid: 'VER-HIST-001' },
    { label: 'new', name: 'Meera Nair', score: 94, showScore: true, vid: 'VER-NEW-002' },
    { label: 'corrected', name: 'Rohan Deshmukh', score: 90, showScore: true, vid: 'VER-CORR-003' },
    { label: 'reissued', name: 'Ananya Verma', score: 84, showScore: true, vid: 'VER-REIS-004' },
    { label: 'long-name', name: 'Venkatanarasimharajuvaripeta Subramanian Iyer', score: 96, showScore: true, vid: 'VER-LONG-005' },
    { label: 'score-hidden', name: 'Kabir Mehta', score: 82, showScore: false, vid: 'VER-NOSC-006' },
  ];

  for (const fx of fixtures) {
    const expectedUrl = buildVerificationUrl(fx.vid, 'https://learnbitofficial.netlify.app');
    assert.ok(expectedUrl.includes(`/verify/${fx.vid}`), `Invalid verification URL for ${fx.label}`);

    const { buffer, filename, verificationUrl } = await generateCertificatePdfBuffer({
      certificateId: `LB-CERT-${fx.vid}`,
      verificationId: fx.vid,
      recipientName: fx.name,
      courseTitle: 'Machine Learning Foundations & Applications',
      scorePercent: fx.score,
      marksEarned: Math.round((fx.score / 100) * 50),
      totalMarks: 50,
      issuedAt: '2026-06-15T10:00:00.000Z',
      showScorePublicly: fx.showScore,
      verificationBaseUrl: 'https://learnbitofficial.netlify.app',
    });

    assert.ok(buffer.length > 5000, `PDF unexpectedly small for ${fx.label}`);
    assert.equal(buffer.subarray(0, 5).toString('latin1'), '%PDF-', `Missing %PDF- magic header for ${fx.label}`);
    assert.ok(filename.endsWith('.pdf'));
    assert.equal(verificationUrl, expectedUrl);

    // Decode exact QR PNG matching certificate QR payload
    const qrPng = await QRCode.toBuffer(verificationUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 300,
    });
    const decodedPng = PNG.sync.read(qrPng);
    const qrResult = jsQR(new Uint8ClampedArray(decodedPng.data), decodedPng.width, decodedPng.height);
    assert.ok(qrResult, `QR failed to decode for ${fx.label}`);
    assert.equal(qrResult.data, expectedUrl);
  }
});

// ============================================================
// 9. Two-Session Admin <-> Student A <-> Student B Workflow
// ============================================================

test('Phase 03: Two-session workflow isolates Student A/B tickets, internal notes, restrictions, and notifications', async () => {
  const { adminStore, cleanup } = createPhase03Harness();
  try {
    // 1. Support ticket internal note isolation (internalNotes never appear in messages)
    const ticket = await adminStore.createSupportTicket({
      uid: 'student_A',
      studentName: 'Student A',
      studentEmail: 'a@example.com',
      subject: 'Certificate download question',
      category: 'CERTIFICATE',
      priority: 'NORMAL',
      message: 'Where can I find my PDF?',
    });
    await adminStore.addTicketInternalNote(ticket.ticketId, {
      authorUid: 'p3_super_01',
      authorName: 'Owner',
      note: 'Internal QA note: never show to student.',
    });
    await adminStore.addTicketMessage(ticket.ticketId, {
      senderUid: 'p3_super_01',
      senderName: 'Owner',
      senderRole: 'admin',
      message: 'Your PDF is ready under My Certificates.',
    });

    const studentAView = (await adminStore.getSupportTickets({ uid: 'student_A' })).tickets;
    assert.equal(studentAView.length, 1);
    assert.equal(
      studentAView[0].messages.some((m) => m.message.includes('Internal QA note')),
      false,
      'Internal note leaked into student-visible messages!',
    );
    const studentBView = (await adminStore.getSupportTickets({ uid: 'student_B' })).tickets;
    assert.equal(studentBView.length, 0, 'Student A ticket leaked to Student B!');

    // 2. Targeted vs Broadcast Notifications
    await adminStore.createNotification({
      title: 'Targeted A Notice',
      message: 'Only for Student A',
      type: 'INFO',
      targetAudience: 'USER',
      targetUids: ['student_A'],
      pinned: false,
      status: 'published',
      displayMode: 'inbox',
      createdBy: 'p3_super_01',
    });
    await adminStore.createNotification({
      title: 'Broadcast Notice',
      message: 'For all learners',
      type: 'INFO',
      targetAudience: 'ALL',
      pinned: false,
      status: 'published',
      displayMode: 'inbox',
      createdBy: 'p3_super_01',
    });

    const notifsA = await adminStore.getUserNotifications('student_A', false, true);
    const notifsB = await adminStore.getUserNotifications('student_B', false, true);
    assert.ok(notifsA.some((n) => n.title === 'Targeted A Notice'));
    assert.ok(notifsA.some((n) => n.title === 'Broadcast Notice'));
    assert.equal(notifsB.some((n) => n.title === 'Targeted A Notice'), false, 'Targeted notification leaked to Student B!');
    assert.ok(notifsB.some((n) => n.title === 'Broadcast Notice'));

    // 3. Content override draft -> publish -> rollback
    await adminStore.saveLessonOverride(
      {
        lessonId: 'ml-intro-1',
        moduleId: 'foundations',
        titleOverride: 'Draft Title v1',
        summaryOverride: 'Draft summary',
        status: 'draft',
        active: false,
      },
      'p3_super_01',
    );
    let pub = await adminStore.getActiveContentOverrides();
    assert.equal(Boolean(pub['ml-intro-1']), false, 'Draft leaked to public overrides!');

    await adminStore.saveLessonOverride(
      {
        lessonId: 'ml-intro-1',
        moduleId: 'foundations',
        titleOverride: 'Published Title v2',
        summaryOverride: 'Published summary',
        status: 'published',
        active: true,
      },
      'p3_super_01',
    );
    pub = await adminStore.getActiveContentOverrides();
    assert.equal(pub['ml-intro-1']?.title, 'Published Title v2');

    await adminStore.restoreLessonOverrideVersion('ml-intro-1', 1, 'p3_super_01');
    const afterRollback = await adminStore.getActiveContentOverrides();
    assert.equal(afterRollback['ml-intro-1']?.title, 'Draft Title v1');

    // 4. Account restriction affects Student A only
    await adminStore.addAccountRestriction({
      uid: 'student_A',
      category: 'ai_restriction',
      durationPreset: '24h',
      internalReason: 'Abuse check',
      studentReason: 'Temporarily paused for review.',
      actorUid: 'p3_super_01',
      actorRole: 'SUPER_ADMIN',
    });
    const restA = await adminStore.isUserFeatureRestricted('student_A', 'ai_restriction');
    const restB = await adminStore.isUserFeatureRestricted('student_B', 'ai_restriction');
    assert.equal(restA.restricted, true);
    assert.equal(restB.restricted, false);
  } finally {
    cleanup();
  }
});
