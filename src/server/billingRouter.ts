import express, { type Request, type Response } from 'express';
import type { CertificationStore } from './certStore';
import type { AdminStore } from './admin/adminStore';
import { verifyRequestPrincipal } from './authVerify';
import {
  Billing,
  BillingError,
  configured,
  fetchPayment,
  offer,
  publicHistory,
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
          !['payment.captured', 'payment.failed', 'payment.refunded', 'refund.processed'].includes(
            event,
          )
        )
          return res.sendStatus(204);
        const payment = payload?.payment?.entity;
        if (event === 'refund.processed' && payload?.refund?.entity) {
          const owner = await billing.refund(payload.refund.entity);
          if (owner) await staff.signalStaff('billing');
          if (!payment) return res.sendStatus(204);
        }
        if (!payment?.id) return res.sendStatus(400);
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
      let l = await billing.read();
      if (l.mode === 'launch' && (await billing.reap(l))) l = await billing.read();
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
      if (!store.checkRouteRateLimit('lookup', uid, 4))
        throw new BillingError('Please wait a minute.', 429);
      if (!(await billing.read()).quotes.some((q) => q.uid === uid))
        throw new BillingError('No payment reference found.');
      const p = await fetchPayment(String(req.body?.id ?? ''));
      if (!(await billing.record(p, uid)))
        throw new BillingError(
          'Payment not confirmed for this account. Check your receipt or contact support.',
          409,
        );
      await staff.signalStaff('billing');
      res.json({ ok: true });
    } catch (e) {
      reject(res, e);
    }
  });
  app.use(base, api);
}

export async function manageBilling(
  req: Request,
  res: Response,
  store: CertificationStore,
  actor: string,
) {
  try {
    const billing = new Billing(store);
    if (req.method === 'POST') {
      if (req.body?.action === 'verify') {
        const payment = await fetchPayment(String(req.body?.id ?? ''));
        if (!(await billing.record(payment)))
          throw new BillingError('No matching Learnbit reference on this receipt.', 409);
      } else await billing.configure(actor, req.body || {});
    }
    let l = await billing.read();
    if (await billing.reap(l)) l = await billing.read();
    res.json({ ...l, connection: configured(), summary: offer(l, '') });
  } catch (e) {
    reject(res, e);
  }
}
