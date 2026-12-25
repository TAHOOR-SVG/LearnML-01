import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { useLiveRefresh } from '../../services/liveRefresh';
import {
  fetchAdminExams,
  resetAdminExamCooldown,
  resolveAdminExamAttempt,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SURFACE,
  AdminMetricStrip,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { AdminExamAttemptListItem } from '../../server/admin/adminTypes';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'expired', label: 'Expired' },
] as const;

export function AdminExaminationsPage() {
  const { attemptId } = useParams<{ attemptId?: string }>();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('examinations.manage');

  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [attempts, setAttempts] = useState<AdminExamAttemptListItem[]>([]);
  const [summary, setSummary] = useState({
    totalAttempts: 0,
    passedCount: 0,
    passRatePercent: 0,
    avgScorePercent: 0,
    interruptedCount: 0,
  });
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [cooldownTarget, setCooldownTarget] = useState<AdminExamAttemptListItem | null>(null);
  const [cooldownReason, setCooldownReason] = useState('');
  const [busy, setBusy] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminExams({ page, limit: 25, status, search: attemptId || search });
      setAttempts(res.attempts || []);
      setSummary(res.summary);
      setTotalPages(Math.max(1, res.totalPages || 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load examination records.');
    } finally {
      setLoading(false);
    }
  }, [page, status, search, attemptId]);

  useLiveRefresh('examination certificate', () => load(true), 60);

  useEffect(() => {
    void load();
  }, [load]);

  const handleResolve = async (id: string) => {
    setBusy(true);
    try {
      await resolveAdminExamAttempt(id);
      showToast('success', 'Interrupted attempt safely finalized.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to resolve attempt.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetCooldown = async () => {
    if (!cooldownTarget) return;
    if (cooldownReason.trim().length < 5) {
      showToast('error', 'Audit reason must be at least 5 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await resetAdminExamCooldown(
        cooldownTarget.uid,
        cooldownTarget.courseId,
        cooldownReason.trim(),
      );
      setCooldownTarget(null);
      setCooldownReason('');
      showToast('success', `Cooldown cleared (${res.resetCount} attempt record${res.resetCount === 1 ? '' : 's'} updated).`);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to reset cooldown.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Examinations"
        description="Monitor exam attempts, finalize interrupted sessions, and grant audited cooldown resets. Scores and answer keys remain immutable."
        actions={
          <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <AdminMetricStrip
        loading={loading && attempts.length === 0}
        items={[
          { label: 'Total attempts', value: summary.totalAttempts },
          { label: 'Passed', value: summary.passedCount, tone: 'success' },
          { label: 'Pass rate', value: `${summary.passRatePercent}%`, tone: 'accent' },
          { label: 'Average score', value: `${summary.avgScorePercent}%` },
          { label: 'Interrupted / live', value: summary.interruptedCount, tone: summary.interruptedCount > 0 ? 'warning' : 'default' },
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E6E4EE] pb-3">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {STATUS_TABS.map((t) => {
            const active = status === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { setStatus(t.id); setPage(1); }}
                className={`text-[13px] font-medium whitespace-nowrap pb-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#5B38F5] text-[#141329]'
                    : 'border-transparent text-[#64617A] hover:text-[#141329]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#8A87A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search attempt, UID, or name"
            className={`${ADMIN_INPUT} pl-9`}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-12 rounded-lg bg-[#F5F3FA] animate-pulse" />)}
          </div>
        ) : attempts.length === 0 ? (
          <div className="p-12 text-center text-[13px] text-[#7D7A94]">No examination attempts found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-[#FAF9FC] border-b border-[#EAE8F2] text-left text-[12px] font-medium text-[#64617A]">
                  <th className="px-5 py-3 font-medium">Learner</th>
                  <th className="px-5 py-3 font-medium">Attempt</th>
                  <th className="px-5 py-3 font-medium">Score</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Started</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEDF5]">
                {attempts.map((a) => (
                  <tr key={a.attemptId} className="hover:bg-[#FAF9FC] transition-colors">
                    <td className="px-5 py-3.5">
                      <Link to={`/admin/users/${encodeURIComponent(a.uid)}`} className="font-medium text-[#4C2DD8] hover:underline">
                        {a.recipientName || a.userEmail || a.uid}
                      </Link>
                      {a.userEmail && <div className="text-[12px] text-[#7D7A94]">{a.userEmail}</div>}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-[#3B3854]">
                      <div>{a.attemptId}</div>
                      <div className="text-[#8A87A0]">{a.courseId}</div>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <div className="font-semibold text-[#141329]">
                        {a.scorePercent !== null ? `${a.scorePercent}%` : '—'}
                      </div>
                      <div className="text-[12px] text-[#7D7A94]">{a.answeredCount} / {a.totalQuestions} answered</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={a.passed ? 'passed' : a.status} />
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-[#64617A] tabular-nums whitespace-nowrap">
                      {new Date(a.startedAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {canManage ? (
                        <div className="inline-flex items-center gap-2">
                          {a.status === 'in_progress' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleResolve(a.attemptId)}
                              className={ADMIN_BTN_SECONDARY}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                            </button>
                          )}
                          {!a.passed && a.status !== 'in_progress' && (
                            <button
                              type="button"
                              onClick={() => { setCooldownTarget(a); setCooldownReason(''); }}
                              className={ADMIN_BTN_SECONDARY}
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Reset cooldown
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[12px] text-[#8A87A0]">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-[#EAE8F2] bg-[#FAF9FC] flex items-center justify-between text-[12px] text-[#64617A]">
            <span className="tabular-nums">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className={ADMIN_BTN_SECONDARY}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className={ADMIN_BTN_SECONDARY}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={Boolean(cooldownTarget)}
        onClose={() => setCooldownTarget(null)}
        title="Reset examination cooldown"
        description={`Clears retry cooldown for ${cooldownTarget?.recipientName || cooldownTarget?.uid}. Historical exam scores remain completely unchanged.`}
        confirmLabel="Reset cooldown"
        loading={busy}
        onConfirm={() => void handleResetCooldown()}
      >
        <label className="block space-y-1">
          <span className="text-[12px] font-medium text-[#4B4863]">Audit reason (required)</span>
          <textarea
            rows={2}
            value={cooldownReason}
            onChange={(e) => setCooldownReason(e.target.value)}
            placeholder="e.g., Verified browser crash during exam window"
            className={ADMIN_INPUT}
          />
        </label>
      </ConfirmActionModal>
    </div>
  );
}
