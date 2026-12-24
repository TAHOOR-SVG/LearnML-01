import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { CertificationStore } from './certStore';
import { StorageUnavailableError } from './blobAdapter';
import { ML_FOUNDATIONS_COURSE_ID } from './exam/programs';
import { signalChange } from './admin/cloudDirectory';

export class BillingError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export type Mode = 'open' | 'launch' | 'paid';
type Quote = { ref: string; uid: string; amount: number; at: number; code: string; page: string };
type Receipt = {
  ref: string;
  id: string;
  amount: number;
  at: number;
  status: 'captured' | 'failed' | 'review';
  refunded: number;
  refunds?: { id: string; amount: number }[];
};
type Hold = { uid: string; at: number; until: number; passed?: boolean; certificate?: string };
export type Ledger = {
  version: number;
  mode: Mode;
  price: number;
  limit: number;
  page: string;
  coupons: { code: string; discount: number }[];
  grants: string[];
  holds: Hold[];
  quotes: Quote[];
  receipts: Receipt[];
  audit: { at: number; actor: string; action: string; reason: string }[];
};
const initial = (): Ledger => ({
  version: 0,
  mode: 'open',
  price: 9900,
  limit: 25,
  page: '',
  coupons: [],
  grants: [],
  holds: [],
  quotes: [],
  receipts: [],
  audit: [],
});
const key = 'billing/learnbit-v1';
const validPage = /^https:\/\/pages\.razorpay\.com\/pl_[a-zA-Z0-9]+\/view$/;
const validRef = /^lb[a-f0-9]{32}$/;
const validId = /^pay_[A-Za-z0-9]{5,50}$/;
const secret = () => process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET || '';
export const configured = () => ({
  webhook: secret().length >= 16,
  lookup: !!(process.env.LEARNBIT_RAZORPAY_KEY_ID && process.env.LEARNBIT_RAZORPAY_KEY_SECRET),
});
export function validWebhook(raw: Buffer, header: string, token = secret()) {
  if (token.length < 16 || !Buffer.isBuffer(raw) || !/^[a-f0-9]{64}$/i.test(header)) return false;
  return timingSafeEqual(createHmac('sha256', token).update(raw).digest(), Buffer.from(header, 'hex'));
}
function paid(l: Ledger, uid: string) {
  const refs = new Set(l.quotes.filter((q) => q.uid === uid).map((q) => q.ref));
  return l.receipts.some((r) => refs.has(r.ref) && r.status === 'captured' && r.refunded < r.amount);
}
export function offer(l: Ledger, uid: string) {
  const issued = l.holds.filter((h) => h.certificate).length,
    held = l.holds.length - issued;
  const available = Math.max(0, l.limit - issued - held);
  const access = paid(l, uid)
    ? 'paid'
    : l.grants.includes(uid)
      ? 'grant'
      : l.holds.some((h) => h.uid === uid)
        ? 'reserved'
        : l.mode === 'open'
          ? 'open'
          : l.mode === 'launch' && available
            ? 'free'
            : l.mode === 'launch' && issued < l.limit
              ? 'waiting'
              : 'checkout';
  return {
    access,
    issued,
    held,
    available,
    limit: l.limit,
    price: l.price,
    mode: l.mode,
    ready: configured().webhook && validPage.test(l.page),
  };
}
export function publicHistory(l: Ledger, uid: string) {
  return l.quotes
    .filter((q) => q.uid === uid)
    .map(({ ref, amount, at, code }) => ({
      ref,
      amount,
      at,
      code,
      payments: l.receipts.filter((r) => r.ref === ref),
    }))
    .reverse();
}
function money(value: unknown) {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 100 ||
    value > 10000000 ||
    value % 100 !== 0
  )
    throw new BillingError('Enter a whole rupee amount between ₹1 and ₹1,00,000.');
  return value;
}
export class Billing {
  constructor(readonly store: CertificationStore) {}
  async read() {
    return (await this.store.getBackend().getJSON<Ledger>(key)) ?? initial();
  }
  // The offer, holds and receipts share one strong conditional commit. No cross-key counter.
  private async change<T>(fn: (l: Ledger) => T) {
    const db = this.store.getBackend();
    for (let i = 0; i < 18; i++) {
      const old = await db.getWithETag<Ledger>(key);
      const l = old ? structuredClone(old.data) : initial();
      if (old && !old.etag) throw new StorageUnavailableError();
      const before = JSON.stringify(l);
      const result = fn(l);
      if (JSON.stringify(l) === before) return result;
      const write = await db.setJSON(key, l, old ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
      if (write.modified) return result;
      await new Promise((r) => setTimeout(r, Math.random() * 12 + 4 * i));
    }
    throw new StorageUnavailableError();
  }
  async configure(actor: string, b: Record<string, unknown>) {
    const reason = String(b.reason ?? '').trim();
    if (reason.length < 5 || reason.length > 200)
      throw new BillingError('Enter a reason (5–200 characters).');
    await this.change((l) => {
      if (l.version !== b.version)
        throw new BillingError('Settings changed. Refresh and try again.', 409);
      let action = String(b.action);
      switch (action) {
        case 'settings': {
          if (!['open', 'launch', 'paid'].includes(String(b.mode)) || typeof b.mode !== 'string')
            throw new BillingError('Invalid mode.');
          const page = String(b.page ?? '')
            .trim()
            .replace(/\/$/, '');
          if (page && !validPage.test(page))
            throw new BillingError('Use the full https://pages.razorpay.com/pl_…/view URL.');
          if (b.mode === 'paid' && (!page || !configured().webhook))
            throw new BillingError('Connect the Payment Page and webhook before enabling paid access.');
          const limit = b.limit;
          if (
            typeof limit !== 'number' ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 500 ||
            limit < l.holds.length
          )
            throw new BillingError('Limit must cover issued and reserved places (1–500).');
          l.price = money(b.price);
          if (l.coupons.some((c) => c.discount >= l.price))
            throw new BillingError('Remove coupons worth the new fee or more first.');
          l.limit = limit;
          l.mode = b.mode as Mode;
          l.page = page;
          action = 'settings · ' + l.mode + ' · ₹' + l.price / 100 + ' · ' + limit;
          break;
        }
        case 'grant':
        case 'remove': {
          const uid = String(b.uid ?? '').trim();
          if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) throw new BillingError('Invalid learner UID.');
          l.grants = l.grants.filter((u) => u !== uid);
          if (action === 'grant') l.grants.push(uid);
          action += ' · ' + uid;
          break;
        }
        case 'coupon':
        case 'deleteCoupon': {
          const code = String(b.code ?? '')
            .trim()
            .toUpperCase();
          if (!/^[A-Z0-9_-]{3,20}$/.test(code))
            throw new BillingError('Use 3–20 letters, numbers, underscores or hyphens.');
          l.coupons = l.coupons.filter((c) => c.code !== code);
          if (action === 'coupon') {
            const discount = money(b.discount);
            if (discount >= l.price)
              throw new BillingError('Use complimentary access for a full discount.');
            l.coupons.push({ code, discount });
          }
          action += ' · ' + code;
          break;
        }
        default:
          throw new BillingError('Unknown setting.');
      }
      l.version++;
      l.audit.unshift({ actor, action, reason, at: Date.now() });
    });
    await signalChange([], 'billing', true).catch(() => {});
  }
  // Only fresh server-created attempts enter the launch pool. Existing attempts always resume.
  async reserve(uid: string, now: number, until: number) {
    const first = await this.read();
    if (first.mode === 'open') return;
    // Preserve a previously earned, unclaimed pass across the cutover.
    const { attempts } = await this.store.readLearningSnapshot(uid);
    if (attempts.some((a) => a.passed && !a.certificateId))
      throw new BillingError(
        'Claim your certificate from your passed result. No payment is required.',
        409,
      );
    if (first.mode === 'launch') await this.reap(first, now);
    const reserved = await this.change((l) => {
      const { access } = offer(l, uid);
      if (access === 'checkout')
        throw new BillingError('Complete checkout before starting the assessment.', 402);
      if (access === 'waiting')
        throw new BillingError(
          'All remaining free places are currently reserved. Please check again shortly.',
          409,
        );
      if (access === 'free') l.holds.push({ uid, at: now, until });
      if (access === 'reserved') {
        const h = l.holds.find((x) => x.uid === uid)!;
        if (h.passed || h.certificate)
          throw new BillingError(
            'Your place is reserved. Claim your certificate from your passed result.',
            409,
          );
        h.until = Math.max(h.until, until);
      }
      return access === 'free';
    });
    if (reserved) await signalChange([], 'billing', true).catch(() => {});
  }
  async settle(uid: string, started: string, passed: boolean, certificate?: string) {
    const at = Date.parse(started);
    const changed = await this.change((l) => {
      const h = l.holds.find((x) => x.uid === uid);
      if (!h || h.certificate || !Number.isFinite(at) || at < h.at - 5000 || at > h.until) return false;
      if (certificate) {
        h.certificate = certificate;
        h.passed = true;
      } else if (passed) h.passed = true;
      else if (!h.passed) l.holds = l.holds.filter((x) => x !== h);
      return true;
    });
    if (changed) await signalChange([], 'billing', true).catch(() => {});
  }
  async reap(l: Ledger, now = Date.now()) {
    const stale = l.holds
      .filter((h) => !h.certificate && h.until <= now && (!h.passed || now - h.until >= 60000))
      .sort((a, b) => Number(!!a.passed) - Number(!!b.passed))
      .slice(0, 5);
    await Promise.all(
      stale.map(async (h) => {
        if (await this.store.getActiveAttempt(h.uid, ML_FOUNDATIONS_COURSE_ID, now)) return;
        const { attempts } = await this.store.readLearningSnapshot(h.uid);
        const a = attempts.find((x) => Date.parse(x.startedAt) >= h.at - 5000);
        if (a?.status === 'in_progress') return;
        if (a?.passed) {
          if (h.passed && !a.certificateId) {
            await this.change((s) => {
              const current = s.holds.find((x) => x.uid === h.uid && x.at === h.at);
              if (current?.passed && !current.certificate) current.until = now + 30 * 60000;
            });
            return;
          }
          await this.settle(h.uid, a.startedAt, true, a.certificateId || undefined);
        } else if (!h.passed)
          await this.change((s) => {
            s.holds = s.holds.filter(
              (x) =>
                x.uid !== h.uid || x.at !== h.at || x.until !== h.until || x.passed || x.certificate,
            );
          });
      }),
    );
    return stale.length > 0;
  }
  async quote(uid: string, coupon: string, expected?: number) {
    const code = coupon.trim().toUpperCase();
    return this.change((l) => {
      const { access, ready } = offer(l, uid);
      if (access !== 'checkout' || !ready)
        throw new BillingError(
          'Access changed or checkout is not ready. Refresh before continuing.',
          409,
        );
      const discount = l.coupons.find((c) => c.code === code)?.discount;
      if (code && !discount) throw new BillingError('This coupon is not available.');
      const amount = l.price - (discount || 0);
      if (expected === undefined) return { amount, url: '', ref: '' };
      if (expected !== amount) throw new BillingError('The price changed. Review the new amount.', 409);
      let q = l.quotes.find(
        (x) =>
          x.uid === uid &&
          x.code === code &&
          x.amount === amount &&
          x.page === l.page &&
          !l.receipts.some((r) => r.ref === x.ref && r.status === 'captured'),
      );
      if (!q) {
        q = {
          uid,
          amount,
          code,
          ref: 'lb' + randomBytes(16).toString('hex'),
          at: Date.now(),
          page: l.page,
        };
        l.quotes.push(q);
      }
      const url = new URL(q.page);
      url.searchParams.set('learnbit_reference', q.ref);
      url.searchParams.set('amount', String(amount / 100));
      return { amount, ref: q.ref, url: url.toString() };
    });
  }
  async refund(r: {
    id: string;
    payment_id: string;
    amount: number;
    currency: string;
    status: string;
  }) {
    if (
      !r ||
      !/^rfnd_[a-zA-Z0-9]+$/.test(r.id) ||
      r.status !== 'processed' ||
      r.currency !== 'INR' ||
      !Number.isSafeInteger(r.amount) ||
      r.amount <= 0
    )
      return;
    const uid = await this.change((l) => {
      const payment = l.receipts.find((x) => x.id === r.payment_id);
      if (!payment) return;
      const list = (payment.refunds ??= []);
      if (!list.some((x) => x.id === r.id)) list.push({ id: r.id, amount: r.amount });
      payment.refunded = Math.min(
        payment.amount,
        Math.max(
          payment.refunded,
          list.reduce((n, x) => n + x.amount, 0),
        ),
      );
      return l.quotes.find((q) => q.ref === payment.ref)?.uid;
    });
    if (uid) await signalChange([uid], 'billing').catch(() => {});
    return uid;
  }
  async record(p: GatewayPayment, forUid?: string) {
    const ref = referenceOf(p);
    if (!validId.test(p.id) || !validRef.test(ref)) return;
    const uid = await this.change((l) => {
      const q = l.quotes.find((x) => x.ref === ref);
      if (!q || (forUid && q.uid !== forUid)) return;
      if (p.payment_page_id && !q.page.includes('/' + p.payment_page_id + '/view')) return;
      const old = l.receipts.find((x) => x.id === p.id);
      if (old && old.ref !== ref) return;
      if (!Number.isSafeInteger(p.amount) || p.amount < 0 || p.currency !== 'INR') return;
      const captured = (p.status === 'captured' && p.captured === true) || p.status === 'refunded';
      if (!captured && p.status !== 'failed') return;
      if (old && old.status !== 'failed' && !captured) return;
      const refunded =
        p.status === 'refunded'
          ? p.amount
          : Number.isSafeInteger(p.amount_refunded)
            ? p.amount_refunded!
            : 0;
      const status = !captured ? 'failed' : p.amount === q.amount ? 'captured' : 'review';
      const row: Receipt = {
        ref,
        id: p.id,
        amount: p.amount,
        status,
        at: old?.at || Date.now(),
        refunded: Math.min(p.amount, Math.max(old?.refunded || 0, refunded)),
      };
      if (old) Object.assign(old, row);
      else l.receipts.push(row);
      return q.uid;
    });
    if (uid) await signalChange([uid], 'billing').catch(() => {});
    return uid;
  }
}
type GatewayPayment = {
  payment_page_id?: string;
  id: string;
  amount: number;
  currency: string;
  notes?: Record<string, string>;
  status: string;
  captured: boolean;
  amount_refunded?: number;
};
function referenceOf(p: GatewayPayment) {
  const pair = Object.entries(p?.notes || {}).find(
    ([key]) => key.trim().toLowerCase().replace(/\s+/g, '_') === 'learnbit_reference',
  );
  return typeof pair?.[1] === 'string' ? pair[1].trim() : '';
}
export async function fetchPayment(id: string): Promise<GatewayPayment> {
  if (!validId.test(id)) throw new BillingError('Enter a Razorpay payment ID beginning with pay_.');
  if (!configured().lookup)
    throw new BillingError('Automatic lookup is not configured. Please contact support.', 503);
  const auth = Buffer.from(
    process.env.LEARNBIT_RAZORPAY_KEY_ID + ':' + process.env.LEARNBIT_RAZORPAY_KEY_SECRET,
  ).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/payments/' + id, {
    headers: { Authorization: 'Basic ' + auth },
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  });
  if (!response.ok)
    throw new BillingError('Payment could not be verified. Check your receipt or retry later.', 409);
  const entity = await response.json();
  if (entity.id !== id) throw new BillingError('Invalid receipt.');
  return entity;
}
