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
async function request<T>(path: string, body?: object): Promise<T> {
  const { response } = await fetchWithAuthRetry(
    '/api/billing/' + path,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error || 'Unable to check payment status. Retry before paying.');
  return data;
}
function useOffer(enabled = true) {
  const { user } = useAuth();
  const [data, set] = useState<Status>();
  const [error, fail] = useState('');
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const id = ++seq.current;
    try {
      const result = await request<Status>('status');
      if (seq.current === id) {
        set(result);
        fail('');
      }
    } catch (e) {
      if (seq.current === id) fail((e as Error).message);
    }
  }, [enabled, user?.uid]);
  useEffect(() => {
    set(undefined);
    refresh();
    return () => {
      seq.current++;
    };
  }, [refresh]);
  useLiveRefresh(
    'billing',
    refresh,
    enabled
      ? data?.access === 'checkout' && data.history.some((q) => q.at > Date.now() - 900000)
        ? 20
        : data?.mode === 'open'
          ? 180
          : 60
      : 0,
  );
  return { data, error, refresh };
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
          <button onClick={refresh}>Check access again</button>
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
  const { data, error, refresh } = useOffer(!demo);
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState(''),
    [total, setTotal] = useState<number>(),
    [busy, setBusy] = useState(false),
    [problem, setProblem] = useState('');
  const blocked = data?.access === 'checkout' || data?.access === 'waiting';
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
      void refresh();
    } finally {
      setBusy(false);
    }
  };
  const click = async () => {
    if (!demo && (!data || error)) {
      await refresh();
      return;
    }
    if (blocked) {
      dialog.current?.showModal();
      return;
    }
    await start();
    void refresh();
  };
  return (
    <div className="lb-pay">
      <button
        className="lb-cta"
        disabled={disabled || starting || (!demo && !data && !error)}
        onClick={click}
      >
        <ShieldCheck size={16} />
        {starting
          ? 'Starting…'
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
                      Razorpay. Already paid? <Link to="/payments">Check status first.</Link>
                    </p>
                    {pending && (
                      <label className="mb-3">
                        <span>
                          <input
                            type="checkbox"
                            checked={confirmedRetry}
                            onChange={(e) => setConfirmedRetry(e.target.checked)}
                          />{' '}
                          My earlier checkout is unpaid. I checked my bank before retrying.
                        </span>
                      </label>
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
              <Link to="/contact">Help</Link>
            </small>
          </>
        )}
      </dialog>
    </div>
  );
}
export function Payments() {
  const { data, error, refresh } = useOffer();
  const [id, set] = useState(''),
    [msg, say] = useState(''),
    [busy, spin] = useState(false);
  const check = async () => {
    spin(true);
    say('');
    try {
      await request('verify', { id: id.trim() });
      say('Receipt checked. See status below.');
      set('');
    } catch (e) {
      say((e as Error).message);
    } finally {
      await refresh();
      spin(false);
    }
  };
  return (
    <main className="lb-pay max-w-3xl mx-auto py-8 space-y-4">
      <Link to="/certificates">← Certificates</Link>
      <div className="flex justify-between items-center gap-3">
        <h1>My payments</h1>
        <button className="lb-secondary" onClick={refresh}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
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
              Continue to assessment →
            </Link>
          )}
          <p>
            Payment updates arrive automatically. If your account was debited, please don't pay twice.
            Keep your Razorpay receipt for support.
          </p>
          {data.lookup && data.history.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <input
                placeholder="Razorpay payment ID"
                aria-label="Razorpay payment ID"
                value={id}
                onChange={(e) => set(e.target.value)}
              />
              <button className="lb-secondary" onClick={check} disabled={!id || busy}>
                Verify receipt
              </button>
            </div>
          )}
          <p role="status">{msg}</p>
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
      <Link to="/refunds">Refunds & delivery</Link> · <Link to="/contact">Get help</Link>
    </main>
  );
}
