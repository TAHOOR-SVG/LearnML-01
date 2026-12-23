import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  downloadAdminCertificatePdf,
  fetchAdminCertificateDetail,
  restoreAdminCertificate,
  revokeAdminCertificate,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge, StatusTimeline } from '../components/AdminActionPrimitives';
import type {
  AdminAuditEvent,
  AdminCertificateListItem,
  AdminCorrectionRequestItem,
} from '../../server/admin/adminTypes';

export function AdminCertificateDetailPage() {
  const { certificateId = '' } = useParams<{ certificateId: string }>();
  const { hasPermission } = useAdminAuth();
  const canRevoke = hasPermission('certificates.revoke');
  const canRestore = hasPermission('certificates.reissue');

  const [cert, setCert] = useState<AdminCertificateListItem | null>(null);
  const [owner, setOwner] = useState<{ uid: string; displayName: string; email: string } | null>(null);
  const [corrections, setCorrections] = useState<AdminCorrectionRequestItem[]>([]);
  const [related, setRelated] = useState<AdminCertificateListItem[]>([]);
  const [auditTrail, setAuditTrail] = useState<AdminAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [actionModal, setActionModal] = useState<'revoke' | 'restore' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async (background=false) => {
    if (!certificateId) return;
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminCertificateDetail(certificateId);
      setCert(res.certificate);
      setOwner(res.owner);
      setCorrections(res.corrections || []);
      setRelated(res.relatedCertificates || []);
      setAuditTrail(res.auditTrail || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load certificate details.');
    } finally {
      setLoading(false);
    }
  }, [certificateId]);

  useLiveRefresh('certificate', () => load(true), 60);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDownloadPdf = async () => {
    if (!cert) return;
    setDownloading(true);
    try {
      await downloadAdminCertificatePdf(cert.certificateId);
      showToast('success', 'Official certificate PDF downloaded.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'PDF download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyVerifyLink = () => {
    if (!cert) return;
    const url = `${window.location.origin}/verify/${encodeURIComponent(cert.verificationId)}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleAction = async () => {
    if (!cert || !actionModal) return;
    if (reason.trim().length < 5) {
      showToast('error', 'Please enter a reason (min 5 characters).');
      return;
    }
    setBusy(true);
    try {
      if (actionModal === 'revoke') {
        await revokeAdminCertificate(cert.certificateId, reason.trim());
        showToast('success', 'Certificate revoked and holder notified.');
      } else {
        await restoreAdminCertificate(cert.certificateId, reason.trim());
        showToast('success', 'Certificate restored to valid status.');
      }
      setActionModal(null);
      setReason('');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-44 rounded-lg bg-[#F5F2FB] animate-pulse" />
        <div className="h-44 rounded-2xl bg-white border border-[#E4E0F0] animate-pulse" />
      </div>
    );
  }

  if (error || !cert) {
    return (
      <div className="space-y-4">
        <Link to="/admin/certificates" className="inline-flex items-center gap-1.5 text-sm text-[#5C5A76] hover:text-[#141329]">
          <ArrowLeft className="w-4 h-4" /> Back to Certificates
        </Link>
        <div className="p-6 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239]">
          {error || 'Certificate not found.'}
        </div>
      </div>
    );
  }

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/certificates" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5A76] hover:text-[#141329]">
          <ArrowLeft className="w-4 h-4" /> Back to Certificates
        </Link>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Main Header */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[#141329]">{cert.recipientName}</h1>
              <StatusBadge label={cert.status} />
              {cert.correctionRequestPending && <StatusBadge label="correction pending" tone="amber" />}
            </div>
            <p className="text-sm text-[#5C5A76]">{cert.courseTitle}</p>
            <div className="text-xs font-mono text-[#5C5A76] space-y-0.5">
              <div>Certificate ID: <span className="text-[#141329] font-semibold">{cert.certificateId}</span></div>
              <div>Verification ID: <span className="text-[#141329] font-semibold">{cert.verificationId}</span></div>
            </div>
          </div>
          <div className="text-left md:text-right space-y-1">
            <div className="text-xs text-[#5C5A76]">Exam Score</div>
            <div className="text-3xl font-bold font-mono text-[#522EE0]">{cert.scorePercent}%</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#E4E0F0]">
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading ? 'Generating PDF…' : 'Download Official PDF'}
          </button>
          <button
            type="button"
            onClick={handleCopyVerifyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#087F5B]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Verify URL'}
          </button>
          <Link
            to={`/verify/${encodeURIComponent(cert.verificationId)}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#522EE0]"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Public Verify Page
          </Link>
          {cert.status === 'valid' && canRevoke && (
            <button
              type="button"
              onClick={() => { setActionModal('revoke'); setReason(''); }}
              className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDECF3] hover:bg-[#FAD6E4] border border-[#F5C6D6] text-xs font-semibold text-[#B91C1C] cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> Revoke Certificate
            </button>
          )}
          {cert.status === 'revoked' && canRestore && (
            <button
              type="button"
              onClick={() => { setActionModal('restore'); setReason(''); }}
              className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3FCDD] hover:bg-[#E6F9C3] border border-[#C9E9A8] text-xs font-semibold text-[#087F5B] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restore Certificate
            </button>
          )}
        </div>
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3 text-sm">
          <h2 className="font-bold text-[#141329]">Credential Metadata</h2>
          <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
            <span className="text-[#5C5A76]">Holder Account</span>
            <Link to={`/admin/users/${encodeURIComponent(cert.uid)}`} className="font-semibold text-[#522EE0] hover:underline">
              {owner?.displayName || owner?.email || cert.uid}
            </Link>
          </div>
          <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
            <span className="text-[#5C5A76]">Original Achievement Date</span>
            <span className="font-mono text-xs text-[#141329]">
              {new Date(cert.originalIssuedAt || cert.issuedAt).toLocaleString('en-IN')}
            </span>
          </div>
          {cert.reissuedAt && (
            <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Reissued At</span>
              <span className="font-mono text-xs text-[#141329]">
                {new Date(cert.reissuedAt).toLocaleString('en-IN')}
              </span>
            </div>
          )}
          {cert.supersededByCertificateId && (
            <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Superseded By</span>
              <Link
                to={`/admin/certificates/${encodeURIComponent(cert.supersededByCertificateId)}`}
                className="font-mono text-xs text-[#522EE0] hover:underline"
              >
                {cert.supersededByCertificateId}
              </Link>
            </div>
          )}
          {cert.reissuedFromCertificateId && (
            <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Reissued From</span>
              <Link
                to={`/admin/certificates/${encodeURIComponent(cert.reissuedFromCertificateId)}`}
                className="font-mono text-xs text-[#522EE0] hover:underline"
              >
                {cert.reissuedFromCertificateId}
              </Link>
            </div>
          )}
          {cert.revocationReason && (
            <div className="p-3 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">
              <div className="font-bold">Revocation Reason</div>
              <p className="mt-0.5">{cert.revocationReason}</p>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#141329]">Related Certificates</h2>
          {related.length === 0 ? (
            <p className="text-xs text-[#5C5A76]">No superseded or replacement certificates linked to this credential.</p>
          ) : (
            <div className="space-y-2">
              {related.map((r) => (
                <Link
                  key={r.certificateId}
                  to={`/admin/certificates/${encodeURIComponent(r.certificateId)}`}
                  className="flex items-center justify-between p-3 rounded-xl border border-[#E4E0F0] hover:bg-[#F5F2FB] text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#141329]">{r.recipientName}</div>
                    <div className="font-mono text-[#5C5A76]">{r.certificateId}</div>
                  </div>
                  <StatusBadge label={r.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Correction History */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#141329]">Name Correction Requests</h2>
          <Link to="/admin/corrections" className="text-xs font-semibold text-[#522EE0] hover:underline">
            View All Corrections
          </Link>
        </div>
        {corrections.length === 0 ? (
          <p className="text-xs text-[#5C5A76]">No name correction requests submitted for this certificate.</p>
        ) : (
          <div className="space-y-4">
            {corrections.map((req) => (
              <div key={req.requestId} className="p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="text-[#5C5A76] line-through">{req.currentName}</span>
                    <span className="mx-2 text-[#5C5A76]">→</span>
                    <span className="font-bold text-[#141329]">{req.requestedName}</span>
                  </div>
                  <StatusBadge label={req.status} />
                </div>
                <p className="text-xs text-[#363450]">{req.reason}</p>
                {req.timeline && req.timeline.length > 0 && <StatusTimeline entries={req.timeline} />}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Trail */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#141329]">Certificate Audit Trail</h2>
        {auditTrail.length === 0 ? (
          <p className="text-xs text-[#5C5A76]">No audit events linked to this certificate yet.</p>
        ) : (
          <div className="divide-y divide-[#E4E0F0]">
            {auditTrail.map((ev) => (
              <div key={ev.logId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-[#522EE0]">{ev.action}</span>
                <span className="font-mono text-[#5C5A76]">{new Date(ev.timestamp).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={actionModal !== null}
        onClose={() => setActionModal(null)}
        title={actionModal === 'revoke' ? 'Revoke Certificate' : 'Restore Certificate'}
        description={
          actionModal === 'revoke'
            ? 'Public verification will immediately report this credential as revoked.'
            : 'Restores this certificate to valid status. Superseded certificates cannot be restored.'
        }
        confirmLabel={actionModal === 'revoke' ? 'Revoke' : 'Restore'}
        danger={actionModal === 'revoke'}
        loading={busy}
        onConfirm={() => void handleAction()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Audit Reason (required, min 5 chars)</span>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Record justification for permanent audit log..."
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
      </ConfirmActionModal>
    </div>
  );
}
