import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, MessageSquare, RefreshCw, XCircle } from 'lucide-react';
import {
  approveAdminCorrection,
  fetchAdminCorrections,
  rejectAdminCorrection,
  requestAdminCorrectionInfo,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge, StatusTimeline } from '../components/AdminActionPrimitives';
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

  const load = useCallback(async (background=false) => {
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
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Name Corrections</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Compare requested names side by side. Approvals atomically supersede the old credential while preserving the original achievement date.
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

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
              statusFilter === tab
                ? 'bg-[#6842FA] text-white'
                : 'bg-white text-[#363450] border border-[#E4E0F0] hover:bg-[#F5F2FB]'
            }`}
          >
            {tab.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-[#E4E0F0] animate-pulse" />
      ) : requests.length === 0 ? (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-12 text-center text-sm text-[#5C5A76]">
          No correction requests found in this view.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Request List */}
          <div className="lg:col-span-5 bg-white border border-[#E4E0F0] rounded-2xl divide-y divide-[#E4E0F0] overflow-hidden self-start">
            {requests.map((r) => {
              const isSelected = selected?.requestId === r.requestId;
              return (
                <button
                  key={r.requestId}
                  type="button"
                  onClick={() => navigate(`/admin/corrections/${encodeURIComponent(r.requestId)}`)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F1EDFF]/70' : 'hover:bg-[#FCFAF6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-mono text-[#5C5A76] truncate">{r.certificateId}</span>
                    <StatusBadge label={r.status} />
                  </div>
                  <div className="text-sm font-semibold text-[#141329] truncate">{r.requestedName}</div>
                  <div className="text-xs text-[#5C5A76] truncate">Was: {r.currentName}</div>
                </button>
              );
            })}
          </div>

          {/* Detail Inspector */}
          <div className="lg:col-span-7 bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-5">
            {!selected ? (
              <p className="text-sm text-[#5C5A76]">Select a request to inspect details.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[#5C5A76]">Request {selected.requestId}</div>
                    <Link
                      to={`/admin/certificates/${encodeURIComponent(selected.certificateId)}`}
                      className="text-sm font-bold text-[#522EE0] hover:underline"
                    >
                      Certificate {selected.certificateId}
                    </Link>
                  </div>
                  <StatusBadge label={selected.status} />
                </div>

                {/* Side-by-side Name Comparison */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
                    <div className="text-[10px] font-mono uppercase text-[#5C5A76]">Current Printed Name</div>
                    <div className="text-base font-bold text-[#5C5A76] mt-1">{selected.currentName}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F3FCDD] border border-[#C9E9A8]">
                    <div className="text-[10px] font-mono uppercase text-[#087F5B]">Requested Name</div>
                    <div className="text-base font-bold text-[#141329] mt-1">{selected.requestedName}</div>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="text-xs font-semibold text-[#5C5A76]">Learner Reason</div>
                  <p className="p-3.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-[#363450]">{selected.reason}</p>
                </div>

                {selected.studentReply && (
                  <div className="space-y-1 text-sm">
                    <div className="text-xs font-semibold text-[#087F5B]">Latest Student Reply</div>
                    <p className="p-3.5 rounded-xl bg-[#F3FCDD] border border-[#C9E9A8] text-[#141329]">{selected.studentReply}</p>
                  </div>
                )}

                {selected.newCertificateId && (
                  <div className="p-3.5 rounded-xl bg-[#F1EDFF] border border-[#CBC4E3] text-xs text-[#363450]">
                    Replacement issued:{' '}
                    <Link
                      to={`/admin/certificates/${encodeURIComponent(selected.newCertificateId)}`}
                      className="font-mono font-bold text-[#522EE0] hover:underline"
                    >
                      {selected.newCertificateId}
                    </Link>
                  </div>
                )}

                {canReview && actionable(selected.status) && (
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E4E0F0]">
                    <button
                      type="button"
                      onClick={() => { setActiveReq(selected); setModalMode('approve'); setModalText(''); }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Reissue
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveReq(selected); setModalMode('info'); setModalText(''); }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF7DA] border border-[#F3D999] text-xs font-semibold text-[#7C3A06] cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveReq(selected); setModalMode('reject'); setModalText(''); }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDECF3] hover:bg-[#FAD6E4] border border-[#F5C6D6] text-xs font-semibold text-[#B91C1C] cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-[#E4E0F0] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#5C5A76]">Timeline</h3>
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
            ? 'Approve & Reissue Certificate'
            : modalMode === 'info'
              ? 'Request Additional Information'
              : 'Reject Correction Request'
        }
        description={
          modalMode === 'approve'
            ? `Issues a replacement certificate for "${activeReq?.requestedName}", marks ${activeReq?.certificateId} superseded, and preserves the original achievement date.`
            : undefined
        }
        confirmLabel={modalMode === 'approve' ? 'Approve & Reissue' : modalMode === 'info' ? 'Send Request' : 'Reject'}
        danger={modalMode === 'reject'}
        loading={busy}
        onConfirm={() => void handleConfirmModal()}
      >
        {modalMode !== 'approve' && (
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">
              {modalMode === 'info' ? 'Message to learner' : 'Rejection reason (sent to learner)'}
            </span>
            <textarea
              rows={3}
              value={modalText}
              onChange={(e) => setModalText(e.target.value)}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
        )}
      </ConfirmActionModal>
    </div>
  );
}
