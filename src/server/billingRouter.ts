import express, { type Request, type Response } from 'express';
import type { CertificationStore } from './certStore';
import type { AdminStore } from './admin/adminStore';
import { verifyRequestPrincipal } from './authVerify';
import {
  Billing,
  BillingError,
  capturePayment,
  configured,
  fetchPayment,
  offer,
  publicHistory,
  summarizeUserBilling,
  validWebhook,
} from './billing';
import { ML_FOUNDATIONS_COURSE_ID } from './exam/programs';

function reject(res: Response, e: unknown) {
  if (e instanceof BillingError)
    return res.status(e.status).json({ error: e.message, code: 'billing_error' });
  return res.status(503).json({
    error: 'Payment status unavailable. Do not pay again. Please retry.',
    code: 'billing_unavailable',
  });
}

export function mountBilling(
  app: express.Express,
  store: CertificationStore,
  staff: AdminStore,
  verify = verifyRequestPrincipal,
) {
  const billing = new Billing(store);
  const base = ['/api/billing', '/.netlify/functions/tutor/billing'];
  app.post(
    base.map((s) => s + '/webhook'),
    express.raw({ type: 'application/json', limit: '100kb' }),
    async (req, res) => {
      res.set('Cache-Control', 'private, no-store');
      if (!configured().webhook) return res.sendStatus(503);
      if (!validWebhook(req.body, req.get('x-razorpay-signature') || '')) return res.sendStatus(401);
      try {
        const { event, payload } = JSON.parse(req.body.toString('utf8'));
        if (
          ![
            'payment.captured',
            'payment.authorized',
            'order.paid',
            'payment.failed',
            'payment.refunded',
            'refund.processed',
          ].includes(event)
        )
          return res.sendStatus(204);
        let payment = payload?.payment?.entity;
        if (event === 'refund.processed' && payload?.refund?.entity) {
          const owner = await billing.refund(payload.refund.entity);
          if (owner) await staff.signalStaff('billing');
          if (!payment) return res.sendStatus(204);
        }
        if (!payment?.id) return res.sendStatus(400);

        if (
          (event === 'payment.authorized' || payment.status === 'authorized') &&
          configured().lookup &&
          (await billing.matchesOpenQuoteAmount(payment))
        ) {
          payment = await capturePayment(payment).catch(() => payment);
        }

        const uid = await billing.record(payment);
        if (uid) await staff.signalStaff('billing');
        return res.sendStatus(204);
      } catch (e) {
        return reject(res, e);
      }
    },
  );
  const api = express.Router();
  api.use(express.json({ limit: '4kb' }));
  api.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store, private');
    try {
      const p = await verify(req);
      if (!p.isAuthenticated || !p.uid)
        return res.status(401).json({ error: 'Sign in to view payments.' });
      res.locals.account = p;
      next();
    } catch (e) {
      return reject(res, e);
    }
  });
  api.get('/status', async (req, res) => {
    try {
      const uid = res.locals.account.uid;
      const email = res.locals.account.email || '';
      const emailVerified = Boolean(res.locals.account.emailVerified);
      let l = await billing.read();
      if (l.mode === 'launch' && (await billing.reap(l))) l = await billing.read();

      // Active reconciliation on redirect, manual refresh, recent unpaid quote, or first check after site migration.
      const hasRecentQuote = l.quotes.some((q) => q.uid === uid && q.at > Date.now() - 30 * 60_000);
      const needsHistoricalRecoveryCheck =
        emailVerified && Boolean(email) && l.mode === 'paid' && !l.quotes.some((q) => q.uid === uid);
      if (
        (req.query.sync === '1' || hasRecentQuote || needsHistoricalRecoveryCheck) &&
        configured().lookup &&
        offer(l, uid).access === 'checkout' &&
        store.checkRouteRateLimit('billing_sync', uid, 20)
      ) {
        const unlocked = await billing.reconcileUserPayments(uid, email, undefined, undefined, {
          allowVerifiedEmailRecovery: emailVerified,
        });
        if (unlocked) {
          l = await billing.read();
          await staff.signalStaff('billing');
        }
      }

      res.json({ ...offer(l, uid), history: publicHistory(l, uid), lookup: configured().lookup });
    } catch (e) {
      reject(res, e);
    }
  });
  api.post('/checkout', async (req, res) => {
    try {
      const { uid, emailVerified } = res.locals.account;
      if (!store.checkRouteRateLimit('billing', uid, 12))
        throw new BillingError('Please wait a minute before trying again.', 429);
      const settings = await staff.getPlatformSettings();
      if (settings.maintenanceMode || !settings.allowExaminations || !settings.allowCertIssuance)
        throw new BillingError('Checkouts are paused during maintenance.', 503);
      for (const scope of ['exam_restriction', 'certificate_restriction'] as const) {
        if ((await staff.isUserFeatureRestricted(uid, scope)).restricted)
          throw new BillingError('Account restricted. Contact support before paying.', 403);
      }
      const eligible = await store.checkEligibility(uid, emailVerified, ML_FOUNDATIONS_COURSE_ID);
      if (!eligible.eligible || eligible.reasonCode !== 'eligible')
        throw new BillingError(eligible.statusMessage, 409);
      const { attempts } = await store.readLearningSnapshot(uid);
      if (attempts.some((a) => a.passed) || (await store.listUserCertificates(uid)).length)
        throw new BillingError('Check your certificates or passed results before paying.', 409);
      const quote = await billing.quote(uid, String(req.body?.code || ''), req.body?.expected);
      res.json(quote);
    } catch (e) {
      reject(res, e);
    }
  });
  api.post('/verify', async (req, res) => {
    try {
      const uid = res.locals.account.uid;
      const email = res.locals.account.email || '';
      const emailVerified = Boolean(res.locals.account.emailVerified);
      if (!store.checkRouteRateLimit('lookup', uid, 15))
        throw new BillingError('Please wait a minute before verifying again.', 429);
      const hasLocalQuote = (await billing.read()).quotes.some((q) => q.uid === uid);
      if (!hasLocalQuote && (!emailVerified || !email))
        throw new BillingError('No payment reference found for this account.');

      let p = await fetchPayment(String(req.body?.id ?? '').trim());
      if (
        p.status === 'authorized' &&
        (await billing.matchesOpenQuoteAmount(p, uid, email))
      ) {
        p = await capturePayment(p).catch(() => p);
      }
      if (p.status === 'authorized') {
        return res.status(202).json({
          ok: false,
          pendingCapture: true,
          message:
            'Your payment is authorized and waiting for bank capture confirmation. Please do not pay again — recheck in a minute.',
        });
      }
      let matchedUid = hasLocalQuote ? await billing.record(p, uid, email) : undefined;
      if (!matchedUid && emailVerified && email) {
        const recovered = await billing.recoverVerifiedPayment(p, uid, email);
        if (recovered) matchedUid = uid;
      }
      if (!matchedUid)
        throw new BillingError(
          'Payment not confirmed for this account. Verify the receipt matches your email/reference or contact support.',
          409,
        );
      await staff.signalStaff('billing');
      const updated = await billing.read();
      res.json({
        ok: true,
        ...offer(updated, uid),
        history: publicHistory(updated, uid),
      });
    } catch (e) {
      reject(res, e);
    }
  });
  app.use(base, api);
}

async function notifyBillingAction(
  staff: AdminStore | undefined,
  actorUid: string,
  actorEmail: string | undefined,
  action: string,
  targetUid: string | undefined,
  reason: string,
  studentNotice?: { type: 'INFO' | 'IMPORTANT' | 'UPDATE'; title: string; message: string; linkUrl?: string; linkText?: string },
) {
  if (!staff) return;
  await staff
    .logAuditEvent({
      timestamp: new Date().toISOString(),
      actorUid,
      actorEmail: actorEmail || '',
      actorRole: 'SUPER_ADMIN',
      action: 'BILLING_ACCESS_UPDATED',
      targetType: targetUid ? 'user' : 'system',
      targetId: targetUid || 'billing',
      outcome: 'SUCCESS',
      metadata: { billingAction: action, reason: reason.slice(0, 200) },
    })
    .catch(() => {});
  if (targetUid && studentNotice) {
    await staff
      .notifyStudentEvent({
        uid: targetUid,
        type: studentNotice.type,
        category: 'examination',
        title: studentNotice.title,
        message: studentNotice.message,
        linkUrl: studentNotice.linkUrl || '/certificates',
        linkText: studentNotice.linkText || 'Open Certification',
        dedupeKey: `billing:${action}:${targetUid}:${Date.now()}`,
      })
      .catch(() => {});
  }
}

export async function manageBillingUser(
  _req: Request,
  res: Response,
  store: CertificationStore,
  uid: string,
) {
  try {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
      throw new BillingError('Invalid learner UID.');
    }
    const billing = new Billing(store);
    let l = await billing.read();
    if (l.mode === 'launch' && (await billing.reap(l))) l = await billing.read();
    const eligibility = await store.checkEligibility(uid, true, ML_FOUNDATIONS_COURSE_ID).catch(() => null);
    res.json({
      ...summarizeUserBilling(l, uid),
      connection: configured(),
      eligibility: eligibility
        ? {
            eligible: eligibility.eligible,
            reasonCode: eligibility.reasonCode,
            statusMessage: eligibility.statusMessage,
            cooldownUntil: eligibility.cooldownEndsAt || null,
          }
        : null,
    });
  } catch (e) {
    reject(res, e);
  }
}

export async function manageBilling(
  req: Request,
  res: Response,
  store: CertificationStore,
  actor: string,
  staff?: AdminStore,
  actorEmail?: string,
) {
  try {
    const billing = new Billing(store);
    let inspectedPayment: Record<string, unknown> | undefined;
    let gatewaySyncResult: Awaited<ReturnType<Billing['syncFromGatewayHistory']>> | undefined;

    if (req.method === 'POST') {
      const action = String(req.body?.action || '');
      const reason = String(req.body?.reason ?? '').trim();
      const targetUid = typeof req.body?.uid === 'string' ? req.body.uid.trim() : '';

      if (action === 'syncRazorpay') {
        if (!configured().lookup) {
          throw new BillingError(
            'Razorpay API credentials (Key ID & Secret) are required to sync payment history.',
            503,
          );
        }
        const emailCounts = new Map<string, number>();
        const rawEmailToUid = new Map<string, string>();
        if (staff) {
          const directory = await staff
            .getUsers({ page: 1, limit: 500, includeAuth: false })
            .catch(() => ({ users: [] as Array<{ uid: string; email?: string }> }));
          for (const u of directory.users || []) {
            const em = (u?.email || '').trim().toLowerCase();
            if (!u?.uid || !em) continue;
            emailCounts.set(em, (emailCounts.get(em) || 0) + 1);
            rawEmailToUid.set(em, u.uid);
          }
        }
        const uniqueEmailToUid = new Map<string, string>();
        for (const [em, uidVal] of rawEmailToUid.entries()) {
          if (emailCounts.get(em) === 1) uniqueEmailToUid.set(em, uidVal);
        }
        gatewaySyncResult = await billing.syncFromGatewayHistory(actor, uniqueEmailToUid);
        if (gatewaySyncResult.linkedCount > 0) {
          await notifyBillingAction(
            staff,
            actor,
            actorEmail,
            `syncRazorpay:${gatewaySyncResult.linkedCount}`,
            undefined,
            `Synced ${gatewaySyncResult.linkedCount} captured payments from Razorpay`,
          );
        }
      } else if (action === 'inspectPayment') {
        const paymentId = String(req.body?.id ?? '').trim();
        const payment = await fetchPayment(paymentId);
        const ledger = await billing.read();
        const existingReceipt = ledger.receipts.find((r) => r.id === payment.id);
        const existingOwnerUid = existingReceipt
          ? ledger.quotes.find((q) => q.ref === existingReceipt.ref)?.uid || null
          : null;
        inspectedPayment = {
          id: payment.id,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
          captured: Boolean(payment.captured),
          refunded: payment.amount_refunded || 0,
          email: payment.email || '',
          notes: payment.notes || {},
          alreadyLinkedUid: existingOwnerUid,
          alreadyRecordedStatus: existingReceipt?.status || null,
        };
      } else if (action === 'verify') {
        let payment = await fetchPayment(String(req.body?.id ?? '').trim());
        if (payment.status === 'authorized' && (await billing.matchesOpenQuoteAmount(payment))) {
          payment = await capturePayment(payment).catch(() => payment);
        }
        const matchedUid = await billing.record(payment);
        if (!matchedUid) {
          throw new BillingError(
            'No matching Learnbit reference on this receipt. Use "Inspect & Link to Learner" to attach it directly.',
            409,
          );
        }
        await notifyBillingAction(staff, actor, actorEmail, `verify:${payment.id}`, matchedUid, 'Verified via Razorpay API', {
          type: 'UPDATE',
          title: 'Payment confirmed',
          message: 'Your payment has been verified and your final assessment access is unlocked.',
        });
      } else if (action === 'linkPayment') {
        const paymentId = String(req.body?.id ?? '').trim();
        let payment = await fetchPayment(paymentId);
        if (payment.status === 'authorized') {
          payment = await capturePayment(payment).catch(() => payment);
        }
        await billing.linkPaymentToUser(actor, {
          payment,
          uid: targetUid,
          reason,
          version: typeof req.body?.version === 'number' ? req.body.version : undefined,
        });
        await notifyBillingAction(staff, actor, actorEmail, `linkPayment:${payment.id}`, targetUid, reason, {
          type: 'UPDATE',
          title: 'Exam access unlocked',
          message: `Your payment (${payment.id}) was verified by Learnbit Admin and your final assessment is now unlocked.`,
        });
      } else {
        await billing.configure(actor, req.body || {});
        if (action === 'grant') {
          await notifyBillingAction(staff, actor, actorEmail, 'grant', targetUid, reason, {
            type: 'UPDATE',
            title: 'Final exam access granted',
            message: 'An administrator has unlocked your final certification assessment access. You can start whenever you are ready.',
          });
        } else if (action === 'remove') {
          await notifyBillingAction(staff, actor, actorEmail, 'remove', targetUid, reason, {
            type: 'INFO',
            title: 'Exam access grant updated',
            message: 'Your complimentary or manual final exam access grant has been removed. Contact support if you need help.',
            linkUrl: '/support',
            linkText: 'Contact Support',
          });
        } else if (action === 'suspendAccess') {
          await notifyBillingAction(staff, actor, actorEmail, 'suspendAccess', targetUid, reason, {
            type: 'IMPORTANT',
            title: 'Exam access paused for review',
            message: 'Your final exam access has been temporarily paused. Do not pay again — contact support if you have questions.',
            linkUrl: '/support',
            linkText: 'Contact Support',
          });
        } else if (action === 'restoreAccess') {
          await notifyBillingAction(staff, actor, actorEmail, 'restoreAccess', targetUid, reason, {
            type: 'UPDATE',
            title: 'Exam access restored',
            message: 'Your final certification assessment access has been restored. You can continue now.',
          });
        } else if (action === 'releaseHold') {
          await notifyBillingAction(staff, actor, actorEmail, 'releaseHold', targetUid, reason);
        } else if (action === 'linkOfflinePayment') {
          await notifyBillingAction(staff, actor, actorEmail, 'linkOfflinePayment', targetUid, reason, {
            type: 'UPDATE',
            title: 'Payment recorded & exam unlocked',
            message: 'Your payment has been verified manually by Learnbit Admin and your final assessment access is unlocked.',
          });
        } else if (action === 'manualRefund') {
          const lAfter = await billing.read();
          const receipt = lAfter.receipts.find((r) => r.id === String(req.body?.paymentId || '').trim());
          const ownerUid = receipt ? lAfter.quotes.find((q) => q.ref === receipt.ref)?.uid : undefined;
          await notifyBillingAction(staff, actor, actorEmail, 'manualRefund', ownerUid, reason, ownerUid
            ? {
                type: 'INFO',
                title: 'Payment refund recorded',
                message: 'A refund has been recorded on your certification payment. Contact support for any questions.',
                linkUrl: '/payments',
                linkText: 'View Payments',
              }
            : undefined);
        } else {
          await notifyBillingAction(staff, actor, actorEmail, action, undefined, reason);
        }
      }
    }

    let l = await billing.read();
    if (await billing.reap(l)) l = await billing.read();

    // Enrich learner UIDs with display name & email from the admin user directory for easy verification.
    const users: Record<string, { displayName: string; email: string }> = {};
    if (staff) {
      const directory = await staff
        .getUsers({ page: 1, limit: 100, includeAuth: false })
        .catch(() => ({ users: [] as Array<{ uid: string; displayName?: string; email?: string }> }));
      for (const u of directory.users || []) {
        if (u?.uid) {
          users[u.uid] = {
            displayName: u.displayName || 'Learnbit Student',
            email: u.email || '',
          };
        }
      }
    }

    res.json({
      ...l,
      users,
      connection: configured(),
      summary: offer(l, ''),
      ...(inspectedPayment ? { inspectedPayment } : {}),
      ...(gatewaySyncResult ? { gatewaySyncResult } : {}),
    });
  } catch (e) {
    reject(res, e);
  }
}
