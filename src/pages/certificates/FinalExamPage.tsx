import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid2x2,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useMobileUI } from '../../components/mobile/MobileUIContext';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import {
  DEFAULT_COURSE_ID,
  confirmCertificateName,
  fetchEligibility,
  resumeFinalExam,
  saveExamAnswersBatch,
  startFinalExam,
  submitFinalExam,
  type ExamAnswerPatch,
} from '../../services/certificationApi';
import { auth } from '../../services/firebase';
import { CertificatePreviewCard } from './CertificatePreviewCard';
import type { ActiveExamPayload, EligibilityCheckResponse } from '../../shared/certificationTypes';

type SyncBadgeState = 'saved' | 'saving' | 'offline' | 'pending' | 'error';

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface FinalExamTransport {
  fetchEligibility: typeof fetchEligibility;
  confirmCertificateName: typeof confirmCertificateName;
  resumeFinalExam: typeof resumeFinalExam;
  startFinalExam: typeof startFinalExam;
  saveExamAnswersBatch: typeof saveExamAnswersBatch;
  submitFinalExam: typeof submitFinalExam;
}

export interface FinalExamPageProps {
  transport?: FinalExamTransport;
  resultRouteForAttempt?: (attemptId: string) => string;
  backToHubPath?: string;
  auxiliaryToolLink?: {
    label: string;
    href: (attemptId: string) => string;
    downloadName: string;
  };
  auxiliaryActions?: Array<{
    id: string;
    label: string;
    onClick: (attemptId: string) => void;
  }>;
  qaModeLabel?: string;
}

const DEFAULT_TRANSPORT: FinalExamTransport = {
  fetchEligibility,
  confirmCertificateName,
  resumeFinalExam,
  startFinalExam,
  saveExamAnswersBatch,
  submitFinalExam,
};

export const FinalExamPage: React.FC<FinalExamPageProps> = ({
  transport = DEFAULT_TRANSPORT,
  resultRouteForAttempt = (id: string) => `/certificates/results/${id}`,
  backToHubPath = '/certificates',
  auxiliaryToolLink,
  auxiliaryActions,
  qaModeLabel,
}) => {
  const { courseId = DEFAULT_COURSE_ID } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { setFullscreenOverlay } = useMobileUI();

  const [checking, setChecking] = useState(true);
  const [eligibility, setEligibility] = useState<EligibilityCheckResponse | null>(null);
  const [preExamStep, setPreExamStep] = useState<'name' | 'instructions'>('name');
  const [fullNameInput, setFullNameInput] = useState('');
  const [nameSpellingConfirmed, setNameSpellingConfirmed] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState('');
  const [pledgeChecked, setPledgeChecked] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  const [exam, setExam] = useState<ActiveExamPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [syncState, setSyncState] = useState<SyncBadgeState>('saved');
  const [navSheetOpen, setNavSheetOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const serverOffsetMsRef = useRef(0);
  const [remainingMs, setRemainingMs] = useState(60 * 60 * 1000);
  const pendingMapRef = useRef<Map<string, ExamAnswerPatch>>(new Map());
  const flushTimerRef = useRef<number | null>(null);
  const inflightFlushRef = useRef<Promise<void> | null>(null);
  const autoSubmittedRef = useRef(false);

  // Hide global bottom nav & treat as focused fullscreen session
  useEffect(() => {
    setFullscreenOverlay(true);
    return () => setFullscreenOverlay(false);
  }, [setFullscreenOverlay]);

  const applyExamPayload = useCallback((payload: ActiveExamPayload) => {
    const serverNowMs = Date.parse(payload.serverNow);
    serverOffsetMsRef.current = serverNowMs - Date.now();
    setExam(payload);
    setAnswers(payload.answers || {});
    setFlagged(new Set(payload.flaggedIds || []));
    setRemainingMs(Math.max(0, Date.parse(payload.expiresAt) - serverNowMs));
  }, []);

  // Try resuming existing active attempt on load & fetch eligibility for name confirmation
  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    void Promise.allSettled([
      transport.resumeFinalExam(courseId),
      transport.fetchEligibility(courseId),
    ])
      .then(([resumeRes, eligRes]) => {
        if (cancelled) return;
        if (eligRes.status === 'fulfilled') {
          setEligibility(eligRes.value);
          const seedName =
            eligRes.value.confirmedCertificateName ||
            auth?.currentUser?.displayName ||
            '';
          setFullNameInput(seedName);
        } else {
          const fallbackName = auth?.currentUser?.displayName || '';
          setFullNameInput(fallbackName);
        }
        if (resumeRes.status === 'fulfilled' && resumeRes.value?.exam) {
          applyExamPayload(resumeRes.value.exam);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, applyExamPayload, transport]);

  // Flush pending deduplicated exam updates in one batched request
  const flushQueue = useCallback(async () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (!exam) return;
    if (inflightFlushRef.current) {
      await inflightFlushRef.current;
    }
    if (pendingMapRef.current.size === 0) return;
    if (!navigator.onLine) {
      setSyncState('offline');
      return;
    }

    const batch = Array.from(pendingMapRef.current.values());
    pendingMapRef.current.clear();
    setSyncState('saving');

    const run = (async () => {
      try {
        const res = await transport.saveExamAnswersBatch({
          attemptId: exam.attemptId,
          updates: batch,
        });
        if (res.expired && res.result) {
          navigate(resultRouteForAttempt(res.result.attemptId), { replace: true });
          return;
        }
        if (res.serverNow) {
          serverOffsetMsRef.current = Date.parse(res.serverNow) - Date.now();
        }
        if (pendingMapRef.current.size > 0) {
          setSyncState('pending');
        } else {
          setSyncState('saved');
        }
      } catch {
        for (const item of batch) {
          if (!pendingMapRef.current.has(item.questionId)) {
            pendingMapRef.current.set(item.questionId, item);
          }
        }
        setSyncState(navigator.onLine ? 'error' : 'offline');
      }
    })();

    inflightFlushRef.current = run;
    try {
      await run;
    } finally {
      inflightFlushRef.current = null;
    }
  }, [exam, navigate, transport, resultRouteForAttempt]);

  const handleFinalSubmit = useCallback(async () => {
    if (!exam || submitting) return;
    setSubmitting(true);
    try {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (inflightFlushRef.current) {
        await inflightFlushRef.current;
      }
      const unsubmittedEdits = Array.from(pendingMapRef.current.values());
      pendingMapRef.current.clear();
      const res = await transport.submitFinalExam(exam.attemptId, unsubmittedEdits);
      navigate(resultRouteForAttempt(res.result.attemptId), { replace: true });
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Could not submit exam. Please retry.');
      setSubmitting(false);
    }
  }, [exam, submitting, navigate, transport, resultRouteForAttempt]);

  // Countdown tick synced to server clock
  useEffect(() => {
    if (!exam) return;
    const expiresMs = Date.parse(exam.expiresAt);
    const interval = window.setInterval(() => {
      const estServerNow = Date.now() + serverOffsetMsRef.current;
      const left = Math.max(0, expiresMs - estServerNow);
      setRemainingMs(left);
      if (left === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleFinalSubmit();
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [exam, handleFinalSubmit]);

  useEffect(() => {
    const onOnline = () => void flushQueue();
    const onOffline = () => setSyncState('offline');
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushQueue();
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [flushQueue]);

  // Gentle beforeunload warning while exam is active
  useEffect(() => {
    if (!exam) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [exam]);

  const handleConfirmName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingName) return;
    const trimmed = fullNameInput.trim();
    if (trimmed.length < 2) {
      setNameError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!nameSpellingConfirmed) {
      setNameError('Please confirm that your name spelling is correct.');
      return;
    }
    setSavingName(true);
    setNameError('');
    try {
      const saved = await transport.confirmCertificateName(trimmed, courseId);
      setFullNameInput(saved.confirmedCertificateName);
      setPreExamStep('instructions');
    } catch (err) {
      setNameError(
        err instanceof Error ? err.message : 'Unable to save your certificate name. Please try again.',
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleStart = async () => {
    if (!pledgeChecked || starting) return;
    setStarting(true);
    setStartError('');
    try {
      const res = await transport.startFinalExam(true, courseId, fullNameInput.trim() || undefined);
      applyExamPayload(res.exam);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Unable to start the final examination.');
    } finally {
      setStarting(false);
    }
  };

  const persistUpdate = useCallback(
    (questionId: string, selectedIndex: number | null, isFlagged?: boolean) => {
      if (!exam) return;
      pendingMapRef.current.set(questionId, { questionId, selectedIndex, flagged: isFlagged });
      if (!navigator.onLine) {
        setSyncState('offline');
        return;
      }
      setSyncState('pending');
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        void flushQueue();
      }, 1200);
    },
    [exam, flushQueue],
  );

  const handleSelectOption = (questionId: string, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optIdx }));
    void persistUpdate(questionId, optIdx, flagged.has(questionId));
  };

  const handleToggleFlag = (questionId: string) => {
    const next = new Set(flagged);
    const willFlag = !next.has(questionId);
    if (willFlag) next.add(questionId);
    else next.delete(questionId);
    setFlagged(next);
    const currentAns = questionId in answers ? answers[questionId] : null;
    void persistUpdate(questionId, currentAns, willFlag);
  };

  const answeredCount = Object.keys(answers).length;
  const currentQuestion = exam ? exam.questions[currentIdx] : null;

  const unansweredCount = useMemo(
    () => (exam ? exam.totalQuestions - answeredCount : 0),
    [exam, answeredCount],
  );

  if (checking) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-6 text-sm text-[#52615D]">
        Preparing your formal examination environment…
      </div>
    );
  }

  // Pre-exam blocked states (One Account = One Certificate policy)
  if (!exam && eligibility && (eligibility.reasonCode === 'already_certified' || eligibility.reasonCode === 'revoked_certificate')) {
    const isRevoked = eligibility.reasonCode === 'revoked_certificate';
    return (
      <div className="min-h-[100dvh] bg-[#FCFAF6] flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-[24px] border border-[#E5E2EE] bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <p className={`font-mono text-[11px] uppercase tracking-[0.16em] font-semibold ${isRevoked ? 'text-red-700' : 'text-[#6842FA]'}`}>
            {isRevoked ? 'Certificate Status Notice' : 'Already Certified'}
          </p>
          <h1 className="font-serif text-[28px] sm:text-[34px] leading-[1.15] text-[#141329]">
            {isRevoked ? 'Duplicate attempts are blocked.' : 'You have already earned this certificate.'}
          </h1>
          <p className="text-sm text-[#4B4962] leading-relaxed">
            {eligibility.statusMessage}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/certificates/mine"
              className="inline-flex items-center px-5 py-2.5 rounded-[12px] bg-[#141329] text-white text-sm font-bold hover:bg-[#6842FA] transition-colors"
            >
              View My Certificates
            </Link>
            <Link
              to="/certificates"
              className="inline-flex items-center px-4 py-2.5 rounded-[12px] border border-[#E5E2EE] text-xs font-semibold text-[#4B4962] hover:text-[#141329]"
            >
              Back to Certification Centre
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Step 1: Pre-exam Certificate Name Confirmation (zero timer or attempt consumed)
  if (!exam && preExamStep === 'name') {
    const courseTitle = eligibility?.program.title || 'Machine Learning Foundations and Applications';
    return (
      <div className="min-h-[100dvh] bg-[#FCFAF6] flex items-center justify-center p-4 py-8">
        <form
          onSubmit={handleConfirmName}
          className="w-full max-w-2xl rounded-[24px] border border-[#E5E2EE] bg-white p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
              Step 1 of 2 · Certificate Details
            </p>
            <h1 className="font-serif text-[28px] sm:text-[34px] leading-[1.12] text-[#141329]">
              How should your name appear on your certificate?
            </h1>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              This name is locked onto your exam record before the timer begins. Confirming your name does not start the exam or consume an attempt.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="cert-full-name" className="block text-xs font-bold text-[#141329]">
              Full Name on Certificate
            </label>
            <input
              id="cert-full-name"
              type="text"
              value={fullNameInput}
              onChange={(e) => {
                setFullNameInput(e.target.value);
                if (nameError) setNameError('');
              }}
              placeholder="Enter your full name exactly as you want it printed"
              maxLength={90}
              required
              autoComplete="name"
              className="w-full min-h-[48px] px-4 rounded-[12px] border border-[#D8D4E8] bg-[#FCFAF6] text-base font-medium text-[#141329] focus:outline-none focus:border-[#6842FA] focus:ring-2 focus:ring-[#6842FA]/15"
            />
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#666380]">
              Live Certificate Preview
            </p>
            <CertificatePreviewCard
              recipientName={fullNameInput.trim() || 'Your Full Name'}
              courseTitle={courseTitle}
              scorePercent={96}
              showScore
              isSample
              showQr={false}
            />
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-[14px] bg-[#F5F2FF] border border-[#DDD5FE] cursor-pointer text-xs text-[#141329]">
            <input
              type="checkbox"
              checked={nameSpellingConfirmed}
              onChange={(e) => {
                setNameSpellingConfirmed(e.target.checked);
                if (nameError) setNameError('');
              }}
              className="mt-0.5 accent-[#6842FA] w-4 h-4 shrink-0"
            />
            <span className="font-medium leading-relaxed">
              I confirm that my full name above is spelled correctly and understand it will be printed immutably on my Learnbit certificate if I pass.
            </span>
          </label>

          {nameError && (
            <div className="rounded-[12px] border border-red-200 bg-red-50 p-3 text-xs text-red-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{nameError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link
              to={backToHubPath}
              className="px-4 py-2.5 rounded-[12px] border border-[#E5E2EE] text-xs font-semibold text-[#4B4962] hover:text-[#141329]"
            >
              Go Back
            </Link>
            <button
              type="submit"
              disabled={savingName || !nameSpellingConfirmed || fullNameInput.trim().length < 2}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#6842FA] text-white text-sm font-bold hover:bg-[#5532E0] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{savingName ? 'Saving…' : 'Confirm Name & Continue'}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Step 2: Pre-exam instructions & honour pledge confirmation
  if (!exam) {
    return (
      <div className="min-h-[100dvh] bg-[#FCFAF6] flex items-center justify-center p-4">
        <div className="w-full max-w-xl rounded-[24px] border border-[#E5E2EE] bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
              Step 2 of 2 · Formal Final Examination
            </p>
            <h1 className="font-serif text-[30px] sm:text-[36px] leading-[1.1] text-[#141329]">
              Ready when you are.
            </h1>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Certificate name locked as <strong className="text-[#141329]">{fullNameInput.trim()}</strong>. Read the rules carefully before starting.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E5E2EE] p-3.5">
              <p className="font-mono text-[#666380] uppercase text-[10px]">Questions</p>
              <p className="text-lg font-extrabold text-[#141329] mt-0.5 tabular-nums">50 × 2 marks</p>
            </div>
            <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E5E2EE] p-3.5">
              <p className="font-mono text-[#666380] uppercase text-[10px]">Duration</p>
              <p className="text-lg font-extrabold text-[#141329] mt-0.5 tabular-nums">60 minutes</p>
            </div>
            <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E5E2EE] p-3.5">
              <p className="font-mono text-[#666380] uppercase text-[10px]">Passing Score</p>
              <p className="text-lg font-extrabold text-[#6842FA] mt-0.5 tabular-nums">80% (80/100)</p>
            </div>
            <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E5E2EE] p-3.5">
              <p className="font-mono text-[#666380] uppercase text-[10px]">Retest Rules</p>
              <p className="text-sm sm:text-base font-extrabold text-[#141329] mt-0.5">30m wait · 3 / 24h</p>
            </div>
          </div>

          <ul className="space-y-2 text-xs text-[#4B4962] leading-relaxed list-disc pl-5">
            <li>No negative marking. Unanswered questions earn 0 marks.</li>
            <li>You may retry after a 30-minute cooldown, up to 3 attempts per rolling 24 hours.</li>
            <li>One verified certificate is issued per account for this course.</li>
            <li>Ask Bitty AI Tutor is paused server-side during your active attempt.</li>
            <li>Your timer runs continuously on the server and cannot be paused after starting.</li>
            <li>Answers auto-save securely. Refreshing safely resumes your active session.</li>
          </ul>

          <label className="flex items-start gap-3 p-3.5 rounded-[14px] bg-[#F5F2FF] border border-[#DDD5FE] cursor-pointer text-xs text-[#141329]">
            <input
              type="checkbox"
              checked={pledgeChecked}
              onChange={(e) => setPledgeChecked(e.target.checked)}
              className="mt-0.5 accent-[#6842FA] w-4 h-4 shrink-0"
            />
            <span className="font-medium leading-relaxed">
              I confirm that I will complete this formal examination independently and honestly without external assistance.
            </span>
          </label>

          {startError && (
            <div className="rounded-[12px] border border-red-200 bg-red-50 p-3 text-xs text-red-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{startError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPreExamStep('name')}
              className="px-4 py-2.5 rounded-[12px] border border-[#E5E2EE] text-xs font-semibold text-[#4B4962] hover:text-[#141329] cursor-pointer"
            >
              Edit Name
            </button>
            <button
              type="button"
              disabled={!pledgeChecked || starting}
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[12px] bg-[#6842FA] text-white text-sm font-bold hover:bg-[#5532E0] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{starting ? 'Starting…' : 'Start Assessment'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const urgentTime = remainingMs < 5 * 60 * 1000;

  return (
    <div className="min-h-[100dvh] bg-[#F9FAF7] flex flex-col">
      {/* Focused Exam Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE4DF] px-4 py-3 safe-top-pad">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#086B57] font-bold truncate">
              {qaModeLabel || 'Formal Examination'}
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#14213D] truncate">
              Question {currentIdx + 1} of {exam.totalQuestions}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {auxiliaryActions &&
              auxiliaryActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => act.onClick(exam.attemptId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <span>{act.label}</span>
                </button>
              ))}
            {!auxiliaryActions && auxiliaryToolLink && (
              <a
                href={auxiliaryToolLink.href(exam.attemptId)}
                download={auxiliaryToolLink.downloadName}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100 transition-colors"
              >
                <span>{auxiliaryToolLink.label}</span>
              </a>
            )}
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10.5px] font-mono font-bold ${
                syncState === 'saved'
                  ? 'bg-[#E8F6F0] text-[#086B57]'
                  : syncState === 'offline' || syncState === 'error'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-[#FFF8EB] text-[#6B4E16]'
              }`}
            >
              {syncState === 'offline' ? (
                <WifiOff className="w-3 h-3" />
              ) : (
                <Wifi className="w-3 h-3" />
              )}
              <span className="hidden sm:inline">
                {syncState === 'saved'
                  ? 'Saved'
                  : syncState === 'saving'
                    ? 'Saving…'
                    : syncState === 'offline'
                      ? 'Offline'
                      : 'Pending'}
              </span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] font-mono text-xs sm:text-sm font-bold tabular-nums border ${
                urgentTime
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : 'bg-[#F4F9F6] text-[#14213D] border-[#BCD2C7]'
              }`}
              aria-live="polite"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formatTimer(remainingMs)}</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 py-5 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        {currentQuestion && (
          <section className="lg:col-span-8 bg-white rounded-[22px] border border-[#DCE4DF] p-5 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EEF2EF]">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded bg-[#E8F6F0] text-[#086B57] font-bold">
                  {currentQuestion.topicLabel}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#F3F6F2] text-[#475569] font-semibold">
                  {currentQuestion.difficulty} · {currentQuestion.marks} marks
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleToggleFlag(currentQuestion.questionId)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border cursor-pointer ${
                  flagged.has(currentQuestion.questionId)
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-[#DCE4DF] text-[#52615D] hover:border-[#086B57]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{flagged.has(currentQuestion.questionId) ? 'Flagged' : 'Flag'}</span>
              </button>
            </div>

            <h2 className="text-base sm:text-lg font-bold text-[#14213D] leading-snug">
              {currentQuestion.prompt}
            </h2>

            {currentQuestion.codeSnippet && (
              <pre className="rounded-[12px] bg-[#14213D] text-[#E6F1ED] p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                <code>{currentQuestion.codeSnippet}</code>
              </pre>
            )}

            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, optIdx) => {
                const selected = answers[currentQuestion.questionId] === optIdx;
                const letter = String.fromCharCode(65 + optIdx);
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleSelectOption(currentQuestion.questionId, optIdx)}
                    className={`w-full min-h-[54px] text-left rounded-[14px] border p-3.5 sm:p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#086B57] bg-[#E8F6F0] ring-1 ring-[#086B57]'
                        : 'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#BCD2C7]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 mt-0.5 ${
                        selected ? 'bg-[#086B57] text-white' : 'bg-white border border-[#DCE4DF] text-[#475569]'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm text-[#14213D] leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Question Navigation Footer */}
            <div className="hidden sm:flex items-center justify-between pt-4 border-t border-[#EEF2EF]">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-[#DCE4DF] text-xs font-bold text-[#14213D] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              {currentIdx < exam.totalQuestions - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(exam.totalQuestions - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-[#14213D] text-white text-xs font-bold hover:bg-[#086B57] cursor-pointer"
                >
                  <span>Next Question</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void flushQueue();
                    setSubmitModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Review &amp; Submit</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Desktop Sidebar Navigator */}
        <aside className="hidden lg:block lg:col-span-4 bg-white rounded-[22px] border border-[#DCE4DF] p-5 space-y-4 sticky top-20">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#14213D]">Question Navigator</h3>
            <span className="text-xs font-mono text-[#086B57] font-bold">
              {answeredCount}/{exam.totalQuestions}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {exam.questions.map((q) => {
              const isAns = q.questionId in answers;
              const isFlag = flagged.has(q.questionId);
              const isCur = q.index === currentIdx;
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => setCurrentIdx(q.index)}
                  className={`h-9 rounded-[8px] text-xs font-mono font-bold border transition-colors cursor-pointer ${
                    isCur
                      ? 'ring-2 ring-[#14213D] border-[#14213D]'
                      : ''
                  } ${
                    isFlag
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : isAns
                        ? 'bg-[#086B57] border-[#086B57] text-white'
                        : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#475569]'
                  }`}
                >
                  {q.index + 1}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              void flushQueue();
              setSubmitModalOpen(true);
            }}
            className="w-full min-h-[44px] rounded-[12px] bg-[#086B57] text-white text-sm font-bold hover:bg-[#065444] transition-colors cursor-pointer"
          >
            Review &amp; Submit Exam
          </button>
        </aside>
      </main>

      {/* Mobile Sticky Action Bar */}
      <div className="sm:hidden sticky bottom-0 z-30 bg-white border-t border-[#DCE4DF] px-3 py-2.5 safe-bottom-pad flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={currentIdx === 0}
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          className="h-11 px-3 rounded-[10px] border border-[#DCE4DF] text-xs font-bold text-[#14213D] disabled:opacity-40"
        >
          Prev
        </button>
        <button
          type="button"
          onClick={() => setNavSheetOpen(true)}
          className="h-11 px-3 rounded-[10px] bg-[#F4F9F6] border border-[#BCD2C7] text-xs font-bold text-[#086B57] inline-flex items-center gap-1.5"
        >
          <Grid2x2 className="w-4 h-4" />
          <span>
            {answeredCount}/{exam.totalQuestions}
          </span>
        </button>
        {currentIdx < exam.totalQuestions - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentIdx((i) => Math.min(exam.totalQuestions - 1, i + 1))}
            className="h-11 px-4 rounded-[10px] bg-[#14213D] text-white text-xs font-bold"
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              void flushQueue();
              setSubmitModalOpen(true);
            }}
            className="h-11 px-4 rounded-[10px] bg-[#086B57] text-white text-xs font-bold"
          >
            Submit
          </button>
        )}
      </div>

      {/* Mobile Question Navigator BottomSheet */}
      <BottomSheet
        open={navSheetOpen}
        onClose={() => setNavSheetOpen(false)}
        title={`Navigator (${answeredCount}/${exam.totalQuestions} answered)`}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            {exam.questions.map((q) => {
              const isAns = q.questionId in answers;
              const isFlag = flagged.has(q.questionId);
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => {
                    setCurrentIdx(q.index);
                    setNavSheetOpen(false);
                  }}
                  className={`h-10 rounded-[10px] text-xs font-mono font-bold border ${
                    isFlag
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : isAns
                        ? 'bg-[#086B57] border-[#086B57] text-white'
                        : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#475569]'
                  }`}
                >
                  {q.index + 1}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setNavSheetOpen(false);
              void flushQueue();
              setSubmitModalOpen(true);
            }}
            className="w-full min-h-[46px] rounded-[12px] bg-[#086B57] text-white text-sm font-bold"
          >
            Review &amp; Submit Exam
          </button>
        </div>
      </BottomSheet>

      {/* Final Submission Confirmation Modal */}
      {submitModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm final exam submission"
        >
          <div className="w-full max-w-md rounded-[22px] bg-white border border-[#DCE4DF] p-6 space-y-4 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#14213D]">Submit Final Examination?</h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              You have answered <strong>{answeredCount}</strong> of{' '}
              <strong>{exam.totalQuestions}</strong> questions.{' '}
              {unansweredCount > 0 ? (
                <span className="text-amber-800 font-semibold">
                  {unansweredCount} question(s) are still unanswered (worth 0 marks).
                </span>
              ) : (
                'All questions have an answer saved.'
              )}
            </p>
            <p className="text-xs text-[#52615D]">
              Flagged for review: <strong>{flagged.size}</strong>. Submission is final and graded immediately on the server.
            </p>
            {startError && <p className="text-xs text-red-700 font-medium">{startError}</p>}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="px-4 py-2.5 rounded-[10px] border border-[#DCE4DF] text-xs font-semibold text-[#52615D] cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
                className="px-5 py-2.5 rounded-[10px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Grading…' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
