import { useLiveRefresh } from '../../services/liveRefresh';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Share2,
  X,
} from 'lucide-react';
import { useAuth } from '../../services/AuthContext';
import {
  downloadCertificatePdfFile,
  fetchMyCertificates,
  fetchMyCorrectionRequests,
  fetchCertificatePdf,
  saveCertificate,
  requestCertificateCorrection,
  replyToMyCorrectionRequest,
  withdrawMyCorrectionRequest,
  updateCertificateScoreVisibility,
} from '../../services/certificationApi';
import type {
  StudentCertificateRecord,
  StudentCorrectionRequestRecord,
} from '../../shared/certificationTypes';
import { CertificatePreviewCard } from './CertificatePreviewCard';

function buildLinkedInCertUrl(cert: StudentCertificateRecord): string {
  const dt = new Date(cert.issuedAt);
  const year = Number.isNaN(dt.getTime()) ? new Date().getUTCFullYear() : dt.getUTCFullYear();
  const month = Number.isNaN(dt.getTime()) ? new Date().getUTCMonth() + 1 : dt.getUTCMonth() + 1;
  const url = new URL('https://www.linkedin.com/profile/add');
  url.searchParams.set('startTask', 'CERTIFICATION_NAME');
  url.searchParams.set('name', cert.courseTitle);
  url.searchParams.set('organizationName', 'Learnbit');
  url.searchParams.set('issueYear', String(year));
  url.searchParams.set('issueMonth', String(month));
  url.searchParams.set('certId', cert.certificateId);
  url.searchParams.set('certUrl', cert.verificationUrl);
  return url.toString();
}

export const MyCertificatesPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const activeUid = user?.uid ?? null;
  const requestIdRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [certs, setCerts] = useState<StudentCertificateRecord[]>([]);
  const [corrections, setCorrections] = useState<StudentCorrectionRequestRecord[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyCorrectionId, setBusyCorrectionId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [viewerCert, setViewerCert] = useState<StudentCertificateRecord | null>(null);
  const [correctionCert, setCorrectionCert] = useState<StudentCertificateRecord | null>(null);
  const [requestedName, setRequestedName] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [notice, setNotice] = useState('');

  const [exporting, setExporting] = useState('');
  async function download(id: string, format: 'pdf' | 'png') {
    if (exporting) return;
    setExporting(id);
    setNotice('');
    try {
      const filename = `Learnbit_Certificate_${id}`;
      if (format === 'pdf') {
        await downloadCertificatePdfFile(id, filename + '.pdf');
      } else {
        const { renderCertificate } = await import('./renderCertificate');
        const { blob } = await fetchCertificatePdf(id, filename + '.pdf');
        saveCertificate(await renderCertificate(blob), filename + '.png');
      }
    } catch {
      setNotice('Download failed. Check your connection and try again.');
    } finally {
      setExporting('');
    }
  }

  const load = useCallback(async (background=false) => {
    if (authLoading) {
      if (!background) setLoading(true);
      setError('');
      return;
    }
    const reqId = ++requestIdRef.current;
    if (!activeUid) {
      setCerts([]);
      setError('Please sign in to view your issued certificates.');
      setLoading(false);
      return;
    }
    if (!background) setLoading(true);
    setError('');
    try {
      const [res, corrRes] = await Promise.all([
        fetchMyCertificates(),
        fetchMyCorrectionRequests().catch(() => ({ requests: [] as StudentCorrectionRequestRecord[] })),
      ]);
      if (reqId !== requestIdRef.current) return;
      if (!res || !Array.isArray(res.certificates)) {
        throw new Error('Certification service returned incomplete certificate data. Please try again.');
      }
      setCerts(res.certificates);
      setCorrections(corrRes.requests || []);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setCerts([]);
      setError(err instanceof Error ? err.message : 'Could not load certificates.');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeUid, authLoading]);

  useEffect(() => {
    setCerts([]);
    setViewerCert(null);
    setCorrectionCert(null);
    void load();
    return () => {
      requestIdRef.current += 1;
    };
  }, [load]);

  useLiveRefresh('certificate', () => load(true), 60);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleShare = async (cert: StudentCertificateRecord) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${cert.courseTitle} Certificate`,
          text: `Verify my Learnbit certificate for ${cert.courseTitle}.`,
          url: cert.verificationUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await copyText(`share-${cert.certificateId}`, cert.verificationUrl);
  };

  const handleToggleScore = async (cert: StudentCertificateRecord) => {
    try {
      const res = await updateCertificateScoreVisibility(
        cert.certificateId,
        !cert.showScorePublicly,
      );
      setCerts((prev) =>
        prev.map((c) => (c.certificateId === cert.certificateId ? res.certificate : c)),
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update score privacy.');
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionCert) return;
    try {
      await requestCertificateCorrection(
        correctionCert.certificateId,
        requestedName,
        correctionReason,
      );
      setCorrectionCert(null);
      setRequestedName('');
      setCorrectionReason('');
      setNotice('Name correction request submitted for review.');
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not submit correction request.');
    }
  };

  const handleCorrectionReply = async (requestId: string) => {
    const msg = (replyDrafts[requestId] || '').trim();
    if (msg.length < 2) return;
    setBusyCorrectionId(requestId);
    try {
      await replyToMyCorrectionRequest(requestId, msg);
      setReplyDrafts((prev) => ({ ...prev, [requestId]: '' }));
      setNotice('Reply sent to the review team.');
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setBusyCorrectionId(null);
    }
  };

  const handleCorrectionWithdraw = async (requestId: string) => {
    setBusyCorrectionId(requestId);
    try {
      await withdrawMyCorrectionRequest(requestId);
      setNotice('Correction request withdrawn.');
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not withdraw request.');
    } finally {
      setBusyCorrectionId(null);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto py-4 sm:py-8 space-y-6">
      <div className="space-y-2">
        <Link
          to="/certificates"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#086B57] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Certification Centre</span>
        </Link>
        <h1 className="font-serif text-[32px] sm:text-[42px] leading-[1.08] text-[#14213D]">
          My certificates.
        </h1>
        <p className="text-sm text-[#52615D]">
          Download print-ready PDFs, export high-resolution PNG images, or share verified links.
        </p>
      </div>

      {notice && (
        <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0] px-4 py-3 text-xs font-semibold text-[#075447]">
          {notice}
        </div>
      )}

      {loading && (
        <div className="bg-white rounded-[20px] border border-[#DCE4DF] p-10 text-center text-sm text-[#52615D]">
          Loading your issued certificates…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-[18px] border border-red-200 bg-red-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-red-900">
          <p className="font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="px-4 py-2 rounded-[10px] border border-red-300 bg-white text-xs font-bold text-red-900 hover:bg-red-100 cursor-pointer shrink-0 w-fit"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && certs.length === 0 && (
        <div className="bg-white rounded-[22px] border border-[#DCE4DF] p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EDF7F2] flex items-center justify-center text-[#086B5B]">
            <Award className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-[#14213D]">Your first certificate starts here.</h2>
            <p className="text-xs sm:text-sm text-[#52615D] max-w-md mx-auto leading-relaxed">
              You can learn at your own pace or take the assessment directly if you&apos;re already familiar with the subject.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/learn"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-[#14213D] text-xs font-bold hover:border-[#086B5B]"
            >
              Explore Courses
            </Link>
            <Link
              to="/certificates"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-[12px] bg-[#086B5B] text-white text-xs font-bold hover:bg-[#065444]"
            >
              Take Assessment
            </Link>
          </div>
        </div>
      )}

      {!loading && certs.length > 0 && (
        <div className="space-y-6">
          {certs.map((cert) => (
            <article
              key={cert.certificateId}
              className="rounded-[24px] border border-[#DCE4DF] bg-white overflow-hidden shadow-xs"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-5 bg-[#F4F7F4] p-5 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setViewerCert(cert)}
                    className="w-full cursor-pointer text-left"
                    aria-label="Open fullscreen certificate preview"
                  >
                    <CertificatePreviewCard
                      recipientName={cert.recipientName}
                      courseTitle={cert.courseTitle}
                      issuedAt={cert.issuedAt}
                      scorePercent={cert.scorePercent}
                      showScore={cert.showScorePublicly}
                      certificateId={cert.certificateId}
                      verificationId={cert.verificationId}
                    />
                  </button>
                </div>

                <div className="lg:col-span-7 p-5 sm:p-7 space-y-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded-full bg-[#E8F6F0] text-[#075447] font-bold uppercase">
                        {cert.status}
                      </span>
                      <span className="text-[#52615D]">
                        Issued {new Date(cert.issuedAt).toLocaleDateString('en-GB')}
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl font-bold text-[#14213D]">
                      {cert.courseTitle}
                    </h2>
                    <p className="text-xs text-[#475569]">
                      Awarded to <strong>{cert.recipientName}</strong> · Score: {cert.scorePercent.toFixed(0)}%
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!!exporting}
                      onClick={() => void download(cert.certificateId, 'pdf')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#6842FA] text-white text-xs font-bold hover:bg-[#522EE0] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={!!exporting}
                      onClick={() => void download(cert.certificateId, 'png')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#141329] hover:border-[#6842FA] cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Export PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShare(cert)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#141329] hover:border-[#6842FA] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{copiedKey === `share-${cert.certificateId}` ? 'Link copied' : 'Share'}</span>
                    </button>
                    <Link
                      to={`/verify/${encodeURIComponent(cert.verificationId)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#6842FA] hover:border-[#6842FA]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Public page</span>
                    </Link>
                    <a
                      href={buildLinkedInCertUrl(cert)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#141329] hover:border-[#6842FA]"
                    >
                      <span>Add to LinkedIn</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>

                  {/* LinkedIn Credential Details */}
                  <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E5ECE8] p-4 space-y-2.5 text-xs">
                    <p className="font-bold text-[#141329]">Add to LinkedIn / Resume Details</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] text-[#475569]">
                      <div className="flex items-center justify-between gap-2 bg-white border border-[#DCE4DF] rounded-[8px] px-2.5 py-1.5">
                        <span className="truncate">{cert.certificateId}</span>
                        <button
                          type="button"
                          onClick={() => void copyText(`cid-${cert.certificateId}`, cert.certificateId)}
                          className="text-[#6842FA] shrink-0 cursor-pointer"
                          aria-label="Copy certificate ID"
                        >
                          {copiedKey === `cid-${cert.certificateId}` ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-white border border-[#DCE4DF] rounded-[8px] px-2.5 py-1.5">
                        <span className="truncate">{cert.verificationId}</span>
                        <button
                          type="button"
                          onClick={() => void copyText(`vid-${cert.certificateId}`, cert.verificationId)}
                          className="text-[#6842FA] shrink-0 cursor-pointer"
                          aria-label="Copy verification ID"
                        >
                          {copiedKey === `vid-${cert.certificateId}` ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#52615D]">
                      Issuing organisation: <strong>Learnbit</strong>
                    </p>
                  </div>

                  {/* Privacy Toggle & Name Correction */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                    <label className="inline-flex items-center gap-2 text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cert.showScorePublicly}
                        onChange={() => void handleToggleScore(cert)}
                        className="accent-[#086B57]"
                      />
                      <span>Show score on public verification</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCorrectionCert(cert);
                        setRequestedName(cert.recipientName);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#52615D] hover:text-[#086B57] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>
                        {cert.correctionRequestPending ? 'Correction pending' : 'Request name correction'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && corrections.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-extrabold text-[#14213D]">Name Correction Requests</h2>
          <div className="space-y-3">
            {corrections.map((req) => (
              <div key={req.requestId} className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="text-[#52615D] line-through">{req.currentName}</span>
                    <span className="mx-2 text-[#52615D]">→</span>
                    <span className="font-bold text-[#14213D]">{req.requestedName}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#52615D]">({req.certificateId})</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]">
                    {req.status.replace(/_/g, ' ')}
                  </span>
                </div>
                {req.infoRequestMessage && (
                  <div className="rounded-[10px] border border-[#F3D999] bg-[#FFF7DA] px-3.5 py-2.5 text-xs text-[#7C3A06]">
                    <span className="font-bold">Info requested: </span>{req.infoRequestMessage}
                  </div>
                )}
                {req.rejectionReason && (
                  <div className="rounded-[10px] border border-[#F5C6D6] bg-[#FDECF3] px-3.5 py-2.5 text-xs text-[#9F1239]">
                    <span className="font-bold">Reason: </span>{req.rejectionReason}
                  </div>
                )}
                {req.timeline && req.timeline.length > 0 && (
                  <ol className="border-l border-[#DCE4DF] ml-1.5 pl-3.5 space-y-1.5 text-[11px] text-[#475569]">
                    {req.timeline.map((t, idx) => (
                      <li key={`${t.at}-${idx}`}>
                        <span className="font-semibold capitalize">{t.action.replace(/_/g, ' ')}</span>
                        <span className="mx-1.5 font-mono text-[#64748B]">{new Date(t.at).toLocaleString('en-IN')}</span>
                        {t.message && <span>— {t.message}</span>}
                      </li>
                    ))}
                  </ol>
                )}
                {req.status === 'information_required' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[req.requestId] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [req.requestId]: e.target.value }))}
                      placeholder="Reply with the requested details…"
                      className="flex-1 min-h-[38px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 text-xs text-[#14213D]"
                    />
                    <button
                      type="button"
                      disabled={busyCorrectionId === req.requestId}
                      onClick={() => void handleCorrectionReply(req.requestId)}
                      className="px-3.5 py-2 rounded-[10px] bg-[#6842FA] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Send Reply
                    </button>
                  </div>
                )}
                {['pending', 'in_review', 'information_required'].includes(req.status) && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busyCorrectionId === req.requestId}
                      onClick={() => void handleCorrectionWithdraw(req.requestId)}
                      className="text-xs font-semibold text-[#5C5A76] hover:text-[#B91C1C] cursor-pointer"
                    >
                      Withdraw request
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Certificate Viewer Modal */}
      {viewerCert && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewerCert(null)}
        >
          <div
            className="w-full max-w-4xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewerCert(null)}
                className="p-2 rounded-full bg-white text-[#14213D] cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <CertificatePreviewCard
              recipientName={viewerCert.recipientName}
              courseTitle={viewerCert.courseTitle}
              issuedAt={viewerCert.issuedAt}
              scorePercent={viewerCert.scorePercent}
              showScore={viewerCert.showScorePublicly}
              certificateId={viewerCert.certificateId}
              verificationId={viewerCert.verificationId}
            />
          </div>
        </div>
      )}

      {/* Name Correction Request Modal */}
      {correctionCert && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCorrectionSubmit}
            className="w-full max-w-md rounded-[22px] bg-white border border-[#DCE4DF] p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-lg font-extrabold text-[#14213D]">Request Name Correction</h2>
            <p className="text-xs text-[#52615D]">
              Issued certificates are immutable snapshots. Submitting a correction logs a review request; approved changes issue a new replacement certificate.
            </p>
            <input
              type="text"
              required
              maxLength={80}
              value={requestedName}
              onChange={(e) => setRequestedName(e.target.value)}
              placeholder="Corrected full name"
              className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] text-sm font-semibold text-[#14213D]"
            />
            <textarea
              required
              minLength={5}
              maxLength={400}
              rows={3}
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="Briefly explain the correction (e.g. spelling typo)..."
              className="w-full p-3 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs text-[#14213D]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionCert(null)}
                className="px-4 py-2 rounded-[10px] border border-[#DCE4DF] text-xs font-semibold text-[#52615D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[10px] bg-[#086B57] text-white text-xs font-bold cursor-pointer"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
