import {OfferStrip} from '../../billing/student';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../services/AuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { useAcademyProgress } from '../../learning/hooks/useAcademyProgress';
import {
  DEFAULT_COURSE_ID,
  fetchEligibility,
  fetchExamHistory,
  fetchMyCertificates,
  recordCompletionEvents,
} from '../../services/certificationApi';
import type {
  EligibilityCheckResponse,
  ExamHistoryEntry,
  StudentCertificateRecord,
} from '../../shared/certificationTypes';
import { CertificatePreviewCard } from './CertificatePreviewCard';

function formatCountdown(ms: number): string {
  const totalMins = Math.max(1, Math.ceil(ms / (60 * 1000)));
  if (totalMins < 60) return `${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export const CertificatesPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { progress } = useAcademyProgress();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [certsLoaded, setCertsLoaded] = useState(false);
  const [eligibility, setEligibility] = useState<EligibilityCheckResponse | null>(null);
  const [history, setHistory] = useState<ExamHistoryEntry[]>([]);
  const [certs, setCerts] = useState<StudentCertificateRecord[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const requestIdRef = useRef(0);
  const activeUid = user?.uid ?? null;

  const loadAll = useCallback(async () => {
    if (authLoading) {
      setLoading(true);
      setError('');
      return;
    }
    const reqId = ++requestIdRef.current;
    if (!activeUid) {
      setEligibility(null);
      setHistory([]);
      setCerts([]);
      setCertsLoaded(false);
      setError('Please sign in to view your certification status.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setCertsLoaded(false);
    try {
      const [el, hist, myCerts] = await Promise.all([
        fetchEligibility(DEFAULT_COURSE_ID),
        fetchExamHistory(DEFAULT_COURSE_ID),
        fetchMyCertificates(),
      ]);
      if (reqId !== requestIdRef.current) return;
      if (!el || !hist || !Array.isArray(hist.history) || !myCerts || !Array.isArray(myCerts.certificates)) {
        throw new Error('Certification service returned incomplete data. Please try again.');
      }
      setEligibility(el);
      setHistory(hist.history);
      setCerts(myCerts.certificates);
      setCertsLoaded(true);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setEligibility(null);
      setHistory([]);
      setCerts([]);
      setCertsLoaded(false);
      setError(err instanceof Error ? err.message : 'Could not load certification status.');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeUid, authLoading]);

  useEffect(() => {
    setEligibility(null);
    setHistory([]);
    setCerts([]);
    void loadAll();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadAll]);

  useLiveRefresh('certificate billing', loadAll, 90);

  const handleSyncLegacyProgress = async () => {
    if (progress.completedLessonKeys.length === 0) {
      setSyncMsg('Complete lessons in the Learning Academy first to sync milestones.');
      return;
    }
    setSyncing(true);
    setSyncMsg('');
    try {
      const res = await recordCompletionEvents({
        courseId: DEFAULT_COURSE_ID,
        lessonKeys: progress.completedLessonKeys,
        source: 'legacy_checkpoint',
      });
      setEligibility(res.eligibility);
      setSyncMsg(
        `Synced ${res.eligibility.completedLessonsCount} of ${res.eligibility.requiredLessonsCount} curriculum lessons.`,
      );
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const latestCert = certs[0] || null;
  const attemptsCap = eligibility?.program.maxAttemptsPer24h ?? 3;
  const remainingAttempts = eligibility?.attemptsRemainingIn24h ?? attemptsCap;
  const nextWindowWaitMs = eligibility?.nextAttemptAvailableAt
    ? Math.max(0, Date.parse(eligibility.nextAttemptAvailableAt) - Date.now())
    : eligibility?.cooldownRemainingMs || 0;

  return (
    <div className="max-w-[1040px] mx-auto py-3 sm:py-8 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B5B] font-semibold">
            Certification Centre
          </p>
          <h1 className="font-serif text-[34px] sm:text-[44px] leading-[1.06] text-[#14213D]">
            Your achievements.
          </h1>
          <p className="text-sm text-[#52615D] max-w-xl leading-relaxed">
            Learn through the full interactive curriculum at your own pace, or take the final assessment directly whenever you feel ready. Pass at 80% or above to earn a verifiable Learnbit certificate.
          </p>
        </div>

        <Link
          to="/certificates/my-certificates"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#14213D] hover:border-[#6842FA] shrink-0"
        >
          <Award className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
          <span>{certsLoaded ? `My Certificates (${certs.length})` : 'My Certificates'}</span>
        </Link>
      </div>

      {loading && (
        <div className="bg-white rounded-[22px] border border-[#DCE4DF] p-10 text-center text-sm text-[#52615D]">
          Loading certification status…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-[18px] border border-red-200 bg-red-50 p-5 flex items-start gap-3 text-sm text-red-900">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-semibold">{error}</p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void loadAll()}
                className="text-xs font-bold underline cursor-pointer"
              >
                Try again
              </button>
              {!activeUid && (
                <Link to="/login" className="text-xs font-bold text-[#6842FA] underline">
                  Go to sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {!loading && eligibility && (
        <>
          <OfferStrip existing={!!latestCert} />
          {/* Two Equal Learning Paths */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Certification pathways">
            <div className="rounded-[22px] border border-[#DCE4DF] bg-white p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#086B5B] font-bold">
                  Path A
                </p>
                <h2 className="font-serif text-2xl text-[#14213D] leading-snug">
                  Learn at Your Own Pace
                </h2>
                <p className="text-xs sm:text-sm text-[#52615D] leading-relaxed">
                  Explore guided lessons, interactive algorithm labs, Python exercises, and ML Studio experiments before taking the final assessment.
                </p>
              </div>
              <Link
                to="/learn"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] text-xs font-bold hover:border-[#086B5B] w-full sm:w-fit"
              >
                <BookOpen className="w-4 h-4 text-[#086B5B]" aria-hidden="true" />
                <span>Start Learning</span>
              </Link>
            </div>

            <div className="rounded-[22px] border border-[#BCD2C7] bg-[#EDF7F2] p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#086B5B] font-bold">
                  Path B
                </p>
                <h2 className="font-serif text-2xl text-[#14213D] leading-snug">
                  Direct Assessment Route
                </h2>
                <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                  Already familiar with these concepts? Take the final assessment directly and earn your certificate by scoring 80% or above.
                </p>
              </div>
              {latestCert ? (
                <Link
                  to="/certificates/my-certificates"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] bg-[#086B5B] text-white text-xs font-bold hover:bg-[#065444] w-full sm:w-fit"
                >
                  <Award className="w-4 h-4" aria-hidden="true" />
                  <span>View Issued Certificate</span>
                </Link>
              ) : eligibility.reasonCode === 'exam_in_progress' ? (
                <button
                  type="button"
                  onClick={() => navigate(`/certificates/final-exam/${DEFAULT_COURSE_ID}`)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] bg-[#086B5B] text-white text-xs font-bold hover:bg-[#065444] cursor-pointer w-full sm:w-fit"
                >
                  <span>Resume Final Assessment</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : eligibility.eligible ? (
                <button
                  type="button"
                  onClick={() => navigate(`/certificates/final-exam/${DEFAULT_COURSE_ID}`)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] bg-[#086B5B] text-white text-xs font-bold hover:bg-[#065444] cursor-pointer w-full sm:w-fit"
                >
                  <span>Take Final Assessment</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-white border border-[#E7D8B1] text-xs font-bold text-[#6B4E16] w-fit">
                  <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {eligibility.reasonCode === 'rate_limited_24h'
                      ? `24h attempt limit reached · Retry in ${formatCountdown(nextWindowWaitMs)}`
                      : `Cooldown active · Retry in ${formatCountdown(eligibility.cooldownRemainingMs)}`}
                  </span>
                </span>
              )}
            </div>
          </section>

          {/* Main Programme Status & Preview */}
          <section className="rounded-[24px] border border-[#DCE4DF] bg-white overflow-hidden shadow-[0_8px_30px_rgba(20,33,61,0.05)]">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Programme Overview & Optional Study Tracker */}
              <div className="lg:col-span-7 p-5 sm:p-8 space-y-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#52615D]">
                    <span className="text-[#086B5B] font-bold uppercase tracking-wider">
                      {eligibility.reasonCode === 'already_certified'
                        ? 'Certificate Earned'
                        : eligibility.reasonCode === 'exam_in_progress'
                          ? 'Assessment In Progress'
                          : eligibility.eligible
                            ? 'Ready for Assessment'
                            : 'Wait Period Active'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Pass mark: {eligibility.program.passingScorePercent}% · {eligibility.program.durationMinutes} min · {eligibility.program.totalQuestions} Qs
                    </span>
                  </div>

                  <h2 className="font-serif text-[26px] sm:text-[30px] leading-tight text-[#14213D]">
                    {eligibility.program.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52615D] leading-relaxed">
                    {eligibility.statusMessage}
                  </p>
                </div>

                {/* Assessment Window Metrics */}
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                    <p className="text-[10px] font-mono uppercase text-[#52615D]">24h Attempts</p>
                    <p className="text-base font-extrabold text-[#14213D] mt-0.5 tabular-nums">
                      {remainingAttempts} / {attemptsCap} left
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                    <p className="text-[10px] font-mono uppercase text-[#52615D]">Best Score</p>
                    <p className="text-base font-extrabold text-[#086B5B] mt-0.5 tabular-nums">
                      {typeof eligibility.bestScorePercent === 'number'
                        ? `${eligibility.bestScorePercent.toFixed(0)}%`
                        : '—'}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                    <p className="text-[10px] font-mono uppercase text-[#52615D]">Retest Wait</p>
                    <p className="text-base font-extrabold text-[#14213D] mt-0.5 tabular-nums">
                      {eligibility.program.retestCooldownMinutes}m
                    </p>
                  </div>
                </div>

                {/* Optional Curriculum Tracker */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#14213D]">Optional curriculum lessons reviewed</span>
                    <span className="font-mono text-[#086B5B] tabular-nums">
                      {eligibility.completedLessonsCount} / {eligibility.requiredLessonsCount} ({eligibility.lessonCompletionPercent}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#E8F0EB] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#086B5B] transition-all"
                      style={{ width: `${Math.min(100, eligibility.lessonCompletionPercent)}%` }}
                    />
                  </div>
                  {progress.completedLessonKeys.length > eligibility.completedLessonsCount && (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={handleSyncLegacyProgress}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#086B5B] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
                      <span>Sync local Academy lessons to your profile</span>
                    </button>
                  )}
                  {syncMsg && (
                    <p className="text-[11px] font-medium text-[#086B5B]">{syncMsg}</p>
                  )}
                </div>

                {/* Helpful Notice */}
                <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3.5 text-xs text-[#475569] flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#086B5B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    After passing at 80% or above, you will confirm the exact full name to print on your certificate before claiming it.
                  </span>
                </div>
              </div>

              {/* Right: Sample / Live Preview */}
              <div className="lg:col-span-5 bg-[#F4F7F4] border-t lg:border-t-0 lg:border-l border-[#DCE4DF] p-5 sm:p-6 flex flex-col justify-center gap-3">
                <CertificatePreviewCard
                  recipientName={
                    latestCert?.recipientName ||
                    eligibility.confirmedCertificateName ||
                    user?.displayName ||
                    'Your Full Name'
                  }
                  courseTitle={eligibility.program.title}
                  issuedAt={latestCert?.issuedAt}
                  scorePercent={latestCert?.scorePercent}
                  certificateId={latestCert?.certificateId}
                  verificationId={latestCert?.verificationId}
                  isSample={!latestCert}
                />
                <p className="text-[11px] text-[#52615D] text-center leading-relaxed">
                  {latestCert
                    ? 'Issued credential preview. Open My Certificates to download the print-ready PDF.'
                    : 'Sample preview only. Your unique Certificate ID and scannable QR code are generated strictly after passing.'}
                </p>
              </div>
            </div>
          </section>

          {/* Optional Hands-On Practice Labs */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#14213D]">
                Recommended Hands-On Labs (Optional)
              </h2>
              <span className="text-xs font-mono text-[#52615D]">
                {eligibility.completedActivityIds.length} of {eligibility.requiredActivityIds.length} explored
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {eligibility.program.mandatoryActivities.map((act) => {
                const done = eligibility.completedActivityIds.includes(act.id);
                return (
                  <div
                    key={act.id}
                    className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#086B5B] shrink-0" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 text-[#086B5B] shrink-0" />
                        )}
                        <h3 className="text-sm font-bold text-[#14213D]">{act.label}</h3>
                      </div>
                      <p className="text-xs text-[#52615D] leading-relaxed">{act.description}</p>
                    </div>
                    <Link
                      to={act.route}
                      className="text-xs font-bold text-[#086B5B] hover:underline shrink-0"
                    >
                      Open
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Exam Blueprint Summary */}
          <section className="rounded-[20px] border border-[#DCE4DF] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#14213D]">
                Final Assessment Blueprint
              </h2>
              <span className="text-[11px] font-mono text-[#52615D]">
                50 questions × 2 marks = 100 · No negative marking
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {eligibility.program.topicDistribution.map((t) => (
                <div
                  key={t.topicId}
                  className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-[#14213D] truncate">{t.label}</span>
                  <span className="font-mono text-[#086B5B] font-bold shrink-0">{t.total} Qs</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#52615D]">
              {eligibility.program.unproctoredNotice} {eligibility.program.disclaimer}
            </p>
          </section>

          {/* Previous Attempts */}
          {history.length > 0 && (
            <section className="rounded-[20px] border border-[#DCE4DF] bg-white p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-extrabold text-[#14213D]">Your Assessment Attempts</h2>
              <div className="space-y-2">
                {history.map((h) => (
                  <div
                    key={h.attemptId}
                    className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#14213D]">
                        {h.status === 'in_progress'
                          ? 'In Progress'
                          : h.passed
                            ? `Passed (${h.scorePercent?.toFixed(0)}%)`
                            : `Not Passed (${h.scorePercent?.toFixed(0)}%)`}
                      </p>
                      <p className="text-[#52615D] font-mono text-[11px]">
                        {new Date(h.startedAt).toLocaleString()}
                      </p>
                    </div>
                    <Link
                      to={
                        h.status === 'in_progress'
                          ? `/certificates/final-exam/${DEFAULT_COURSE_ID}`
                          : `/certificates/results/${h.attemptId}`
                      }
                      className="font-bold text-[#086B5B] hover:underline"
                    >
                      {h.status === 'in_progress' ? 'Resume →' : 'View breakdown →'}
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
