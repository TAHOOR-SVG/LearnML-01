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
export type GrantSource = 'complimentary' | 'manual_payment' | 'razorpay_manual_link';
export type GrantMeta = {
  grantedAt: number;
  grantedBy: string;
  reason: string;
  source: GrantSource;
  paymentRef?: string;
  amount?: number;
};
export type SuspendedMeta = {
  at: number;
  by: string;
  reason: string;
};
type Receipt = {
  ref: string;
  id: string;
  amount: number;
  at: number;
  status: 'captured' | 'failed' | 'review';
  refunded: number;
  refunds?: { id: string; amount: number }[];
  source?: 'webhook' | 'razorpay_lookup' | 'razorpay_manual_link' | 'manual_offline';
  note?: string;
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
  grantMeta?: Record<string, GrantMeta>;
  suspendedAccess?: Record<string, SuspendedMeta>;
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
  grantMeta: {},
  suspendedAccess: {},
  holds: [],
  quotes: [],
  receipts: [],
  audit: [],
});
const key = 'billing/learnbit-v1';
const validPage =
  /^https:\/\/(?:pages\.razorpay\.com\/pl_[a-zA-Z0-9]+(?:\/view)?|rzp\.io\/[a-zA-Z0-9_-]+)$/;
const validRef = /^lb[a-f0-9]{32}$/;
const validId = /^pay_[A-Za-z0-9]{5,50}$/;
const validUid = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_AUDIT_ENTRIES = 200;

const webhookSecret = () =>
  (process.env.LEARNBIT_RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
const razorpayKeyId = () =>
  (process.env.LEARNBIT_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || '').trim();
const razorpayKeySecret = () =>
  (process.env.LEARNBIT_RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || '').trim();

export function extractPageId(url: string): string | null {
  const m = /pages\.razorpay\.com\/(pl_[a-zA-Z0-9]+)(?:\/view)?\/?$/i.exec((url || '').trim());
  return m ? m[1] : null;
}

export const configured = () => ({
  webhook: webhookSecret().length >= 16,
  lookup: Boolean(razorpayKeyId() && razorpayKeySecret()),
});

export function validWebhook(raw: Buffer, header: string, token = webhookSecret()) {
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
  const suspendedMeta = uid ? l.suspendedAccess?.[uid] : undefined;
  const access = suspendedMeta
    ? 'suspended'
    : paid(l, uid)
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
    ...(suspendedMeta ? { suspendedReason: suspendedMeta.reason } : {}),
  };
}

export function summarizeUserBilling(l: Ledger, uid: string) {
  const quotes = l.quotes.filter((q) => q.uid === uid);
  const refs = new Set(quotes.map((q) => q.ref));
  const receipts = l.receipts
    .filter((r) => refs.has(r.ref))
    .sort((a, b) => b.at - a.at);
  const hold = l.holds.find((h) => h.uid === uid) || null;
  const grantMeta = l.grantMeta?.[uid] || null;
  const suspendedMeta = l.suspendedAccess?.[uid] || null;
  const status = offer(l, uid);
  return {
    uid,
    version: l.version,
    mode: l.mode,
    price: l.price,
    access: status.access,
    hasPaidReceipt: paid(l, uid),
    hasGrant: l.grants.includes(uid),
    grantMeta,
    isSuspended: Boolean(suspendedMeta),
    suspendedMeta,
    hold,
    quotes: [...quotes].reverse(),
    receipts,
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

export type GatewayPayment = {
  payment_page_id?: string;
  id: string;
  amount: number;
  currency: string;
  email?: string;
  description?: string;
  notes?: Record<string, string>;
  status: string;
  captured?: boolean;
  amount_refunded?: number;
  created_at?: number;
};

function extractLbRef(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (validRef.test(trimmed)) return trimmed;
  const embedded = /\b(lb[a-f0-9]{32})\b/i.exec(trimmed);
  return embedded ? embedded[1].toLowerCase() : '';
}

function referenceOf(p: GatewayPayment) {
  const entries = Object.entries(p?.notes || {}).map(
    ([k, v]) => [k.trim().toLowerCase().replace(/[\s-]+/g, '_'), v] as const,
  );
  const preferredKeys = ['learnbit_reference', 'learnbit_ref', 'reference', 'order_ref'];
  for (const keyName of preferredKeys) {
    const pair = entries.find(([k]) => k === keyName);
    const ref = extractLbRef(pair?.[1]);
    if (ref) return ref;
  }
  for (const [, v] of entries) {
    const ref = extractLbRef(v);
    if (ref) return ref;
  }
  const fromDesc = extractLbRef(p?.description);
  if (fromDesc) return fromDesc;
  return '';
}

function pageMatches(quotePage: string, paymentPageId?: string): boolean {
  if (!paymentPageId) return true;
  const expectedId = extractPageId(quotePage);
  if (!expectedId) {
    // rzp.io short links don't expose pl_... ID in the URL; don't silently drop genuine receipts
    return quotePage.includes('rzp.io/');
  }
  return expectedId.toLowerCase() === paymentPageId.trim().toLowerCase();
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
            throw new BillingError(
              'Use a valid Razorpay Payment Page URL (https://pages.razorpay.com/pl_… or https://rzp.io/…).',
            );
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
          if (!validUid.test(uid)) throw new BillingError('Invalid learner UID.');
          l.grants = l.grants.filter((u) => u !== uid);
          l.grantMeta ??= {};
          if (action === 'grant') {
            l.grants.push(uid);
            const rawSource = String(b.source ?? 'complimentary');
            const source: GrantSource =
              rawSource === 'manual_payment' || rawSource === 'razorpay_manual_link'
                ? rawSource
                : 'complimentary';
            const paymentRef = typeof b.paymentRef === 'string' ? b.paymentRef.trim().slice(0, 80) : '';
            const amountNum =
              typeof b.amount === 'number' && Number.isSafeInteger(b.amount) && b.amount > 0 && b.amount <= 10000000
                ? b.amount
                : undefined;
            l.grantMeta[uid] = {
              grantedAt: Date.now(),
              grantedBy: actor,
              reason,
              source,
              ...(paymentRef ? { paymentRef } : {}),
              ...(amountNum ? { amount: amountNum } : {}),
            };
            // Granting access explicitly lifts any prior billing pause for this learner.
            if (l.suspendedAccess?.[uid]) delete l.suspendedAccess[uid];
            action = `grant (${source}) · ${uid}${paymentRef ? ' · ' + paymentRef : ''}`;
          } else {
            delete l.grantMeta[uid];
            action += ' · ' + uid;
          }
          break;
        }
        case 'suspendAccess': {
          const uid = String(b.uid ?? '').trim();
          if (!validUid.test(uid)) throw new BillingError('Invalid learner UID.');
          l.suspendedAccess ??= {};
          l.suspendedAccess[uid] = { at: Date.now(), by: actor, reason };
          action = 'suspendAccess · ' + uid;
          break;
        }
        case 'restoreAccess': {
          const uid = String(b.uid ?? '').trim();
          if (!validUid.test(uid)) throw new BillingError('Invalid learner UID.');
          if (l.suspendedAccess) delete l.suspendedAccess[uid];
          action = 'restoreAccess · ' + uid;
          break;
        }
        case 'releaseHold': {
          const uid = String(b.uid ?? '').trim();
          if (!validUid.test(uid)) throw new BillingError('Invalid learner UID.');
          const hold = l.holds.find((h) => h.uid === uid);
          if (!hold) throw new BillingError('No active seat reservation found for this learner.', 404);
          if (hold.certificate) throw new BillingError('Cannot release a hold that already issued a certificate.', 409);
          l.holds = l.holds.filter((h) => h.uid !== uid);
          action = 'releaseHold · ' + uid;
          break;
        }
        case 'manualRefund': {
          const paymentId = String(b.paymentId ?? '').trim();
          const receipt = l.receipts.find((r) => r.id === paymentId);
          if (!receipt) throw new BillingError('Receipt not found.', 404);
          const refundAmount =
            typeof b.amount === 'number' && Number.isSafeInteger(b.amount) && b.amount > 0
              ? Math.min(receipt.amount, b.amount)
              : receipt.amount;
          receipt.refunded = Math.min(receipt.amount, Math.max(receipt.refunded, refundAmount));
          receipt.refunds ??= [];
          receipt.refunds.push({ id: `manual_${Date.now()}`, amount: refundAmount });
          receipt.note = reason;
          action = `manualRefund · ${paymentId} · ₹${refundAmount / 100}`;
          break;
        }
        case 'linkOfflinePayment': {
          const uid = String(b.uid ?? '').trim();
          if (!validUid.test(uid)) throw new BillingError('Invalid learner UID.');
          const rawRefId = String(b.paymentRef ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
          if (rawRefId.length < 4 || rawRefId.length > 50) {
            throw new BillingError('Enter a valid payment / UTR / receipt reference (4–50 characters).');
          }
          const receiptId = rawRefId.startsWith('pay_') || rawRefId.startsWith('manual_')
            ? rawRefId
            : `manual_${rawRefId}`;
          const existing = l.receipts.find((r) => r.id === receiptId);
          if (existing) {
            throw new BillingError('This payment reference is already recorded in Learnbit.', 409);
          }
          const amount = money(b.amount);
          const ref = 'lb' + randomBytes(16).toString('hex');
          l.quotes.push({
            ref,
            uid,
            amount,
            at: Date.now(),
            code: 'MANUAL',
            page: l.page || 'manual',
          });
          l.receipts.push({
            ref,
            id: receiptId,
            amount,
            at: Date.now(),
            status: 'captured',
            refunded: 0,
            source: 'manual_offline',
            note: reason,
          });
          if (l.suspendedAccess?.[uid]) delete l.suspendedAccess[uid];
          action = `linkOfflinePayment · ${uid} · ${receiptId} · ₹${amount / 100}`;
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
      if (l.audit.length > MAX_AUDIT_ENTRIES) {
        l.audit = l.audit.slice(0, MAX_AUDIT_ENTRIES);
      }
    });
    await signalChange([], 'billing', true).catch(() => {});
  }
  async linkPaymentToUser(
    actor: string,
    params: { payment: GatewayPayment; uid: string; reason: string; version?: number },
  ) {
    const uid = params.uid.trim();
    const reason = params.reason.trim();
    const p = params.payment;
    if (!validUid.test(uid)) throw new BillingError('Invalid learner UID.');
    if (reason.length < 5 || reason.length > 200)
      throw new BillingError('Enter a reason (5–200 characters).');
    if (!validId.test(p?.id || ''))
      throw new BillingError('Enter a valid Razorpay payment ID beginning with pay_.');
    const captured = (p.status === 'captured' && p.captured === true) || p.status === 'refunded';
    if (!captured)
      throw new BillingError(`Payment is "${p.status}" and not yet captured. Verify capture in Razorpay first.`, 409);
    if (p.currency !== 'INR' || !Number.isSafeInteger(p.amount) || p.amount <= 0)
      throw new BillingError('Only captured INR payments can be linked.', 409);

    await this.change((l) => {
      if (typeof params.version === 'number' && l.version !== params.version)
        throw new BillingError('Settings changed. Refresh and try again.', 409);

      const existing = l.receipts.find((r) => r.id === p.id);
      if (existing) {
        const ownerQuote = l.quotes.find((q) => q.ref === existing.ref);
        if (ownerQuote && ownerQuote.uid !== uid) {
          throw new BillingError(
            `This Razorpay payment is already linked to another learner (${ownerQuote.uid}).`,
            409,
          );
        }
        existing.status = p.status === 'refunded' ? 'captured' : existing.status;
        existing.refunded = Math.min(
          p.amount,
          Math.max(
            existing.refunded,
            p.status === 'refunded' ? p.amount : Number.isSafeInteger(p.amount_refunded) ? p.amount_refunded! : 0,
          ),
        );
        existing.source = 'razorpay_manual_link';
        existing.note = reason;
      } else {
        const ref = referenceOf(p);
        let q = validRef.test(ref) ? l.quotes.find((x) => x.ref === ref && x.uid === uid) : undefined;
        if (!q) {
          const newRef = 'lb' + randomBytes(16).toString('hex');
          q = {
            ref: newRef,
            uid,
            amount: p.amount,
            at: Date.now(),
            code: 'LINKED',
            page: l.page || 'razorpay_manual_link',
          };
          l.quotes.push(q);
        }
        const refunded =
          p.status === 'refunded'
            ? p.amount
            : Number.isSafeInteger(p.amount_refunded)
              ? p.amount_refunded!
              : 0;
        l.receipts.push({
          ref: q.ref,
          id: p.id,
          amount: p.amount,
          at: Date.now(),
          status: 'captured',
          refunded: Math.min(p.amount, refunded),
          source: 'razorpay_manual_link',
          note: reason,
        });
      }
      if (l.suspendedAccess?.[uid]) delete l.suspendedAccess[uid];
      l.version++;
      l.audit.unshift({
        actor,
        action: `linkPayment · ${uid} · ${p.id} · ₹${p.amount / 100}`,
        reason,
        at: Date.now(),
      });
      if (l.audit.length > MAX_AUDIT_ENTRIES) {
        l.audit = l.audit.slice(0, MAX_AUDIT_ENTRIES);
      }
    });
    await signalChange([uid], 'billing', true).catch(() => {});
  }
  // Only fresh server-created attempts enter the launch pool. Existing attempts always resume.
  async reserve(uid: string, now: number, until: number) {
    const first = await this.read();
    if (offer(first, uid).access === 'suspended')
      throw new BillingError(
        'Your exam access is currently paused. Do not pay again — please contact support.',
        403,
      );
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
      if (access === 'suspended')
        throw new BillingError(
          'Your exam access is currently paused. Do not pay again — please contact support.',
          403,
        );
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

  /**
   * Matches a Razorpay payment entity against a quote and records it atomically.
   *
   * Primary match: `notes.learnbit_reference` (or normalized variants).
   * Authenticated fallback (only when server supplies BOTH `forUid` AND `verifiedEmail`
   * from a verified Firebase session during API lookup/reconciliation): if notes were stripped
   * by a Payment Page redirect, match the learner's latest unpaid quote ONLY when
   * `p.email === verifiedEmail`, `p.amount === q.amount`, and `p.id` is not claimed elsewhere.
   */
  async record(p: GatewayPayment, forUid?: string, verifiedEmail?: string) {
    if (!validId.test(p?.id || '')) return;
    const ref = referenceOf(p);
    const normalizedEmail = (verifiedEmail || '').trim().toLowerCase();
    const paymentEmail = (p.email || '').trim().toLowerCase();

    const uid = await this.change((l) => {
      let q: Quote | undefined;
      if (validRef.test(ref)) {
        q = l.quotes.find((x) => x.ref === ref);
        if (!q || (forUid && q.uid !== forUid)) return;
      } else if (forUid && normalizedEmail && paymentEmail && paymentEmail === normalizedEmail) {
        const alreadyClaimed = l.receipts.find((x) => x.id === p.id);
        if (alreadyClaimed) {
          q = l.quotes.find((x) => x.ref === alreadyClaimed.ref && x.uid === forUid);
        } else {
          q = [...l.quotes]
            .reverse()
            .find(
              (x) =>
                x.uid === forUid &&
                x.amount === p.amount &&
                !l.receipts.some((r) => r.ref === x.ref && r.status === 'captured' && r.refunded < r.amount),
            );
        }
        if (!q) return;
      } else {
        return;
      }

      if (!pageMatches(q.page, p.payment_page_id)) return;
      const old = l.receipts.find((x) => x.id === p.id);
      if (old && old.ref !== q.ref) return;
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
        ref: q.ref,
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

  /**
   * Checks whether an `authorized` payment matches an open quote amount (so server can safely auto-capture).
   */
  async matchesOpenQuoteAmount(p: GatewayPayment, forUid?: string, verifiedEmail?: string): Promise<boolean> {
    if (p.status !== 'authorized' || p.currency !== 'INR' || !Number.isSafeInteger(p.amount)) {
      return false;
    }
    const l = await this.read();
    const ref = referenceOf(p);
    if (validRef.test(ref)) {
      const q = l.quotes.find((x) => x.ref === ref);
      return Boolean(q && (!forUid || q.uid === forUid) && q.amount === p.amount && pageMatches(q.page, p.payment_page_id));
    }
    const normEmail = (verifiedEmail || '').trim().toLowerCase();
    const payEmail = (p.email || '').trim().toLowerCase();
    if (forUid && normEmail && payEmail && normEmail === payEmail) {
      return l.quotes.some(
        (x) =>
          x.uid === forUid &&
          x.amount === p.amount &&
          pageMatches(x.page, p.payment_page_id) &&
          !l.receipts.some((r) => r.ref === x.ref && r.status === 'captured' && r.refunded < r.amount),
      );
    }
    return false;
  }

  /**
   * Recovers a captured INR payment from Razorpay for a verified-email learner who paid
   * before this site's ledger existed (e.g., migrating after site deletion).
   */
  async recoverVerifiedPayment(p: GatewayPayment, uid: string, verifiedEmail: string): Promise<boolean> {
    if (!validId.test(p?.id || '') || !validUid.test(uid)) return false;
    const normEmail = verifiedEmail.trim().toLowerCase();
    const payEmail = (p.email || '').trim().toLowerCase();
    if (!normEmail || !payEmail || normEmail !== payEmail) return false;
    if (p.currency !== 'INR' || !Number.isSafeInteger(p.amount) || p.amount < 100) return false;
    const captured = (p.status === 'captured' && p.captured === true) || p.status === 'refunded';
    if (!captured) return false;
    const refunded =
      p.status === 'refunded'
        ? p.amount
        : Number.isSafeInteger(p.amount_refunded)
          ? p.amount_refunded!
          : 0;
    if (refunded >= p.amount) return false;

    const recovered = await this.change((l) => {
      if (l.page && !pageMatches(l.page, p.payment_page_id)) return false;
      const existing = l.receipts.find((r) => r.id === p.id);
      if (existing) {
        const owner = l.quotes.find((q) => q.ref === existing.ref);
        return Boolean(owner && owner.uid === uid);
      }
      const refFromNote = referenceOf(p);
      let q = validRef.test(refFromNote) ? l.quotes.find((x) => x.ref === refFromNote) : undefined;
      if (q && q.uid !== uid) return false;
      if (!q) {
        const ref = validRef.test(refFromNote) ? refFromNote : 'lb' + randomBytes(16).toString('hex');
        const createdMs =
          typeof p.created_at === 'number' && Number.isFinite(p.created_at) && p.created_at > 0
            ? p.created_at * 1000
            : Date.now();
        q = {
          ref,
          uid,
          amount: p.amount,
          at: createdMs,
          code: 'RECOVERED',
          page: l.page || 'razorpay_recovery',
        };
        l.quotes.push(q);
      }
      l.receipts.push({
        ref: q.ref,
        id: p.id,
        amount: p.amount,
        at:
          typeof p.created_at === 'number' && Number.isFinite(p.created_at) && p.created_at > 0
            ? p.created_at * 1000
            : Date.now(),
        status: 'captured',
        refunded: Math.min(p.amount, Math.max(0, refunded)),
        source: 'razorpay_lookup',
        note: 'Recovered via verified email match from Razorpay',
      });
      return true;
    });
    if (recovered) await signalChange([uid], 'billing').catch(() => {});
    return Boolean(recovered);
  }

  /**
   * Bulk-reconciles recent Razorpay payments against known Learnbit users (Super Admin sync tool).
   * Never drops unmatched payments — returns them so Admin can manually link once the learner signs in.
   */
  async syncFromGatewayHistory(
    actor: string,
    emailToUid: Map<string, string>,
    listFn: () => Promise<GatewayPayment[]> = () => listRecentPayments(100),
  ): Promise<{
    scanned: number;
    linkedCount: number;
    linkedUids: string[];
    unmatchedPayments: Array<{
      id: string;
      amount: number;
      refunded: number;
      email: string;
      at: number;
      reference: string;
    }>;
  }> {
    const payments = await listFn().catch(() => [] as GatewayPayment[]);
    const linkedUids: string[] = [];
    const unmatchedPayments: Array<{
      id: string;
      amount: number;
      refunded: number;
      email: string;
      at: number;
      reference: string;
    }> = [];

    await this.change((l) => {
      for (const p of payments) {
        if (!p || !validId.test(p.id) || p.currency !== 'INR' || !Number.isSafeInteger(p.amount) || p.amount < 100) {
          continue;
        }
        const captured = (p.status === 'captured' && p.captured === true) || p.status === 'refunded';
        if (!captured) continue;
        if (l.page && !pageMatches(l.page, p.payment_page_id)) continue;

        const refunded =
          p.status === 'refunded'
            ? p.amount
            : Number.isSafeInteger(p.amount_refunded)
              ? p.amount_refunded!
              : 0;
        const already = l.receipts.find((r) => r.id === p.id);
        if (already) continue;

        const refFromNote = referenceOf(p);
        const existingQuote = validRef.test(refFromNote)
          ? l.quotes.find((q) => q.ref === refFromNote)
          : undefined;
        const payEmail = (p.email || '').trim().toLowerCase();
        const targetUid = existingQuote?.uid || (payEmail ? emailToUid.get(payEmail) : undefined);

        const atMs =
          typeof p.created_at === 'number' && Number.isFinite(p.created_at) && p.created_at > 0
            ? p.created_at * 1000
            : Date.now();

        if (targetUid && validUid.test(targetUid)) {
          let q = existingQuote;
          if (!q) {
            const ref = validRef.test(refFromNote) ? refFromNote : 'lb' + randomBytes(16).toString('hex');
            q = {
              ref,
              uid: targetUid,
              amount: p.amount,
              at: atMs,
              code: 'RECOVERED',
              page: l.page || 'razorpay_sync',
            };
            l.quotes.push(q);
          }
          l.receipts.push({
            ref: q.ref,
            id: p.id,
            amount: p.amount,
            at: atMs,
            status: 'captured',
            refunded: Math.min(p.amount, Math.max(0, refunded)),
            source: 'razorpay_lookup',
            note: 'Imported via Admin Razorpay History Sync',
          });
          linkedUids.push(targetUid);
        } else if (refunded < p.amount) {
          unmatchedPayments.push({
            id: p.id,
            amount: p.amount,
            refunded,
            email: p.email || '',
            at: atMs,
            reference: refFromNote,
          });
        }
      }
      if (linkedUids.length > 0) {
        l.version++;
        l.audit.unshift({
          actor,
          action: `syncRazorpay · linked ${linkedUids.length}`,
          reason: 'Bulk sync of captured Razorpay history',
          at: Date.now(),
        });
        if (l.audit.length > MAX_AUDIT_ENTRIES) {
          l.audit = l.audit.slice(0, MAX_AUDIT_ENTRIES);
        }
      }
    });

    if (linkedUids.length > 0) {
      await signalChange(linkedUids, 'billing', true).catch(() => {});
    }

    return {
      scanned: payments.length,
      linkedCount: linkedUids.length,
      linkedUids: Array.from(new Set(linkedUids)),
      unmatchedPayments,
    };
  }

  /**
   * Server-side reconciliation for a learner returning from Razorpay when webhook delivery
   * is delayed, missed, redirected without query parameters, or migrating from a deleted site.
   */
  async reconcileUserPayments(
    uid: string,
    verifiedEmail?: string,
    listFn: () => Promise<GatewayPayment[]> = listRecentPayments,
    captureFn: (p: GatewayPayment) => Promise<GatewayPayment> = capturePayment,
    options?: { allowVerifiedEmailRecovery?: boolean },
  ): Promise<boolean> {
    if (!configured().lookup) return false;
    const ledger = await this.read();
    if (offer(ledger, uid).access !== 'checkout') return false;
    const recentCutoff = Date.now() - 7 * 24 * 3600_000;
    const hasOpenQuote = ledger.quotes.some((q) => q.uid === uid && q.at >= recentCutoff);
    const canRecoverByVerifiedEmail = Boolean(
      options?.allowVerifiedEmailRecovery && verifiedEmail && verifiedEmail.trim().length > 3,
    );
    if (!hasOpenQuote && !canRecoverByVerifiedEmail) return false;

    const payments = await listFn().catch(() => [] as GatewayPayment[]);
    let unlocked = false;
    for (const raw of payments) {
      if (!raw || !validId.test(raw.id) || raw.currency !== 'INR') continue;
      let candidate = raw;
      if (candidate.status === 'authorized' && (await this.matchesOpenQuoteAmount(candidate, uid, verifiedEmail))) {
        candidate = await captureFn(candidate).catch(() => candidate);
      }
      if ((candidate.status === 'captured' && candidate.captured === true) || candidate.status === 'failed') {
        const matchedUid = hasOpenQuote ? await this.record(candidate, uid, verifiedEmail) : undefined;
        if (matchedUid === uid && candidate.status === 'captured') {
          unlocked = true;
          break;
        }
        if (
          canRecoverByVerifiedEmail &&
          verifiedEmail &&
          candidate.status === 'captured' &&
          (await this.recoverVerifiedPayment(candidate, uid, verifiedEmail))
        ) {
          unlocked = true;
          break;
        }
      }
    }
    return unlocked;
  }
}

function razorpayAuthHeader(): string {
  return 'Basic ' + Buffer.from(`${razorpayKeyId()}:${razorpayKeySecret()}`).toString('base64');
}

export async function fetchPayment(id: string): Promise<GatewayPayment> {
  if (!validId.test(id)) throw new BillingError('Enter a Razorpay payment ID beginning with pay_.');
  if (!configured().lookup)
    throw new BillingError('Automatic lookup is not configured. Please contact support.', 503);
  const response = await fetch('https://api.razorpay.com/v1/payments/' + id, {
    headers: { Authorization: razorpayAuthHeader() },
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  });
  if (!response.ok)
    throw new BillingError('Payment could not be verified. Check your receipt or retry later.', 409);
  const entity = await response.json();
  if (entity.id !== id) throw new BillingError('Invalid receipt.');
  return entity;
}

export async function capturePayment(p: GatewayPayment): Promise<GatewayPayment> {
  if (!validId.test(p.id)) throw new BillingError('Invalid Razorpay payment ID.');
  if (!configured().lookup) return p;
  if (p.status !== 'authorized') return p;
  const response = await fetch(`https://api.razorpay.com/v1/payments/${p.id}/capture`, {
    method: 'POST',
    headers: {
      Authorization: razorpayAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount: p.amount, currency: p.currency || 'INR' }),
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  });
  if (!response.ok) {
    // Re-fetch in case another worker or auto-capture already captured it.
    return fetchPayment(p.id).catch(() => p);
  }
  const entity = await response.json();
  return entity?.id === p.id ? entity : p;
}

export async function listRecentPayments(count = 50): Promise<GatewayPayment[]> {
  if (!configured().lookup) return [];
  const bounded = Math.max(10, Math.min(100, Math.floor(count)));
  const response = await fetch(`https://api.razorpay.com/v1/payments?count=${bounded}`, {
    headers: { Authorization: razorpayAuthHeader() },
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  });
  if (!response.ok) return [];
  const data = (await response.json()) as { items?: GatewayPayment[] };
  return Array.isArray(data?.items) ? data.items : [];
}
