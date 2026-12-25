import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, MessageSquare, RefreshCw, XCircle } from 'lucide-react';
import { useLiveRefresh } from '../../services/liveRefresh';
import {
  approveAdminCorrection,
  fetchAdminCorrections,
  rejectAdminCorrection,
  requestAdminCorrectionInfo,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge, StatusTimeline } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { AdminCorrectionRequestItem } from '../../server/admin/adminTypes';

const STATUS_TABS = ['all', 'pending', 'information_required', 'approved', 'rejected', 'withdrawn'] as const;

export function AdminCorrectionsPage() {
  const { requestId } = useParams<{ requestId?: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAdminAuth();
  const canReview = hasPermission('certificates.correct');

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [requests, setRequests] = useState<AdminCorrectionRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [modalMode, setModalMode] = useState<'approve' | 'info' | 'reject' | null>(null);
  const [activeReq, setActiveReq] = useState<AdminCorrectionRequestItem | null>(null);
  const [modalText, setModalText] = useState('');
  const [busy, setBusy] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminCorrections(statusFilter);
      setRequests(res.requests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load correction requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useLiveRefresh('certificate', () => load(true), 60);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = requestId
    ? requests.find((r) => r.requestId === requestId) || null
    : requests[0] || null;

  const handleConfirmModal = async () => {
    if (!activeReq || !modalMode) return;
    if (modalMode !== 'approve' && modalText.trim().length < 5) {
      showToast('error', 'Please enter at least 5 characters.');
      return;
    }
    setBusy(true);
    try {
      if (modalMode === 'approve') {
        const res = await approveAdminCorrection(activeReq.requestId);
        showToast(
          'success',
          res.alreadyApproved
            ? `Already approved. Replacement ID: ${res.newCertificateId}`
            : `Approved & reissued as ${res.newCertificateId}. Original achievement date preserved.`,
        );
      } else if (modalMode === 'info') {
        await requestAdminCorrectionInfo(activeReq.requestId, modalText.trim());
        showToast('success', 'Information request sent to learner.');
      } else {
        await rejectAdminCorrection(activeReq.requestId, modalText.trim());
        showToast('success', 'Correction request rejected.');
      }
      setModalMode(null);
      setActiveReq(null);
      setModalText('');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const actionable = (s: string) => ['pending', 'in_review', 'information_required', 'failed_retryable'].includes(s);

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Corrections"
        description="Review certificate name correction requests. Approvals atomically supersede the previous credential while preserving the original achievement date."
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
            const label = tab.replace(/_/g, ' ');
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`pb-2.5 text-[13px] font-medium capitalize border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#5B38F5] text-[#141329]'
                    : 'border-transparent text-[#64617A] hover:text-[#141329]'
                }`}
              >
                {label}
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

      {loading ? (
        <div className={`${ADMIN_SURFACE} h-64 animate-pulse bg-[#FAF9FC]`} />
      ) : requests.length === 0 ? (
        <div className={`${ADMIN_SURFACE} p-12 text-center text-[13px] text-[#7D7A94]`}>
          No correction requests found in this view.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* List */}
          <div className={`lg:col-span-5 ${ADMIN_SURFACE} divide-y divide-[#EFEDF5] overflow-hidden`}>
            {requests.map((r) => {
              const isSelected = selected?.requestId === r.requestId;
              return (
                <button
                  key={r.requestId}
                  type="button"
                  onClick={() => navigate(`/admin/corrections/${encodeURIComponent(r.requestId)}`)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F5F3FF]' : 'hover:bg-[#FAF9FC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[12px] font-mono text-[#7D7A94] truncate">{r.certificateId}</span>
                    <StatusBadge label={r.status} />
                  </div>
                  <div className="text-[13px] font-semibold text-[#141329] truncate">{r.requestedName}</div>
                  <div className="text-[12px] text-[#7D7A94] truncate">Was: {r.currentName}</div>
                </button>
              );
            })}
          </div>

          {/* Detail Inspector */}
          <div className={`lg:col-span-7 ${ADMIN_SURFACE} p-6 space-y-5`}>
            {!selected ? (
              <p className="text-[13px] text-[#7D7A94]">Select a request to inspect details.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-mono text-[#7D7A94]">{selected.requestId}</div>
                    <Link
                      to={`/admin/certificates/${encodeURIComponent(selected.certificateId)}`}
                      className="text-[15px] font-semibold text-[#4C2DD8] hover:underline"
                    >
                      {selected.certificateId}
                    </Link>
                  </div>
                  <StatusBadge label={selected.status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-[#FAF9FC] border border-[#EAE8F2]">
                    <div className="text-[12px] text-[#7D7A94]">Current printed name</div>
                    <div className="text-[15px] font-medium text-[#4B4863] mt-1">{selected.currentName}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                    <div className="text-[12px] text-[#047857]">Requested name</div>
                    <div className="text-[15px] font-semibold text-[#141329] mt-1">{selected.requestedName}</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[#64617A]">Learner reason</div>
                  <p className="p-3.5 rounded-xl bg-[#FAF9FC] border border-[#EAE8F2] text-[13px] text-[#3B3854] leading-relaxed">
                    {selected.reason}
                  </p>
                </div>

                {selected.studentReply && (
                  <div className="space-y-1.5">
                    <div className="text-[12px] font-medium text-[#047857]">Latest student reply</div>
                    <p className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[13px] text-[#141329] leading-relaxed">
                      {selected.studentReply}
                    </p>
                  </div>
                )}

                {selected.newCertificateId && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[13px] text-[#3B3854]">
                    Replacement issued:{' '}
                    <Link
                      to={`/admin/certificates/${encodeURIComponent(selected.newCertificateId)}`}
                      className="font-mono font-semibold text-[#4C2DD8] hover:underline"
                    >
                      {selected.newCertificateId}
                    </Link>
                  </div>
                )}

                {canReview && actionable(selected.status) && (
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EAE8F2]">
                    <button
                      type="button"
                      onClick={() => { setActiveReq(selected); setModalMode('approve'); setModalText(''); }}
                      className={ADMIN_BTN_ACCENT}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; reissue
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveReq(selected); setModalMode('info'); setModalText(''); }}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Request info
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveReq(selected); setModalMode('reject'); setModalText(''); }}
                      className={ADMIN_BTN_DANGER}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-[#EAE8F2] space-y-3">
                  <h3 className="text-[12px] font-medium text-[#64617A]">Activity timeline</h3>
                  <StatusTimeline entries={selected.timeline || []} />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={
          modalMode === 'approve'
            ? 'Approve & reissue certificate'
            : modalMode === 'info'
              ? 'Request additional information'
              : 'Reject correction request'
        }
        description={
          modalMode === 'approve'
            ? `Issues a replacement certificate for "${activeReq?.requestedName}", marks ${activeReq?.certificateId} superseded, and preserves the original achievement date.`
            : undefined
        }
        confirmLabel={modalMode === 'approve' ? 'Approve & reissue' : modalMode === 'info' ? 'Send request' : 'Reject'}
        danger={modalMode === 'reject'}
        loading={busy}
        onConfirm={() => void handleConfirmModal()}
      >
        {modalMode !== 'approve' && (
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#4B4863]">
              {modalMode === 'info' ? 'Message to learner' : 'Rejection reason (sent to learner)'}
            </span>
            <textarea
              rows={3}
              value={modalText}
              onChange={(e) => setModalText(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
        )}
      </ConfirmActionModal>
    </div>
  );
}
