import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, RefreshCw, RotateCcw, Search } from 'lucide-react';
import {
  fetchAdminExams,
  resetAdminExamCooldown,
  resolveAdminExamAttempt,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge } from '../components/AdminActionPrimitives';
import type { AdminExamAttemptListItem } from '../../server/admin/adminTypes';

const STATUS_TABS = ['all', 'in_progress', 'submitted', 'expired'] as const;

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

  const load = useCallback(async (background=false) => {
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
      showToast('success', 'Interrupted attempt safely finalized without altering official scoring rules.');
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
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-xs font-semibold ${
            toast.kind === 'success'
              ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
              : 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Examinations</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Monitor exam attempts, resolve interrupted sessions, and grant audited cooldown resets. Exam scores and answer keys cannot be modified.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Attempts', value: summary.totalAttempts, color: 'text-[#141329]' },
          { label: 'Passed', value: summary.passedCount, color: 'text-[#087F5B]' },
          { label: 'Pass Rate', value: `${summary.passRatePercent}%`, color: 'text-[#522EE0]' },
          { label: 'Average Score', value: `${summary.avgScorePercent}%`, color: 'text-[#141329]' },
          { label: 'In Progress / Interrupted', value: summary.interruptedCount, color: 'text-[#7C3A06]' },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
            <div className="text-xs text-[#5C5A76]">{k.label}</div>
            <div className={`text-2xl font-bold font-mono mt-1 ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => { setStatus(t); setPage(1); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
                status === t
                  ? 'bg-[#6842FA] text-white'
                  : 'bg-white text-[#363450] border border-[#E4E0F0] hover:bg-[#F5F2FB]'
              }`}
            >
              {t.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#5C5A76] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search attempt, UID, or name…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#CBC4E3] text-xs text-[#141329]"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl bg-[#F5F2FB] animate-pulse" />)}
          </div>
        ) : attempts.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5C5A76]">No examination attempts found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FCFAF6] border-b border-[#E4E0F0] text-left text-[11px] font-mono uppercase text-[#5C5A76]">
                <tr>
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Attempt</th>
                  <th className="px-5 py-3">Progress / Score</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Started</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0F0]">
                {attempts.map((a) => (
                  <tr key={a.attemptId} className="hover:bg-[#FCFAF6]">
                    <td className="px-5 py-3.5">
                      <Link to={`/admin/users/${encodeURIComponent(a.uid)}`} className="font-semibold text-[#522EE0] hover:underline">
                        {a.recipientName || a.userEmail || a.uid}
                      </Link>
                      {a.userEmail && <div className="text-xs text-[#5C5A76]">{a.userEmail}</div>}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#363450]">
                      <div>{a.attemptId}</div>
                      <div className="text-[#5C5A76]">{a.courseId}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">
                      <div className="font-bold text-[#141329]">
                        {a.scorePercent !== null ? `${a.scorePercent}%` : '—'}
                      </div>
                      <div className="text-[#5C5A76]">{a.answeredCount} / {a.totalQuestions} answered</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={a.passed ? 'passed' : a.status} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#5C5A76] whitespace-nowrap">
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F1EDFF] hover:bg-[#E7E0FF] text-xs font-semibold text-[#522EE0] cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Resolve
                            </button>
                          )}
                          {!a.passed && a.status !== 'in_progress' && (
                            <button
                              type="button"
                              onClick={() => { setCooldownTarget(a); setCooldownReason(''); }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FFF7DA] border border-[#F3D999] text-xs font-semibold text-[#7C3A06] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Reset Cooldown
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[#5C5A76]">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[#5C5A76]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E4E0F0] font-semibold cursor-pointer disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E4E0F0] font-semibold cursor-pointer disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(cooldownTarget)}
        onClose={() => setCooldownTarget(null)}
        title="Reset Examination Cooldown"
        description={`Clears retry cooldown for ${cooldownTarget?.recipientName || cooldownTarget?.uid}. Historical exam scores remain completely unchanged.`}
        confirmLabel="Reset Cooldown"
        loading={busy}
        onConfirm={() => void handleResetCooldown()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Audit Reason (required)</span>
          <textarea
            rows={2}
            value={cooldownReason}
            onChange={(e) => setCooldownReason(e.target.value)}
            placeholder="e.g., Verified browser crash during exam window"
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
      </ConfirmActionModal>
    </div>
  );
}
