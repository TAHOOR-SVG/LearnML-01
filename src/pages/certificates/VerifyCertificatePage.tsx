import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Printer,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { BrandIcon } from '../../brand/BrandIcon';
import { verifyCertificatePublic } from '../../services/certificationApi';
import type { PublicVerificationResponse } from '../../shared/certificationTypes';
import { CertificatePreviewCard } from './CertificatePreviewCard';

export const VerifyCertificatePage: React.FC = () => {
  const { verificationId: routeId } = useParams<{ verificationId?: string }>();
  const [searchParams] = useSearchParams();
  const sigParam = searchParams.get('sig');
  const navigate = useNavigate();
  const [inputId, setInputId] = useState(routeId || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicVerificationResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  // Set noindex meta cleanly so private student verification pages aren't indexed
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Verify Certificate · Learnbit';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);

  useEffect(() => {
    if (!routeId) {
      setResult(null);
      return;
    }
    setInputId(routeId);
    let cancelled = false;
    setLoading(true);
    const lookupPromise: Promise<PublicVerificationResponse> =
      import.meta.env.DEV && routeId.trim().toUpperCase().startsWith('VRF-QA-')
        ? fetch(
            `/__dev/owner-review/qa/verify/${encodeURIComponent(routeId.trim().toUpperCase())}`,
            { headers: { Accept: 'application/json' } },
          ).then((r) => r.json() as Promise<PublicVerificationResponse>)
        : verifyCertificatePublic(routeId, sigParam);

    void lookupPromise
      .then((res) => {
        if (!cancelled) setResult(res);
      })
      .catch(() => {
        if (!cancelled) {
          setResult({
            state: 'unavailable',
            verified: false,
            message: 'Verification registry is temporarily unavailable. Please try again later.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [routeId, sigParam, retryToken]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputId.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="max-w-[760px] mx-auto py-4 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6842FA] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Learnbit</span>
        </Link>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#141329]">
          <BrandIcon className="w-5 h-5" />
          <span>Learnbit · Verification</span>
        </div>
      </div>

      {/* Header & Exact-ID Search */}
      <section className="bg-white rounded-[22px] border border-[#DCE4DF] p-5 sm:p-8 shadow-xs space-y-5">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            Public Certificate Verification
          </p>
          <h1 className="font-serif text-[30px] sm:text-[38px] leading-[1.1] text-[#141329]">
            Verify a Learnbit credential.
          </h1>
          <p className="text-sm text-[#52615D] leading-relaxed">
            Enter the exact Verification ID printed beneath the certificate QR code. For learner privacy, Learnbit only returns exact-ID matches and never publishes a searchable directory.
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6E7D78] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={inputId}
              onChange={(e) => setInputId(e.target.value.toUpperCase())}
              placeholder="e.g. VRF-7K4P9X2M8Q3L"
              aria-label="Verification ID"
              maxLength={40}
              className="w-full min-h-[46px] pl-10 pr-4 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] font-mono text-sm text-[#14213D] focus:outline-none focus:border-[#086B57]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inputId.trim()}
            className="min-h-[46px] px-6 rounded-[12px] bg-[#6842FA] text-white text-sm font-bold hover:bg-[#522EE0] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            {loading ? 'Checking…' : 'Verify ID'}
          </button>
        </form>
      </section>

      {/* Verification Status Result */}
      {loading && (
        <div
          className="bg-white rounded-[20px] border border-[#DCE4DF] p-8 text-center text-sm text-[#52615D]"
          role="status"
        >
          Checking the Learnbit verification registry…
        </div>
      )}

      {!loading && result && (
        <section
          className={`rounded-[22px] border p-6 sm:p-8 space-y-6 ${
            result.state === 'valid'
              ? 'bg-[#FFFEF9] border-[#075447]/40'
              : result.state === 'sample'
                ? 'bg-[#F8F6FF] border-[#6842FA]/35'
                : result.state === 'revoked' || result.state === 'invalid'
                  ? 'bg-[#FFF8F6] border-red-200'
                  : 'bg-[#FFFBF2] border-[#E7D8B1]'
          }`}
          aria-live="polite"
        >
          <div className="flex items-start gap-3.5">
            {result.state === 'valid' ? (
              <div className="w-12 h-12 rounded-full bg-[#EDF7F2] border border-[#DCE4DF] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 28 28"
                  fill="none"
                  className="w-6 h-6"
                  aria-hidden="true"
                >
                  <path
                    d="M6.5 14.5L11.5 19.5L21.5 9"
                    stroke="#086B5B"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="anim-check-draw"
                  />
                </svg>
              </div>
            ) : result.state === 'sample' ? (
              <div className="w-12 h-12 rounded-full bg-[#F1EDFF] border border-[#D2C6FC] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-[#6842FA]" aria-hidden="true" />
              </div>
            ) : result.state === 'revoked' ? (
              <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <XCircle className="w-6 h-6 text-red-700" aria-hidden="true" />
              </div>
            ) : result.state === 'superseded' || result.state === 'unavailable' ? (
              <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-700" aria-hidden="true" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-red-700" aria-hidden="true" />
              </div>
            )}

            <div className="space-y-1 flex-1">
              {import.meta.env.DEV && result.verificationId?.startsWith('VRF-QA-') && (
                <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 font-mono text-[10px] font-bold uppercase tracking-wider">
                  <span>Isolated QA Verification · Development Mode Only</span>
                </div>
              )}
              <p className="font-mono text-[11px] uppercase tracking-wider font-bold text-[#6842FA]">
                {result.state === 'valid'
                  ? 'Official Learnbit Registry'
                  : result.state === 'sample'
                    ? 'Sample Preview · Not Verified'
                    : result.state === 'revoked'
                      ? 'Revoked Certificate'
                      : result.state === 'superseded'
                        ? 'Superseded Certificate'
                        : result.state === 'unavailable'
                          ? 'Verification Unavailable'
                          : 'Record Not Found'}
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#141329]">
                {result.state === 'valid'
                  ? 'Credential Verified'
                  : result.state === 'sample'
                    ? 'Sample Certificate Preview'
                    : result.state === 'revoked'
                      ? 'This certificate has been revoked.'
                      : result.state === 'superseded'
                        ? 'This certificate was replaced.'
                        : result.state === 'unavailable'
                          ? 'Unable to verify right now.'
                          : 'Certificate not found.'}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">{result.message}</p>
              {result.state === 'unavailable' && routeId && (
                <button
                  type="button"
                  onClick={() => setRetryToken((t) => t + 1)}
                  className="mt-2 inline-flex items-center px-3.5 py-2 rounded-[10px] border border-amber-300 bg-white text-xs font-bold text-amber-900 hover:bg-amber-50 cursor-pointer"
                >
                  Try again
                </button>
              )}
            </div>
          </div>

          {result.state === 'sample' && (
            <div className="space-y-3 pt-2">
              <div className="relative rounded-[16px] overflow-hidden border border-[#6842FA]/30 bg-white p-2 sm:p-3">
                <CertificatePreviewCard
                  recipientName={result.recipientName || 'Aarav Sharma'}
                  courseTitle={result.courseTitle || 'Machine Learning Foundations and Applications'}
                  isSample={true}
                  showQr={false}
                />
                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <span className="-rotate-12 border-2 border-[#6842FA]/45 bg-white/85 px-4 py-1.5 rounded font-mono text-xs sm:text-base font-extrabold uppercase tracking-[0.18em] text-[#6842FA] shadow-sm">
                    Sample · Not Valid
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#4B4962] leading-relaxed">
                This reserved ID (<span className="font-mono font-semibold">VRF-SAMPLE-PREVIEW-01</span>) is strictly for previewing Learnbit’s Certificate of Achievement layout and QR scan flow. It does not represent a real learner or an issued credential.
              </p>
            </div>
          )}

          {result.state !== 'sample' && result.recipientName && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4 border-t border-[#DCE4DF]">
              <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#52615D]">
                  Awarded To
                </p>
                <p className="font-serif text-xl font-bold text-[#141329]">
                  {result.recipientName}
                </p>
              </div>
              <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#52615D]">
                  Assessment Program
                </p>
                <p className="text-sm font-bold text-[#141329]">{result.courseTitle}</p>
              </div>
              <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#52615D]">
                  Issue Date
                </p>
                <p className="text-sm font-semibold text-[#141329]">
                  {result.issuedAt
                    ? new Date(result.issuedAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })
                    : '—'}
                </p>
              </div>
              <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#52615D]">
                  Issuer &amp; Score
                </p>
                <p className="text-sm font-semibold text-[#141329]">
                  {result.issuerName || 'Learnbit'}
                  {result.showScorePublicly && typeof result.scorePercent === 'number'
                    ? ` · ${result.scorePercent.toFixed(0)}%`
                    : ' · Score private'}
                </p>
              </div>
              <div className="sm:col-span-2 rounded-[14px] bg-white border border-[#DCE4DF] p-4 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#475569]">
                <span>Certificate ID: {result.certificateId}</span>
                <span>Verification ID: {result.verificationId}</span>
              </div>
            </div>
          )}

          {result.state === 'superseded' && result.supersededByVerificationId && (
            <div className="rounded-[14px] bg-white border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569]">
                A newer replacement certificate has been issued for this learner.
              </p>
              <Link
                to={`/verify/${encodeURIComponent(result.supersededByVerificationId)}`}
                className="text-xs font-bold text-[#6842FA] hover:underline"
              >
                View replacement →
              </Link>
            </div>
          )}

          {result.state === 'revoked' && result.revocationSummary && (
            <div className="rounded-[14px] bg-white border border-red-200 p-4 text-xs text-red-900">
              {result.revocationSummary}
            </div>
          )}

          <div className="pt-4 border-t border-[#DCE4DF] flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#141329] hover:border-[#6842FA] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#087F5B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Link copied' : 'Copy link'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#141329] hover:border-[#6842FA] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print summary</span>
              </button>
            </div>
            <Link to="/about" className="text-xs font-semibold text-[#6842FA] hover:underline">
              About Learnbit
            </Link>
          </div>

          <p className="text-[11px] text-[#52615D] leading-relaxed flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#087F5B] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {result.disclaimer ||
                'Issued by Learnbit to recognise demonstrated proficiency through its final assessment.'}{' '}
              {result.unproctoredNotice ||
                'Online unproctored examination completed under the Learnbit student honour pledge.'}
            </span>
          </p>
        </section>
      )}
    </div>
  );
};
