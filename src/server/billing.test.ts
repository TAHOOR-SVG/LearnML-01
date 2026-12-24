import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { Billing, offer, publicHistory } from './billing';
import { MemoryBlobBackend } from './blobAdapter';
import { CertificationStore } from './certStore';
import { AdminStore } from './admin/adminStore';
import { QuotaStore } from './quotaStore';
import { createTutorApp } from './apiApp';
import { ML_FOUNDATIONS_COURSE_ID as course } from './exam/programs';

const page = 'https://pages.razorpay.com/pl_DemoTest/view';
const secret = randomBytes(32).toString('hex');
process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET = secret;
process.env.LEARNBIT_SUPER_ADMIN_UID = 'operator';
const settings = {
  action: 'settings',
  reason: 'Start certification',
  version: 0,
  mode: 'launch',
  price: 9900,
  page,
  limit: 25,
};
function fixture() {
  const store = new CertificationStore({ blobBackend: new MemoryBlobBackend() });
  return { store, b: new Billing(store) };
}
test('Historical attempts resume after activation and do not consume a free place', async () => {
  const { b, store } = fixture();
  const before = await store.startExamAttempt('old', true, course, true);
  await b.configure('operator', settings);
  const after = await store.startExamAttempt('old', true, course, true);
  assert.equal(after.attempt.attemptId, before.attempt.attemptId);
  await b.settle('old', before.attempt.startedAt, true, 'legacy');
  assert.equal(offer(await b.read(), 'next').available, 25);
});
test('Simultaneous claims cannot exceed 25. Failed attempts free the place, issue consumes once', async () => {
  const { b } = fixture();
  await b.configure('operator', settings);
  const now = Date.now(),
    iso = new Date(now).toISOString();
  for (let i = 0; i < 24; i++) await b.reserve('a' + i, now, now + 60000);
  const result = await Promise.allSettled(
    ['l1', 'l2', 'l3'].map((uid) => b.reserve(uid, now, now + 60000)),
  );
  assert.equal(result.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(offer(await b.read(), 'b').access, 'waiting');
  await b.settle('a0', iso, false);
  assert.equal(offer(await b.read(), 'b').available, 1);
  await b.reserve('b', now, now + 60000);
  for (const h of (await b.read()).holds) await b.settle(h.uid, iso, true, 'credential-' + h.uid);
  await b.settle('b', iso, true, 'reissued');
  const current = offer(await b.read(), 'next');
  assert.equal(current.issued, 25);
  assert.equal(current.access, 'checkout');
});
test('Abandoned assessment expires without permanently locking a launch place', async () => {
  const { b, store } = fixture();
  await b.configure('operator', { ...settings, limit: 1 });
  const { attempt } = await store.startExamAttempt('learner', true, course, true);
  await b.reap(await b.read(), Date.parse(attempt.expiresAt) + 10000);
  assert.equal(offer(await b.read(), 'next').available, 1);
});
test('Coupon totals, grants, stale configuration rejection and URL validation', async () => {
  const { b } = fixture();
  await assert.rejects(b.configure('operator', { ...settings, page: 'https://example.org/view' }));
  await b.configure('operator', { ...settings, mode: 'paid' });
  await assert.rejects(b.configure('operator', settings));
  await b.configure('operator', {
    ...settings,
    version: 1,
    action: 'coupon',
    code: 'FIRST',
    discount: 1900,
  });
  const q = await b.quote('a', 'first', 8000);
  assert.equal(new URL(q.url).searchParams.get('learnbit_reference'), q.ref);
  assert.equal(new URL(q.url).searchParams.get('amount'), '80');
  assert.equal((await b.quote('a', 'FIRST', 8000)).ref, q.ref);
  await assert.rejects(b.quote('a', 'FIRST', 1));
  await b.configure('operator', { ...settings, version: 2, action: 'grant', uid: 'a' });
  assert.equal(offer(await b.read(), 'a').access, 'grant');
  await b.configure('operator', { ...settings, version: 3, action: 'remove', uid: 'a' });
  assert.equal(offer(await b.read(), 'a').access, 'checkout');
});
test('Payment cannot cross accounts. Failed, underpaid, unrelated and refunded receipts never unlock an exam', async () => {
  const { b, store } = fixture();
  await b.configure('operator', { ...settings, mode: 'paid' });
  const { ref } = await b.quote('a', '', 9900);
  const p = {
    amount: 9900,
    id: 'pay_DemoTestOne',
    notes: { 'Learnbit Reference': ref },
    status: 'captured',
    captured: true,
    currency: 'INR',
  };
  await b.record({ ...p, notes: {} });
  await b.record(p, 'b');
  await b.record({ ...p, id: 'pay_DemoTestTwo', amount: 1 });
  await b.record({ ...p, id: 'pay_DemoTestThree', status: 'failed' });
  assert.equal(offer(await b.read(), 'a').access, 'checkout');
  await assert.rejects(store.startExamAttempt('a', true, course, true), /checkout/);
  await Promise.all([b.record(p), b.record(p)]);
  assert.equal(publicHistory(await b.read(), 'b').length, 0);
  assert.equal(publicHistory(await b.read(), 'a')[0].payments.length, 3);
  assert.equal(offer(await b.read(), 'a').access, 'paid');
  const refund = {
    id: 'rfnd_one',
    payment_id: p.id,
    amount: 5000,
    currency: 'INR',
    status: 'processed',
  };
  await b.refund(refund);
  await b.refund(refund);
  assert.equal((await b.read()).receipts.find((x) => x.id === p.id)?.refunded, 5000);
  await b.refund({ ...refund, id: 'rfnd_two', amount: 4900 });
  assert.equal(offer(await b.read(), 'a').access, 'checkout');
  await b.record({ ...p, status: 'refunded' });
  await b.record(p);
  assert.equal(offer(await b.read(), 'a').access, 'checkout');
});
test('HTTP: Super Admin-only controls, signed raw webhook and authenticated checkout gate', async () => {
  const { store } = fixture();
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
      isAuthenticated: !!uid,
      emailVerified: true,
      tier: uid ? 'authenticated' : 'unauthenticated',
      clientKey: 'fixture',
    };
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/api/';
    const call = (path: string, uid = '', body?: object, signature = '') =>
      fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          'test-user': uid,
          'x-razorpay-signature': signature,
        },
        body: body ? JSON.stringify(body, null, 2) : undefined,
      });
    assert.equal((await call('billing/status')).status, 401);
    assert.equal((await call('admin/billing', 'a', settings)).status, 403);
    const config = await call('admin/billing', 'operator', { ...settings, mode: 'paid' });
    assert.equal(config.status, 200);
    assert.equal((await config.json()).audit[0].actor, 'operator');
    const exam = { courseId: course, honourPledgeAccepted: true };
    assert.equal((await call('exam/start', 'a', exam)).status, 402);
    const q = await call('billing/checkout', 'a', { expected: 9900 });
    assert.equal(q.status, 200);
    const { ref } = await q.json();
    const event = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_demo12345',
            amount: 9900,
            currency: 'INR',
            status: 'captured',
            captured: true,
            notes: { learnbit_reference: ref },
          },
        },
      },
    };
    const signature = createHmac('sha256', secret)
      .update(JSON.stringify(event, null, 2))
      .digest('hex');
    assert.equal((await call('billing/webhook', '', event, 'abc')).status, 401);
    assert.equal((await call('billing/webhook', '', event, signature)).status, 204);
    assert.equal((await call('billing/webhook', '', event, signature)).status, 204);
    assert.equal((await call('exam/start', 'a', exam)).status, 201);
    assert.equal((await call('exam/start', 'b', exam)).status, 402);
    assert.equal((await call('billing/status', 'b').then((x) => x.json())).history.length, 0);
  } finally {
    server.close();
  }
});

test('Launch continues without a payment connection, selling stays disabled and grants still work', async () => {
  const { b } = fixture();
  delete process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET;
  try {
    await assert.rejects(b.configure('operator', { ...settings, mode: 'paid' }));
    await b.configure('operator', { ...settings, page: '', limit: 1 });
    const now = Date.now();
    await b.reserve('old', now, now + 50000);
    await b.settle('old', new Date(now).toISOString(), true, 'issued');
    assert.equal(offer(await b.read(), 'next').ready, false);
    await assert.rejects(b.quote('next', '', 9900));
    await b.configure('operator', { ...settings, action: 'grant', uid: 'next', version: 1 });
    await b.reserve('next', now, now + 50000);
  } finally {
    process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET = secret;
  }
});
