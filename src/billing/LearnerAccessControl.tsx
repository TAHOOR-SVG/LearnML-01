import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  PauseCircle,
  PlayCircle,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  adminFetch,
  fetchAdminUserBilling,
  fetchAdminUsers,
  resetAdminExamCooldown,
  type AdminUserBillingSummary,
  type InspectedRazorpayPayment,
} from '../admin/services/adminApi';
import { StatusBadge } from '../admin/components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
} from '../admin/components/AdminPageShell';
import { cash, when } from './student';

const COURSE_ID = 'ml-foundations-and-applications';

type ActionTab = 'grant' | 'razorpay' | 'offline' | 'manage';

const ACCESS_META: Record<
  AdminUserBillingSummary['access'],
  { label: string; tone: 'emerald' | 'amber' | 'rose' | 'violet' | 'neutral'; summary: string }
> = {
  paid: {
    label: 'Paid · Unlocked',
    tone: 'emerald',
    summary: 'Verified payment recorded. Student can start the final assessment.',
  },
  grant: {
    label: 'Granted · Unlocked',
    tone: 'violet',
    summary: 'Manual or complimentary access active. Student can start the final assessment.',
  },
  open: {
    label: 'Open (Free Mode)',
    tone: 'emerald',
    summary: 'Platform is currently in open free mode; all eligible students can test.',
  },
  free: {
    label: 'Free Cohort Available',
    tone: 'emerald',
    summary: 'Free launch cohort seats are currently available for this student.',
  },
  reserved: {
    label: 'Seat Reserved',
    tone: 'violet',
    summary: 'Student currently holds a launch cohort seat reservation.',
  },
  waiting: {
    label: 'Waiting (Full Cohort)',
    tone: 'amber',
    summary: 'Free launch seats are currently held by active attempts.',
  },
  checkout: {
    label: 'Locked · Needs Payment',
    tone: 'amber',
    summary: 'Student must pay or receive admin access to unlock the final assessment.',
  },
  suspended: {
    label: 'Paused · Revoked',
    tone: 'rose',
    summary: 'Exam access is paused by admin. Student cannot start or pay again until restored.',
  },
};

export interface LearnerAccessControlProps {
  /** Lock to a specific learner UID (used on Admin User Workspace). */
  uid?: string;
  /** Controlled selection when embedded in Revenue & Billing. */
  selectedUid?: string;
  onSelectUid?: (uid: string) => void;
  /** Called after any mutation so parent ledger / user detail refreshes. */
  onUpdated?: (kind: 'success' | 'error', message: string) => void;
}

export function LearnerAccessControl({
  uid: fixedUid,
  selectedUid,
  onSelectUid,
  onUpdated,
}: LearnerAccessControlProps) {
  const [internalUid, setInternalUid] = useState(fixedUid || '');
  const activeUid = fixedUid || selectedUid || internalUid;

  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<Array<{ uid: string; displayName: string; email: string }>>([]);
  const [searching, setSearching] = useState(false);

  const [summary, setSummary] = useState<AdminUserBillingSummary | null>(null);
  const [learnerLabel, setLearnerLabel] = useState<{ displayName: string; email: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [tab, setTab] = useState<ActionTab>('grant');
  const [reason, setReason] = useState('');

  // Grant form
  const [grantSource, setGrantSource] = useState<'manual_payment' | 'complimentary'>('manual_payment');
  const [grantRef, setGrantRef] = useState('');
  const [grantAmountRupees, setGrantAmountRupees] = useState('99');

  // Razorpay inspect & link form
  const [rzpId, setRzpId] = useState('');
  const [inspected, setInspected] = useState<InspectedRazorpayPayment | null>(null);

  // Offline / manual receipt form
  const [offlineRef, setOfflineRef] = useState('');
  const [offlineRupees, setOfflineRupees] = useState('99');

  // Refund inline
  const [refundTarget, setRefundTarget] = useState<{ id: string; maxPaise: number; rupees: string } | null>(null);

  const emit = useCallback(
    (kind: 'success' | 'error', text: string) => {
      setLocalMsg({ kind, text });
      onUpdated?.(kind, text);
      if (kind === 'success') {
        window.setTimeout(() => {
          setLocalMsg((cur) => (cur?.text === text ? null : cur));
        }, 4500);
      }
    },
    [onUpdated],
  );

  const loadSummary = useCallback(async (targetUid: string) => {
    if (!targetUid) {
      setSummary(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchAdminUserBilling(targetUid);
      setSummary(res);
    } catch (err) {
      setSummary(null);
      emit('error', err instanceof Error ? err.message : 'Unable to load learner billing details.');
    } finally {
      setLoading(false);
    }
  }, [emit]);

  useEffect(() => {
    if (activeUid) {
      void loadSummary(activeUid);
      setInspected(null);
      setRefundTarget(null);
    }
  }, [activeUid, loadSummary]);

  // Search learners by email, name, or UID when not fixed to a single user
  useEffect(() => {
    if (fixedUid) return;
    const term = query.trim();
    if (term.length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetchAdminUsers({ search: term, page: 1, limit: 10 });
        if (!cancelled) {
          setMatches(
            (res.users || []).map((u) => ({
              uid: u.uid,
              displayName: u.displayName || 'Learnbit Student',
              email: u.email || '',
            })),
          );
        }
      } catch {
        if (!cancelled) setMatches([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fixedUid, query]);

  const chooseLearner = (u: { uid: string; displayName: string; email: string }) => {
    setLearnerLabel({ displayName: u.displayName, email: u.email });
    setQuery('');
    setMatches([]);
    if (onSelectUid) onSelectUid(u.uid);
    else setInternalUid(u.uid);
  };

  const runAction = async (
    payload: Record<string, unknown>,
    successMsg: string,
    opts?: { skipReason?: boolean; defaultReason?: string; onSuccess?: (res: { inspectedPayment?: InspectedRazorpayPayment }) => void },
  ) => {
    const resolvedReason = reason.trim() || opts?.defaultReason || `Admin action (${String(payload.action || 'update')}) on ${activeUid}`;
    if (!opts?.skipReason && resolvedReason.length < 5) {
      emit('error', 'Enter an audit reason (minimum 5 characters) before applying this action.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch<{ inspectedPayment?: InspectedRazorpayPayment }>('/billing', {
        method: 'POST',
        body: JSON.stringify({
          version: summary?.version,
          reason: resolvedReason.slice(0, 200),
          uid: activeUid,
          ...payload,
        }),
      });
      if (opts?.onSuccess) {
        opts.onSuccess(res);
      } else {
        setReason('');
        emit('success', successMsg);
        await loadSummary(activeUid);
      }
    } catch (err) {
      emit('error', err instanceof Error ? err.message : 'Unable to apply billing action.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetCooldown = async () => {
    if (!activeUid) return;
    const resolvedReason = reason.trim() || `Admin cleared exam cooldown for ${activeUid}`;
    setBusy(true);
    try {
      await resetAdminExamCooldown(activeUid, COURSE_ID, resolvedReason);
      setReason('');
      emit('success', 'Exam cooldown cleared for this learner.');
      await loadSummary(activeUid);
    } catch (err) {
      emit('error', err instanceof Error ? err.message : 'Unable to reset exam cooldown.');
    } finally {
      setBusy(false);
    }
  };

  const statusMeta = summary ? ACCESS_META[summary.access] : null;
  const hasCooldown = Boolean(
    summary?.eligibility?.cooldownUntil && Date.parse(summary.eligibility.cooldownUntil) > Date.now(),
  );

  return (
    <section className={`${ADMIN_SURFACE} p-5 sm:p-6 space-y-5`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#141329]">
            {fixedUid ? 'Payments & Exam Access Control' : 'Verify Payment & Manage Student Access'}
          </h2>
          <p className="text-[12px] text-[#64617A] mt-0.5 leading-relaxed">
            Manually unlock, inspect Razorpay receipts, pause/revoke access, record refunds, release stuck holds, or reset exam cooldowns. Every change is audit-logged and notifies the student.
          </p>
        </div>
        {activeUid && (
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadSummary(activeUid)}
            className={ADMIN_BTN_SECONDARY}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
      </div>

      {/* Learner Search Picker (shown on Revenue page when not pinned to a single user) */}
      {!fixedUid && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A87A0] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Find student by email, name, or UID"
              placeholder="Search student by email, name, or paste exact Firebase UID…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && /^[a-zA-Z0-9_-]{6,128}$/.test(query.trim()) && matches.length === 0) {
                  chooseLearner({ uid: query.trim(), displayName: 'Direct UID Lookup', email: '' });
                }
              }}
              className={`${ADMIN_INPUT} pl-9`}
            />
          </div>

          {searching && <p className="text-[12px] text-[#7D7A94]">Searching learners…</p>}
          {matches.length > 0 && (
            <div className="border border-[#E6E4EE] rounded-lg divide-y divide-[#EAE8F2] bg-white overflow-hidden">
              {matches.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => chooseLearner(u)}
                  className="w-full px-4 py-2.5 text-left hover:bg-[#FAF9FC] flex flex-wrap items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#141329] truncate">{u.displayName}</div>
                    <div className="text-[12px] text-[#64617A] truncate">{u.email || 'No email recorded'}</div>
                  </div>
                  <span className="font-mono text-[11px] text-[#7D7A94] shrink-0">{u.uid}</span>
                </button>
              ))}
            </div>
          )}
          {query.trim().length >= 6 && !searching && matches.length === 0 && /^[a-zA-Z0-9_-]{6,128}$/.test(query.trim()) && (
            <button
              type="button"
              onClick={() => chooseLearner({ uid: query.trim(), displayName: 'Direct UID Lookup', email: '' })}
              className="text-[12px] font-medium text-[#4C2DD8] hover:underline cursor-pointer"
            >
              Load UID directly: <span className="font-mono">{query.trim()}</span>
            </button>
          )}
        </div>
      )}

      {localMsg && (
        <div
          role={localMsg.kind === 'error' ? 'alert' : 'status'}
          className={`px-3.5 py-2.5 rounded-lg border text-[12px] font-medium ${
            localMsg.kind === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          {localMsg.text}
        </div>
      )}

      {!activeUid ? (
        <div className="rounded-lg border border-dashed border-[#DCD9E8] bg-[#FAF9FC] p-8 text-center text-[13px] text-[#64617A]">
          Search for a student by email, name, or UID above (or click <strong>Manage</strong> on any row in the transactions table) to verify their payment and control exam access.
        </div>
      ) : loading && !summary ? (
        <div className="rounded-lg bg-[#FAF9FC] border border-[#E6E4EE] p-6 text-[13px] text-[#64617A]">
          Loading learner billing & exam access status…
        </div>
      ) : summary ? (
        <div className="space-y-5">
          {/* Active Learner Summary Header */}
          <div className="rounded-xl border border-[#E6E4EE] bg-[#FAF9FC] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {learnerLabel && !fixedUid && (
                  <span className="text-[14px] font-semibold text-[#141329] truncate">
                    {learnerLabel.displayName}
                  </span>
                )}
                {statusMeta && <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />}
              </div>
              {learnerLabel?.email && !fixedUid && (
                <p className="text-[12px] text-[#45425C] truncate">{learnerLabel.email}</p>
              )}
              <p className="text-[11px] font-mono text-[#7D7A94] break-all">UID: {summary.uid}</p>
              {statusMeta && <p className="text-[12px] text-[#64617A]">{statusMeta.summary}</p>}
              {summary.eligibility && (
                <p className="text-[12px] text-[#45425C]">
                  <span className="font-medium">Exam eligibility:</span> {summary.eligibility.statusMessage}
                </p>
              )}
            </div>
            {!fixedUid && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link to={`/admin/users/${encodeURIComponent(summary.uid)}`} className={ADMIN_BTN_SECONDARY}>
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectUid) onSelectUid('');
                    else setInternalUid('');
                    setSummary(null);
                    setLearnerLabel(null);
                  }}
                  className={ADMIN_BTN_SECONDARY}
                >
                  Change
                </button>
              </div>
            )}
          </div>

          {/* Grant / Pause Metadata Badges */}
          {summary.grantMeta && (
            <div className="rounded-lg border border-[#DDD5FE] bg-[#F6F3FF] px-4 py-3 text-[12px] text-[#35208A] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Active Grant</strong> ({summary.grantMeta.source.replace(/_/g, ' ')})
                {summary.grantMeta.amount ? ` · ${cash(summary.grantMeta.amount)}` : ''}
                {summary.grantMeta.paymentRef ? ` · Ref: ${summary.grantMeta.paymentRef}` : ''}
                {` · ${summary.grantMeta.reason}`}
              </span>
              <span className="text-[11px] text-[#5C45BD] tabular-nums">
                {when(summary.grantMeta.grantedAt)}
              </span>
            </div>
          )}

          {summary.suspendedMeta && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[12px] text-[#991B1B] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Exam Access Paused:</strong> {summary.suspendedMeta.reason}
              </span>
              <span className="text-[11px] tabular-nums">{when(summary.suspendedMeta.at)}</span>
            </div>
          )}

          {/* Action Tabs */}
          <div className="border-b border-[#E6E4EE] flex flex-wrap gap-1">
            {(
              [
                { id: 'grant', label: 'Grant / Unlock', icon: Unlock },
                { id: 'razorpay', label: 'Verify Razorpay ID', icon: Link2 },
                { id: 'offline', label: 'Record Manual Payment', icon: ReceiptText },
                { id: 'manage', label: 'Revoke / Hold / Cooldown', icon: PauseCircle },
              ] as Array<{ id: ActionTab; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#5B38F5] text-[#4C2DD8]'
                      : 'border-transparent text-[#64617A] hover:text-[#141329]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Shared Audit Reason */}
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#45425C]">
              Reason / verification note <span className="text-[#8A87A0] font-normal">(optional — auto-logged to audit trail)</span>
            </span>
            <input
              placeholder="e.g. Verified ₹99 Razorpay screenshot on WhatsApp / UPI UTR matched"
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>

          {/* Tab Body */}
          {tab === 'grant' && (
            <div className="rounded-lg border border-[#E6E4EE] p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">Grant type</span>
                  <select
                    value={grantSource}
                    onChange={(e) => setGrantSource(e.target.value as 'manual_payment' | 'complimentary')}
                    className={`${ADMIN_SELECT} w-full`}
                  >
                    <option value="manual_payment">Payment verified manually</option>
                    <option value="complimentary">Complimentary / free access</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">Payment ref / UTR (optional)</span>
                  <input
                    placeholder="pay_… or UTR"
                    value={grantRef}
                    onChange={(e) => setGrantRef(e.target.value)}
                    className={`${ADMIN_INPUT} font-mono`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">Amount INR (optional)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="99"
                    value={grantAmountRupees}
                    onChange={(e) => setGrantAmountRupees(e.target.value)}
                    className={`${ADMIN_INPUT} tabular-nums`}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const parsedAmount = Math.round(Number(grantAmountRupees) * 100);
                    void runAction(
                      {
                        action: 'grant',
                        source: grantSource,
                        paymentRef: grantRef.trim(),
                        amount: grantSource === 'manual_payment' && parsedAmount > 0 ? parsedAmount : undefined,
                      },
                      'Exam access granted and student notified.',
                    );
                  }}
                  className={ADMIN_BTN_ACCENT}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Grant Exam Access
                </button>
                <span className="text-[11px] text-[#7D7A94]">
                  Immediately unlocks the final exam for this account and lifts any billing pause.
                </span>
              </div>
            </div>
          )}

          {tab === 'razorpay' && (
            <div className="rounded-lg border border-[#E6E4EE] p-4 space-y-4">
              {!summary.connection.lookup && (
                <p className="text-[12px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                  Razorpay API lookup keys are not configured in this environment. Use the <strong>Record Manual Payment</strong> or <strong>Grant / Unlock</strong> tab after checking your Razorpay Dashboard.
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  placeholder="Razorpay Payment ID (e.g. pay_Q1abc123XYZ)"
                  value={rzpId}
                  onChange={(e) => {
                    setRzpId(e.target.value);
                    setInspected(null);
                  }}
                  className={`${ADMIN_INPUT} font-mono sm:flex-1`}
                />
                <button
                  type="button"
                  disabled={busy || !rzpId.trim() || !summary.connection.lookup}
                  onClick={() =>
                    void runAction(
                      { action: 'inspectPayment', id: rzpId.trim() },
                      '',
                      {
                        skipReason: true,
                        onSuccess: (res) => {
                          if (res.inspectedPayment) setInspected(res.inspectedPayment);
                        },
                      },
                    )
                  }
                  className={ADMIN_BTN_SECONDARY}
                >
                  <Search className="w-3.5 h-3.5" />
                  Inspect on Razorpay
                </button>
              </div>

              {inspected && (
                <div className="rounded-lg border border-[#DCD9E8] bg-[#FAF9FC] p-4 space-y-3 text-[12px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#141329]">{inspected.id}</span>
                    <StatusBadge label={inspected.status} />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <span className="text-[#7D7A94] block">Amount</span>
                      <span className="font-semibold text-[#141329] tabular-nums">{cash(inspected.amount)}</span>
                    </div>
                    <div>
                      <span className="text-[#7D7A94] block">Captured</span>
                      <span className="font-semibold text-[#141329]">{inspected.captured ? 'Yes' : 'No'}</span>
                    </div>
                    <div>
                      <span className="text-[#7D7A94] block">Refunded</span>
                      <span className="font-semibold text-[#141329] tabular-nums">{cash(inspected.refunded)}</span>
                    </div>
                    <div>
                      <span className="text-[#7D7A94] block">Payer Email</span>
                      <span className="font-medium text-[#141329] truncate block">{inspected.email || '—'}</span>
                    </div>
                  </div>
                  {inspected.alreadyLinkedUid && inspected.alreadyLinkedUid !== summary.uid && (
                    <p className="text-[#B91C1C] font-medium">
                      Warning: This payment is already linked to another learner ({inspected.alreadyLinkedUid}).
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={
                      busy ||
                      Boolean(inspected.alreadyLinkedUid && inspected.alreadyLinkedUid !== summary.uid)
                    }
                    onClick={() =>
                      void runAction(
                        { action: 'linkPayment', id: inspected.id },
                        `Payment ${inspected.id} linked and exam access unlocked.`,
                      )
                    }
                    className={ADMIN_BTN_PRIMARY}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Link & Unlock Exam for This Learner
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'offline' && (
            <div className="rounded-lg border border-[#E6E4EE] p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">Payment / UTR / Receipt ID</span>
                  <input
                    placeholder="UTR or Razorpay payment ID"
                    value={offlineRef}
                    onChange={(e) => setOfflineRef(e.target.value)}
                    className={`${ADMIN_INPUT} font-mono`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium text-[#45425C]">Verified amount (INR)</span>
                  <input
                    type="number"
                    min="1"
                    value={offlineRupees}
                    onChange={(e) => setOfflineRupees(e.target.value)}
                    className={`${ADMIN_INPUT} tabular-nums`}
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={busy || offlineRef.trim().length < 4 || Number(offlineRupees) < 1}
                onClick={() =>
                  void runAction(
                    {
                      action: 'linkOfflinePayment',
                      paymentRef: offlineRef.trim(),
                      amount: Math.round(Number(offlineRupees) * 100),
                    },
                    'Manual payment receipt recorded and exam unlocked.',
                  )
                }
                className={ADMIN_BTN_PRIMARY}
              >
                <ReceiptText className="w-3.5 h-3.5" />
                Record Receipt & Unlock Exam
              </button>
            </div>
          )}

          {tab === 'manage' && (
            <div className="rounded-lg border border-[#E6E4EE] p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {summary.hasGrant && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction({ action: 'remove' }, 'Manual/complimentary grant removed.')
                    }
                    className={ADMIN_BTN_DANGER}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Grant
                  </button>
                )}

                {summary.isSuspended ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction({ action: 'restoreAccess' }, 'Exam access restored and student notified.')
                    }
                    className={ADMIN_BTN_ACCENT}
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    Restore Exam Access
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        { action: 'suspendAccess' },
                        'Exam access paused. Student will be asked to contact support instead of paying again.',
                      )
                    }
                    className={ADMIN_BTN_DANGER}
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    Pause / Revoke Exam Access
                  </button>
                )}

                {summary.hold && !summary.hold.certificate && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction({ action: 'releaseHold' }, 'Stuck launch seat hold released.')
                    }
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Release Seat Hold
                  </button>
                )}

                {hasCooldown && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResetCooldown()}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Exam Cooldown
                  </button>
                )}
              </div>
              <p className="text-[12px] text-[#7D7A94]">
                Pausing access blocks new exam starts even if the student has an earlier paid receipt or launch seat (useful for disputes, refunds, or wrong-account payments).
              </p>
            </div>
          )}

          {/* Receipts recorded for this learner */}
          <div className="space-y-2">
            <h3 className="text-[13px] font-semibold text-[#141329]">
              Recorded receipts ({summary.receipts.length})
            </h3>
            {summary.receipts.length === 0 ? (
              <p className="text-[12px] text-[#7D7A94]">No payment receipts recorded for this account yet.</p>
            ) : (
              <div className="border border-[#E6E4EE] rounded-lg divide-y divide-[#EAE8F2] overflow-hidden">
                {summary.receipts.map((r) => {
                  const remaining = Math.max(0, r.amount - r.refunded);
                  return (
                    <div key={r.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-medium text-[#141329]">{r.id}</span>
                          <StatusBadge label={r.refunded >= r.amount ? 'refunded' : r.status} />
                          {r.source && (
                            <span className="text-[11px] text-[#7D7A94]">
                              {r.source.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7D7A94] tabular-nums">
                          {when(r.at)} · {cash(r.amount)}
                          {r.refunded > 0 ? ` · Refunded ${cash(r.refunded)}` : ''}
                          {r.note ? ` · ${r.note}` : ''}
                        </div>
                      </div>
                      {r.status === 'captured' && remaining > 0 && (
                        refundTarget?.id === r.id ? (
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min="1"
                              max={remaining / 100}
                              value={refundTarget.rupees}
                              onChange={(e) => setRefundTarget({ ...refundTarget, rupees: e.target.value })}
                              className={`${ADMIN_INPUT} w-24 py-1 text-[12px]`}
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const paise = Math.round(Number(refundTarget.rupees) * 100);
                                void runAction(
                                  { action: 'manualRefund', paymentId: r.id, amount: paise },
                                  `Refund of ${cash(paise)} recorded on ${r.id}.`,
                                );
                                setRefundTarget(null);
                              }}
                              className={ADMIN_BTN_DANGER}
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setRefundTarget(null)}
                              className={ADMIN_BTN_SECONDARY}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setRefundTarget({
                                id: r.id,
                                maxPaise: remaining,
                                rupees: String(remaining / 100),
                              })
                            }
                            className="text-[12px] font-medium text-[#B91C1C] hover:underline cursor-pointer shrink-0"
                          >
                            Record refund
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
