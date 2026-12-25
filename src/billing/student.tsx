import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Gift, ReceiptText, ShieldCheck, RefreshCw, X } from 'lucide-react';
import { fetchWithAuthRetry } from '../services/authFetch';
import { useLiveRefresh } from '../services/liveRefresh';
import { useAuth } from '../services/AuthContext';
import { CertificatePreviewCard } from '../pages/certificates/CertificatePreviewCard';
import type { offer, publicHistory } from '../server/billing';
import './style.css';

type Status = ReturnType<typeof offer> & { history: ReturnType<typeof publicHistory>; lookup: boolean };
export const cash = (amount: number) =>
  '₹' + (amount / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const when = (at: number) =>
  new Date(at).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

function extractRedirectPaymentParams(): { paymentId: string; hasReturnSignal: boolean } {
  if (typeof window === 'undefined') return { paymentId: '', hasReturnSignal: false };
  const params = new URLSearchParams(window.location.search);
  const paymentId = (
    params.get('razorpay_payment_id') ||
    params.get('payment_id') ||
    params.get('razorpay_payment_link_payment_id') ||
    ''
  ).trim();
  const hasReturnSignal = Boolean(
    paymentId ||
      params.get('razorpay_payment_link_status') ||
      params.get('razorpay_signature') ||
      params.get('learnbit_reference') ||
      params.get('paid') === '1' ||
      params.get('return') === '1',
  );
  return { paymentId, hasReturnSignal };
}

function stripPaymentParamsFromUrl() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const keys = [
    'razorpay_payment_id',
    'payment_id',
    'razorpay_payment_link_id',
    'razorpay_payment_link_reference_id',
    'razorpay_payment_link_status',
    'razorpay_payment_link_payment_id',
    'razorpay_signature',
    'learnbit_reference',
    'paid',
  ];
  let changed = false;
  for (const k of keys) {
    if (url.searchParams.has(k)) {
      url.searchParams.delete(k);
      changed = true;
    }
  }
  if (changed) {
    window.history.replaceState({}, '', url.pathname + (url.search || '') + (url.hash || ''));
  }
}

async function request<T>(path: string, body?: object): Promise<T> {
  const { response } = await fetchWithAuthRetry(
    '/api/billing/' + path,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok && response.status !== 202) {
    throw new Error(data?.error || 'Unable to check payment status. Retry before paying.');
  }
  if (!data) throw new Error('Unable to check payment status. Retry before paying.');
  return data;
}

function useOffer(enabled = true) {
  const { user } = useAuth();
  const [data, set] = useState<Status>();
  const [error, fail] = useState('');
  const [confirming, setConfirming] = useState(false);
  const seq = useRef(0);

  const refresh = useCallback(
    async (sync = false) => {
      if (!enabled) return undefined;
      const id = ++seq.current;
      try {
        const result = await request<Status>(sync ? 'status?sync=1' : 'status');
        if (seq.current === id) {
          set(result);
          fail('');
          return result;
        }
      } catch (e) {
        if (seq.current === id) fail((e as Error).message);
      }
      return undefined;
    },
    [enabled, user?.uid],
  );

  // Auto-detect Razorpay return params on mount and reconcile immediately.
  useEffect(() => {
    if (!enabled) return;
    set(undefined);
    let cancelled = false;
    const { paymentId, hasReturnSignal } = extractRedirectPaymentParams();

    const bootstrap = async () => {
      if (paymentId && /^pay_[A-Za-z0-9]{5,50}$/.test(paymentId)) {
        setConfirming(true);
        try {
          const verified = await request<Partial<Status> & { ok?: boolean; pendingCapture?: boolean; message?: string }>(
            'verify',
            { id: paymentId },
          );
          if (!cancelled && verified?.access) {
            set(verified as Status);
            fail('');
            stripPaymentParamsFromUrl();
            setConfirming(false);
            return;
          }
          if (!cancelled && verified?.pendingCapture && verified?.message) {
            fail(verified.message);
          }
        } catch {
          // Fall through to status?sync=1 reconciliation
        } finally {
          stripPaymentParamsFromUrl();
        }
      } else if (hasReturnSignal) {
        setConfirming(true);
        stripPaymentParamsFromUrl();
      }
      await refresh(hasReturnSignal);
      if (!cancelled) setConfirming(false);
    };

    void bootstrap();
    return () => {
      cancelled = true;
      seq.current++;
    };
  }, [enabled, refresh]);

  // Active short-lived poll while user has a recent unpaid checkout (<15m) so webhook latency never blocks exam unlock.
  const hasRecentPendingQuote =
    data?.access === 'checkout' && data.history.some((q) => q.at > Date.now() - 900000);

  useEffect(() => {
    if (!enabled || !hasRecentPendingQuote) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      if (ticks > 12) {
        window.clearInterval(timer);
        return;
      }
      void refresh(ticks % 2 === 1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [enabled, hasRecentPendingQuote, refresh]);

  useLiveRefresh(
    'billing',
    () => refresh(false),
    enabled ? (hasRecentPendingQuote ? 20 : data?.mode === 'open' ? 180 : 60) : 0,
  );
  return { data, error, confirming, refresh };
}

function label(d: Status) {
  switch (d.access) {
    case 'paid':
      return 'Payment confirmed · Access unlocked';
    case 'open':
      return 'Free assessment access';
    case 'grant':
      return 'Complimentary access';
    case 'reserved':
      return 'Your free place is reserved';
    case 'waiting':
      return 'All free places are currently reserved';
    case 'suspended':
      return 'Exam access paused · Contact support';
    case 'free':
      return d.available + ' of ' + d.limit + ' free places available';
    default:
      return cash(d.price) + ' · One-time exam fee';
  }
}

export function OfferStrip({ existing = false }: { existing?: boolean }) {
  const { data, error, refresh } = useOffer(!existing);
  return (
    <div className="lb-pay lb-strip">
      <Gift size={21} />
      <div className="flex-1 min-w-0">
        {existing ? (
          'Your certificate is ready'
        ) : error ? (
          <button onClick={() => void refresh(true)}>Check access again</button>
        ) : data ? (
          label(data)
        ) : (
          'Checking access…'
        )}
        {data?.access === 'free' && (
          <small>
            {data.issued} issued · {data.held} reserved · No end date
          </small>
        )}
      </div>
      <Link to="/payments">My payments ↗</Link>
    </div>
  );
}

export function AssessmentButton({
  disabled,
  starting,
  start,
  name,
  demo,
}: {
  disabled: boolean;
  starting: boolean;
  start: () => Promise<void>;
  name: string;
  demo?: boolean;
}) {
  const { data, error, confirming, refresh } = useOffer(!demo);
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState(''),
    [receiptId, setReceiptId] = useState(''),
    [total, setTotal] = useState<number>(),
    [busy, setBusy] = useState(false),
    [problem, setProblem] = useState('');
  const blocked = data?.access === 'checkout' || data?.access === 'waiting' || data?.access === 'suspended';
  const amount = total ?? data?.price ?? 0;
  const activeCode = code.trim().length > 0;
  const pending = data?.history.some((q) => !q.payments.length && q.at > Date.now() - 30 * 60000);
  const [confirmedRetry, setConfirmedRetry] = useState(false);

  useEffect(() => setTotal(undefined), [data?.price]);

  const checkout = async (apply = false) => {
    setBusy(true);
    setProblem('');
    try {
      const q = await request<{ amount: number; url: string }>('checkout', {
        code,
        expected: apply ? undefined : amount,
      });
      if (apply) setTotal(q.amount);
      else window.location.assign(q.url);
    } catch (e) {
      setProblem((e as Error).message);
      setTotal(undefined);
      void refresh(true);
    } finally {
      setBusy(false);
    }
  };

  const recheckPaid = async () => {
    setBusy(true);
    setProblem('');
    try {
      if (receiptId.trim()) {
        const res = await request<Partial<Status> & { ok?: boolean; pendingCapture?: boolean; message?: string }>(
          'verify',
          { id: receiptId.trim() },
        );
        if (res.pendingCapture && res.message) {
          setProblem(res.message);
          return;
        }
        if (res.ok) {
          setReceiptId('');
          await refresh(false);
          return;
        }
      }
      const updated = await refresh(true);
      if (updated && updated.access !== 'checkout' && updated.access !== 'waiting') {
        setProblem('');
      } else {
        setProblem(
          'Payment not confirmed yet. If your account was debited, do not pay again — wait a minute or paste your pay_… receipt ID.',
        );
      }
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const click = async () => {
    if (!demo && (!data || error)) {
      await refresh(true);
      return;
    }
    if (blocked) {
      dialog.current?.showModal();
      return;
    }
    await start();
    void refresh(false);
  };

  return (
    <div className="lb-pay">
      <button
        className="lb-cta"
        disabled={disabled || starting || confirming || (!demo && !data && !error)}
        onClick={click}
      >
        <ShieldCheck size={16} />
        {starting
          ? 'Starting…'
          : confirming
            ? 'Confirming payment…'
            : error
              ? 'Retry access check'
              : !demo && !data
                ? 'Checking…'
                : blocked
                  ? 'Review access'
                  : 'Start Assessment'}
      </button>
      {error && <small role="alert">{error}</small>}
      <dialog className="lb-dialog" ref={dialog} aria-labelledby="lb-title">
        <div className="flex justify-between items-center">
          <span className="lb-eyebrow">Learnbit · Certification</span>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        {data && (
          <>
            <h2 id="lb-title">{label(data)}</h2>
            {!blocked ? (
              <button className="lb-cta" onClick={() => dialog.current?.close()}>
                Continue to assessment
              </button>
            ) : data.access === 'suspended' ? (
              <div className="space-y-3">
                <p>
                  Your final exam access is temporarily paused for review. <b>Do not pay again.</b>{' '}
                  Please contact Learnbit Support with your account email or payment receipt so we can
                  review and restore access.
                </p>
                <Link to="/support/new" className="lb-cta inline-flex justify-center">
                  Contact Support
                </Link>
              </div>
            ) : data.access === 'waiting' ? (
              <p>
                Places reopen after unsuccessful attempts. You can keep learning for free and check back
                here.
              </p>
            ) : (
              <>
                <div className="lb-preview">
                  <div>
                    <CertificatePreviewCard
                      recipientName={name}
                      courseTitle="Machine Learning Foundations and Applications"
                      compact
                      isSample
                    />
                  </div>
                </div>
                <p>
                  Score 80% to earn a verifiable PDF and PNG certificate. Retakes are included, subject
                  to cooldowns and daily limits. Learning stays free.
                </p>
                {data.ready ? (
                  <>
                    <div className="flex gap-2 mt-4">
                      <input
                        className="flex-1 min-w-0"
                        disabled={busy}
                        aria-label="Coupon code"
                        placeholder="Coupon code (optional)"
                        maxLength={20}
                        value={code}
                        onChange={(e) => {
                          setCode(e.target.value);
                          setTotal(undefined);
                        }}
                      />
                      <button
                        className="lb-secondary"
                        disabled={busy || !activeCode}
                        onClick={() => checkout(true)}
                      >
                        Apply
                      </button>
                    </div>
                    {total !== undefined && <p>You save {cash(data.price - total)}</p>}
                    <p className="my-3">
                      Pay exactly <b>{cash(amount)}</b> and leave the Learnbit Reference unchanged on
                      Razorpay. Already paid? Check status below before paying again.
                    </p>
                    {pending && (
                      <div className="space-y-2 mb-3 rounded-xl border border-[#DDD5FE] bg-[#F5F2FF] p-3">
                        <p className="text-xs font-semibold text-[#141329]">
                          Already completed payment?
                        </p>
                        {data.lookup && (
                          <input
                            className="w-full"
                            disabled={busy}
                            placeholder="Optional: paste Razorpay pay_… ID"
                            aria-label="Razorpay payment ID"
                            value={receiptId}
                            onChange={(e) => setReceiptId(e.target.value)}
                          />
                        )}
                        <button
                          type="button"
                          className="lb-secondary w-full"
                          disabled={busy}
                          onClick={recheckPaid}
                        >
                          <RefreshCw size={14} />
                          {busy ? 'Checking…' : 'I already paid — check & unlock exam'}
                        </button>
                        <label className="block pt-1">
                          <span>
                            <input
                              type="checkbox"
                              checked={confirmedRetry}
                              onChange={(e) => setConfirmedRetry(e.target.checked)}
                            />{' '}
                            My earlier checkout is unpaid. I checked my bank before retrying.
                          </span>
                        </label>
                      </div>
                    )}
                    <button
                      className="lb-cta w-full"
                      disabled={
                        busy || (activeCode && total === undefined) || (pending && !confirmedRetry)
                      }
                      onClick={() => checkout()}
                    >
                      {busy ? 'Checking…' : 'Pay ' + cash(amount) + ' on Razorpay'}{' '}
                      <ArrowUpRight size={17} />
                    </button>
                  </>
                ) : (
                  <p className="lb-strip">
                    Payment setup is pending. Please check back before starting a new exam.
                  </p>
                )}
                {problem && <p role="alert">{problem}</p>}
              </>
            )}
            <small className="mt-3">
              <Link to="/terms">Terms</Link> · <Link to="/refunds">Refunds & delivery</Link> ·{' '}
              <Link to="/contact">Help</Link> · <Link to="/payments">My payments</Link>
            </small>
          </>
        )}
      </dialog>
    </div>
  );
}

export function Payments() {
  const { data, error, confirming, refresh } = useOffer();
  const [id, set] = useState(''),
    [msg, say] = useState(''),
    [busy, spin] = useState(false);

  const check = async () => {
    spin(true);
    say('');
    try {
      const res = await request<Partial<Status> & { ok?: boolean; pendingCapture?: boolean; message?: string }>(
        'verify',
        { id: id.trim() },
      );
      if (res.pendingCapture && res.message) {
        say(res.message);
      } else {
        say('Payment verified! Your exam access is updated below.');
        set('');
      }
    } catch (e) {
      say((e as Error).message);
    } finally {
      await refresh(true);
      spin(false);
    }
  };

  const recentPending =
    data?.access === 'checkout' && data.history.some((q) => !q.payments.length && q.at > Date.now() - 900000);

  return (
    <main className="lb-pay max-w-3xl mx-auto py-8 px-4 space-y-4">
      <Link to="/certificates">← Certificates</Link>
      <div className="flex justify-between items-center gap-3">
        <h1>My payments</h1>
        <button
          className="lb-secondary"
          disabled={busy || confirming}
          onClick={() => {
            spin(true);
            void refresh(true).finally(() => spin(false));
          }}
        >
          <RefreshCw size={15} className={busy || confirming ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {(confirming || recentPending) && data?.access !== 'paid' && (
        <div className="lb-strip" role="status">
          <RefreshCw size={18} className="animate-spin shrink-0" />
          <span>
            Checking with Razorpay for your payment confirmation. Please do not pay again — this page updates automatically.
          </span>
        </div>
      )}
      {data ? (
        <>
          <div className="lb-strip">
            {data.access === 'checkout' || data.access === 'waiting' ? (
              <ReceiptText size={20} />
            ) : (
              <CheckCircle2 size={20} />
            )}
            {label(data)}
          </div>
          {data.access === 'paid' && (
            <Link className="lb-cta" to="/certificates/final-exam/ml-foundations-and-applications">
              Start Final Assessment Now →
            </Link>
          )}
          <p>
            Payment updates arrive automatically. If your account was debited, please don&apos;t pay twice.
            Keep your Razorpay receipt for support.
          </p>
          {data.lookup && data.history.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <input
                placeholder="Razorpay payment ID (pay_…)"
                aria-label="Razorpay payment ID"
                value={id}
                onChange={(e) => set(e.target.value)}
              />
              <button className="lb-secondary" onClick={check} disabled={!id.trim() || busy}>
                Verify receipt
              </button>
            </div>
          )}
          {msg && <p role="status">{msg}</p>}
          {!data.history.length && (
            <div className="lb-card">
              <ReceiptText />
              No payment requests yet.
            </div>
          )}
          {data.history.map((q) => (
            <div className="lb-card" key={q.ref}>
              <div className="flex justify-between">
                <b>Certification · {cash(q.amount)}</b>
                <small>{when(q.at)}</small>
              </div>
              <small>Reference · {q.ref}</small>
              {!q.payments.length
                ? 'Awaiting payment confirmation'
                : q.payments.map((r) => (
                    <p key={r.id}>
                      {r.id} · {cash(r.amount)} ·{' '}
                      {r.status === 'review' ? 'Amount mismatch – contact support' : r.status}
                      {r.refunded > 0 ? ' · ' + cash(r.refunded) + ' refunded' : ''}
                    </p>
                  ))}
            </div>
          ))}
        </>
      ) : (
        !error && 'Checking payment records…'
      )}
      <div className="pt-2">
        <Link to="/refunds">Refunds &amp; delivery</Link> · <Link to="/contact">Get help</Link>
      </div>
    </main>
  );
}
