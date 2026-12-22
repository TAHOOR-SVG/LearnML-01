import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../services/AuthContext';
import {
  downloadCertificatePdfFile,
  fetchExamResult,
  issueCertificate,
} from '../../services/certificationApi';
import type { ExamResultSummary } from '../../shared/certificationTypes';

import { ExternalLink } from 'lucide-react';

function formatCooldownLeft(iso: string | null): string | null {
  if (!iso) return null;
  const diff = Date.parse(iso) - Date.now();
  if (diff <= 0) return null;
  const totalMins = Math.max(1, Math.ceil(diff / (60 * 1000)));
  if (totalMins < 60) return `${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function buildLinkedInCertUrl(params: {
  courseTitle: string;
  issuedAt: string;
  certificateId: string;
  verificationUrl: string | null;
}): string {
  const dt = new Date(params.issuedAt);
  const year = Number.isNaN(dt.getTime()) ? new Date().getUTCFullYear() : dt.getUTCFullYear();
  const month = Number.isNaN(dt.getTime()) ? new Date().getUTCMonth() + 1 : dt.getUTCMonth() + 1;
  const url = new URL('https://www.linkedin.com/profile/add');
  url.searchParams.set('startTask', 'CERTIFICATION_NAME');
  url.searchParams.set('name', params.courseTitle);
  url.searchParams.set('organizationName', 'Learnbit');
  url.searchParams.set('issueYear', String(year));
  url.searchParams.set('issueMonth', String(month));
  url.searchParams.set('certId', params.certificateId);
  if (params.verificationUrl) {
    url.searchParams.set('certUrl', params.verificationUrl);
  }
  return url.toString();
}

export interface ExamResultTransport {
  fetchExamResult: typeof fetchExamResult;
  issueCertificate: typeof issueCertificate;
  downloadCertificatePdfFile: typeof downloadCertificatePdfFile;
}

export interface ExamResultPageProps {
  transport?: ExamResultTransport;
  backToHubPath?: string;
  myCertificatesPath?: string;
  qaModeLabel?: string;
}

const DEFAULT_RESULT_TRANSPORT: ExamResultTransport = {
  fetchExamResult,
  issueCertificate,
  downloadCertificatePdfFile,
};

export const ExamResultPage: React.FC<ExamResultPageProps> = ({
  transport = DEFAULT_RESULT_TRANSPORT,
  backToHubPath = '/certificates',
  myCertificatesPath = '/certificates/my-certificates',
  qaModeLabel,
}) => {
  const { attemptId = '' } = useParams<{ attemptId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ExamResultSummary | null>(null);

  const [showScorePublicly, setShowScorePublicly] = useState(true);
  const [confirmName, setConfirmName] = useState(user?.displayName || '');
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (user?.displayName && !confirmName) setConfirmName(user.displayName);
  }, [user?.displayName, confirmName]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    void transport
      .fetchExamResult(attemptId)
      .then((res) => {
        if (!cancelled) setResult(res.result);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load examination result.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attemptId, transport]);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    setIssuing(true);
    setIssueError('');
    try {
      const res = await transport.issueCertificate({
        attemptId: result.attemptId,
        confirmedName: confirmName,
        showScorePublicly,
      });
      setResult({
        ...result,
        certificateId: res.certificate.certificateId,
        verificationId: res.certificate.verificationId,
        verificationUrl: res.certificate.verificationUrl,
        canIssueCertificate: false,
      });
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : 'Could not issue certificate.');
    } finally {
      setIssuing(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result?.certificateId) return;
    setDownloading(true);
    try {
      await transport.downloadCertificatePdfFile(
        result.certificateId,
        `Learnbit_Certificate_${result.certificateId}.pdf`,
      );
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : 'Could not download PDF.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[820px] mx-auto py-16 text-center text-sm text-[#52615D]">
        Loading your graded examination breakdown…
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="max-w-[680px] mx-auto py-12 space-y-4">
        <div className="rounded-[18px] border border-red-200 bg-red-50 p-5 text-sm text-red-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{error || 'Result not found.'}</p>
        </div>
        <Link to={backToHubPath} className="text-xs font-bold text-[#086B57] hover:underline">
          ← Back to {qaModeLabel ? 'Owner Review' : 'Certification Centre'}
        </Link>
      </div>
    );
  }

  const cooldownLabel = formatCooldownLeft(result.cooldownEndsAt);
  const marksNeeded = Math.max(0, result.passingScorePercent - result.scorePercent);

  return (
    <div className="max-w-[900px] mx-auto py-4 sm:py-10 space-y-6">
      <Link
        to={backToHubPath}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#086B57] hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Back to {qaModeLabel ? 'Owner Review' : 'Certification Centre'}</span>
      </Link>

      {qaModeLabel && (
        <div className="rounded-[14px] border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          {qaModeLabel}
        </div>
      )}

      {/* Main Outcome Card */}
      <section
        className={`rounded-[24px] border p-6 sm:p-8 space-y-5 ${
          result.passed
            ? 'bg-[#FFFEF9] border-[#075447]/40'
            : 'bg-white border-[#DCE4DF]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
              {result.passed ? 'Final Examination Passed' : 'Examination Outcome'}
            </p>
            <h1 className="font-serif text-[32px] sm:text-[42px] leading-[1.08] text-[#14213D]">
              {result.passed ? 'You did it!' : "You're getting closer."}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              {result.passed
                ? `You earned ${result.marksEarned} out of ${result.totalMarks} marks on ${result.courseTitle}.`
                : `You scored ${result.scorePercent.toFixed(0)}%. You need ${marksNeeded.toFixed(0)}% more to reach the 80% pass mark.`}
            </p>
          </div>

          <div
            className={`shrink-0 w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center ${
              result.passed
                ? 'bg-[#E8F6F0] border-[#075447] text-[#075447]'
                : 'bg-[#FFF8EB] border-[#D9BD82] text-[#6B4E16]'
            }`}
          >
            <span className="text-2xl font-extrabold tabular-nums">
              {result.scorePercent.toFixed(0)}%
            </span>
            <span className="text-[10px] font-mono font-bold uppercase">
              {result.passed ? 'Pass' : 'Retry'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#DCE4DF]">
          <div className="rounded-[12px] bg-white border border-[#E5ECE8] p-3">
            <p className="text-[#52615D] font-mono text-[10px] uppercase">Correct</p>
            <p className="text-lg font-extrabold text-[#086B57] mt-0.5 tabular-nums">
              {result.correctCount}
            </p>
          </div>
          <div className="rounded-[12px] bg-white border border-[#E5ECE8] p-3">
            <p className="text-[#52615D] font-mono text-[10px] uppercase">Incorrect</p>
            <p className="text-lg font-extrabold text-[#14213D] mt-0.5 tabular-nums">
              {result.incorrectCount}
            </p>
          </div>
          <div className="rounded-[12px] bg-white border border-[#E5ECE8] p-3">
            <p className="text-[#52615D] font-mono text-[10px] uppercase">Unanswered</p>
            <p className="text-lg font-extrabold text-[#52615D] mt-0.5 tabular-nums">
              {result.unansweredCount}
            </p>
          </div>
          <div className="rounded-[12px] bg-white border border-[#E5ECE8] p-3">
            <p className="text-[#52615D] font-mono text-[10px] uppercase">Time Taken</p>
            <p className="text-lg font-extrabold text-[#14213D] mt-0.5 tabular-nums">
              {Math.max(1, Math.round(result.durationSeconds / 60))}m
            </p>
          </div>
        </div>

        {/* Post-Pass Name Confirmation & Certificate Claim Form */}
        {result.passed && !result.certificateId && (
          <form
            onSubmit={handleIssue}
            className="rounded-[18px] border border-[#BCD2C7] bg-[#F4F9F6] p-5 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-extrabold text-[#14213D] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#086B5B]" />
                <span>Confirm your certificate name</span>
              </h2>
              <p className="text-xs text-[#475569]">
                Please check your name carefully. It will appear exactly as shown on your certificate.
              </p>
            </div>
            <div className="space-y-2">
              <label htmlFor="claim-cert-name" className="block text-xs font-bold text-[#14213D]">
                Full name on certificate
              </label>
              <input
                id="claim-cert-name"
                type="text"
                required
                maxLength={80}
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder="Enter your full legal or preferred name"
                className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#14213D] focus:outline-none focus:border-[#086B5B]"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={showScorePublicly}
                onChange={(e) => setShowScorePublicly(e.target.checked)}
                className="mt-0.5 accent-[#086B5B]"
              />
              <span>
                Display my final assessment score ({result.scorePercent.toFixed(0)}%) on the PDF and public verification page. (You can change this anytime.)
              </span>
            </label>
            {issueError && <p className="text-xs text-red-700 font-medium">{issueError}</p>}
            <button
              type="submit"
              disabled={issuing || confirmName.trim().length < 2}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[12px] bg-[#086B5B] text-white text-sm font-bold hover:bg-[#065444] cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{issuing ? 'Issuing…' : 'Confirm and Claim Certificate'}</span>
            </button>
          </form>
        )}

        {/* Already Issued Actions */}
        {result.certificateId && (
          <div className="rounded-[18px] border border-[#DCE7E2] bg-[#EDF7F2] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#086B5B] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Certificate Claimed</span>
              </p>
              <p className="font-mono text-xs text-[#14213D]">ID: {result.certificateId}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownloadPdf()}
                className="px-4 py-2.5 rounded-[10px] bg-[#086B5B] text-white text-xs font-bold hover:bg-[#065444] cursor-pointer disabled:opacity-60"
              >
                {downloading ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <a
                href={buildLinkedInCertUrl({
                  courseTitle: result.courseTitle,
                  issuedAt: result.submittedAt,
                  certificateId: result.certificateId,
                  verificationUrl: result.verificationUrl,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-[#DCE7E2] bg-white text-[#14213D] text-xs font-bold hover:border-[#086B5B]"
              >
                <span>Add to LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              {result.verificationId && (
                <Link
                  to={`/verify/${encodeURIComponent(result.verificationId)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-[#086B5B]/30 bg-white text-[#086B5B] text-xs font-bold"
                >
                  <span>Verify QR Record</span>
                </Link>
              )}
              {!qaModeLabel && (
                <button
                  type="button"
                  onClick={() => navigate(myCertificatesPath)}
                  className="px-4 py-2.5 rounded-[10px] border border-[#086B5B]/30 bg-white text-[#086B5B] text-xs font-bold cursor-pointer"
                >
                  My Certificates
                </button>
              )}
            </div>
          </div>
        )}

        {/* Cooldown Notice on Fail */}
        {!result.passed && cooldownLabel && (
          <div className="rounded-[14px] border border-[#E7D8B1] bg-[#FFF8EB] p-4 flex items-center gap-2.5 text-xs text-[#6B4E16] font-semibold">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              Retest cooldown active — you can retake the final examination in {cooldownLabel}. Review weak topics below in the meantime.
            </span>
          </div>
        )}
      </section>

      {/* Topic Breakdown */}
      <section className="rounded-[22px] border border-[#DCE4DF] bg-white p-5 sm:p-7 space-y-4">
        <h2 className="text-base font-extrabold text-[#14213D]">Topic-by-Topic Breakdown</h2>
        <div className="space-y-3">
          {result.topicBreakdown.map((t) => (
            <div key={t.topicId} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#14213D]">{t.topicLabel}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[#475569]">
                    {t.correctCount}/{t.totalQuestions} ({t.percentage}%)
                  </span>
                  {t.needsReview && (
                    <Link
                      to={t.recommendedRoute}
                      className="font-bold text-[#086B57] hover:underline inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Review</span>
                    </Link>
                  )}
                </div>
              </div>
              <div className="h-2 rounded-full bg-[#E8F0EB] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    t.percentage >= 80 ? 'bg-[#086B57]' : t.percentage >= 60 ? 'bg-[#B68A35]' : 'bg-red-600'
                  }`}
                  style={{ width: `${Math.min(100, t.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {result.weakTopics.length > 0 && (
        <section className="rounded-[20px] border border-[#DCE4DF] bg-white p-5 sm:p-6 space-y-3">
          <h2 className="text-sm font-extrabold text-[#14213D]">Recommended Modules to Review</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {result.weakTopics.slice(0, 4).map((w) => (
              <Link
                key={w.topicId}
                to={w.recommendedRoute}
                className="rounded-[12px] border border-[#E5ECE8] bg-[#F9FAF7] p-3.5 flex items-center justify-between gap-2 hover:border-[#086B57]"
              >
                <span className="text-xs font-bold text-[#14213D]">{w.topicLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#086B57] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
