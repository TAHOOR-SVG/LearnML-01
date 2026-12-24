import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Code2,
  Compass,
  Cpu,
  FlaskConical,
  Layers,
  LineChart,
  Play,
  RotateCcw,
  Target,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { useAuth } from '../services/AuthContext';
import { markGuidedStep } from '../services/storage';
import { readHistoryRecords } from '../services/historyDb';
import type { ExperimentHistoryRecord } from '../types';
import { inferWithDetails, type Digits } from '../models/live';
import warmupSamples from '../data/warmup.json';
import { HeroStationeryIllustration } from '../assets/ExperimentIllustrations';
import { AccessibleDialog } from '../components/AccessibleDialog';
import { DigitCanvas, type DigitPipelineSnapshots } from '../components/DigitCanvas';
import { getPlatformStats } from '../utils/platformStats';
import { getTimeAwareGreeting } from '../components/mobile/mobileRoutes';
import {
  LoadingState,
  PrimaryLinkButton,
} from '../components/ui/DesignSystem';

interface WarmupSample {
  answer: number;
  pixels: number[];
}

const samples = warmupSamples as WarmupSample[];

let cachedDigitsModel: Digits | null = null;
async function getDigitsModel(): Promise<Digits> {
  if (cachedDigitsModel) return cachedDigitsModel;
  const res = await fetch('/models/digits.json');
  if (!res.ok) throw new Error('Failed to load digits model');
  const data = (await res.json()) as Digits;
  cachedDigitsModel = data;
  return data;
}

export function HomePage() {
  usePageTitle(
    'How Machines Learn',
    'Explore Machine Learning through interactive lessons, visual experiments and real Python projects. Learn at your own pace, from the fundamentals to practical applications.',
  );

  const { user, firebaseUser } = useAuth();
  const {
    completedCount,
    totalSteps,
    nextIncompleteStep,
  } = useUnifiedProgress();

  const stats = useMemo(() => getPlatformStats(), []);
  const greeting = useMemo(() => getTimeAwareGreeting(new Date().getHours()), []);
  const [recentActivity, setRecentActivity] = useState<ExperimentHistoryRecord[]>([]);

  useEffect(() => {
    if (!firebaseUser) {
      setRecentActivity([]);
      return;
    }
    let active = true;
    void readHistoryRecords()
      .then((records) => {
        if (active) setRecentActivity(records.slice(0, 3));
      })
      .catch(() => {
        if (active) setRecentActivity([]);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser, completedCount]);

  const [sampleIdx, setSampleIdx] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [digitsModel, setDigitsModel] = useState<Digits | null>(
    cachedDigitsModel,
  );
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoSnap, setDemoSnap] = useState<DigitPipelineSnapshots | null>(null);

  const ensureDigitsLoaded = async () => {
    if (cachedDigitsModel) {
      if (!digitsModel) setDigitsModel(cachedDigitsModel);
      return;
    }
    setDemoLoading(true);
    try {
      const m = await getDigitsModel();
      setDigitsModel(m);
    } catch {
      // Keep quiet fallback
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSelectSample = (idx: number) => {
    setSampleIdx(idx);
    if (firebaseUser) {
      void ensureDigitsLoaded();
    }
  };

  const handleOpenLiveDemo = () => {
    setDemoOpen(true);
    void ensureDigitsLoaded();
  };

  const activeSample = samples[sampleIdx] ?? samples[0];
  const normalizedPixels = activeSample.pixels.map((v) => v / 255);
  const inference =
    firebaseUser && digitsModel
      ? inferWithDetails(normalizedPixels, digitsModel)
      : null;
  const topPred = inference?.predictions[0];

  const demoPredictions =
    demoSnap?.preview.hasInk && digitsModel
      ? inferWithDetails(demoSnap.preview.pixels28x28, digitsModel).predictions
      : [];
  const demoTop = demoPredictions[0] ?? null;

  const isReturning = completedCount > 0;
  const journeyPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const firstName = (user?.displayName || 'Student').trim().split(/\s+/)[0];

  const primaryCtaTarget = isReturning
    ? nextIncompleteStep
      ? nextIncompleteStep.route
      : '/progress'
    : '/learn';

  const primaryCtaText = isReturning
    ? nextIncompleteStep
      ? 'Continue Learning'
      : 'View My Progress'
    : 'Start Learning';

  const paths = useMemo(
    () => [
      {
        to: '/learn',
        title: 'Learn the Basics',
        description: 'Short, plain-language lessons with analogies and quick checks.',
        accent: 'bg-[#E8F6F0] border-[#BCD2C7] text-[#086B57]',
        icon: BookOpen,
      },
      {
        to: '/explore',
        title: 'Explore Experiments',
        description: 'Draw digits, test spam messages, and watch algorithms move live.',
        accent: 'bg-[#FFF0E3] border-[#E8C5AB] text-[#B45309]',
        icon: Compass,
      },
      {
        to: '/studio',
        title: 'Build a Model',
        description: 'Follow a guided 5-step studio using an example or your own CSV.',
        accent: 'bg-[#F0EBFF] border-[#CEC2EF] text-[#4C1D95]',
        icon: Cpu,
      },
    ],
    [],
  );

  // Visitor Landing Experience (signed-out)
  if (!firebaseUser) {
    const journeySteps = [
      {
        num: '01',
        title: 'Learn',
        desc: 'Structured, beginner-friendly lessons with plain analogies and clear formulas.',
        icon: BookOpen,
      },
      {
        num: '02',
        title: 'Visualise',
        desc: 'Interactive algorithm sandboxes that show how models move and decide.',
        icon: LineChart,
      },
      {
        num: '03',
        title: 'Experiment',
        desc: 'Hands-on digit recognition, spam detection, and movie recommendation labs.',
        icon: FlaskConical,
      },
      {
        num: '04',
        title: 'Code',
        desc: 'In-browser Python playground and guided notebooks with instant feedback.',
        icon: Code2,
      },
      {
        num: '05',
        title: 'Build',
        desc: 'No-code ML Studio to train, evaluate, compare, and inspect your own models.',
        icon: Layers,
      },
    ];

    return (
      <>
        {/* MOBILE PUBLIC APP HOME (compact, CTA visible above fold, zero footer) */}
        <div className="md:hidden space-y-6 pt-1 pb-4">
          <section className="space-y-4">
            <div className="space-y-2">
              <h1 className="text-[38px] font-extrabold tracking-[-0.03em] text-[#14213D] leading-[1.03]">
                How machines{' '}
                <span className="editorial-accent font-normal text-[44px] block">
                  learn
                </span>
              </h1>
              <p className="text-[14.5px] text-[#334155] leading-relaxed">
                Visual lessons, interactive labs, and real Python projects — right on your phone.
              </p>
            </div>

            <div className="max-w-[320px] mx-auto">
              <HeroStationeryIllustration
                pixels={activeSample.pixels}
                prediction={activeSample.answer}
                confidencePct={98}
                replayKey={replayKey}
                className="w-full h-auto"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <Link
                to="/signup"
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#C4EF91] border-[1.5px] border-[#94C66A] text-[#143A25] text-[15px] font-bold shadow-[0_3px_0_#94C66A] active:translate-y-[1px] transition-all"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <p className="text-center text-[13px] text-[#52615D]">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-[#086B57] underline underline-offset-2">
                  Sign in
                </Link>
              </p>
            </div>
          </section>

          {/* Compact 3-item feature preview */}
          <section aria-label="Inside Learnbit" className="space-y-2.5 pt-1">
            {[
              {
                title: `${stats.lessons} Interactive Lessons`,
                sub: 'Plain-language guides with quick checks',
                bg: 'bg-[#E8F6F0] text-[#086B57]',
                icon: BookOpen,
              },
              {
                title: `${stats.visualisers} Algorithm Visualisers`,
                sub: 'Watch models move as you adjust sliders',
                bg: 'bg-[#FFF0E3] text-[#B45309]',
                icon: LineChart,
              },
              {
                title: 'ML Studio & Python Lab',
                sub: 'Build and inspect real models in-browser',
                bg: 'bg-[#F0EBFF] text-[#4C1D95]',
                icon: Code2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 rounded-[14px] border border-[#DCE4DF] bg-white p-3.5"
                >
                  <div className={`w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 ${item.bg}`}>
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#14213D] leading-snug">{item.title}</p>
                    <p className="text-xs text-[#52615D] leading-snug mt-0.5">{item.sub}</p>
                  </div>
                </div>
              );
            })}
          </section>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 pt-1 text-xs font-semibold text-[#52615D] [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
            <Link to="/about" className="hover:text-[#086B57] underline underline-offset-4">
              About Learnbit
            </Link>
            <Link to="/contact">Contact Us</Link>
            <Link to="/refunds">Refund Policy</Link>
            <Link to="/privacy" className="hover:text-[#086B57]">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[#086B57]">
              Terms
            </Link>
          </div>
        </div>

        {/* DESKTOP PUBLIC HOME (preserved intact) */}
        <div className="hidden md:block space-y-18 pb-6">
          {/* Split Editorial Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-6">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.12em] text-[#086B57]">
                Independent Machine Learning Platform
              </p>

              <h1 className="text-[60px] lg:text-[70px] font-extrabold tracking-[-0.03em] text-[#14213D] leading-[1.03]">
                How machines
                <br />
                <span className="editorial-accent font-normal text-[68px] lg:text-[80px]">
                  learn
                </span>
              </h1>

              <p className="text-[17px] text-[#334155] leading-relaxed max-w-lg">
                Explore Machine Learning through interactive lessons, visual experiments and real Python projects. Learn at your own pace, from the fundamentals to practical applications.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <PrimaryLinkButton to="/signup" size="lg">
                  <span>Start Learning</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </PrimaryLinkButton>
                <Link
                  to="/about"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-sm font-semibold text-[#14213D] hover:text-[#086B57] transition-colors"
                >
                  <span>Explore Learnbit</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-2.5 max-w-[520px] w-full mx-auto lg:max-w-none">
              <HeroStationeryIllustration
                pixels={activeSample.pixels}
                prediction={activeSample.answer}
                confidencePct={98}
                replayKey={replayKey}
                className="w-full h-auto"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReplayKey((k) => k + 1)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-mono font-semibold text-[#14213D] min-h-[38px] cursor-pointer transition-colors"
                    aria-label="Replay illustration preview"
                  >
                    <RotateCcw className="w-3 h-3 text-[#086B57]" aria-hidden="true" />
                    <span>Replay</span>
                  </button>
                  <span className="text-xs font-mono text-[#52615D]">Preview sample:</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {samples.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectSample(idx)}
                      aria-pressed={sampleIdx === idx}
                      aria-label={`Preview digit sample ${s.answer}`}
                      className={`min-w-[38px] px-2.5 py-1.5 rounded-[8px] border text-xs font-mono font-bold transition-colors cursor-pointer min-h-[38px] ${
                        sampleIdx === idx
                          ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                          : 'bg-white border-[#DCE4DF] text-[#334155] hover:border-[#086B57]'
                      }`}
                    >
                      {s.answer}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

        {/* Honest Platform Overview Counts */}
        <section aria-label="Inside Learnbit" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { value: stats.lessons, label: 'Interactive Lessons' },
            { value: stats.visualisers, label: 'Algorithm Visualisers' },
            { value: stats.guidedProjects, label: 'Guided Python Projects' },
            { value: stats.glossaryTerms, label: 'Glossary Terms' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 space-y-1"
            >
              <p className="text-[32px] sm:text-[36px] font-extrabold tracking-tight leading-none text-[#14213D] tabular-nums">
                {item.value}
              </p>
              <p className="text-xs font-mono uppercase tracking-wider text-[#52615D] font-semibold">
                {item.label}
              </p>
            </div>
          ))}
        </section>

        {/* Calm Learning Journey Preview */}
        <section aria-labelledby="journey-preview-heading" className="space-y-6">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#086B57] font-semibold">
              Your Learning Journey
            </p>
            <h2
              id="journey-preview-heading"
              className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.02em] text-[#14213D] leading-tight"
            >
              One clear path from idea to <span className="editorial-accent font-normal">working model</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {journeySteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-[#086B57]">
                      {step.num}
                    </span>
                    <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
                      <Icon className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#14213D]">{step.title}</h3>
                    <p className="text-xs text-[#52615D] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Quiet Sign-Up Callout */}
        <section className="rounded-[20px] border border-[#BCD2C7] bg-[#E8F6F0] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-serif text-[28px] sm:text-[34px] leading-tight text-[#14213D]">
              Ready to build your first model?
            </h2>
            <p className="text-sm text-[#334155]">
              Create a free personal student account to unlock all interactive labs, Python projects, saved progress, and Ask Bitty.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <PrimaryLinkButton to="/signup" size="md">
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
            <Link
              to="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-[10px] border border-[#BCD2C7] bg-white hover:border-[#086B57] text-sm font-semibold text-[#14213D] transition-colors"
            >
              Sign In
            </Link>
          </div>
        </section>
        </div>
      </>
    );
  }

  // Personalised Authenticated Student Dashboard
  return (
    <>
      {/* MOBILE AUTHENTICATED APP HOME (Section 08: native app dashboard) */}
      <div className="md:hidden space-y-5 pb-2">
        {/* Time-aware greeting */}
        <section className="space-y-0.5 pt-0.5">
          <h1 className="text-[26px] font-extrabold tracking-[-0.025em] text-[#14213D] leading-tight">
            {greeting}, {firstName}.
          </h1>
          <p className="text-[13.5px] text-[#52615D]">
            {isReturning ? 'Pick up right where you left off.' : 'Ready for your first ML concept?'}
          </p>
        </section>

        {/* Single prominent Continue Learning card */}
        <section className="rounded-[20px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-3.5 shadow-[0_3px_12px_rgba(8,107,87,0.06)]">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] text-[#086B57]">
                {isReturning ? 'Continue Learning' : 'Start Here'}
              </p>
              <h2 className="text-[17px] font-extrabold text-[#14213D] leading-snug line-clamp-2">
                {nextIncompleteStep
                  ? nextIncompleteStep.title
                  : isReturning
                    ? 'Review your ML progress'
                    : 'Your first interactive ML lesson'}
              </h2>
            </div>
            <div className="w-11 h-11 rounded-[12px] bg-white border border-[#C6DFD2] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono font-semibold text-[#086B57] tabular-nums">
              <span>{journeyPct}% complete</span>
              <span>
                {completedCount}/{totalSteps} steps
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/90 border border-[#C6DFD2] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#086B57] transition-all"
                style={{ width: `${Math.max(isReturning ? 6 : 0, journeyPct)}%` }}
              />
            </div>
          </div>

          <Link
            to={primaryCtaTarget}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#14213D] active:bg-[#086B57] text-white text-sm font-bold transition-colors"
          >
            <span>{isReturning ? 'Continue' : 'Start Learning'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>

        {/* 2x2 Quick Actions pastel grid */}
        <section aria-label="Quick Actions" className="grid grid-cols-2 gap-3">
          {[
            {
              to: '/learn',
              label: 'Learn',
              sub: 'Lessons',
              bg: 'bg-[#E8F6F0] border-[#C9E2D5]',
              iconColor: 'text-[#086B57]',
              icon: BookOpen,
            },
            {
              to: '/visualise',
              label: 'Visualise',
              sub: 'Algorithms',
              bg: 'bg-[#FFF0E3] border-[#EDD2BC]',
              iconColor: 'text-[#B45309]',
              icon: LineChart,
            },
            {
              to: '/build/python',
              label: 'Python',
              sub: 'Code lab',
              bg: 'bg-[#F0EBFF] border-[#D8CDF2]',
              iconColor: 'text-[#5B21B6]',
              icon: Code2,
            },
            {
              to: '/studio',
              label: 'Build Model',
              sub: 'ML Studio',
              bg: 'bg-[#EAF2FF] border-[#C9DAF5]',
              iconColor: 'text-[#1D4ED8]',
              icon: Cpu,
            },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className={`rounded-[16px] border ${act.bg} p-4 flex flex-col gap-3 active:scale-[0.98] transition-transform`}
              >
                <div className="w-9 h-9 rounded-[10px] bg-white/85 flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${act.iconColor}`} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[14px] font-bold text-[#14213D] leading-tight">{act.label}</p>
                  <p className="text-[11.5px] text-[#52615D] mt-0.5">{act.sub}</p>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Compact Today's Goal card */}
        <section className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#FFF6D9] border border-[#ECE0B2] flex items-center justify-center shrink-0">
            <Target className="w-5 h-5 text-[#9A6700]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#14213D]">Today&apos;s Goal</p>
            <p className="text-xs text-[#52615D] truncate">
              Complete 1 lesson or experiment ({completedCount} total done)
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenLiveDemo}
            className="px-3 min-h-[36px] rounded-[9px] bg-[#F3F6F2] border border-[#DCE4DF] text-xs font-bold text-[#086B57] shrink-0 cursor-pointer"
          >
            Try
          </button>
        </section>

        {/* Recent Activity (max 3 items) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm font-extrabold text-[#14213D]">Recent Activity</h2>
            <Link to="/history" className="text-xs font-semibold text-[#086B57]">
              View All
            </Link>
          </div>

          {recentActivity.length > 0 ? (
            <div className="rounded-[16px] border border-[#DCE4DF] bg-white divide-y divide-[#EEF2EF] overflow-hidden">
              {recentActivity.map((entry) => (
                <Link
                  key={entry.id}
                  to={
                    entry.type === 'digit'
                      ? '/experiments/digit-recognition'
                      : entry.type === 'spam'
                        ? '/experiments/spam-detection'
                        : entry.type === 'knn'
                          ? '/playground'
                          : entry.type === 'train'
                            ? '/train'
                            : '/experiments/movie-recommendation'
                  }
                  className="flex items-center gap-3 px-4 py-3 active:bg-[#F3F6F2] transition-colors"
                >
                  <div className="w-8 h-8 rounded-[9px] bg-[#E8F6F0] flex items-center justify-center shrink-0">
                    <FlaskConical className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#14213D] truncate">
                      {entry.inputSummary || entry.prediction}
                    </p>
                    <p className="text-[11px] text-[#52615D] capitalize truncate">
                      {entry.type} lab · {entry.prediction}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8A9893] shrink-0" aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#14213D]">No experiments yet</p>
                <p className="text-xs text-[#52615D]">Try recognising a handwritten digit first.</p>
              </div>
              <Link
                to="/experiments/digit-recognition"
                className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-[10px] bg-[#E8F6F0] text-[#086B57] text-xs font-bold shrink-0"
              >
                <span>Open</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* DESKTOP AUTHENTICATED HOME (preserved intact) */}
      <div className="hidden md:block space-y-12 sm:space-y-14 pb-4">
        {/* Section 1: Calm Split Editorial Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center pt-1 sm:pt-4">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-[0.1em] text-[#086B57]">
            Welcome back, {firstName}
          </p>

          <h1 className="text-[40px] sm:text-[60px] lg:text-[70px] font-extrabold tracking-[-0.03em] text-[#14213D] leading-[1.03]">
            How machines
            <br />
            <span className="editorial-accent font-normal text-[46px] sm:text-[68px] lg:text-[80px]">
              learn
            </span>
          </h1>

          <p className="text-[15px] sm:text-[17px] text-[#334155] leading-relaxed max-w-md">
            Understand Machine Learning by seeing it, trying it, and building
            simple models right in your browser.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <PrimaryLinkButton to={primaryCtaTarget} size="lg">
              <span>{primaryCtaText}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
            <button
              type="button"
              onClick={handleOpenLiveDemo}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#086B57] hover:text-[#14213D] min-h-[44px] px-1 underline underline-offset-4 decoration-[#94C66A] cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Try a Quick Experiment</span>
            </button>
          </div>
        </div>

        {/* Right: Original Handwritten Digit Stationery Illustration */}
        <div className="lg:col-span-6 space-y-2 max-w-[520px] w-full mx-auto lg:max-w-none">
          <HeroStationeryIllustration
            pixels={activeSample.pixels}
            prediction={topPred ? topPred.digit : activeSample.answer}
            confidencePct={topPred ? Math.round(topPred.score * 100) : 98}
            replayKey={replayKey}
            className="w-full h-auto"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-mono font-semibold text-[#14213D] min-h-[38px] cursor-pointer transition-colors"
                aria-label="Replay drawing animation"
              >
                <RotateCcw className="w-3 h-3 text-[#086B57]" aria-hidden="true" />
                <span>Replay</span>
              </button>
              <span className="text-xs font-mono text-[#52615D]">Sample:</span>
            </div>
            <div className="flex items-center gap-1.5">
              {samples.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectSample(idx)}
                  aria-pressed={sampleIdx === idx}
                  aria-label={`Preview MNIST digit ${s.answer}`}
                  className={`min-w-[38px] px-2.5 py-1.5 rounded-[8px] border text-xs font-mono font-bold transition-colors cursor-pointer min-h-[38px] ${
                    sampleIdx === idx
                      ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                      : 'bg-white border-[#DCE4DF] text-[#334155] hover:border-[#086B57]'
                  }`}
                >
                  {s.answer}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Choose Your Path (3 Crisp Options) */}
      <section aria-labelledby="choose-path-heading" className="space-y-5">
        <div className="space-y-1">
          <h2
            id="choose-path-heading"
            className="text-[24px] sm:text-[28px] font-extrabold tracking-[-0.02em] text-[#14213D]"
          >
            Choose your <span className="editorial-accent">path</span>
          </h2>
          <p className="text-sm text-[#52615D]">
            Start wherever feels right — every section connects smoothly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {paths.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group rounded-[16px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 shadow-[0_2px_10px_rgba(20,33,61,0.03)]"
              >
                <div className="space-y-3">
                  <div
                    className={`w-11 h-11 rounded-[12px] border flex items-center justify-center ${item.accent}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-[#14213D] group-hover:text-[#086B57] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57]">
                  <span>Open</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Section 3: Continue Your Journey */}
      <section className="rounded-[18px] border border-[#BCD2C7] bg-[#F4F9F6] p-5 sm:p-6">
        {isReturning ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-3 text-xs font-mono font-semibold text-[#086B57]">
                <span className="uppercase tracking-wider">Continue your journey</span>
                <span className="tabular-nums">
                  {completedCount}/{totalSteps} completed
                </span>
              </div>
              <div className="h-2 rounded-full bg-white border border-[#D4E2DA] overflow-hidden max-w-md">
                <div
                  className="h-full rounded-full bg-[#086B57] transition-all"
                  style={{ width: `${journeyPct}%` }}
                />
              </div>
              <p className="text-sm text-[#14213D] font-semibold">
                {nextIncompleteStep
                  ? `Next up: ${nextIncompleteStep.title}`
                  : 'All core steps completed — review your progress or build a custom model.'}
              </p>
            </div>
            <PrimaryLinkButton
              to={nextIncompleteStep ? nextIncompleteStep.route : '/progress'}
              size="md"
            >
              <span>{nextIncompleteStep ? 'Continue' : 'My Progress'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-3">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57]">
                How Learnbit works in 3 simple steps
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white border border-[#BCD2C7] text-xs font-mono font-bold text-[#086B57] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="font-semibold text-[#14213D]">
                    Learn one short idea
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white border border-[#BCD2C7] text-xs font-mono font-bold text-[#086B57] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="font-semibold text-[#14213D]">
                    Try it interactively
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white border border-[#BCD2C7] text-xs font-mono font-bold text-[#086B57] flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="font-semibold text-[#14213D]">
                    Build your own model
                  </span>
                </div>
              </div>
            </div>
            <PrimaryLinkButton to="/experiments/digit-recognition" size="md">
              <span>Start Step 1</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
          </div>
        )}
      </section>
      </div>

      {/* Quick Experiment Modal (Digit Canvas backed by real MNIST model) */}
      <AccessibleDialog
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title="Quick Experiment · Read Handwritten Digits"
        maxWidthClass="sm:max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#334155]">
            Draw any digit from 0 to 9 or pick an example. A real neural network
            predicts your drawing directly in your browser.
          </p>

          {demoLoading && !digitsModel ? (
            <LoadingState message="Loading handwriting model…" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-7">
                <DigitCanvas
                  onSnapshotChange={(s) => setDemoSnap(s)}
                  onUserInteract={() => markGuidedStep('digits')}
                />
              </div>
              <div className="md:col-span-5 rounded-[16px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-3">
                <p className="text-[11px] font-mono font-bold text-[#086B57]">
                  LIVE PREDICTION
                </p>
                {demoTop ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-16 rounded-[12px] bg-white border border-[#BCD2C7] flex items-center justify-center text-4xl font-extrabold text-[#086B57] tabular-nums">
                        {demoTop.digit}
                      </div>
                      <div>
                        <p className="text-2xl font-extrabold font-mono text-[#14213D] tabular-nums">
                          {(demoTop.score * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs text-[#52615D]">Confidence</p>
                      </div>
                    </div>
                    <div className="space-y-1.5 bg-white rounded-[12px] border border-[#BCD2C7] p-3">
                      {demoPredictions.slice(0, 3).map((p) => (
                        <div
                          key={p.digit}
                          className="grid grid-cols-[18px_1fr_46px] items-center gap-2 text-xs font-mono font-bold tabular-nums"
                        >
                          <span className="text-[#14213D]">{p.digit}</span>
                          <div className="h-2 rounded-full bg-[#F9FAF7] border border-[#DCE4DF] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-200 ${
                                p.digit === demoTop.digit
                                  ? 'bg-[#086B57]'
                                  : 'bg-[#94C66A]'
                              }`}
                              style={{ width: `${Math.max(3, p.score * 100)}%` }}
                            />
                          </div>
                          <span className="text-right text-[#52615D]">
                            {(p.score * 100).toFixed(0)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#334155] py-6 text-center">
                    Draw a digit or click any 0–9 button to test it live.
                  </p>
                )}

                <Link
                  to="/experiments/digit-recognition"
                  onClick={() => setDemoOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline pt-1"
                >
                  <span>Open full Digit Lab</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </AccessibleDialog>
    </>
  );
}
