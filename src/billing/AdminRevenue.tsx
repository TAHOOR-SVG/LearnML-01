import { useState, useEffect, useRef } from 'react';
import { Download, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminFetch } from '../admin/services/adminApi';
import { useAdminAuth } from '../admin/context/AdminAuthContext';
import { StatusBadge } from '../admin/components/AdminActionPrimitives';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminMetricStrip,
  AdminPageHeader,
  AdminToast,
} from '../admin/components/AdminPageShell';
import { useLiveRefresh, useLiveRefreshConnectivity } from '../services/liveRefresh';
import type { Ledger, offer, configured } from '../server/billing';
import { LearnerAccessControl } from './LearnerAccessControl';
import { cash, when } from './student';

type Data = Ledger & {
  connection: ReturnType<typeof configured>;
  summary: ReturnType<typeof offer>;
  users?: Record<string, { displayName: string; email: string }>;
};

const day = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10);

const buildRows = (l: Data) =>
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

function downloadCsv(data: ReturnType<typeof buildRows>) {
  const csv = [
    ['Time IST', 'UID', 'Reference', 'Payment', 'Status', 'Coupon', 'Amount INR', 'Expected INR', 'Refund INR'],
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
        .map((x) => '"' + String(x).replace(/^[\s]*[=+@-]/, "'$&").replace(/"/g, '""') + '"')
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
  const [d, set] = useState<Data>();
  const [draft, edit] = useState<Data>();
  const [error, fail] = useState('');
  const [message, notify] = useState('');
  const [busy, spin] = useState(false);

  const [term, search] = useState('');
  const [filter, select] = useState('');
  const [reason, note] = useState('');
  const [uid, grant] = useState('');
  const [code, coupon] = useState('');
  const [discount, reduce] = useState('');
  const [id, receipt] = useState('');
  const [count, more] = useState(25);
  const [selectedLearnerUid, setSelectedLearnerUid] = useState('');
  const resolverRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  const load = async (action?: string, fields: object = {}) => {
    if (adminUser?.role !== 'SUPER_ADMIN' || (busy && !action)) return;
    if (action && action !== 'verify' && reason.trim().length < 5) {
      fail('Enter a reason of at least 5 characters under Controls before saving.');
      return;
    }
    const n = ++seq.current;
    if (action) {
      spin(true);
      notify('');
      fail('');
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
        notify(action === 'verify' ? 'Receipt checked against Razorpay.' : 'Revenue settings updated.');
        grant('');
        coupon('');
        reduce('');
        receipt('');
        window.setTimeout(() => notify(''), 4000);
      } else {
        edit((old) => old ?? next);
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      if (action) spin(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminUser?.uid]);

  useLiveRefresh('billing', () => load(), 60);

  if (adminUser?.role !== 'SUPER_ADMIN') {
    return (
      <div className={`${ADMIN_SURFACE} p-10 text-center text-[13px] text-[#64617A]`}>
        Super Admin access is required to view revenue and billing controls.
      </div>
    );
  }

  if (!d || !draft) {
    return (
      <div className="space-y-5">
        <AdminPageHeader title="Revenue" description="Razorpay collections, free certificate quota, and access settings." />
        <div className={`${ADMIN_SURFACE} p-8 text-[13px] text-[#64617A] flex items-center justify-between gap-3`}>
          <span>{error || 'Loading payment records…'}</span>
          {error && (
            <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  const all = buildRows(d);
  const net = (date?: string) =>
    all.reduce(
      (sum, x) =>
        sum + (x.status === 'captured' && (!date || day(x.at) === date) ? x.amount - x.refunded : 0),
      0,
    );
  const totalRefunds = all.reduce((n, x) => n + x.refunded, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const iso = day(Date.now() - (6 - i) * 86400000);
    return {
      date: iso.slice(5),
      netInr: Math.round(net(iso)) / 100,
    };
  });
  const filtered = all.filter(
    (r) =>
      (!filter || filter === r.status) &&
      [
        r.uid,
        d.users?.[r.uid]?.displayName || '',
        d.users?.[r.uid]?.email || '',
        r.reference,
        r.payment,
        r.coupon,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const stale = draft.version !== d.version;
  const locked = busy || stale;
  const field = (key: string, value: unknown) => edit({ ...draft, [key]: value });
  const quotaPct = d.limit > 0 ? Math.min(100, Math.round((d.summary.issued / d.limit) * 100)) : 0;

  return (
    <div className="space-y-6">
      <AdminToast
        toast={
          error
            ? { kind: 'error', message: error }
            : message
              ? { kind: 'success', message }
              : null
        }
      />

      <AdminPageHeader
        title="Revenue & Billing"
        description={`Certification access (${d.mode} mode) · ${live === 'connected' ? 'Live sync' : 'Periodic sync'} · Webhook ${d.connection.webhook ? 'configured' : 'missing'} · Lookup ${d.connection.lookup ? 'active' : 'off'}`}
        actions={
          <>
            <button
              type="button"
              className={ADMIN_BTN_SECONDARY}
              disabled={!filtered.length}
              onClick={() => downloadCsv(filtered)}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button type="button" className={ADMIN_BTN_SECONDARY} onClick={() => void load()}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </>
        }
      />

      <AdminMetricStrip
        items={[
          { label: 'Net collections', value: cash(net()), hint: 'Captured less refunds' },
          { label: 'Collected today', value: cash(net(day(Date.now()))), hint: 'Asia/Kolkata (IST)', tone: 'success' },
          {
            label: 'Free certificates',
            value: `${d.summary.issued} / ${d.limit}`,
            hint: `${d.summary.available} places remaining`,
            tone: 'accent',
          },
          { label: 'Total refunds', value: cash(totalRefunds), hint: 'Processed refunds' },
        ]}
      />

      <div ref={resolverRef}>
        <LearnerAccessControl
          selectedUid={selectedLearnerUid}
          onSelectUid={setSelectedLearnerUid}
          onUpdated={(kind, msg) => {
            if (kind === 'success') {
              notify(msg);
              fail('');
              void load();
              window.setTimeout(() => notify(''), 4000);
            } else {
              fail(msg);
            }
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className={`${ADMIN_SURFACE} lg:col-span-2 p-5 sm:p-6`}>
          <div className="mb-4">
            <h2 className="text-[15px] font-semibold text-[#141329]">7-day net collections</h2>
            <p className="text-[12px] text-[#64617A] mt-0.5">
              Captured payments minus refunds by payment day (INR)
            </p>
          </div>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#64617A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64617A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <Tooltip
                  formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, 'Net']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E6E4EE',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#141329',
                  }}
                />
                <Bar dataKey="netInr" fill="#5B38F5" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={`${ADMIN_SURFACE} p-5 sm:p-6 flex flex-col justify-between gap-4`}>
          <div>
            <h2 className="text-[15px] font-semibold text-[#141329]">Launch allocation</h2>
            <p className="text-[32px] font-semibold tracking-[-0.03em] text-[#141329] tabular-nums mt-2">
              {d.summary.available}
            </p>
            <p className="text-[12px] text-[#64617A]">free places remaining</p>
            <div className="h-2 w-full rounded-full bg-[#F1EFF6] overflow-hidden mt-4">
              <div
                className="h-full rounded-full bg-[#5B38F5] transition-[width]"
                style={{ width: `${quotaPct}%` }}
              />
            </div>
            <p className="text-[12px] text-[#64617A] mt-2 tabular-nums">
              {d.summary.issued} issued · {d.summary.held} reserved · {quotaPct}% used
            </p>
          </div>
          <p className="text-[12px] text-[#64617A] pt-3 border-t border-[#EAE8F2] leading-relaxed">
            {d.mode === 'open'
              ? 'Billing is inactive; final assessments are open free.'
              : d.mode === 'paid' || d.summary.issued >= d.limit
                ? 'Paid checkout is active for new attempts.'
                : 'Free launch cohort active until limit is reached.'}{' '}
            {d.summary.ready
              ? 'Payment link and webhook secret are configured.'
              : 'Add Razorpay secrets in Netlify before enabling paid access.'}
          </p>
        </section>
      </div>

      {/* Transactions Table */}
      <section className={`${ADMIN_SURFACE} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-[#EAE8F2] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {['', 'captured', 'pending', 'failed', 'review', 'refunded'].map((s) => {
              const label = s || 'All';
              const n = s ? all.filter((r) => r.status === s).length : all.length;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => select(s)}
                  className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium capitalize transition-colors cursor-pointer ${
                    filter === s
                      ? 'bg-[#141329] text-white'
                      : 'text-[#64617A] hover:bg-[#F5F4F8] hover:text-[#141329]'
                  }`}
                >
                  {label} <span className="tabular-nums opacity-70">{n}</span>
                </button>
              );
            })}
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-[#8A87A0] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search transactions"
              placeholder="Search UID, payment ID, coupon…"
              value={term}
              onChange={(e) => search(e.target.value)}
              className={`${ADMIN_INPUT} pl-8 py-1.5`}
            />
          </div>
        </div>

        {d.connection.lookup && (
          <div className="px-5 py-3 bg-[#FAF9FC] border-b border-[#EAE8F2] flex flex-col sm:flex-row gap-2">
            <input
              placeholder="Verify Razorpay payment ID (pay_…)"
              value={id}
              onChange={(e) => receipt(e.target.value)}
              className={`${ADMIN_INPUT} sm:flex-1 font-mono`}
            />
            <button
              type="button"
              disabled={!id || busy}
              className={ADMIN_BTN_SECONDARY}
              onClick={() => void load('verify', { id })}
            >
              Verify with Razorpay
            </button>
          </div>
        )}

        {!filtered.length ? (
          <div className="p-10 text-center text-[13px] text-[#64617A]">
            No matching transactions found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#FAF9FC] border-b border-[#EAE8F2] text-left text-[12px] font-medium text-[#64617A]">
                <tr>
                  <th className="px-5 py-2.5">Learner / Time</th>
                  <th className="px-5 py-2.5">Payment / Reference</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE8F2]">
                {filtered.slice(0, count).map((x) => {
                  const person = d.users?.[x.uid];
                  return (
                  <tr key={x.payment || x.reference} className="hover:bg-[#FAF9FC]">
                    <td className="px-5 py-3">
                      {person ? (
                        <>
                          <div className="font-medium text-[#141329] text-[13px]">{person.displayName}</div>
                          {person.email && <div className="text-[11px] text-[#64617A]">{person.email}</div>}
                        </>
                      ) : null}
                      <div className="font-mono text-[11px] text-[#7D7A94]">{x.uid}</div>
                      <div className="text-[11px] text-[#7D7A94] tabular-nums">{when(x.at)}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-mono text-[12px] text-[#141329]">
                        {x.payment || 'Awaiting confirmation'}
                      </div>
                      <div className="text-[11px] text-[#7D7A94]">
                        {x.reference}
                        {x.coupon ? ` · Coupon ${x.coupon}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge label={x.status} />
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      <div className="font-semibold text-[#141329]">{cash(x.amount)}</div>
                      {x.refunded > 0 ? (
                        <div className="text-[11px] text-[#B91C1C]">Refunded {cash(x.refunded)}</div>
                      ) : x.amount !== x.expected ? (
                        <div className="text-[11px] text-[#B45309]">Expected {cash(x.expected)}</div>
                      ) : null}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLearnerUid(x.uid);
                          resolverRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="text-[12px] font-medium text-[#4C2DD8] hover:underline cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > count && (
          <div className="px-5 py-3 border-t border-[#EAE8F2] text-center">
            <button type="button" className={ADMIN_BTN_SECONDARY} onClick={() => more(count + 25)}>
              Load more
            </button>
          </div>
        )}
      </section>

      {/* Access Controls */}
      <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#141329]">Access & checkout controls</h2>
            <p className="text-[12px] text-[#64617A] mt-0.5">
              Changes are versioned and logged to the audit trail.
            </p>
          </div>
          {stale && (
            <button type="button" className={ADMIN_BTN_SECONDARY} onClick={() => edit(d)}>
              Reload latest controls
            </button>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="text-[12px] font-medium text-[#45425C]">Audit reason for your next change</span>
          <input
            placeholder="Required (minimum 5 characters)"
            maxLength={200}
            value={reason}
            onChange={(e) => note(e.target.value)}
            className={ADMIN_INPUT}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#45425C]">Access mode</span>
            <select
              value={draft.mode}
              onChange={(e) => field('mode', e.target.value)}
              className={`${ADMIN_SELECT} w-full`}
            >
              <option value="open">Open · free for all</option>
              <option value="launch">Launch · free then paid</option>
              <option value="paid">Paid · stop new free places</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#45425C]">Fee (INR)</span>
            <input
              type="number"
              min="1"
              value={draft.price / 100 || ''}
              onChange={(e) => field('price', Number(e.target.value) * 100)}
              className={`${ADMIN_INPUT} tabular-nums`}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#45425C]">Free certificate limit</span>
            <input
              type="number"
              min="1"
              value={draft.limit || ''}
              onChange={(e) => field('limit', Number(e.target.value))}
              className={`${ADMIN_INPUT} tabular-nums`}
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[12px] font-medium text-[#45425C]">Dedicated Razorpay Payment Page URL</span>
          <input
            type="url"
            placeholder="https://pages.razorpay.com/pl_…/view"
            value={draft.page}
            onChange={(e) => field('page', e.target.value)}
            className={ADMIN_INPUT}
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            className={ADMIN_BTN_PRIMARY}
            disabled={locked}
            onClick={() =>
              void load('settings', {
                page: draft.page,
                mode: draft.mode,
                limit: draft.limit,
                price: draft.price,
              })
            }
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Save access settings
          </button>

          <details className="text-[12px] text-[#64617A]">
            <summary className="cursor-pointer font-medium text-[#4C2DD8]">Setup guide</summary>
            <ol className="space-y-1.5 mt-2 max-w-2xl list-decimal list-inside leading-relaxed">
              <li>Create a Learnbit Payment Page with customer-entered INR Amount and required field “Learnbit Reference”.</li>
              <li>Set success redirect to <span className="font-mono">https://learnbitofficial.netlify.app/payments</span>.</li>
              <li>Point webhook to <span className="font-mono">/api/billing/webhook</span> for payment.captured, payment.authorized, order.paid, payment.failed, payment.refunded, and refund.processed.</li>
              <li>Set <span className="font-mono">LEARNBIT_RAZORPAY_WEBHOOK_SECRET</span>, <span className="font-mono">LEARNBIT_RAZORPAY_KEY_ID</span>, and <span className="font-mono">LEARNBIT_RAZORPAY_KEY_SECRET</span> in Netlify.</li>
            </ol>
          </details>
        </div>
      </section>

      {/* Coupons & Complimentary Grants */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-4`}>
          <h2 className="text-[15px] font-semibold text-[#141329]">Coupons</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              aria-label="Coupon code"
              value={code}
              placeholder="Code"
              onChange={(e) => coupon(e.target.value)}
              className={ADMIN_INPUT}
            />
            <input
              aria-label="Rupees off"
              type="number"
              placeholder="INR off"
              value={discount}
              onChange={(e) => reduce(e.target.value)}
              className={ADMIN_INPUT}
            />
            <button
              type="button"
              disabled={locked}
              className={ADMIN_BTN_SECONDARY}
              onClick={() => void load('coupon', { code, discount: Number(discount) * 100 })}
            >
              Add coupon
            </button>
          </div>
          {d.coupons.length === 0 ? (
            <p className="text-[12px] text-[#7D7A94]">No active coupons.</p>
          ) : (
            <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
              {d.coupons.map((c) => (
                <div key={c.code} className="py-2.5 flex items-center justify-between text-[13px]">
                  <span>
                    <span className="font-mono font-medium text-[#141329]">{c.code}</span>
                    <span className="text-[#64617A]"> · {cash(c.discount)} off</span>
                  </span>
                  <button
                    type="button"
                    className="text-[12px] text-[#B91C1C] hover:underline cursor-pointer disabled:opacity-50"
                    disabled={locked}
                    onClick={() => void load('deleteCoupon', { code: c.code })}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-4`}>
          <h2 className="text-[15px] font-semibold text-[#141329]">Complimentary access</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              aria-label="Learner UID"
              value={uid}
              placeholder="Exact learner Firebase UID"
              onChange={(e) => grant(e.target.value)}
              className={`${ADMIN_INPUT} font-mono sm:flex-1`}
            />
            <button
              type="button"
              disabled={locked}
              className={ADMIN_BTN_SECONDARY}
              onClick={() => void load('grant', { uid })}
            >
              Grant access
            </button>
          </div>
          {d.grants.length === 0 ? (
            <p className="text-[12px] text-[#7D7A94]">No complimentary or manual grants active.</p>
          ) : (
            <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
              {d.grants.map((x) => {
                const meta = d.grantMeta?.[x];
                const person = d.users?.[x];
                return (
                  <div key={x} className="py-2.5 flex items-start justify-between gap-3 text-[13px]">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-medium text-[#141329] truncate">
                        {person?.displayName || x}
                        {person?.email ? <span className="text-[11px] font-normal text-[#64617A]"> · {person.email}</span> : null}
                      </div>
                      <div className="font-mono text-[11px] text-[#7D7A94] truncate">
                        {x}
                        {meta ? ` · ${meta.source.replace(/_/g, ' ')}` : ''}
                        {meta?.paymentRef ? ` · ${meta.paymentRef}` : ''}
                        {meta?.amount ? ` · ${cash(meta.amount)}` : ''}
                      </div>
                      {meta?.reason && (
                        <div className="text-[11px] text-[#64617A] truncate">{meta.reason}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="text-[12px] text-[#B91C1C] hover:underline cursor-pointer disabled:opacity-50 shrink-0"
                      disabled={locked}
                      onClick={() => void load('remove', { uid: x })}
                    >
                      Revoke
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Paused / Revoked Exam Access List */}
      {d.suspendedAccess && Object.keys(d.suspendedAccess).length > 0 && (
        <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-3`}>
          <h2 className="text-[15px] font-semibold text-[#141329]">
            Paused / Revoked Exam Access ({Object.keys(d.suspendedAccess).length})
          </h2>
          <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
            {Object.entries(d.suspendedAccess).map(([sUid, meta]) => {
              const person = d.users?.[sUid];
              return (
                <div key={sUid} className="py-2.5 flex items-start justify-between gap-3 text-[13px]">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-medium text-[#141329] truncate">
                      {person?.displayName || sUid}
                      {person?.email ? <span className="text-[11px] font-normal text-[#64617A]"> · {person.email}</span> : null}
                    </div>
                    <div className="font-mono text-[11px] text-[#7D7A94] truncate">{sUid} · {when(meta.at)}</div>
                    <div className="text-[11px] text-[#B91C1C]">{meta.reason}</div>
                  </div>
                  <button
                    type="button"
                    className="text-[12px] font-medium text-[#4C2DD8] hover:underline cursor-pointer disabled:opacity-50 shrink-0"
                    disabled={busy}
                    onClick={() => {
                      setSelectedLearnerUid(sUid);
                      resolverRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    Manage / Restore
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Change History */}
      <details className={`${ADMIN_SURFACE} px-5 py-4`}>
        <summary className="cursor-pointer text-[13px] font-semibold text-[#141329]">
          Change history ({d.audit.length})
        </summary>
        {d.audit.length === 0 ? (
          <p className="text-[12px] text-[#7D7A94] mt-3">No billing changes recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#EAE8F2] mt-3">
            {d.audit.map((a, i) => (
              <div key={i} className="py-2 text-[12px] flex flex-wrap justify-between gap-2">
                <span className="text-[#2B2942]">
                  <span className="font-medium">{a.action}</span> · {a.reason}
                </span>
                <span className="text-[#7D7A94] tabular-nums">
                  {a.actor} · {when(a.at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </details>
    </div>
  );
}
