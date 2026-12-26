import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import {
  DualReadMigrationBackend,
  FirestoreBlobBackend,
  type FirestoreRawResponse,
  migrateLegacyToFirestore,
} from './firestoreBlobBackend';
import { MemoryBlobBackend, assertSafeTestBackend } from './blobAdapter';
import { Billing, extractPageId, offer } from './billing';
import { CertificationStore } from './certStore';
import { AdminStore } from './admin/adminStore';
import { QuotaStore } from './quotaStore';
import { createTutorApp } from './apiApp';
import { ML_FOUNDATIONS_COURSE_ID as course } from './exam/programs';

/**
 * In-memory simulator of the Firestore REST API supporting:
 * - GET /documents/{col}/{id} & /documents/{col}/{id}/chunks/{i}
 * - GET /documents/{col}?pageSize=... (listDocuments with key/deleted mask)
 * - POST /documents:commit with currentDocument.exists & currentDocument.updateTime preconditions
 */
function createMockFirestoreHttp() {
  const docs = new Map<string, { fields: Record<string, unknown>; updateTime: string }>();
  let seq = 1;
  const nextTime = () => new Date(Date.UTC(2026, 0, 1, 0, 0, seq++)).toISOString();
  const extractRel = (urlOrName: string) => {
    const marker = '/documents/';
    const idx = urlOrName.indexOf(marker);
    if (idx < 0) return urlOrName;
    return urlOrName.slice(idx + marker.length).split('?')[0];
  };
  let calls = 0;

  const http = async (url: string, init: RequestInit): Promise<FirestoreRawResponse> => {
    calls++;
    const method = (init.method || 'GET').toUpperCase();

    if (method === 'POST' && url.endsWith(':commit')) {
      const body = JSON.parse(String(init.body || '{}')) as {
        writes?: Array<{
          update: { name: string; fields: Record<string, unknown> };
          currentDocument?: { exists?: boolean; updateTime?: string };
        }>;
      };
      const writes = body.writes || [];
      // Validate preconditions before applying any write (atomic batch semantics)
      for (const w of writes) {
        const rel = extractRel(w.update.name);
        const existing = docs.get(rel);
        const cond = w.currentDocument;
        if (cond?.exists === false && existing) {
          return {
            ok: false,
            status: 409,
            text: JSON.stringify({ error: { status: 'ALREADY_EXISTS', message: 'Document already exists' } }),
          };
        }
        if (cond?.updateTime) {
          if (!existing || existing.updateTime !== cond.updateTime) {
            return {
              ok: false,
              status: 400,
              text: JSON.stringify({
                error: { status: 'FAILED_PRECONDITION', message: 'Stored updateTime does not match' },
              }),
            };
          }
        }
      }
      const writeResults: Array<{ updateTime: string }> = [];
      for (const w of writes) {
        const rel = extractRel(w.update.name);
        const ut = nextTime();
        docs.set(rel, { fields: structuredClone(w.update.fields), updateTime: ut });
        writeResults.push({ updateTime: ut });
      }
      return { ok: true, status: 200, text: JSON.stringify({ writeResults }) };
    }

    if (method === 'GET') {
      const rel = extractRel(url);
      const segments = rel.split('/').filter(Boolean);
      if (segments.length === 1) {
        const prefix = segments[0] + '/';
        const documents = Array.from(docs.entries())
          .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
          .map(([k, v]) => ({
            name: `projects/test/databases/named/documents/${k}`,
            fields: v.fields,
            updateTime: v.updateTime,
          }));
        return { ok: true, status: 200, text: JSON.stringify({ documents }) };
      }
      const hit = docs.get(rel);
      if (!hit) {
        return { ok: false, status: 404, text: JSON.stringify({ error: { status: 'NOT_FOUND' } }) };
      }
      return {
        ok: true,
        status: 200,
        text: JSON.stringify({
          name: `projects/test/databases/named/documents/${rel}`,
          fields: hit.fields,
          updateTime: hit.updateTime,
        }),
      };
    }

    return { ok: false, status: 405, text: '' };
  };

  return { http, docs, getCallCount: () => calls };
}

test('FirestoreBlobBackend: CRUD, optimistic concurrency, chunking, tombstones, and read cache', async () => {
  const mock = createMockFirestoreHttp();
  const fs = new FirestoreBlobBackend({ http: mock.http, cacheTtlMs: 30_000, storeName: 'firestore:test' });

  // Safety guard refuses firestore in tests just like netlify_blobs
  assert.throws(() => assertSafeTestBackend(fs), /firestore/);

  assert.equal(await fs.getJSON('cert/missing'), null);

  // onlyIfNew creates once and blocks duplicate
  const first = await fs.setJSON('cert/LB-1', { id: 'LB-1', owner: 'u1' }, { onlyIfNew: true });
  assert.equal(first.modified, true);
  assert.ok(first.etag);
  const dup = await fs.setJSON('cert/LB-1', { id: 'LB-1', owner: 'u2' }, { onlyIfNew: true });
  assert.equal(dup.modified, false);

  // Read caching avoids redundant network GETs (after conflict invalidation, first read warms cache)
  assert.deepEqual(await fs.getJSON('cert/LB-1'), { id: 'LB-1', owner: 'u1' });
  const callsBefore = mock.getCallCount();
  assert.deepEqual(await fs.getJSON('cert/LB-1'), { id: 'LB-1', owner: 'u1' });
  assert.equal(mock.getCallCount(), callsBefore);

  // onlyIfMatch succeeds with current ETag, fails with stale ETag
  const current = await fs.getWithETag<{ id: string; owner: string }>('cert/LB-1');
  assert.ok(current?.etag);
  const stale = await fs.setJSON('cert/LB-1', { id: 'LB-1', owner: 'stale' }, { onlyIfMatch: '2020-01-01T00:00:00Z' });
  assert.equal(stale.modified, false);
  const updated = await fs.setJSON('cert/LB-1', { id: 'LB-1', owner: 'u1-fixed' }, { onlyIfMatch: current.etag });
  assert.equal(updated.modified, true);
  assert.deepEqual(await fs.getJSON('cert/LB-1'), { id: 'LB-1', owner: 'u1-fixed' });

  // Chunking for payloads > 750 KB
  const bigString = 'x'.repeat(900_000);
  const bigWrite = await fs.setJSON('user-exams/big', { payload: bigString });
  assert.equal(bigWrite.modified, true);
  fs.invalidateCache('user-exams/big');
  const bigRead = await fs.getJSON<{ payload: string }>('user-exams/big');
  assert.equal(bigRead?.payload.length, 900_000);

  // List by prefix
  await fs.setJSON('cert/LB-2', { id: 'LB-2' });
  assert.deepEqual(await fs.list('cert/'), ['cert/LB-1', 'cert/LB-2']);

  // Tombstone delete and clean re-creation with onlyIfNew
  await fs.delete('cert/LB-2');
  assert.equal(await fs.getJSON('cert/LB-2'), null);
  assert.deepEqual(await fs.list('cert/'), ['cert/LB-1']);
  const resurrected = await fs.setJSON('cert/LB-2', { id: 'LB-2-new' }, { onlyIfNew: true });
  assert.equal(resurrected.modified, true);
  assert.deepEqual(await fs.getJSON('cert/LB-2'), { id: 'LB-2-new' });
});

test('DualReadMigrationBackend: restores legacy Netlify Blobs records safely and survives legacy outages', async () => {
  const mock = createMockFirestoreHttp();
  const primary = new FirestoreBlobBackend({ http: mock.http, cacheTtlMs: 0, storeName: 'firestore:test' });
  const legacy = new MemoryBlobBackend({ mode: 'memory', storeName: 'legacy-blobs' });

  await legacy.setJSON('cert/OLD-1', { id: 'OLD-1', name: 'Tahoor' });
  await legacy.setJSON('cert/OLD-2', { id: 'OLD-2', name: 'Learner' });
  await legacy.setJSON('cert/SHARED', { id: 'SHARED', rev: 'legacy' });
  await primary.setJSON('cert/SHARED', { id: 'SHARED', rev: 'firestore-newer' });

  const hybrid = new DualReadMigrationBackend(primary, legacy);

  // Newer Firestore record wins over legacy
  assert.deepEqual(await hybrid.getJSON('cert/SHARED'), { id: 'SHARED', rev: 'firestore-newer' });

  // Merged listing shows 100% of records across both stores
  assert.deepEqual(await hybrid.list('cert/'), ['cert/OLD-1', 'cert/OLD-2', 'cert/SHARED']);

  // Copy-on-read migrates OLD-1 into Firestore without touching legacy
  assert.deepEqual(await hybrid.getJSON('cert/OLD-1'), { id: 'OLD-1', name: 'Tahoor' });
  assert.deepEqual(await primary.getJSON('cert/OLD-1'), { id: 'OLD-1', name: 'Tahoor' });
  assert.deepEqual(await legacy.getJSON('cert/OLD-1'), { id: 'OLD-1', name: 'Tahoor' });

  // Delete tombstones prevent resurrecting deleted legacy keys
  await hybrid.delete('cert/OLD-1');
  assert.equal(await hybrid.getJSON('cert/OLD-1'), null);
  assert.deepEqual(await hybrid.list('cert/'), ['cert/OLD-2', 'cert/SHARED']);

  // Dry-run & real migration copies remaining OLD-2 safely
  const dry = await migrateLegacyToFirestore(primary, legacy, { dryRun: true, prefix: 'cert/' });
  assert.equal(dry.scanned, 3);
  assert.equal(dry.migrated, 1);
  assert.equal(dry.skippedExisting, 1);
  assert.equal(dry.skippedTombstoned, 1);

  const real = await migrateLegacyToFirestore(primary, legacy, { dryRun: false, prefix: 'cert/' });
  assert.equal(real.migrated, 1);
  assert.deepEqual(await primary.getJSON('cert/OLD-2'), { id: 'OLD-2', name: 'Learner' });

  // Legacy outage does NOT break Firestore reads
  const brokenLegacy = new MemoryBlobBackend({ mode: 'memory', storeName: 'down-blobs' });
  brokenLegacy.getWithETag = async () => {
    throw new Error('Netlify Blobs quota exceeded');
  };
  brokenLegacy.list = async () => {
    throw new Error('Netlify Blobs offline');
  };
  const resilient = new DualReadMigrationBackend(primary, brokenLegacy);
  assert.deepEqual(await resilient.getJSON('cert/SHARED'), { id: 'SHARED', rev: 'firestore-newer' });
  assert.deepEqual(await resilient.list('cert/'), ['cert/OLD-2', 'cert/SHARED']);
});

test('Razorpay fixes: relaxed URLs, payment_page_id match, email fallback, anti-cross-account guard, and free-exhausted -> paid exam unlock', async () => {
  const secret = randomBytes(32).toString('hex');
  process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET = secret;
  process.env.LEARNBIT_SUPER_ADMIN_UID = 'operator';

  assert.equal(extractPageId('https://pages.razorpay.com/pl_AbC123/view'), 'pl_AbC123');
  assert.equal(extractPageId('https://pages.razorpay.com/pl_AbC123'), 'pl_AbC123');
  assert.equal(extractPageId('https://rzp.io/l/learnbit'), null);

  const store = new CertificationStore({ blobBackend: new MemoryBlobBackend() });
  const b = new Billing(store);

  // Accepts URL without /view
  await b.configure('operator', {
    action: 'settings',
    reason: 'Configure launch mode',
    version: 0,
    mode: 'launch',
    price: 9900,
    page: 'https://pages.razorpay.com/pl_TestPage99',
    limit: 1,
  });

  // Exhaust the 1 free certificate place
  const now = Date.now();
  await b.reserve('free_user', now, now + 60_000);
  await b.settle('free_user', new Date(now).toISOString(), true, 'CERT-FREE-1');
  assert.equal(offer(await b.read(), 'paid_user').access, 'checkout');

  // Student generates quote and pays via Razorpay (note stripped, payment_page_id matches without /view)
  const q = await b.quote('paid_user', '', 9900);
  assert.ok(q.url.includes('pl_TestPage99'));

  const strippedPayment = {
    id: 'pay_NoNote001',
    payment_page_id: 'pl_TestPage99',
    amount: 9900,
    currency: 'INR',
    email: 'Student@Learnbit.Test',
    notes: {},
    status: 'captured',
    captured: true,
  };

  // Unauthenticated webhook without reference NEVER unlocks
  assert.equal(await b.record(strippedPayment), undefined);
  // Wrong verified email NEVER unlocks (cross-account protection)
  assert.equal(await b.record(strippedPayment, 'paid_user', 'other@learnbit.test'), undefined);
  assert.equal(offer(await b.read(), 'paid_user').access, 'checkout');

  // Authenticated lookup with matching verified email + exact amount unlocks immediately!
  assert.equal(await b.record(strippedPayment, 'paid_user', 'student@learnbit.test'), 'paid_user');
  assert.equal(offer(await b.read(), 'paid_user').access, 'paid');

  // Paid student can start final exam even though free launch pool is exhausted!
  const started = await store.startExamAttempt('paid_user', true, course, true);
  assert.ok(started.attempt.attemptId);

  // Alternate note key (`reference`) and audit compaction work cleanly
  const q2 = await b.quote('note_user', '', 9900);
  assert.equal(
    await b.record({
      id: 'pay_AltNote02',
      payment_page_id: 'pl_TestPage99',
      amount: 9900,
      currency: 'INR',
      notes: { reference: q2.ref },
      status: 'captured',
      captured: true,
    }),
    'note_user',
  );
  assert.equal(offer(await b.read(), 'note_user').access, 'paid');
});

test('Razorpay HTTP: auto-capture authorized payment, redirect reconciliation, and instant unlock via /verify', async () => {
  const secret = randomBytes(32).toString('hex');
  process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET = secret;
  process.env.LEARNBIT_RAZORPAY_KEY_ID = 'rzp_test_key';
  process.env.LEARNBIT_RAZORPAY_KEY_SECRET = 'rzp_test_secret';
  process.env.LEARNBIT_SUPER_ADMIN_UID = 'operator';

  const origFetch = globalThis.fetch;
  const store = new CertificationStore({ blobBackend: new MemoryBlobBackend() });
  const quota = new QuotaStore({ filePath: null });
  const staff = new AdminStore({
    certStore: store,
    quotaStore: quota,
    blobBackend: new MemoryBlobBackend(),
  });
  const app = createTutorApp(quota, store, staff, async (req) => {
    const uid = req.get('test-user') || null;
    return {
      uid,
      email: uid ? `${uid}@example.com` : undefined,
      isAuthenticated: Boolean(uid),
      emailVerified: true,
      tier: uid ? 'authenticated' : 'unauthenticated',
      clientKey: 'fixture',
    };
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + (server.address() as { port: number }).port;

    // Intercept ONLY api.razorpay.com calls; let local HTTP calls through normally
    let mockRef = '';
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const u = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (u.startsWith('https://api.razorpay.com/v1/payments/pay_AuthFlow1/capture')) {
        return new Response(
          JSON.stringify({
            id: 'pay_AuthFlow1',
            amount: 9900,
            currency: 'INR',
            status: 'captured',
            captured: true,
            email: 'alice@example.com',
            notes: { learnbit_reference: mockRef },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (u.startsWith('https://api.razorpay.com/v1/payments/pay_AuthFlow1')) {
        return new Response(
          JSON.stringify({
            id: 'pay_AuthFlow1',
            amount: 9900,
            currency: 'INR',
            status: 'authorized',
            captured: false,
            email: 'alice@example.com',
            notes: { learnbit_reference: mockRef },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (u.startsWith('https://api.razorpay.com/v1/payments?count=')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'pay_SyncFlow2',
                amount: 9900,
                currency: 'INR',
                status: 'captured',
                captured: true,
                email: 'bob@example.com',
                notes: {},
              },
              {
                id: 'pay_DirectStart3',
                amount: 9900,
                currency: 'INR',
                status: 'captured',
                captured: true,
                email: 'charlie@example.com',
                notes: {},
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return origFetch(input, init);
    };

    const call = (path: string, uid = '', body?: object, signature = '') =>
      origFetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          'test-user': uid,
          'x-razorpay-signature': signature,
        },
        body: body ? JSON.stringify(body) : undefined,
      });

    // Configure paid mode with short URL (no /view)
    const cfg = await call('/api/admin/billing', 'operator', {
      action: 'settings',
      reason: 'Paid launch test',
      version: 0,
      mode: 'paid',
      price: 9900,
      limit: 1,
      page: 'https://pages.razorpay.com/pl_LiveTest123',
    });
    assert.equal(cfg.status, 200);

    // Alice quotes and hits /verify with an `authorized` payment -> auto-captured & unlocked immediately
    const qa = await call('/api/billing/checkout', 'alice', { expected: 9900 }).then((r) => r.json());
    mockRef = qa.ref;
    const verifyRes = await call('/api/billing/verify', 'alice', { id: 'pay_AuthFlow1' });
    assert.equal(verifyRes.status, 200);
    const verifyJson = await verifyRes.json();
    assert.equal(verifyJson.ok, true);
    assert.equal(verifyJson.access, 'paid');
    assert.equal(
      (await call('/api/exam/start', 'alice', { courseId: course, honourPledgeAccepted: true })).status,
      201,
    );

    // Bob quotes and returns with ?sync=1 (webhook delayed, note dropped) -> email+amount reconciliation unlocks!
    await call('/api/billing/checkout', 'bob', { expected: 9900 });
    const bobStatus = await call('/api/billing/status?sync=1', 'bob').then((r) => r.json());
    assert.equal(bobStatus.access, 'paid');
    assert.equal(
      (await call('/api/exam/start', 'bob', { courseId: course, honourPledgeAccepted: true })).status,
      201,
    );

    // Charlie pays and hits /api/exam/start directly without calling /status -> auto-reconciles & starts 201!
    await call('/api/billing/checkout', 'charlie', { expected: 9900 });
    assert.equal(
      (await call('/api/exam/start', 'charlie', { courseId: course, honourPledgeAccepted: true })).status,
      201,
    );
  } finally {
    globalThis.fetch = origFetch;
    delete process.env.LEARNBIT_RAZORPAY_KEY_ID;
    delete process.env.LEARNBIT_RAZORPAY_KEY_SECRET;
    server.close();
  }
});
