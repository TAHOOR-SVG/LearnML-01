import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Gift,
  PauseCircle,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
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
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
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

type RevenueTab = 'access' | 'transactions' | 'coupons' | 'settings';

type GatewaySyncResult = {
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
};

type Data = Ledger & {
  connection: ReturnType<typeof configured>;
  summary: ReturnType<typeof offer>;
  users?: Record<string, { displayName: string; email: string }>;
  gatewaySyncResult?: GatewaySyncResult;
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

function downloadCsv(data: ReturnType<typeof buildRows>, users?: Data['users']) {
  const csv = [
    ['Time IST', 'Learner Name', 'Learner Email', 'UID', 'Reference', 'Payment', 'Status', 'Coupon', 'Amount INR', 'Expected INR', 'Refund INR'],
    ...data.map((r) => [
      when(r.at),
      users?.[r.uid]?.displayName || '',
      users?.[r.uid]?.email || '',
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
  const [tab, setTab] = useState<RevenueTab>('access');
  const [error, fail] = useState('');
  const [message, notify] = useState('');
  const [busy, spin] = useState(false);

  // Transactions tab state
  const [term, search] = useState('');
  const [filter, select] = useState('');
  const [verifyId, setVerifyId] = useState('');
  const [syncResult, setSyncResult] = useState<GatewaySyncResult | null>(null);
  const [count, more] = useState(25);

  // Selected learner for LearnerAccessControl
  const [selectedLearnerUid, setSelectedLearnerUid] = useState('');
  const resolverRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  // Coupons & Grants tab state (self-contained)
  const [couponCode, setCouponCode] = useState('');
  const [couponRupees, setCouponRupees] = useState('');
  const [couponNote, setCouponNote] = useState('');
  const [confirmRemoveCoupon, setConfirmRemoveCoupon] = useState<string | null>(null);

  const [grantUid, setGrantUid] = useState('');
  const [grantNote, setGrantNote] = useState('');
  const [confirmRevokeGrant, setConfirmRevokeGrant] = useState<string | null>(null);

  // Settings tab state
  const [settingsReason, setSettingsReason] = useState('');

  const showSuccess = useCallback((msg: string) => {
    notify(msg);
    fail('');
    window.setTimeout(() => {
      notify((cur) => (cur === msg ? '' : cur));
    }, 4500);
  }, []);

  const load = useCallback(async () => {
    if (adminUser?.role !== 'SUPER_ADMIN') return;
    const n = ++seq.current;
    try {
      const next = await adminFetch<Data>('/billing', {});
      if (n !== seq.current) return;
      set(next);
      edit((old) => (old && old.version !== next.version ? old : next));
      fail('');
    } catch (e) {
      fail((e as Error).message);
    }
  }, [adminUser?.role]);

  useEffect(() => {
    void load();
  }, [load, adminUser?.uid]);

  useLiveRefresh('billing users certificate examination', load, 20);

  const runBillingAction = async (
    action: string,
    fields: Record<string, unknown>,
    customReason: string,
    defaultReason: string,
    successMessage: string,
    onDone?: () => void,
  ) => {
    if (adminUser?.role !== 'SUPER_ADMIN' || !d) return;
    const resolvedReason = (customReason.trim() || defaultReason).slice(0, 200);
    if (resolvedReason.length < 5) {
      fail('Reason must be at least 5 characters.');
      return;
    }
    const n = ++seq.current;
    spin(true);
    fail('');
    notify('');
    try {
      const next = await adminFetch<Data>('/billing', {
        method: 'POST',
        body: JSON.stringify({
          action,
          version: draft?.version ?? d.version,
          reason: resolvedReason,
          ...fields,
        }),
      });
      if (n !== seq.current) return;
      set(next);
      edit(next);
      if (next.gatewaySyncResult) {
        setSyncResult(next.gatewaySyncResult);
      }
      onDone?.();
      showSuccess(successMessage);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      spin(false);
    }
  };

  const syncFromRazorpay = async () => {
    if (adminUser?.role !== 'SUPER_ADMIN' || !d) return;
    const n = ++seq.current;
    spin(true);
    fail('');
    notify('');
    try {
      const next = await adminFetch<Data>('/billing', {
        method: 'POST',
        body: JSON.stringify({
          action: 'syncRazorpay',
          version: draft?.version ?? d.version,
        }),
      });
      if (n !== seq.current) return;
      set(next);
      edit(next);
      const res = next.gatewaySyncResult || null;
      setSyncResult(res);
      const msg = res
        ? `Scanned ${res.scanned} Razorpay payments: auto-linked ${res.linkedCount}, ${res.unmatchedPayments.length} awaiting learner login or manual link.`
        : 'Razorpay sync completed.';
      showSuccess(msg);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      spin(false);
    }
  };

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
        <AdminPageHeader
          title="Revenue & Access"
          description="Real-time Razorpay payments, manual access controls, coupons, and pricing settings."
        />
        <div className={`${ADMIN_SURFACE} p-8 text-[13px] text-[#64617A] flex items-center justify-between gap-3`}>
          <span>{error || 'Loading live payment records…'}</span>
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
  const pendingCount = all.filter((r) => r.status === 'pending').length;
  const suspendedEntries = Object.entries(d.suspendedAccess || {});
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
  const quotaPct = d.limit > 0 ? Math.min(100, Math.round((d.summary.issued / d.limit) * 100)) : 0;

  const jumpToManageLearner = (targetUid: string) => {
    setSelectedLearnerUid(targetUid);
    setTab('access');
    window.setTimeout(() => {
      resolverRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleAddCoupon = () => {
    const normalized = couponCode.trim().toUpperCase();
    const rupeesNum = Number(couponRupees);
    if (!/^[A-Z0-9_-]{3,20}$/.test(normalized)) {
      fail('Coupon code must be 3–20 letters, numbers, underscores or hyphens.');
      return;
    }
    if (!Number.isInteger(rupeesNum) || rupeesNum < 1) {
      fail('Enter a whole rupee discount (at least ₹1).');
      return;
    }
    if (rupeesNum * 100 >= d.price) {
      fail(`Discount must be less than the exam fee (${cash(d.price)}). Use Complimentary Grant for ₹0 access.`);
      return;
    }
    void runBillingAction(
      'coupon',
      { code: normalized, discount: rupeesNum * 100 },
      couponNote,
      `Created promo coupon ${normalized} (₹${rupeesNum} off)`,
      `Coupon ${normalized} is now active (${cash(rupeesNum * 100)} off).`,
      () => {
        setCouponCode('');
        setCouponRupees('');
        setCouponNote('');
      },
    );
  };

  const handleRemoveCoupon = (targetCode: string) => {
    void runBillingAction(
      'deleteCoupon',
      { code: targetCode },
      couponNote,
      `Removed promo coupon ${targetCode}`,
      `Coupon ${targetCode} removed.`,
      () => {
        setConfirmRemoveCoupon(null);
      },
    );
  };

  const handleAddGrant = () => {
    const cleanUid = grantUid.trim();
    if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanUid)) {
      fail('Enter a valid learner Firebase UID.');
      return;
    }
    void runBillingAction(
      'grant',
      { uid: cleanUid, source: 'complimentary' },
      grantNote,
      `Admin granted exam access to ${cleanUid}`,
      `Exam access granted to ${cleanUid} and learner notified.`,
      () => {
        setGrantUid('');
        setGrantNote('');
      },
    );
  };

  const handleRevokeGrant = (targetUid: string) => {
    void runBillingAction(
      'remove',
      { uid: targetUid },
      grantNote,
      `Admin removed access grant for ${targetUid}`,
      `Exam access grant removed for ${targetUid}.`,
      () => {
        setConfirmRevokeGrant(null);
      },
    );
  };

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
        title="Revenue & Access Control"
        description={`Mode: ${d.mode.toUpperCase()} (${cash(d.price)}) · Webhook ${d.connection.webhook ? 'Connected' : 'Missing'} · Auto-Lookup ${d.connection.lookup ? 'Active' : 'Off'}`}
        actions={
          <>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6E4EE] bg-white text-[12px] font-medium text-[#45425C]">
              <span
                className={`w-2 h-2 rounded-full ${
                  live === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {live === 'connected' ? 'Live Sync' : 'Auto-Sync (20s)'}
            </span>
            <button
              type="button"
              className={ADMIN_BTN_SECONDARY}
              disabled={!filtered.length}
              onClick={() => downloadCsv(filtered, d.users)}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button type="button" className={ADMIN_BTN_SECONDARY} onClick={() => void load()}>
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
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
            label: 'Free places / Grants',
            value: `${d.summary.issued} / ${d.limit}`,
            hint: `${d.grants.length} manual grants · ${pendingCount} pending`,
            tone: 'accent',
          },
          { label: 'Total refunds', value: cash(totalRefunds), hint: `${d.coupons.length} active coupons` },
        ]}
      />

      {/* Clear Tab Navigation */}
      <nav
        aria-label="Revenue sections"
        className="flex flex-wrap gap-1.5 border-b border-[#E6E4EE] pb-3"
      >
        {(
          [
            { id: 'access', label: 'Manage Student Access', icon: Users, badge: d.grants.length + suspendedEntries.length },
            { id: 'transactions', label: 'Transactions', icon: ReceiptText, badge: all.length },
            { id: 'coupons', label: 'Coupons & Grants', icon: Tag, badge: d.coupons.length },
            { id: 'settings', label: 'Checkout Settings', icon: Settings },
          ] as Array<{ id: RevenueTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#141329] text-white shadow-xs'
                  : 'bg-white border border-[#E6E4EE] text-[#5B5872] hover:text-[#141329] hover:border-[#C7C2DC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                    active ? 'bg-white/15 text-white' : 'bg-[#F4F2FA] text-[#45425C]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: MANAGE STUDENT ACCESS + LIVE ANALYTICS */}
      {tab === 'access' && (
        <div className="space-y-6">
          <div ref={resolverRef}>
            <LearnerAccessControl
              selectedUid={selectedLearnerUid}
              onSelectUid={setSelectedLearnerUid}
              onUpdated={(kind, msg) => {
                if (kind === 'success') {
                  showSuccess(msg);
                  void load();
                } else {
                  fail(msg);
                }
              }}
            />
          </div>

          {/* Quick Live Snapshot: Recent Pending + Grants + Paused */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#141329]">
                    Recent checkouts &amp; waiting payments
                  </h2>
                  <p className="text-[12px] text-[#64617A]">
                    Click Manage on any learner to verify Razorpay ID or grant instant exam access.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('transactions')}
                  className="text-[12px] font-medium text-[#4C2DD8] hover:underline cursor-pointer shrink-0"
                >
                  View all →
                </button>
              </div>
              {all.length === 0 ? (
                <p className="text-[12px] text-[#7D7A94] py-4">No checkout activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
                  {all.slice(0, 6).map((x) => {
                    const person = d.users?.[x.uid];
                    return (
                      <div key={x.payment || x.reference} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                        <div className="min-w-0">
                          <div className="font-medium text-[#141329] truncate">
                            {person?.displayName || x.uid}
                          </div>
                          <div className="text-[11px] text-[#64617A] truncate">
                            {person?.email || x.reference} · {cash(x.amount)} · {when(x.at)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge label={x.status} />
                          <button
                            type="button"
                            onClick={() => jumpToManageLearner(x.uid)}
                            className="text-[12px] font-medium text-[#4C2DD8] hover:underline cursor-pointer"
                          >
                            Manage
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-3`}>
              <h2 className="text-[15px] font-semibold text-[#141329]">
                7-day net collections &amp; cohort usage
              </h2>
              <div className="h-[175px] w-full">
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
                      width={38}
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
                    <Bar dataKey="netInr" fill="#5B38F5" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="pt-2 border-t border-[#EAE8F2] space-y-1.5">
                <div className="flex justify-between text-[12px] text-[#45425C]">
                  <span>Free launch places ({d.summary.issued} issued, {d.summary.held} held)</span>
                  <span className="font-semibold tabular-nums">{d.summary.available} left</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1EFF6] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#5B38F5] transition-[width]"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSACTIONS LEDGER */}
      {tab === 'transactions' && (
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
                placeholder="Search name, email, UID, pay_…"
                value={term}
                onChange={(e) => search(e.target.value)}
                className={`${ADMIN_INPUT} pl-8 py-1.5`}
              />
            </div>
          </div>

          {d.connection.lookup && (
            <div className="px-5 py-3 bg-[#FAF9FC] border-b border-[#EAE8F2] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  aria-label="Verify Razorpay payment ID"
                  placeholder="Paste Razorpay payment ID (pay_…) to sync directly"
                  value={verifyId}
                  onChange={(e) => setVerifyId(e.target.value)}
                  className={`${ADMIN_INPUT} sm:flex-1 font-mono`}
                />
                <button
                  type="button"
                  disabled={!verifyId.trim() || busy}
                  className={ADMIN_BTN_SECONDARY}
                  onClick={() =>
                    void runBillingAction(
                      'verify',
                      { id: verifyId.trim() },
                      '',
                      'Verified payment receipt via Razorpay API',
                      `Payment ${verifyId.trim()} verified & synced.`,
                      () => setVerifyId(''),
                    )
                  }
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify by ID
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void syncFromRazorpay()}
                  className={ADMIN_BTN_ACCENT}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  Sync Past Razorpay Payments
                </button>
              </div>

              {syncResult && syncResult.unmatchedPayments.length > 0 && (
                <div className="rounded-lg border border-[#E6E4EE] bg-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#141329]">
                      Unmatched captured payments from Razorpay ({syncResult.unmatchedPayments.length})
                    </span>
                    <span className="text-[11px] text-[#64617A]">
                      Auto-links once these learners sign in, or copy a Payment ID to link manually in Access Control.
                    </span>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
                    {syncResult.unmatchedPayments.map((up) => (
                      <div key={up.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-[#141329]">{up.id}</span>
                          {up.email && <span className="ml-2 text-[#45425C]">{up.email}</span>}
                          <span className="ml-2 text-[#7D7A94]">{when(up.at)}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-[#141329] tabular-nums">{cash(up.amount)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyId(up.id);
                              setTab('access');
                              setTimeout(() => {
                                resolverRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }, 60);
                            }}
                            className="text-[11px] font-semibold text-[#4C2DD8] hover:underline cursor-pointer"
                          >
                            Link in Access Control →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
                            onClick={() => jumpToManageLearner(x.uid)}
                            className="text-[12px] font-medium text-[#4C2DD8] hover:underline cursor-pointer"
                          >
                            Manage Access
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
      )}

      {/* TAB 3: COUPONS & GRANTS (FULLY SELF-CONTAINED) */}
      {tab === 'coupons' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Coupons Card */}
            <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-4`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#141329]">Discount Coupons</h2>
                  <p className="text-[12px] text-[#64617A] mt-0.5">
                    Current exam fee is <strong>{cash(d.price)}</strong>. Coupons reduce checkout price immediately.
                  </p>
                </div>
                <StatusBadge label={`${d.coupons.length} active`} tone="violet" />
              </div>

              <div className="rounded-xl border border-[#E6E4EE] bg-[#FAF9FC] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium text-[#45425C]">Coupon code</span>
                    <input
                      aria-label="Coupon code"
                      value={couponCode}
                      maxLength={20}
                      placeholder="e.g. LAUNCH30"
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      className={`${ADMIN_INPUT} font-mono uppercase`}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium text-[#45425C]">Discount (INR off)</span>
                    <input
                      aria-label="Discount in INR"
                      type="number"
                      min="1"
                      max={Math.max(1, d.price / 100 - 1)}
                      placeholder={`1–${Math.max(1, d.price / 100 - 1)}`}
                      value={couponRupees}
                      onChange={(e) => setCouponRupees(e.target.value)}
                      className={`${ADMIN_INPUT} tabular-nums`}
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">
                    Audit note <span className="text-[#8A87A0] font-normal">(optional — auto-filled if blank)</span>
                  </span>
                  <input
                    aria-label="Coupon audit note"
                    maxLength={200}
                    placeholder="e.g. Campus launch promo discount"
                    value={couponNote}
                    onChange={(e) => setCouponNote(e.target.value)}
                    className={ADMIN_INPUT}
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAddCoupon}
                  className={ADMIN_BTN_ACCENT}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Coupon
                </button>
              </div>

              {d.coupons.length === 0 ? (
                <p className="text-[12px] text-[#7D7A94] py-2">No active coupons right now.</p>
              ) : (
                <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
                  {d.coupons.map((c) => {
                    const confirming = confirmRemoveCoupon === c.code;
                    return (
                      <div key={c.code} className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                        <div>
                          <span className="font-mono font-semibold text-[#141329]">{c.code}</span>
                          <span className="text-[#64617A]">
                            {' '}
                            · {cash(c.discount)} off (Final: {cash(Math.max(0, d.price - c.discount))})
                          </span>
                        </div>
                        {confirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRemoveCoupon(c.code)}
                              className={ADMIN_BTN_DANGER}
                            >
                              Confirm Remove
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRemoveCoupon(null)}
                              className={ADMIN_BTN_SECONDARY}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmRemoveCoupon(c.code)}
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#B91C1C] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Complimentary & Manual Grants Card */}
            <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-4`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#141329]">Active Access Grants</h2>
                  <p className="text-[12px] text-[#64617A] mt-0.5">
                    Give free or manual exam access by UID, or revoke an existing grant anytime.
                  </p>
                </div>
                <StatusBadge label={`${d.grants.length} active`} tone="emerald" />
              </div>

              <div className="rounded-xl border border-[#E6E4EE] bg-[#FAF9FC] p-4 space-y-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">Learner Firebase UID</span>
                  <input
                    aria-label="Learner UID"
                    value={grantUid}
                    placeholder="Paste exact UID or use Student Search in tab 1"
                    onChange={(e) => setGrantUid(e.target.value)}
                    className={`${ADMIN_INPUT} font-mono`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">
                    Grant note <span className="text-[#8A87A0] font-normal">(optional — auto-filled if blank)</span>
                  </span>
                  <input
                    aria-label="Grant audit note"
                    maxLength={200}
                    placeholder="e.g. Scholarship / Verified UPI payment"
                    value={grantNote}
                    onChange={(e) => setGrantNote(e.target.value)}
                    className={ADMIN_INPUT}
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAddGrant}
                  className={ADMIN_BTN_PRIMARY}
                >
                  <Gift className="w-3.5 h-3.5" />
                  Grant Free Exam Access
                </button>
              </div>

              {d.grants.length === 0 ? (
                <p className="text-[12px] text-[#7D7A94] py-2">No complimentary or manual grants active.</p>
              ) : (
                <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
                  {d.grants.map((x) => {
                    const meta = d.grantMeta?.[x];
                    const person = d.users?.[x];
                    const confirming = confirmRevokeGrant === x;
                    return (
                      <div key={x} className="py-3 flex flex-wrap items-start justify-between gap-3 text-[13px]">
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
                        {confirming ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRevokeGrant(x)}
                              className={ADMIN_BTN_DANGER}
                            >
                              Confirm Revoke
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRevokeGrant(null)}
                              className={ADMIN_BTN_SECONDARY}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmRevokeGrant(x)}
                            className="text-[12px] font-medium text-[#B91C1C] hover:underline cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Paused / Revoked Exam Access List */}
          {suspendedEntries.length > 0 && (
            <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-3`}>
              <div className="flex items-center gap-2">
                <PauseCircle className="w-4 h-4 text-[#B91C1C]" />
                <h2 className="text-[15px] font-semibold text-[#141329]">
                  Paused / Revoked Exam Access ({suspendedEntries.length})
                </h2>
              </div>
              <div className="divide-y divide-[#EAE8F2] border-t border-[#EAE8F2]">
                {suspendedEntries.map(([sUid, meta]) => {
                  const person = d.users?.[sUid];
                  return (
                    <div key={sUid} className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium text-[#141329] truncate">
                          {person?.displayName || sUid}
                          {person?.email ? <span className="text-[11px] font-normal text-[#64617A]"> · {person.email}</span> : null}
                        </div>
                        <div className="font-mono text-[11px] text-[#7D7A94] truncate">{sUid} · {when(meta.at)}</div>
                        <div className="text-[11px] text-[#B91C1C]">{meta.reason}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runBillingAction(
                              'restoreAccess',
                              { uid: sUid },
                              '',
                              `Admin restored exam access for ${sUid}`,
                              `Exam access restored for ${person?.displayName || sUid}.`,
                            )
                          }
                          className={ADMIN_BTN_ACCENT}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Restore Access
                        </button>
                        <button
                          type="button"
                          className={ADMIN_BTN_SECONDARY}
                          onClick={() => jumpToManageLearner(sUid)}
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 4: CHECKOUT SETTINGS & AUDIT LOG */}
      {tab === 'settings' && (
        <div className="space-y-5">
          <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#141329]">Pricing &amp; Razorpay Checkout</h2>
                <p className="text-[12px] text-[#64617A] mt-0.5">
                  Configure how final assessment access works across Learnbit.
                </p>
              </div>
              {stale && (
                <button type="button" className={ADMIN_BTN_SECONDARY} onClick={() => edit(d)}>
                  Reload latest values
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-[12px] font-medium text-[#45425C]">Access mode</span>
                <select
                  value={draft.mode}
                  onChange={(e) => edit({ ...draft, mode: e.target.value as Data['mode'] })}
                  className={`${ADMIN_SELECT} w-full`}
                >
                  <option value="open">Open · free for all</option>
                  <option value="launch">Launch · free cohort then paid</option>
                  <option value="paid">Paid · ₹{draft.price / 100} checkout required</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-[12px] font-medium text-[#45425C]">Exam Fee (INR)</span>
                <input
                  type="number"
                  min="1"
                  value={draft.price / 100 || ''}
                  onChange={(e) => edit({ ...draft, price: Number(e.target.value) * 100 })}
                  className={`${ADMIN_INPUT} tabular-nums`}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[12px] font-medium text-[#45425C]">Free certificate limit</span>
                <input
                  type="number"
                  min="1"
                  value={draft.limit || ''}
                  onChange={(e) => edit({ ...draft, limit: Number(e.target.value) })}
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
                onChange={(e) => edit({ ...draft, page: e.target.value })}
                className={ADMIN_INPUT}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[12px] font-medium text-[#45425C]">
                Audit reason <span className="text-[#8A87A0] font-normal">(optional — auto-filled if blank)</span>
              </span>
              <input
                placeholder="e.g. Enabled ₹99 paid certification mode"
                maxLength={200}
                value={settingsReason}
                onChange={(e) => setSettingsReason(e.target.value)}
                className={ADMIN_INPUT}
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                className={ADMIN_BTN_PRIMARY}
                disabled={busy || stale}
                onClick={() =>
                  void runBillingAction(
                    'settings',
                    {
                      page: draft.page,
                      mode: draft.mode,
                      limit: draft.limit,
                      price: draft.price,
                    },
                    settingsReason,
                    `Updated billing mode (${draft.mode}, ₹${draft.price / 100})`,
                    'Checkout & pricing settings saved.',
                    () => setSettingsReason(''),
                  )
                }
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Save Checkout Settings
              </button>

              <details className="text-[12px] text-[#64617A]">
                <summary className="cursor-pointer font-medium text-[#4C2DD8]">Razorpay Setup Guide</summary>
                <ol className="space-y-1.5 mt-2 max-w-2xl list-decimal list-inside leading-relaxed">
                  <li>Create a Razorpay Payment Page with customer-entered INR Amount and required field “Learnbit Reference”.</li>
                  <li>Set success redirect to <span className="font-mono">https://learnbitofficial.netlify.app/payments</span> (automatically verifies &amp; opens exam!).</li>
                  <li>Point webhook to <span className="font-mono">/api/billing/webhook</span> for payment.captured, payment.authorized, order.paid, payment.failed, payment.refunded, and refund.processed.</li>
                  <li>Set <span className="font-mono">LEARNBIT_RAZORPAY_WEBHOOK_SECRET</span>, <span className="font-mono">LEARNBIT_RAZORPAY_KEY_ID</span>, and <span className="font-mono">LEARNBIT_RAZORPAY_KEY_SECRET</span> in Netlify.</li>
                </ol>
              </details>
            </div>
          </section>

          <details className={`${ADMIN_SURFACE} px-5 py-4`}>
            <summary className="cursor-pointer text-[13px] font-semibold text-[#141329]">
              Billing Change History ({d.audit.length})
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
      )}
    </div>
  );
}
