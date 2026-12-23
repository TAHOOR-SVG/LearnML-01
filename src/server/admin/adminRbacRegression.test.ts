import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { MemoryBlobBackend, assertSafeTestBackend } from '../blobAdapter';
import { CertificationStore } from '../certStore';
import { QuotaStore } from '../quotaStore';
import { AdminStore } from './adminStore';
import { AdminPhase03Store } from './adminPhase03Store';
import { createAdminRouter } from './adminRouter';
import {
  ALL_GRANULAR_PERMISSIONS,
  ROLE_PERMISSIONS,
  hasPermission,
  resolveHistoricalAdminMembership,
  type AdminRole,
} from './adminTypes';
import type { PrincipalVerifier } from './adminAuth';

function makeTokenVerifier(): PrincipalVerifier {
  return async (req) => {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) {
      return {
        isAuthenticated: false,
        uid: null,
        emailVerified: false,
        clientKey: 'unauthenticated',
        tier: 'unauthenticated',
        status: 401,
        code: 'auth_required',
      };
    }
    const uid = auth.slice(7).trim();
    if (!uid) {
      return {
        isAuthenticated: false,
        uid: null,
        emailVerified: false,
        clientKey: 'unauthenticated',
        tier: 'unauthenticated',
        status: 401,
        code: 'token_invalid',
      };
    }
    return {
      isAuthenticated: true,
      uid,
      email: `${uid}@example.com`,
      displayName: uid,
      emailVerified: true,
      clientKey: `user_${uid}`,
      tier: 'authenticated',
    };
  };
}

async function createRbacHttpHarness() {
  const adminBackend = new MemoryBlobBackend();
  const certBackend = new MemoryBlobBackend();
  assertSafeTestBackend(adminBackend, 'rbac admin test backend');
  assertSafeTestBackend(certBackend, 'rbac cert test backend');

  const certStore = new CertificationStore({ blobBackend: certBackend });
  const quotaStore = new QuotaStore({ filePath: null });
  const prevSuper = process.env.LEARNBIT_SUPER_ADMIN_UID;
  process.env.LEARNBIT_SUPER_ADMIN_UID = 'uid_super';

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

  // Seed one member for every canonical role
  const roles: Exclude<AdminRole, 'SUPER_ADMIN'>[] = [
    'SUPPORT_ADMIN',
    'CERTIFICATE_ADMIN',
    'CONTENT_ADMIN',
    'VIEWER',
  ];
  for (const role of roles) {
    await adminStore.setAdminMembership({
      uid: `uid_${role.toLowerCase()}`,
      email: `uid_${role.toLowerCase()}@example.com`,
      displayName: role,
      role,
      permissions: [...ROLE_PERMISSIONS[role]],
      assignedAt: '2026-01-01T00:00:00.000Z',
      assignedBy: 'uid_super',
      status: 'ACTIVE',
    });
  }

  // Seed a custom-scoped user with analytics.export + users.read (NO users.export)
  await adminStore.setAdminMembership({
    uid: 'uid_partial_exporter',
    email: 'uid_partial_exporter@example.com',
    displayName: 'Partial Exporter',
    role: 'VIEWER',
    permissions: ['dashboard.read', 'analytics.read', 'analytics.export', 'users.read'],
    assignedAt: '2026-01-01T00:00:00.000Z',
    assignedBy: 'uid_super',
    status: 'ACTIVE',
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/admin',
    createAdminRouter(adminStore, certStore, quotaStore, undefined, phase03Store, makeTokenVerifier()),
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const close = async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    if (prevSuper === undefined) delete process.env.LEARNBIT_SUPER_ADMIN_UID;
    else process.env.LEARNBIT_SUPER_ADMIN_UID = prevSuper;
  };

  return { baseUrl, adminStore, phase03Store, close };
}

async function reqAs(
  baseUrl: string,
  uid: string | null,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
) {
  const headers: Record<string, string> = {};
  if (uid) headers.Authorization = `Bearer ${uid}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

test('RBAC Authoritative System: exactly 32 granular permissions and 5 canonical roles', () => {
  assert.equal(ALL_GRANULAR_PERMISSIONS.length, 32);
  assert.deepEqual(
    Object.keys(ROLE_PERMISSIONS).sort(),
    ['CERTIFICATE_ADMIN', 'CONTENT_ADMIN', 'SUPER_ADMIN', 'SUPPORT_ADMIN', 'VIEWER'],
  );
  assert.equal(ROLE_PERMISSIONS.SUPER_ADMIN.length, 32);
});

test('RBAC Historical Compatibility: deprecated role strings resolve without privilege escalation', async () => {
  // AUDITOR maps to read-only VIEWER with strictly read permissions
  const auditor = resolveHistoricalAdminMembership('AUDITOR', undefined);
  assert.ok(auditor);
  assert.equal(auditor.role, 'VIEWER');
  assert.equal(auditor.isHistoricalAlias, true);
  assert.equal(hasPermission(auditor.role, auditor.permissions, 'audit.read'), true);
  assert.equal(hasPermission(auditor.role, auditor.permissions, 'users.read'), false);
  assert.equal(hasPermission(auditor.role, auditor.permissions, 'audit.export'), false);
  assert.equal(hasPermission(auditor.role, auditor.permissions, 'system.manage'), false);

  // Even if stored AUDITOR record carried spurious write/wildcard perms, write & wildcard are stripped
  const dirtyAuditor = resolveHistoricalAdminMembership('AUDITOR', [
    '*',
    'audit.read',
    'system.manage',
    'admins.manage',
  ]);
  assert.ok(dirtyAuditor);
  assert.deepEqual(dirtyAuditor.permissions, ['audit.read']);
  assert.equal(hasPermission(dirtyAuditor.role, dirtyAuditor.permissions, 'system.manage'), false);
  assert.equal(hasPermission(dirtyAuditor.role, dirtyAuditor.permissions, 'users.read'), false);

  // OPERATIONS_ADMIN never elevates to SUPER_ADMIN or admins.manage
  const ops = resolveHistoricalAdminMembership('OPERATIONS_ADMIN', [
    '*',
    'dashboard.read',
    'admins.manage',
    'system.read',
  ]);
  assert.ok(ops);
  assert.equal(ops.role, 'VIEWER');
  assert.equal(hasPermission(ops.role, ops.permissions, 'admins.manage'), false);
  assert.equal(hasPermission(ops.role, ops.permissions, '*'), false);
  assert.equal(hasPermission(ops.role, ops.permissions, 'system.read'), true);
  assert.equal(hasPermission(ops.role, ops.permissions, 'users.manage_access'), false);

  // Unknown role fails closed
  assert.equal(resolveHistoricalAdminMembership('UNKNOWN_LEGACY_ROLE', ['dashboard.read']), null);
});

test('RBAC Matrix: security alert review, analytics, and report preview/export enforce strict permissions across ALL roles', async () => {
  const { baseUrl, adminStore, close } = await createRbacHttpHarness();
  try {
    // 1. upsertAdminMembership rejects non-canonical historical/invalid roles on write
    await assert.rejects(
      () =>
        adminStore.upsertAdminMembership({
          actorUid: 'uid_super',
          actorRole: 'SUPER_ADMIN',
          targetUid: 'uid_bad',
          email: 'bad@example.com',
          displayName: 'Bad',
          role: 'OPERATIONS_ADMIN' as AdminRole,
          status: 'ACTIVE',
          reason: 'Should reject invalid role',
        }),
      /Invalid administrator role/i,
    );

    // 2. Security alert review MUST require system.manage (NEVER audit.read!)
    for (const deniedUid of [
      'uid_viewer',
      'uid_support_admin',
      'uid_certificate_admin',
      'uid_content_admin',
      'uid_student_nonadmin',
    ]) {
      const res = await reqAs(baseUrl, deniedUid, 'POST', '/api/admin/security/alerts/alert_repeated_denials/review', {
        status: 'resolved',
      });
      assert.equal(res.status, 403, `Expected 403 for ${deniedUid} on security alert review`);
    }
    const superAlertRes = await reqAs(
      baseUrl,
      'uid_super',
      'POST',
      '/api/admin/security/alerts/alert_repeated_denials/review',
      { status: 'resolved', note: 'Verified by super admin' },
    );
    assert.equal(superAlertRes.status, 200);

    // 3. GET /analytics requires analytics.read (SUPPORT_ADMIN lacks analytics.read -> 403)
    assert.equal((await reqAs(baseUrl, 'uid_support_admin', 'GET', '/api/admin/analytics')).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_viewer', 'GET', '/api/admin/analytics')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_content_admin', 'GET', '/api/admin/analytics')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_certificate_admin', 'GET', '/api/admin/analytics')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_super', 'GET', '/api/admin/analytics')).status, 200);

    // 4. GET /reports/:reportType requires analytics.read AND underlying resource .read permission
    // registered_users -> analytics.read + users.read
    assert.equal((await reqAs(baseUrl, 'uid_super', 'GET', '/api/admin/reports/registered_users')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_viewer', 'GET', '/api/admin/reports/registered_users')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_certificate_admin', 'GET', '/api/admin/reports/registered_users')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_content_admin', 'GET', '/api/admin/reports/registered_users')).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_support_admin', 'GET', '/api/admin/reports/registered_users')).status, 403);

    // learning_progress -> analytics.read + content.read
    assert.equal((await reqAs(baseUrl, 'uid_content_admin', 'GET', '/api/admin/reports/learning_progress')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_certificate_admin', 'GET', '/api/admin/reports/learning_progress')).status, 403);

    // support_tickets -> analytics.read + support.read
    assert.equal((await reqAs(baseUrl, 'uid_viewer', 'GET', '/api/admin/reports/support_tickets')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_certificate_admin', 'GET', '/api/admin/reports/support_tickets')).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_content_admin', 'GET', '/api/admin/reports/support_tickets')).status, 403);

    // admin_audit -> analytics.read + audit.read
    assert.equal((await reqAs(baseUrl, 'uid_viewer', 'GET', '/api/admin/reports/admin_audit')).status, 200);
    assert.equal((await reqAs(baseUrl, 'uid_content_admin', 'GET', '/api/admin/reports/admin_audit')).status, 403);

    // 5. POST /reports/:reportType/export MUST deny read-only / non-export roles
    for (const reportType of [
      'registered_users',
      'certificate_issuance',
      'learning_progress',
      'support_tickets',
      'ai_usage',
      'admin_audit',
    ]) {
      for (const nonExportUid of [
        'uid_viewer',
        'uid_support_admin',
        'uid_certificate_admin',
        'uid_content_admin',
      ]) {
        const res = await reqAs(baseUrl, nonExportUid, 'POST', `/api/admin/reports/${reportType}/export`, {
          range: '30d',
        });
        assert.equal(res.status, 403, `Expected 403 for ${nonExportUid} exporting ${reportType}`);
      }
    }

    // Partial exporter has analytics.export + users.read WITHOUT users.export or system.read -> BOTH must fail 403!
    assert.equal(
      (await reqAs(baseUrl, 'uid_partial_exporter', 'POST', '/api/admin/reports/registered_users/export', { range: '30d' })).status,
      403,
    );
    assert.equal(
      (await reqAs(baseUrl, 'uid_partial_exporter', 'POST', '/api/admin/reports/ai_usage/export', { range: '30d' })).status,
      403,
    );

    // SUPER_ADMIN succeeds with CSV content-type
    const superExport = await reqAs(baseUrl, 'uid_super', 'POST', '/api/admin/reports/registered_users/export', {
      range: '30d',
    });
    assert.equal(superExport.status, 200);
    assert.match(superExport.headers.get('content-type') || '', /text\/csv/i);

    // 6. Cross-capability isolation checks for scoped roles
    assert.equal((await reqAs(baseUrl, 'uid_support_admin', 'POST', '/api/admin/certificates/fake/revoke', { reason: 'No perm' })).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_certificate_admin', 'POST', '/api/admin/support/tickets/fake/reply', { message: 'No perm' })).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_content_admin', 'GET', '/api/admin/users')).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_viewer', 'POST', '/api/admin/settings', { maintenanceMode: true })).status, 403);
    assert.equal((await reqAs(baseUrl, 'uid_viewer', 'POST', '/api/admin/team', { uid: 'x', email: 'x@example.com', role: 'VIEWER' })).status, 403);
    assert.equal((await reqAs(baseUrl, null, 'GET', '/api/admin/analytics')).status, 401);
  } finally {
    await close();
  }
});
