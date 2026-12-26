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

test('Manual payment grant, suspend/restore access, force-link Razorpay receipt, offline payment, refund, and hold release', async () => {
  const { b, store } = fixture();
  const { summarizeUserBilling } = await import('./billing');
  await b.configure('operator', { ...settings, mode: 'paid' });

  // 1. Grant with manual payment metadata unlocks exam and clears when removed
  await b.configure('operator', {
    version: 1,
    action: 'grant',
    uid: 'student_a',
    source: 'manual_payment',
    paymentRef: 'UTR123456789',
    amount: 9900,
    reason: 'Verified Rs 99 UPI screenshot',
  });
  let sumA = summarizeUserBilling(await b.read(), 'student_a');
  assert.equal(sumA.access, 'grant');
  assert.equal(sumA.grantMeta?.source, 'manual_payment');
  assert.equal(sumA.grantMeta?.paymentRef, 'UTR123456789');
  assert.equal(sumA.grantMeta?.amount, 9900);

  // 2. Suspend pauses exam even after grant, blocks reserve() with 403, restore brings access back
  await b.configure('operator', {
    version: 2,
    action: 'suspendAccess',
    uid: 'student_a',
    reason: 'Payment under dispute review',
  });
  assert.equal(offer(await b.read(), 'student_a').access, 'suspended');
  await assert.rejects(store.startExamAttempt('student_a', true, course, true), /paused/);
  await b.configure('operator', {
    version: 3,
    action: 'restoreAccess',
    uid: 'student_a',
    reason: 'Dispute resolved cleanly',
  });
  assert.equal(offer(await b.read(), 'student_a').access, 'grant');

  // 3. Remove grant locks again
  await b.configure('operator', {
    version: 4,
    action: 'remove',
    uid: 'student_a',
    reason: 'Revoking temporary access',
  });
  sumA = summarizeUserBilling(await b.read(), 'student_a');
  assert.equal(sumA.access, 'checkout');
  assert.equal(sumA.grantMeta, null);

  // 4. Force-link Razorpay payment WITHOUT Learnbit Reference note unlocks chosen student & blocks cross-account reuse
  const orphanPayment = {
    id: 'pay_OrphanNoteFree1',
    amount: 9900,
    currency: 'INR',
    status: 'captured',
    captured: true,
    notes: {},
  };
  await b.linkPaymentToUser('operator', {
    payment: orphanPayment,
    uid: 'student_a',
    reason: 'Verified email and UTR on Razorpay dashboard',
    version: 5,
  });
  assert.equal(offer(await b.read(), 'student_a').access, 'paid');
  await assert.rejects(
    b.linkPaymentToUser('operator', {
      payment: orphanPayment,
      uid: 'student_b',
      reason: 'Trying duplicate assignment',
      version: 6,
    }),
    /already linked/,
  );

  // 5. Manual refund locks paid access cleanly once refunded >= amount
  await b.configure('operator', {
    version: 6,
    action: 'manualRefund',
    paymentId: 'pay_OrphanNoteFree1',
    amount: 9900,
    reason: 'Refunded via bank transfer',
  });
  assert.equal(offer(await b.read(), 'student_a').access, 'checkout');

  // 6. Offline payment unlocks and rejects duplicate reference
  await b.configure('operator', {
    version: 7,
    action: 'linkOfflinePayment',
    uid: 'student_b',
    paymentRef: 'UPI99887766',
    amount: 9900,
    reason: 'Direct UPI confirmed on bank statement',
  });
  assert.equal(offer(await b.read(), 'student_b').access, 'paid');
  await assert.rejects(
    b.configure('operator', {
      version: 8,
      action: 'linkOfflinePayment',
      uid: 'student_c',
      paymentRef: 'UPI99887766',
      amount: 9900,
      reason: 'Duplicate ref should fail',
    }),
    /already recorded/,
  );

  // 7. Release hold clears stuck seat reservation
  await b.configure('operator', { ...settings, mode: 'launch', version: 8, limit: 1 });
  const now = Date.now();
  await b.reserve('seat_holder', now, now + 60000);
  assert.equal(offer(await b.read(), 'other_student').access, 'waiting');
  await b.configure('operator', {
    version: 9,
    action: 'releaseHold',
    uid: 'seat_holder',
    reason: 'Clearing stuck launch reservation',
  });
  assert.equal(offer(await b.read(), 'other_student').access, 'free');
});

test('Coupons add, apply at checkout, and remove cleanly', async () => {
  const { b } = fixture();
  await b.configure('operator', { ...settings, mode: 'paid' });

  await b.configure('operator', {
    version: 1,
    action: 'coupon',
    code: 'SAVE30',
    discount: 3000,
    reason: 'Created promo coupon SAVE30',
  });
  assert.equal((await b.read()).coupons.length, 1);
  const quoted = await b.quote('learner_x', 'save30', 6900);
  assert.equal(quoted.amount, 6900);

  await b.configure('operator', {
    version: 2,
    action: 'deleteCoupon',
    code: 'SAVE30',
    reason: 'Removed promo coupon SAVE30',
  });
  assert.equal((await b.read()).coupons.length, 0);
  await assert.rejects(b.quote('learner_x', 'SAVE30', 6900), /not available/);
});

test('Auto reconciliation unlocks learner via email or description reference without admin', async () => {
  const prevKey = process.env.LEARNBIT_RAZORPAY_KEY_ID;
  const prevSec = process.env.LEARNBIT_RAZORPAY_KEY_SECRET;
  process.env.LEARNBIT_RAZORPAY_KEY_ID = 'rzp_test_dummy';
  process.env.LEARNBIT_RAZORPAY_KEY_SECRET = 'rzp_test_secret_dummy';
  try {
    const { b } = fixture();
    await b.configure('operator', { ...settings, mode: 'paid' });
    const q = await b.quote('auto_user', '', 9900);
    assert.equal(offer(await b.read(), 'auto_user').access, 'checkout');

    const unlocked = await b.reconcileUserPayments(
      'auto_user',
      'auto_user@example.com',
      async () => [
        {
          id: 'pay_AutoUnlock123',
          amount: 9900,
          currency: 'INR',
          email: 'AUTO_USER@example.com',
          description: `Certification ${q.ref}`,
          status: 'authorized',
          captured: false,
        },
      ],
      async (p) => ({ ...p, status: 'captured', captured: true }),
    );
    assert.equal(unlocked, true);
    assert.equal(offer(await b.read(), 'auto_user').access, 'paid');
  } finally {
    if (prevKey === undefined) delete process.env.LEARNBIT_RAZORPAY_KEY_ID;
    else process.env.LEARNBIT_RAZORPAY_KEY_ID = prevKey;
    if (prevSec === undefined) delete process.env.LEARNBIT_RAZORPAY_KEY_SECRET;
    else process.env.LEARNBIT_RAZORPAY_KEY_SECRET = prevSec;
  }
});

test('Verified-email learner recovers historical Razorpay payment even without a prior local quote', async () => {
  const prevKey = process.env.LEARNBIT_RAZORPAY_KEY_ID;
  const prevSec = process.env.LEARNBIT_RAZORPAY_KEY_SECRET;
  process.env.LEARNBIT_RAZORPAY_KEY_ID = 'rzp_test_dummy';
  process.env.LEARNBIT_RAZORPAY_KEY_SECRET = 'rzp_test_secret_dummy';
  try {
    const { b } = fixture();
    await b.configure('operator', { ...settings, mode: 'paid' });

    const samplePayments = [
      {
        id: 'pay_OldSiteOtherPage',
        payment_page_id: 'pl_OtherSite',
        amount: 9900,
        currency: 'INR',
        email: 'returning@example.com',
        status: 'captured',
        captured: true,
      },
      {
        id: 'pay_OldSiteValid',
        payment_page_id: 'pl_DemoTest',
        amount: 9900,
        currency: 'INR',
        email: 'returning@example.com',
        status: 'captured',
        captured: true,
        created_at: Math.floor(Date.now() / 1000) - 86400,
      },
    ];

    // Without allowVerifiedEmailRecovery, no quote means no automatic match
    const withoutFlag = await b.reconcileUserPayments(
      'old_uid',
      'returning@example.com',
      async () => samplePayments,
    );
    assert.equal(withoutFlag, false);

    // With verified email flag, payment on this page is recovered safely
    const recovered = await b.reconcileUserPayments(
      'old_uid',
      'returning@example.com',
      async () => samplePayments,
      undefined,
      { allowVerifiedEmailRecovery: true },
    );
    assert.equal(recovered, true);
    assert.equal(offer(await b.read(), 'old_uid').access, 'paid');

    // A second account cannot claim the same receipt ID
    const claimedAgain = await b.recoverVerifiedPayment(samplePayments[1], 'second_uid', 'returning@example.com');
    assert.equal(claimedAgain, false);
    assert.equal(offer(await b.read(), 'second_uid').access, 'checkout');
  } finally {
    if (prevKey === undefined) delete process.env.LEARNBIT_RAZORPAY_KEY_ID;
    else process.env.LEARNBIT_RAZORPAY_KEY_ID = prevKey;
    if (prevSec === undefined) delete process.env.LEARNBIT_RAZORPAY_KEY_SECRET;
    else process.env.LEARNBIT_RAZORPAY_KEY_SECRET = prevSec;
  }
});

test('Admin bulk Razorpay sync auto-links known user emails and reports unmatched historical receipts', async () => {
  const { b } = fixture();
  await b.configure('operator', { ...settings, mode: 'paid' });
  const emailToUid = new Map<string, string>([['known@example.com', 'uid_known']]);

  const res = await b.syncFromGatewayHistory('operator', emailToUid, async () => [
    {
      id: 'pay_KnownOld01',
      payment_page_id: 'pl_DemoTest',
      amount: 9900,
      currency: 'INR',
      email: 'known@example.com',
      status: 'captured',
      captured: true,
    },
    {
      id: 'pay_NotLoggedIn02',
      payment_page_id: 'pl_DemoTest',
      amount: 9900,
      currency: 'INR',
      email: 'offline_user@example.com',
      status: 'captured',
      captured: true,
    },
  ]);

  assert.equal(res.linkedCount, 1);
  assert.deepEqual(res.linkedUids, ['uid_known']);
  assert.equal(res.unmatchedPayments.length, 1);
  assert.equal(res.unmatchedPayments[0].id, 'pay_NotLoggedIn02');
  assert.equal(offer(await b.read(), 'uid_known').access, 'paid');
});

