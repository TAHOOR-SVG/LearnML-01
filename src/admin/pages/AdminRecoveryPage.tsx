import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw, XCircle } from 'lucide-react';
import {
  dismissRecoveryRequest,
  fetchRecoveryRequests,
  resolveRecoveryRequest,
  sendAdminPasswordReset,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { ConfirmActionModal, StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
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

  useLiveRefresh('account support users', load, 60);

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
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Account recovery"
        description="Review learner access requests and trigger audited server-side password reset emails. Raw links and codes are never exposed."
        actions={
          <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <div className="border-b border-[#E6E4EE] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-5 min-w-max">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`pb-2.5 text-[13px] font-medium capitalize border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#5B38F5] text-[#141329]'
                    : 'border-transparent text-[#64617A] hover:text-[#141329]'
                }`}
              >
                {tab}
              </button>
            );
          })}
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
            {[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-[#F5F3FA] animate-pulse" />)}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center text-[13px] text-[#7D7A94]">
            No recovery requests in {statusFilter} status.
          </div>
        ) : (
          <div className="divide-y divide-[#EFEDF5]">
            {requests.map((r) => (
              <div key={r.requestId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF9FC] transition-colors">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-[#141329] break-all">{r.email}</span>
                    <StatusBadge label={r.status} />
                    {r.category && <StatusBadge label={r.category} tone="violet" />}
                    {r.lastResetStatus && <StatusBadge label={r.lastResetStatus} />}
                  </div>
                  <div className="text-[12px] text-[#64617A] tabular-nums">
                    {r.fullName && <span className="font-medium text-[#3B3854]">{r.fullName} · </span>}
                    {r.institution && <span>{r.institution} · </span>}
                    <span>{new Date(r.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-[13px] text-[#4B4863] leading-relaxed max-w-2xl">{r.description}</p>
                  {r.resolutionNote && (
                    <p className="text-[12px] text-[#7D7A94]">Note: {r.resolutionNote}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canSendReset && r.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => { setResetTarget(r); setResetReason(''); setResetStatus(null); }}
                      className={ADMIN_BTN_ACCENT}
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Send reset
                    </button>
                  )}
                  {canResolve && r.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleResolve(r.requestId)}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => { setDismissTarget(r); setDismissNote(''); }}
                        className={ADMIN_BTN_DANGER}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Dismiss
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
        title="Dispatch reset email"
        description={`Triggers an audited Firebase reset email for ${resetTarget?.email}.`}
        confirmLabel="Send reset email"
        loading={busy}
        onConfirm={() => void handleSendReset()}
      >
        <label className="block space-y-1">
          <span className="text-[12px] font-medium text-[#4B4863]">Administrative reason (required)</span>
          <textarea
            rows={2}
            value={resetReason}
            onChange={(e) => setResetReason(e.target.value)}
            placeholder="e.g., Verified learner recovery inquiry"
            className={ADMIN_INPUT}
          />
        </label>
        {resetStatus && (
          <div className="p-3 rounded-lg bg-[#FAF9FC] border border-[#EAE8F2] space-y-1.5 text-[12px]">
            <StatusBadge label={resetStatus.status} />
            <p className="text-[#4B4863]">{resetStatus.message}</p>
          </div>
        )}
      </ConfirmActionModal>

      <ConfirmActionModal
        open={Boolean(dismissTarget)}
        onClose={() => setDismissTarget(null)}
        title="Dismiss recovery request"
        description={`Dismiss request from ${dismissTarget?.email} with an optional internal note.`}
        confirmLabel="Dismiss request"
        danger
        loading={busy}
        onConfirm={() => void handleDismiss()}
      >
        <label className="block space-y-1">
          <span className="text-[12px] font-medium text-[#4B4863]">Dismissal note (optional)</span>
          <input
            type="text"
            value={dismissNote}
            onChange={(e) => setDismissNote(e.target.value)}
            placeholder="e.g., Duplicate request"
            className={ADMIN_INPUT}
          />
        </label>
      </ConfirmActionModal>
    </div>
  );
}
