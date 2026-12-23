import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request } from 'express';
import http from 'node:http';
import { AdminStore, formatKolkataDate, formatKolkataLabel } from './adminStore';
import {
  ALL_GRANULAR_PERMISSIONS,
  canModifyAdminMembership,
  hasPermission,
  ROLE_PERMISSIONS,
} from './adminTypes';
import { MemoryBlobBackend } from '../blobAdapter';
import { CertificationStore } from '../certStore';
import { QuotaStore } from '../quotaStore';
import { verifyAdminRequest, type PrincipalVerifier } from './adminAuth';
import { createTutorApp } from '../apiApp';

function mockVerifier(overrides: Partial<{
  isAuthenticated: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  status: number;
  code: string;
}>): PrincipalVerifier {
  return async () => ({
    isAuthenticated: overrides.isAuthenticated ?? true,
    clientKey: overrides.uid ? `user_${overrides.uid}` : 'anon_test',
    uid: overrides.uid === undefined ? 'test-uid' : overrides.uid,
    email: overrides.email === undefined ? 'admin@example.com' : overrides.email,
    displayName: overrides.displayName === undefined ? 'Test Admin' : overrides.displayName,
    emailVerified: overrides.emailVerified ?? true,
    status: overrides.status,
    code: overrides.code,
  });
}

test('Admin RBAC: granular dot-notation permissions across all 5 roles', () => {
  // SUPER_ADMIN satisfies everything including wildcard
  assert.equal(hasPermission('SUPER_ADMIN', ALL_GRANULAR_PERMISSIONS, '*'), true);
  assert.equal(hasPermission('SUPER_ADMIN', ALL_GRANULAR_PERMISSIONS, 'users.read'), true);
  assert.equal(hasPermission('SUPER_ADMIN', ALL_GRANULAR_PERMISSIONS, 'system.manage'), true);
  assert.equal(hasPermission('SUPER_ADMIN', ALL_GRANULAR_PERMISSIONS, 'certificates.revoke'), true);

  // Non-Super Admin NEVER satisfies wildcard '*'
  assert.equal(hasPermission('SUPPORT_ADMIN', ROLE_PERMISSIONS.SUPPORT_ADMIN, '*'), false);
  assert.equal(hasPermission('VIEWER', ['*'], '*'), false);

  // VIEWER is strictly read-only
  assert.equal(hasPermission('VIEWER', undefined, 'dashboard.read'), true);
  assert.equal(hasPermission('VIEWER', undefined, 'users.read'), true);
  assert.equal(hasPermission('VIEWER', undefined, 'audit.read'), true);
  assert.equal(hasPermission('VIEWER', undefined, 'system.read'), true);
  assert.equal(hasPermission('VIEWER', undefined, 'users.manage_access'), false);
  assert.equal(hasPermission('VIEWER', undefined, 'certificates.revoke'), false);
  assert.equal(hasPermission('VIEWER', undefined, 'system.manage'), false);

  // SUPPORT_ADMIN
  assert.equal(hasPermission('SUPPORT_ADMIN', undefined, 'support.reply'), true);
  assert.equal(hasPermission('SUPPORT_ADMIN', undefined, 'users.manage_access'), true);
  assert.equal(hasPermission('SUPPORT_ADMIN', undefined, 'certificates.revoke'), false);
  assert.equal(hasPermission('SUPPORT_ADMIN', undefined, 'system.manage'), false);

  // CERTIFICATE_ADMIN
  assert.equal(hasPermission('CERTIFICATE_ADMIN', undefined, 'certificates.revoke'), true);
  assert.equal(hasPermission('CERTIFICATE_ADMIN', undefined, 'examinations.manage'), true);
  assert.equal(hasPermission('CERTIFICATE_ADMIN', undefined, 'support.reply'), false);
  assert.equal(hasPermission('CERTIFICATE_ADMIN', undefined, 'system.manage'), false);

  // CONTENT_ADMIN
  assert.equal(hasPermission('CONTENT_ADMIN', undefined, 'content.edit'), true);
  assert.equal(hasPermission('CONTENT_ADMIN', undefined, 'notifications.create'), true);
  assert.equal(hasPermission('CONTENT_ADMIN', undefined, 'users.manage_access'), false);
  assert.equal(hasPermission('CONTENT_ADMIN', undefined, 'audit.read'), false);

  // Legacy alias mapping works cleanly
  assert.equal(hasPermission('VIEWER', undefined, 'users:read'), true);
  assert.equal(hasPermission('VIEWER', undefined, 'settings:manage'), false);
  assert.equal(hasPermission('CERTIFICATE_ADMIN', undefined, 'certs:manage'), true);

  // Unknown/null role fails closed
  assert.equal(hasPermission(null, ['*'], 'dashboard.read'), false);
});

test('canModifyAdminMembership: protects bootstrap Super Admin and blocks self-demotion', () => {
  const bootstrapUid = 'root-super-uid';

  // Non-super admin cannot modify any membership
  assert.equal(
    canModifyAdminMembership({
      actorUid: 'support-1',
      actorRole: 'SUPPORT_ADMIN',
      targetUid: 'viewer-1',
      bootstrapSuperAdminUid: bootstrapUid,
      requestedRole: 'SUPER_ADMIN',
    }).allowed,
    false,
  );

  // Bootstrap Super Admin cannot be demoted or suspended
  assert.equal(
    canModifyAdminMembership({
      actorUid: 'other-super',
      actorRole: 'SUPER_ADMIN',
      targetUid: bootstrapUid,
      bootstrapSuperAdminUid: bootstrapUid,
      requestedRole: 'VIEWER',
    }).allowed,
    false,
  );
  assert.equal(
    canModifyAdminMembership({
      actorUid: 'other-super',
      actorRole: 'SUPER_ADMIN',
      targetUid: bootstrapUid,
      bootstrapSuperAdminUid: bootstrapUid,
      requestedStatus: 'SUSPENDED',
    }).allowed,
    false,
  );

  // Admin cannot modify their own role
  assert.equal(
    canModifyAdminMembership({
      actorUid: 'other-super',
      actorRole: 'SUPER_ADMIN',
      targetUid: 'other-super',
      bootstrapSuperAdminUid: bootstrapUid,
      requestedRole: 'VIEWER',
    }).allowed,
    false,
  );

  // Super Admin can manage another non-bootstrap admin
  assert.equal(
    canModifyAdminMembership({
      actorUid: bootstrapUid,
      actorRole: 'SUPER_ADMIN',
      targetUid: 'viewer-1',
      bootstrapSuperAdminUid: bootstrapUid,
      requestedRole: 'SUPPORT_ADMIN',
    }).allowed,
    true,
  );
});

test('AdminStore: Super Admin bootstrap via env uses granular permissions and no hardcoded email', async () => {
  const origUid = process.env.LEARNBIT_SUPER_ADMIN_UID;
  const origEmail = process.env.LEARNBIT_SUPER_ADMIN_EMAIL;
  const testSuperUid = 'super-root-user-123';
  process.env.LEARNBIT_SUPER_ADMIN_UID = testSuperUid;
  delete process.env.LEARNBIT_SUPER_ADMIN_EMAIL;

  try {
    const store = new AdminStore({
      blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-admin' }),
    });

    assert.equal(store.isSuperAdmin(testSuperUid), true);
    assert.equal(store.isSuperAdmin('random-student-456'), false);

    const membership = await store.getAdminMembership(testSuperUid);
    assert.ok(membership);
    assert.equal(membership.uid, testSuperUid);
    assert.equal(membership.role, 'SUPER_ADMIN');
    assert.equal(membership.status, 'ACTIVE');
    assert.equal(membership.email, ''); // No hardcoded email leak
    assert.deepEqual(membership.permissions, ALL_GRANULAR_PERMISSIONS);

    const nonAdmin = await store.getAdminMembership('random-student-456');
    assert.equal(nonAdmin, null);
  } finally {
    if (origUid === undefined) delete process.env.LEARNBIT_SUPER_ADMIN_UID;
    else process.env.LEARNBIT_SUPER_ADMIN_UID = origUid;
    if (origEmail === undefined) delete process.env.LEARNBIT_SUPER_ADMIN_EMAIL;
    else process.env.LEARNBIT_SUPER_ADMIN_EMAIL = origEmail;
  }
});

test('verifyAdminRequest: fail-closed matrix and strict rejection of dev bypass header', async () => {
  const origUid = process.env.LEARNBIT_SUPER_ADMIN_UID;
  const origEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  const superUid = 'super-admin-uid';
  process.env.LEARNBIT_SUPER_ADMIN_UID = superUid;

  try {
    const store = new AdminStore({
      blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-admin' }),
    });

    // 1. Unauthenticated request with forged x-admin-dev-bypass header MUST be rejected (401)
    const bypassReq = {
      headers: { 'x-admin-dev-bypass': 'learnbit-super-admin' },
    } as unknown as Request;
    const bypassRes = await verifyAdminRequest(
      bypassReq,
      'dashboard.read',
      store,
      mockVerifier({ isAuthenticated: false, uid: null, status: 401, code: 'auth_required' }),
    );
    assert.equal(bypassRes.isAuthorized, false);
    assert.equal(bypassRes.status, 401);

    // 2. Unverified email MUST be rejected (403 email_not_verified)
    const unverifiedRes = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'dashboard.read',
      store,
      mockVerifier({ uid: superUid, emailVerified: false }),
    );
    assert.equal(unverifiedRes.isAuthorized, false);
    assert.equal(unverifiedRes.status, 403);
    assert.equal(unverifiedRes.code, 'email_not_verified');

    // 3. Valid non-admin user MUST be rejected (403 admin_forbidden)
    const nonAdminRes = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'dashboard.read',
      store,
      mockVerifier({ uid: 'ordinary-student-uid', emailVerified: true }),
    );
    assert.equal(nonAdminRes.isAuthorized, false);
    assert.equal(nonAdminRes.status, 403);
    assert.equal(nonAdminRes.code, 'admin_forbidden');

    // 4. Suspended admin membership MUST be rejected (403 admin_account_disabled)
    await store.setAdminMembership({
      uid: 'suspended-admin',
      email: 'susp@example.com',
      displayName: 'Suspended Admin',
      role: 'SUPPORT_ADMIN',
      permissions: ROLE_PERMISSIONS.SUPPORT_ADMIN,
      assignedAt: new Date().toISOString(),
      assignedBy: superUid,
      status: 'SUSPENDED',
    });
    const suspRes = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'dashboard.read',
      store,
      mockVerifier({ uid: 'suspended-admin', emailVerified: true }),
    );
    assert.equal(suspRes.isAuthorized, false);
    assert.equal(suspRes.status, 403);
    assert.equal(suspRes.code, 'admin_account_disabled');

    // 5. Limited role denied elevated permission (403 insufficient_permissions)
    await store.setAdminMembership({
      uid: 'viewer-admin',
      email: 'viewer@example.com',
      displayName: 'Viewer Admin',
      role: 'VIEWER',
      permissions: ROLE_PERMISSIONS.VIEWER,
      assignedAt: new Date().toISOString(),
      assignedBy: superUid,
      status: 'ACTIVE',
    });
    const viewerAllowed = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'users.read',
      store,
      mockVerifier({ uid: 'viewer-admin', emailVerified: true }),
    );
    assert.equal(viewerAllowed.isAuthorized, true);
    const viewerDenied = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'system.manage',
      store,
      mockVerifier({ uid: 'viewer-admin', emailVerified: true }),
    );
    assert.equal(viewerDenied.isAuthorized, false);
    assert.equal(viewerDenied.status, 403);
    assert.equal(viewerDenied.code, 'insufficient_permissions');

    // 6. Verified Super Admin succeeds
    const okRes = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'system.manage',
      store,
      mockVerifier({ uid: superUid, emailVerified: true }),
    );
    assert.equal(okRes.isAuthorized, true);
    assert.equal(okRes.membership?.role, 'SUPER_ADMIN');

    // 7. Missing LEARNBIT_SUPER_ADMIN_UID returns 503 admin_config_unavailable
    delete process.env.LEARNBIT_SUPER_ADMIN_UID;
    const unconfRes = await verifyAdminRequest(
      { headers: {} } as unknown as Request,
      'dashboard.read',
      store,
      mockVerifier({ uid: 'unlisted-uid', emailVerified: true }),
    );
    assert.equal(unconfRes.isAuthorized, false);
    assert.equal(unconfRes.status, 503);
    assert.equal(unconfRes.code, 'admin_config_unavailable');
  } finally {
    if (origUid === undefined) delete process.env.LEARNBIT_SUPER_ADMIN_UID;
    else process.env.LEARNBIT_SUPER_ADMIN_UID = origUid;
    process.env.NODE_ENV = origEnv;
  }
});

test('AdminStore: audit event deduplication and outcome filtering', async () => {
  const store = new AdminStore({
    blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-admin' }),
  });

  await store.logAuditEvent(
    {
      timestamp: '2026-02-01T10:00:00.000Z',
      actorUid: 'admin-1',
      actorEmail: 'admin1@example.com',
      actorRole: 'SUPER_ADMIN',
      action: 'ADMIN_SESSION_VERIFIED',
      targetType: 'system',
      targetId: 'admin_session',
      outcome: 'SUCCESS',
      dedupeKey: 'session:admin-1',
    },
    60_000,
  );

  // Duplicate within window is skipped
  await store.logAuditEvent(
    {
      timestamp: '2026-02-01T10:00:15.000Z',
      actorUid: 'admin-1',
      actorEmail: 'admin1@example.com',
      actorRole: 'SUPER_ADMIN',
      action: 'ADMIN_SESSION_VERIFIED',
      targetType: 'system',
      targetId: 'admin_session',
      outcome: 'SUCCESS',
      dedupeKey: 'session:admin-1',
    },
    60_000,
  );

  await store.logAuditEvent({
    timestamp: '2026-02-01T10:15:00.000Z',
    actorUid: 'student-1',
    actorEmail: 's1@example.com',
    actorRole: 'UNKNOWN',
    action: 'ADMIN_ACCESS_DENIED',
    targetType: 'system',
    targetId: '/api/admin/users',
    outcome: 'DENIED',
  });

  const all = await store.getAuditLogs();
  assert.equal(all.total, 2);

  const deniedOnly = await store.getAuditLogs({ outcome: 'DENIED' });
  assert.equal(deniedOnly.total, 1);
  assert.equal(deniedOnly.events[0].action, 'ADMIN_ACCESS_DENIED');
});

test('AdminStore: isolated UI preferences persist cleanly', async () => {
  const store = new AdminStore({
    blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-admin' }),
  });

  const defaults = await store.getAdminPreferences('admin-pref-1');
  assert.equal(defaults.sidebarCollapsed, false);
  assert.equal(defaults.defaultPageSize, 25);

  const updated = await store.updateAdminPreferences('admin-pref-1', {
    sidebarCollapsed: true,
    defaultDateRange: '30d',
    defaultPageSize: 50,
    compactTables: true,
  });
  assert.equal(updated.sidebarCollapsed, true);
  assert.equal(updated.defaultDateRange, '30d');
  assert.equal(updated.defaultPageSize, 50);
  assert.equal(updated.compactTables, true);
});

test('AdminStore: zero-fabrication user directory, unknown UID returns null, and honest KPIs', async () => {
  const adminBackend = new MemoryBlobBackend({ mode: 'memory', storeName: 'test-admin' });
  const certBackend = new MemoryBlobBackend({ mode: 'memory', storeName: 'test-cert' });
  const certStore = new CertificationStore({ blobBackend: certBackend });
  const quotaStore = new QuotaStore({ memoryOnly: true });
  const store = new AdminStore({ blobBackend: adminBackend, certStore, quotaStore });

  // Empty store returns real 0 (no fake seeded users!)
  const emptyUsers = await store.getUsers();
  assert.equal(emptyUsers.total, 0);
  assert.equal(emptyUsers.users.length, 0);
  assert.equal(emptyUsers.discoveryStatus.firebaseAuthListAvailable, false);

  // Unknown UID returns null so API returns 404
  const missing = await store.getUserDetail('does-not-exist-uid');
  assert.equal(missing, null);

  // Empty dashboard distinguishes real 0 from unavailable (null)
  const dash = await store.getDashboardData('7d');
  assert.equal(dash.timezone, 'Asia/Kolkata');
  assert.equal(dash.kpis.totalTrackedUsers.value, 0);
  assert.equal(dash.kpis.totalTrackedUsers.available, true);
  assert.equal(dash.kpis.totalTrackedUsers.deltaPercent, null);
  assert.equal(dash.kpis.examPassRatePercent.value, null);
  assert.equal(dash.kpis.examPassRatePercent.available, false);
  assert.equal(dash.kpis.aiQueriesInWindow.value, null);
  assert.equal(dash.kpis.aiQueriesInWindow.available, false);
  assert.deepEqual(dash.moduleProgress, []);

  // Real users tracked appear with search & pagination
  await store.trackUserSession({
    uid: 'learner_101',
    email: 'alice@example.com',
    displayName: 'Alice Johnson',
    role: 'student',
    status: 'active',
  });
  await store.trackUserSession({
    uid: 'learner_102',
    email: 'bob@example.com',
    displayName: 'Bob Smith',
    role: 'student',
    status: 'active',
  });

  const found = await store.getUsers({ search: 'alice', limit: 10 });
  assert.equal(found.total, 1);
  assert.equal(found.users[0].uid, 'learner_101');

  const detail = await store.getUserDetail('learner_101');
  assert.ok(detail);
  assert.equal(detail.profile.uid, 'learner_101');
  assert.equal(typeof detail.aiUsage.dailyLimit, 'number');
  assert.equal(typeof detail.aiUsage.dailyUsed, 'number');

  // Date helpers work cleanly
  const dateKey = formatKolkataDate(Date.parse('2026-02-01T10:00:00.000Z'));
  assert.equal(dateKey, '2026-02-01');
  assert.ok(formatKolkataLabel(dateKey).length > 0);
});

test('API routing: unmatched /api/* returns JSON 404, POST /api/admin/audit is removed, and health hides secrets', async () => {
  const adminStore = new AdminStore({
    blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-admin' }),
    certStore: new CertificationStore({
      blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-cert' }),
    }),
    quotaStore: new QuotaStore({ memoryOnly: true }),
  });
  const app = createTutorApp(
    new QuotaStore({ memoryOnly: true }),
    new CertificationStore({
      blobBackend: new MemoryBlobBackend({ mode: 'memory', storeName: 'test-cert' }),
    }),
    adminStore,
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    // 1. Unmatched /api/* returns JSON 404 (not 401 and not HTML!)
    const missingRes = await fetch(`http://127.0.0.1:${port}/api/does-not-exist`);
    assert.equal(missingRes.status, 404);
    assert.ok((missingRes.headers.get('content-type') || '').includes('application/json'));
    const missingBody = (await missingRes.json()) as { code?: string };
    assert.equal(missingBody.code, 'not_found');

    // 2. Client-writable POST /api/admin/audit is removed (404)
    const auditPostRes = await fetch(`http://127.0.0.1:${port}/api/admin/audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'FAKE', targetType: 'system', targetId: 'x' }),
    });
    assert.equal(auditPostRes.status, 404);

    // 3. Unauthenticated GET /api/admin/session returns JSON 401
    const sessRes = await fetch(`http://127.0.0.1:${port}/api/admin/session`);
    assert.equal(sessRes.status, 401);
    assert.ok((sessRes.headers.get('content-type') || '').includes('application/json'));

    // 4. Health payload never contains API keys or secret strings
    const health = await adminStore.getSystemHealth();
    const healthJson = JSON.stringify(health);
    assert.ok(health.services.length >= 5);
    assert.equal(healthJson.includes('AIza'), false);
    assert.equal(healthJson.includes('BEGIN PRIVATE KEY'), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
