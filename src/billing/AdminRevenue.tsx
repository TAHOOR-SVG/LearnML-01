import { useState, useEffect, useRef } from 'react';
import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { adminFetch } from '../admin/services/adminApi';
import { useAdminAuth } from '../admin/context/AdminAuthContext';
import { useLiveRefresh, useLiveRefreshConnectivity } from '../services/liveRefresh';
import type { Ledger, offer, configured } from '../server/billing';
import { cash, when } from './student';

type Data = Ledger & { connection: ReturnType<typeof configured>; summary: ReturnType<typeof offer> };
const day = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10);
const rows = (l: Data) =>
  l.quotes
    .flatMap((q) => {
      const records = l.receipts.filter((r) => r.ref === q.ref);
      return (records.length ? records : [null]).map((r) => ({
        uid: q.uid,
        reference: q.ref,
        payment: r?.id || '',
        coupon: q.code,
        amount: r?.amount ?? q.amount,
        expected: q.amount,
        refunded: r?.refunded || 0,
        at: r?.at || q.at,
        status: r?.refunded === r?.amount && r ? 'refunded' : r?.status || 'pending',
      }));
    })
    .sort((a, b) => b.at - a.at);
function download(data: ReturnType<typeof rows>) {
  const csv = [
    [
      'Time IST',
      'UID',
      'Reference',
      'Payment',
      'Status',
      'Coupon',
      'Amount INR',
      'Expected INR',
      'Refund INR',
    ],
    ...data.map((r) => [
      when(r.at),
      r.uid,
      r.reference,
      r.payment,
      r.status,
      r.coupon,
      r.amount / 100,
      r.expected / 100,
      r.refunded / 100,
    ]),
  ]
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            String(x)
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replace(/"/g, '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'Learnbit-payments-' + day(Date.now()) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
export function AdminRevenue() {
  const { adminUser } = useAdminAuth();
  const live = useLiveRefreshConnectivity();
  const [d, set] = useState<Data>(),
    [draft, edit] = useState<Data>(),
    [error, fail] = useState(''),
    [message, notify] = useState(''),
    [busy, spin] = useState(false);
  const [term, search] = useState(''),
    [filter, select] = useState(''),
    [reason, note] = useState(''),
    [uid, grant] = useState(''),
    [code, coupon] = useState(''),
    [discount, reduce] = useState(''),
    [id, receipt] = useState(''),
    [count, more] = useState(25);
  const seq = useRef(0);
  const load = async (action?: string, fields: object = {}) => {
    if (adminUser?.role !== 'SUPER_ADMIN' || (busy && !action)) return;
    if (action && action !== 'verify' && reason.trim().length < 5) {
      fail('Add a reason of at least five characters under Controls.');
      return;
    }
    const n = ++seq.current;
    if (action) {
      spin(true);
      notify('');
    }
    try {
      const next = await adminFetch<Data>(
        '/billing',
        action
          ? {
              method: 'POST',
              body: JSON.stringify({ action, version: draft?.version, reason, ...fields }),
            }
          : {},
      );
      if (n !== seq.current) return;
      set(next);
      fail('');
      if (action) {
        edit(next);
        note('');
        notify(action === 'verify' ? 'Receipt checked against Razorpay.' : 'Changes saved.');
        grant('');
        coupon('');
        reduce('');
        receipt('');
      } else edit((old) => old ?? next);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      if (action) spin(false);
    }
  };
  useEffect(() => {
    load();
  }, [adminUser?.uid]);
  useLiveRefresh('billing', () => load(), 60);
  if (adminUser?.role !== 'SUPER_ADMIN') return <p>Super Admin access required.</p>;
  if (!d || !draft)
    return (
      <div>
        {error || 'Checking payment records…'} {error && <button onClick={() => load()}>Retry</button>}
      </div>
    );
  const all = rows(d);
  const net = (date?: string) =>
    all.reduce(
      (sum, x) =>
        sum + (x.status === 'captured' && (!date || day(x.at) === date) ? x.amount - x.refunded : 0),
      0,
    );
  const week = Array.from({ length: 7 }, (_, i) => day(Date.now() - (6 - i) * 86400000));
  const max = Math.max(1, ...week.map(net));
  const filtered = all.filter(
    (r) =>
      (!filter || filter === r.status) &&
      [r.uid, r.reference, r.payment, r.coupon]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const stale = draft.version !== d.version;
  const locked = busy || stale;
  const field = (key: string, value: unknown) => edit({ ...draft, [key]: value });
  return (
    <div className="lb-pay space-y-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="lb-eyebrow">Certification · {d.mode} mode</div>
          <h1>Revenue</h1>
          <small>
            India time · {live === 'connected' ? 'Live updates' : 'Periodic refresh'} ·{' '}
            {d.connection.webhook ? 'Webhook secret set' : 'Webhook secret missing'} ·{' '}
            {d.connection.lookup ? 'Receipt lookup set' : 'Receipt lookup off'}
          </small>
        </div>
        <button className="lb-secondary" onClick={() => load()}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>
      {(error || message) && (
        <div className="lb-strip sticky top-2 z-10" role={error ? 'alert' : 'status'}>
          {error || message}
        </div>
      )}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          ['Net collections', cash(net())],
          ['Today', cash(net(day(Date.now())))],
          ['Free certificates', d.summary.issued + ' / ' + d.limit],
          ['Refunds', cash(all.reduce((n, x) => n + x.refunded, 0))],
        ].map(([title, value]) => (
          <section className="lb-card" key={title}>
            <small>{title}</small>
            <b className="text-xl sm:text-2xl">{value}</b>
          </section>
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <section className="lb-card">
          <b>Net collections · 7 days</b>
          <div className="grid grid-cols-7 gap-1 items-end text-center">
            {week.map((x) => (
              <div key={x} className="min-w-0 text-[10px]" title={cash(net(x))}>
                <span>{cash(net(x))}</span>
                <div
                  className="mx-auto my-2 rounded-t-md max-w-8 bg-[#6842fa]"
                  style={{
                    height: net(x) ? Math.max(5, (90 * net(x)) / max) : 2,
                    background: net(x) ? undefined : '#ddd6ed',
                  }}
                />
                {x.slice(-2)}
              </div>
            ))}
          </div>
          <small>
            Captured payments less refunds by payment day. Excludes mismatched receipts and gateway
            fees.
          </small>
        </section>
        <section className="lb-card">
          <b>Launch allocation</b>
          <h2>{d.summary.available} free places left</h2>
          <progress
            aria-label="Free certificates issued"
            className="w-full accent-[#6842fa]"
            value={d.summary.issued}
            max={d.limit}
          />
          <p>
            {d.summary.issued} issued · {d.summary.held} reserved · No expiry
          </p>
          <small>
            {d.mode === 'open'
              ? 'Offer inactive. Exams remain open without charge.'
              : d.mode === 'paid' || d.summary.issued >= d.limit
                ? 'Paid access selected.'
                : 'Only new launch attempts reserve places.'}{' '}
            {d.summary.ready
              ? 'Page and secret configured. Verify a real receipt before launch.'
              : 'Finish setup before enabling paid checkout.'}
          </small>
        </section>
      </div>
      <section className="lb-card">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <h2>Transactions</h2>
          <button
            className="lb-secondary"
            disabled={!filtered.length}
            onClick={() => download(filtered)}
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {['captured', 'pending', 'failed', 'review', 'refunded'].map((s) => (
            <button
              key={s}
              className="lb-secondary"
              style={{ background: filter === s ? '#c1fa48' : undefined }}
              onClick={() => select(filter === s ? '' : s)}
            >
              {s} · {all.filter((r) => r.status === s).length}
            </button>
          ))}
        </div>
        <input
          aria-label="Search transactions"
          placeholder="Search learner UID, payment ID, coupon or reference"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        {!filtered.length && <p>No matching transactions.</p>}
        {filtered.slice(0, count).map((x) => (
          <article
            key={x.payment || x.reference}
            className="grid sm:grid-cols-[1fr_1fr_auto] gap-2 py-3 border-t border-[#eeeaf6]"
          >
            <div>
              <b>{x.uid}</b>
              <small>{when(x.at)}</small>
            </div>
            <div>
              {x.payment || 'Awaiting confirmation'}
              <small>
                {x.reference} {x.coupon}
              </small>
            </div>
            <div>
              <b>{cash(x.amount)}</b> · {x.status}
              <small>
                {x.refunded
                  ? 'Refund ' + cash(x.refunded)
                  : x.amount !== x.expected
                    ? 'Expected ' + cash(x.expected)
                    : ''}
              </small>
            </div>
          </article>
        ))}
        {filtered.length > count && (
          <button className="lb-secondary" onClick={() => more(count + 25)}>
            Load more
          </button>
        )}
        {d.connection.lookup && (
          <div className="flex flex-wrap gap-2">
            <input
              className="flex-1"
              placeholder="pay_… from receipt"
              value={id}
              onChange={(e) => receipt(e.target.value)}
            />
            <button
              disabled={!id || busy}
              className="lb-secondary"
              onClick={() => load('verify', { id })}
            >
              Verify with Razorpay
            </button>
          </div>
        )}
      </section>
      <section className="lb-card">
        <h2>Controls</h2>
        <label>
          Reason for your next change
          <input
            placeholder="Required for the audit log"
            maxLength={200}
            value={reason}
            onChange={(e) => note(e.target.value)}
          />
        </label>
        {stale && (
          <button className="lb-secondary" onClick={() => edit(d)}>
            Settings changed · Reload controls
          </button>
        )}
        <div className="grid sm:grid-cols-3 gap-3">
          <label>
            Access mode
            <select value={draft.mode} onChange={(e) => field('mode', e.target.value)}>
              <option value="open">Open · no billing</option>
              <option value="launch">Launch · free then paid</option>
              <option value="paid">Paid · stop new free places</option>
            </select>
          </label>
          <label>
            Fee in rupees
            <input
              type="number"
              min="1"
              value={draft.price / 100 || ''}
              onChange={(e) => field('price', Number(e.target.value) * 100)}
            />
          </label>
          <label>
            Free certificate limit
            <input
              type="number"
              min="1"
              value={draft.limit || ''}
              onChange={(e) => field('limit', Number(e.target.value))}
            />
          </label>
        </div>
        <label>
          Dedicated Razorpay Payment Page
          <input
            type="url"
            placeholder="https://pages.razorpay.com/pl_…/view"
            value={draft.page}
            onChange={(e) => field('page', e.target.value)}
          />
        </label>
        <details>
          <summary className="cursor-pointer text-[#6842fa] font-bold">Connection guide</summary>
          <ol className="space-y-2 mt-3">
            <li>
              1. Create a separate Learnbit Page with a customer-entered Amount in INR and a required
              text field called Learnbit Reference. Use the expanded URL above.
            </li>
            <li>
              2. Set the success redirect to https://learnbitofficial.netlify.app/payments. Keep other
              sites’ settings unchanged.
            </li>
            <li>
              3. Add a dedicated production webhook at
              https://learnbitofficial.netlify.app/api/billing/webhook for payment.captured,
              payment.failed, payment.refunded and refund.processed. Set the matching server secret in
              Netlify as LEARNBIT_RAZORPAY_WEBHOOK_SECRET (16+ characters). Never paste secrets here.
            </li>
            <li>
              4. Optional server lookup uses LEARNBIT_RAZORPAY_KEY_ID and LEARNBIT_RAZORPAY_KEY_SECRET.
              Use live credentials only in production.
            </li>
            <li>
              5. Verify the reference in payment notes and the exact captured amount before advertising
              paid access. Without setup, the launch pool stops taking new attempts when exhausted.
            </li>
          </ol>
        </details>
        <button
          className="lb-cta justify-self-start"
          disabled={locked}
          onClick={() =>
            load('settings', {
              page: draft.page,
              mode: draft.mode,
              limit: draft.limit,
              price: draft.price,
            })
          }
        >
          <ShieldCheck size={16} />
          Save access settings
        </button>
      </section>
      <div className="grid lg:grid-cols-2 gap-4">
        <section className="lb-card">
          <b>Coupons · fixed discount</b>
          <input
            aria-label="Coupon code"
            value={code}
            placeholder="Code"
            onChange={(e) => coupon(e.target.value)}
          />
          <input
            aria-label="Rupees off"
            type="number"
            placeholder="Rupees off"
            value={discount}
            onChange={(e) => reduce(e.target.value)}
          />
          <button
            disabled={locked}
            className="lb-secondary"
            onClick={() => load('coupon', { code, discount: Number(discount) * 100 })}
          >
            Save coupon
          </button>
          {d.coupons.map((c) => (
            <div key={c.code}>
              {c.code} · {cash(c.discount)} off{' '}
              <button
                className="underline"
                disabled={locked}
                onClick={() => load('deleteCoupon', { code: c.code })}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
        <section className="lb-card">
          <b>Complimentary access</b>
          <input
            aria-label="Learner UID"
            value={uid}
            placeholder="Exact learner UID"
            onChange={(e) => grant(e.target.value)}
          />
          <button disabled={locked} className="lb-secondary" onClick={() => load('grant', { uid })}>
            Grant access
          </button>
          {d.grants.map((x) => (
            <div key={x}>
              {x}{' '}
              <button
                className="underline"
                disabled={locked}
                onClick={() => load('remove', { uid: x })}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </div>
      <details className="lb-card">
        <summary className="cursor-pointer font-bold">Change history</summary>
        {d.audit.map((a, i) => (
          <p key={i}>
            {when(a.at)} · {a.actor} · {a.action} · {a.reason}
          </p>
        ))}
      </details>
    </div>
  );
}
