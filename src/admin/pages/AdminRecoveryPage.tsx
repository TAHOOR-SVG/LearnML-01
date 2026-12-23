import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw, XCircle } from 'lucide-react';
import {
  dismissRecoveryRequest,
  fetchRecoveryRequests,
  resolveRecoveryRequest,
  sendAdminPasswordReset,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge } from '../components/AdminActionPrimitives';
import type { AccountRecoveryRequest } from '../../server/admin/adminTypes';

const STATUS_TABS = ['all', 'pending', 'resolved', 'dismissed'] as const;

export function AdminRecoveryPage() {
  const { hasPermission } = useAdminAuth();
  const canSendReset = hasPermission('users.manage_access');
  const canResolve = hasPermission('support.resolve');

  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>('pending');
  const [requests, setRequests] = useState<AccountRecoveryRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [resetTarget, setResetTarget] = useState<AccountRecoveryRequest | null>(null);
  const [resetReason, setResetReason] = useState('');
  const [resetStatus, setResetStatus] = useState<{ status: string; message: string } | null>(null);

  const [dismissTarget, setDismissTarget] = useState<AccountRecoveryRequest | null>(null);
  const [dismissNote, setDismissNote] = useState('');
  const [busy, setBusy] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchRecoveryRequests(statusFilter);
      setRequests(res.requests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recovery requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSendReset = async () => {
    if (!resetTarget) return;
    if (resetReason.trim().length < 5) {
      showToast('error', 'Enter a brief reason (min 5 characters).');
      return;
    }
    setBusy(true);
    setResetStatus(null);
    try {
      const res = await sendAdminPasswordReset({
        requestId: resetTarget.requestId,
        reason: resetReason.trim(),
      });
      setResetStatus({ status: res.status, message: res.message });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Password reset request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (id: string) => {
    setBusy(true);
    try {
      await resolveRecoveryRequest(id);
      showToast('success', 'Recovery request marked resolved.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to resolve request.');
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = async () => {
    if (!dismissTarget) return;
    setBusy(true);
    try {
      await dismissRecoveryRequest(dismissTarget.requestId, dismissNote.trim() || undefined);
      setDismissTarget(null);
      setDismissNote('');
      showToast('success', 'Recovery request dismissed.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to dismiss request.');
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
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Account Recovery</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Review learner access requests and trigger audited server-side reset emails. Raw links and codes are never exposed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
              statusFilter === tab
                ? 'bg-[#6842FA] text-white'
                : 'bg-white text-[#363450] border border-[#E4E0F0] hover:bg-[#F5F2FB]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-[#F5F2FB] animate-pulse" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5C5A76]">
            No recovery requests in <span className="font-semibold">{statusFilter}</span> status.
          </div>
        ) : (
          <div className="divide-y divide-[#E4E0F0]">
            {requests.map((r) => (
              <div key={r.requestId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#141329] break-all">{r.email}</span>
                    <StatusBadge label={r.status} />
                    {r.category && <StatusBadge label={r.category} tone="violet" />}
                    {r.lastResetStatus && <StatusBadge label={r.lastResetStatus} />}
                  </div>
                  <div className="text-xs text-[#5C5A76]">
                    {r.fullName && <span className="font-medium text-[#363450]">{r.fullName} · </span>}
                    {r.institution && <span>{r.institution} · </span>}
                    <span className="font-mono">{new Date(r.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-xs text-[#363450] leading-relaxed max-w-2xl">{r.description}</p>
                  {r.resolutionNote && (
                    <p className="text-[11px] font-mono text-[#5C5A76]">Note: {r.resolutionNote}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canSendReset && r.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(r);
                        setResetReason('');
                        setResetStatus(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F1EDFF] hover:bg-[#E7E0FF] border border-[#CBC4E3] text-xs font-semibold text-[#522EE0] cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Send Reset
                    </button>
                  )}
                  {canResolve && r.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleResolve(r.requestId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3FCDD] hover:bg-[#E6F9C3] border border-[#C9E9A8] text-xs font-semibold text-[#087F5B] cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDismissTarget(r);
                          setDismissNote('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FDECF3] border border-[#E4E0F0] text-xs font-semibold text-[#5C5A76] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Dismiss
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Dispatch Reset Email"
        description={`Triggers an audited Firebase reset email for ${resetTarget?.email}. Reset status is reported accurately from the server.`}
        confirmLabel="Send Reset Email"
        loading={busy}
        onConfirm={() => void handleSendReset()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Administrative Reason (required)</span>
          <textarea
            rows={2}
            value={resetReason}
            onChange={(e) => setResetReason(e.target.value)}
            placeholder="e.g., Verified learner recovery inquiry"
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
        {resetStatus && (
          <div className="p-3 rounded-xl bg-[#F5F2FB] border border-[#CBC4E3] space-y-1.5 text-xs">
            <StatusBadge label={resetStatus.status} />
            <p className="text-[#363450]">{resetStatus.message}</p>
          </div>
        )}
      </ConfirmActionModal>

      <ConfirmActionModal
        open={Boolean(dismissTarget)}
        onClose={() => setDismissTarget(null)}
        title="Dismiss Recovery Request"
        description={`Dismiss request from ${dismissTarget?.email} with an optional internal note.`}
        confirmLabel="Dismiss Request"
        danger
        loading={busy}
        onConfirm={() => void handleDismiss()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Dismissal Note (optional)</span>
          <input
            type="text"
            value={dismissNote}
            onChange={(e) => setDismissNote(e.target.value)}
            placeholder="e.g., Duplicate request"
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
      </ConfirmActionModal>
    </div>
  );
}
