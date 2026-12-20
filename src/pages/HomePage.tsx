import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clapperboard,
  Cpu,
  HelpCircle,
  History,
  Mail,
  PencilLine,
  Play,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { markGuidedStep } from '../services/storage';
import { inferWithDetails, voteDetailed, type Digits, type Dot } from '../models/live';
import warmupSamples from '../data/warmup.json';
import {
  DigitExperimentSvg,
  HeroStationeryIllustration,
  MovieExperimentSvg,
  SpamExperimentSvg,
} from '../assets/ExperimentIllustrations';
import { labs } from '../components/Studio';
import { AccessibleDialog } from '../components/AccessibleDialog';
import { DigitCanvas, type DigitPipelineSnapshots } from '../components/DigitCanvas';
import {
  ActivityCard,
  LoadingState,
  PrimaryLinkButton,
  SecondaryButton,
  StatusBadge,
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

const MINI_KNN_INITIAL: Dot[] = [
  { x: 24, y: 74, label: 'red' },
  { x: 34, y: 62, label: 'red' },
  { x: 22, y: 54, label: 'red' },
  { x: 40, y: 78, label: 'red' },
  { x: 70, y: 26, label: 'blue' },
  { x: 78, y: 38, label: 'blue' },
  { x: 64, y: 20, label: 'blue' },
  { x: 82, y: 22, label: 'blue' },
];

export function HomePage() {
  usePageTitle(
    'How Machines Learn',
    'Can a computer read your handwriting? Draw a number, see its guess, then find out how it learned from 60,000 examples.',
  );

  const {
    journey,
    completedCount,
    totalSteps,
    nextIncompleteStep,
    resetJourney,
  } = useUnifiedProgress();

  const [sampleIdx, setSampleIdx] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [digitsModel, setDigitsModel] = useState<Digits | null>(
    cachedDigitsModel,
  );
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoSnap, setDemoSnap] = useState<DigitPipelineSnapshots | null>(null);

  // Interactive KNN mini-playground state
  const [miniDots, setMiniDots] = useState<Dot[]>(MINI_KNN_INITIAL);
  const [miniQuery, setMiniQuery] = useState<{ x: number; y: number }>({
    x: 48,
    y: 52,
  });
  const [miniMode, setMiniMode] = useState<'test' | 'red' | 'blue'>('test');
  const [miniK, setMiniK] = useState<number>(3);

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
      // keep silent fallback
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSelectSample = (idx: number) => {
    setSampleIdx(idx);
    void ensureDigitsLoaded();
  };

  const handleOpenLiveDemo = () => {
    setDemoOpen(true);
    void ensureDigitsLoaded();
  };

  const activeSample = samples[sampleIdx] ?? samples[0];
  const normalizedPixels = activeSample.pixels.map((v) => v / 255);
  const inference = digitsModel
    ? inferWithDetails(normalizedPixels, digitsModel)
    : null;
  const topPred = inference?.predictions[0];

  const demoPredictions =
    demoSnap?.preview.hasInk && digitsModel
      ? inferWithDetails(demoSnap.preview.pixels28x28, digitsModel).predictions
      : [];
  const demoTop = demoPredictions[0] ?? null;

  const miniDetails = useMemo(
    () =>
      miniDots.length >= miniK
        ? voteDetailed(miniDots, miniQuery.x, miniQuery.y, miniK)
        : null,
    [miniDots, miniQuery, miniK],
  );

  const handleMiniSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(
      Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)),
    );
    const y = Math.round(
      Math.max(
        4,
        Math.min(96, 100 - ((e.clientY - rect.top) / rect.height) * 100),
      ),
    );
    if (miniMode === 'test') {
      setMiniQuery({ x, y });
    } else if (miniDots.length < 24) {
      setMiniDots((prev) => [...prev, { x, y, label: miniMode }]);
    }
  };

  const activityItems = [
    {
      stepId: 'digits' as const,
      to: '/experiments/digit-recognition',
      meta: '01 · Neural Network',
      title: 'Read handwritten digits',
      description:
        'Draw a number from 0 to 9 and watch a trained neural network score every pixel.',
      accent: 'mint' as const,
      icon: <PencilLine className="w-5 h-5" aria-hidden="true" />,
    },
    {
      stepId: 'spam' as const,
      to: '/experiments/spam-detection',
      meta: '02 · Naive Bayes',
      title: 'Spot spam messages',
      description:
        'Write or tweak an SMS and see which individual words tip the probability scale.',
      accent: 'peach' as const,
      icon: <Mail className="w-5 h-5" aria-hidden="true" />,
    },
    {
      stepId: 'movies' as const,
      to: '/experiments/movie-recommendation',
      meta: '03 · Cosine Similarity',
      title: 'Recommend similar films',
      description:
        'Pick films you enjoy and inspect how genre vectors rank close matches.',
      accent: 'lavender' as const,
      icon: <Clapperboard className="w-5 h-5" aria-hidden="true" />,
    },
    {
      stepId: 'classifier' as const,
      to: '/playground',
      meta: '04 · K-Nearest Neighbors',
      title: 'Explore the KNN playground',
      description:
        'Drop red and blue points on a 2D graph, change K, and watch decision boundaries shift.',
      accent: 'blue' as const,
      icon: <Sliders className="w-5 h-5" aria-hidden="true" />,
    },
    {
      stepId: 'basics' as const,
      to: '/learn',
      meta: '05 · Interactive Lessons',
      title: 'Understand the ML basics',
      description:
        'Short visual chapters on training data, train/test splits, overfitting, and metrics.',
      accent: 'yellow' as const,
      icon: <BookOpen className="w-5 h-5" aria-hidden="true" />,
    },
    {
      stepId: 'quiz' as const,
      to: '/quiz',
      meta: '06 · Knowledge Check',
      title: 'Test your intuition',
      description:
        'Answer 5 or 10 scenario-based questions with instant explanations.',
      accent: 'pink' as const,
      icon: <HelpCircle className="w-5 h-5" aria-hidden="true" />,
    },
  ];

  const primaryCtaTarget =
    completedCount > 0
      ? nextIncompleteStep
        ? nextIncompleteStep.route
        : '/recap'
      : '/experiments/digit-recognition';

  const primaryCtaText =
    completedCount > 0
      ? nextIncompleteStep
        ? `Continue · ${nextIncompleteStep.title}`
        : 'Continue · View Recap'
      : 'Start Learning';

  const labCardAccents = [
    {
      bg: 'bg-[#E8F6F0]',
      border: 'border-[#BCD2C7]',
      tag: 'text-[#086B57]',
      stepId: 'digits' as const,
      Art: DigitExperimentSvg,
    },
    {
      bg: 'bg-[#FFF0E3]',
      border: 'border-[#E8C5AB]',
      tag: 'text-[#B45309]',
      stepId: 'spam' as const,
      Art: SpamExperimentSvg,
    },
    {
      bg: 'bg-[#F0EBFF]',
      border: 'border-[#CEC2EF]',
      tag: 'text-[#5B21B6]',
      stepId: 'movies' as const,
      Art: MovieExperimentSvg,
    },
  ];

  return (
    <div className="space-y-14 sm:space-y-16">
      {/* Section A: Split Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-2 sm:pt-4">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-[0.1em] text-[#086B57]">
            An interactive introduction to machine learning
          </p>

          <h1 className="text-[42px] sm:text-[62px] lg:text-[72px] font-extrabold tracking-[-0.03em] text-[#14213D] leading-[1.03]">
            How machines
            <br />
            <span className="editorial-accent font-normal text-[48px] sm:text-[70px] lg:text-[82px]">
              learn
            </span>
          </h1>

          <p className="text-base sm:text-[17px] text-[#334155] leading-relaxed max-w-lg">
            Can a computer read your handwriting? Draw a number, see its guess,
            then find out how it learned from 60,000 examples.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <PrimaryLinkButton to={primaryCtaTarget} size="lg">
              <span>{primaryCtaText}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
            <SecondaryButton size="lg" onClick={handleOpenLiveDemo}>
              <Play className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Try a Live Demo</span>
            </SecondaryButton>
          </div>
        </div>

        {/* Right: Animated Stationery Illustration + Replay & Warmup Sample Selector */}
        <div className="lg:col-span-6 space-y-2.5">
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-mono font-semibold text-[#14213D] min-h-[34px] cursor-pointer transition-colors"
                aria-label="Replay drawing animation"
              >
                <RotateCcw className="w-3 h-3 text-[#086B57]" aria-hidden="true" />
                <span>Replay</span>
              </button>
              <span className="text-xs font-mono text-[#52615D]">
                MNIST sample:
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {samples.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectSample(idx)}
                  aria-pressed={sampleIdx === idx}
                  aria-label={`Preview MNIST digit ${s.answer}`}
                  className={`px-2.5 py-1 rounded-[8px] border text-xs font-mono font-bold transition-colors cursor-pointer min-h-[34px] ${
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

      <hr className="border-t border-[#DCE4DF]" />

      {/* Section B: What You'll Try (Learning Journey) */}
      <section aria-labelledby="try-heading" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="try-heading"
              className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.02em] text-[#14213D]"
            >
              What you&rsquo;ll <span className="editorial-accent">try</span>
            </h2>
            <p className="text-sm text-[#334155] tabular-nums">
              {completedCount} of {totalSteps} activities completed in your
              learning journey.
            </p>
          </div>
          {completedCount > 0 ? (
            <SecondaryButton size="sm" onClick={resetJourney}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start again</span>
            </SecondaryButton>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activityItems.map((item) => (
            <ActivityCard
              key={item.stepId}
              to={item.to}
              meta={item.meta}
              title={item.title}
              description={item.description}
              accent={item.accent}
              icon={item.icon}
              done={journey.completedStepIds.includes(item.stepId)}
              recommended={nextIncompleteStep?.id === item.stepId}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <ActivityCard
            to="/train"
            meta="Studio · Logistic Classifier"
            title="Train your first model"
            description="Add labelled apples and oranges, train live in your browser, and see mislabeling effects."
            accent="yellow"
            icon={<Cpu className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/history"
            meta="Notebook · CSV & PDF Export"
            title="Review history & export report"
            description="Compare saved predictions across labs and download a personal Learning Report PDF."
            accent="mint"
            icon={<History className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>

      <hr className="border-t border-[#DCE4DF]" />

      {/* Section C: Explore the Labs */}
      <section aria-labelledby="labs-heading" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="labs-heading"
              className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.02em] text-[#14213D]"
            >
              Explore the <span className="editorial-accent">labs</span>
            </h2>
            <p className="text-sm text-[#334155]">
              Three core machine learning models running directly on your
              device.
            </p>
          </div>
          <Link
            to="/experiments"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#086B57] hover:underline"
          >
            <span>See all activities</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {labs.map(([path, name, title, desc, algo], idx) => {
            const conf = labCardAccents[idx];
            const Art = conf.Art;
            const done = journey.completedStepIds.includes(conf.stepId);
            return (
              <Link
                key={path}
                to={`/experiments/${path}`}
                className="group rounded-[18px] border border-[#DCE4DF] bg-white p-5 hover:-translate-y-0.5 hover:border-[#086B57] transition-all flex flex-col justify-between gap-4 shadow-[0_2px_10px_rgba(20,33,61,0.03)]"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-[8px] border text-xs font-mono font-bold ${conf.bg} ${conf.border} ${conf.tag}`}
                    >
                      0{idx + 1} · {name}
                    </span>
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#087F5B]">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Done
                      </span>
                    ) : null}
                  </div>
                  <Art className="w-full h-auto" />
                  <div className="space-y-1">
                    <h3 className="text-base sm:text-lg font-extrabold text-[#14213D] group-hover:text-[#086B57] transition-colors">
                      {title}
                    </h3>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {desc}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-[#DCE4DF] flex items-center justify-between text-xs font-mono font-semibold">
                  <span className="text-[#52615D]">{algo}</span>
                  <span className="inline-flex items-center gap-1 text-[#086B57] group-hover:translate-x-0.5 transition-transform">
                    <span>Open lab</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <hr className="border-t border-[#DCE4DF]" />

      {/* Section D: Learn by Experimenting (Compact Live KNN Preview) */}
      <section
        aria-labelledby="knn-preview-heading"
        className="rounded-[20px] border border-[#C5D8F5] bg-[#EAF2FF]/65 p-5 sm:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <StatusBadge tone="mint">Live Interactive Preview</StatusBadge>
            <h2
              id="knn-preview-heading"
              className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.02em] text-[#14213D] leading-tight"
            >
              Learn by <span className="editorial-accent">experimenting</span>
            </h2>
            <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
              Click the coordinate graph to move the white test ring or drop
              new Red and Blue points. Watch K-Nearest Neighbors vote live.
            </p>

            {/* Quick controls */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['test', 'Move Test Ring'],
                  ['red', 'Add Red'],
                  ['blue', 'Add Blue'],
                ] as const
              ).map(([modeKey, label]) => (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => setMiniMode(modeKey)}
                  aria-pressed={miniMode === modeKey}
                  className={`px-3 py-1.5 rounded-[9px] border text-xs font-semibold min-h-[38px] transition-colors cursor-pointer ${
                    miniMode === modeKey
                      ? 'bg-[#086B57] border-[#075447] text-white'
                      : 'bg-white border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMiniDots(MINI_KNN_INITIAL);
                  setMiniQuery({ x: 48, y: 52 });
                  setMiniK(3);
                }}
                className="px-3 py-1.5 rounded-[9px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-semibold text-[#52615D] min-h-[38px] cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Live Prediction readout + K selector */}
            <div className="rounded-[14px] border border-[#C5D8F5] bg-white p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono font-semibold text-[#52615D]">
                  NEIGHBOR VOTE (K={miniK})
                </p>
                <p className="text-lg font-extrabold text-[#14213D] mt-0.5">
                  Prediction:{' '}
                  <span
                    className={
                      miniDetails?.label === 'Red'
                        ? 'text-[#DC2626]'
                        : 'text-[#1D4ED8]'
                    }
                  >
                    {miniDetails?.label ?? '—'}
                  </span>
                </p>
                {miniDetails ? (
                  <p className="text-xs font-mono text-[#52615D] tabular-nums">
                    {miniDetails.red} Red · {miniDetails.blue} Blue votes
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 3, 5].map((kv) => (
                  <button
                    key={kv}
                    type="button"
                    onClick={() => setMiniK(kv)}
                    aria-pressed={miniK === kv}
                    className={`px-3 py-1.5 rounded-[8px] border text-xs font-mono font-bold min-h-[36px] cursor-pointer ${
                      miniK === kv
                        ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                        : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#14213D]'
                    }`}
                  >
                    K={kv}
                  </button>
                ))}
              </div>
            </div>

            <PrimaryLinkButton to="/playground" size="md">
              <span>Open Full Playground</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <svg
              viewBox="0 0 100 100"
              onClick={handleMiniSvgClick}
              role="img"
              aria-label="Interactive mini K-Nearest Neighbors plot. Click to add points or move the test ring."
              className="w-full max-w-[340px] aspect-square rounded-[16px] border border-[#C5D8F5] bg-white shadow-xs cursor-crosshair select-none"
            >
              {[25, 50, 75].map((v) => (
                <g key={v} stroke="#E2E8F0" strokeWidth="0.35">
                  <line x1={v} y1="0" x2={v} y2="100" />
                  <line x1="0" y1={v} x2="100" y2={v} />
                </g>
              ))}
              {miniDetails?.nearest.map((n, i) => (
                <line
                  key={i}
                  x1={miniQuery.x}
                  y1={100 - miniQuery.y}
                  x2={n.x}
                  y2={100 - n.y}
                  stroke="#14213D"
                  strokeWidth="0.65"
                  strokeDasharray="1.5 1.1"
                />
              ))}
              {miniDots.map((pt, idx) =>
                pt.label === 'red' ? (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={100 - pt.y}
                    r="2.4"
                    fill="#DC2626"
                    stroke="#FFFFFF"
                    strokeWidth="0.5"
                  />
                ) : (
                  <rect
                    key={idx}
                    x={pt.x - 2.2}
                    y={97.8 - pt.y}
                    width="4.4"
                    height="4.4"
                    rx="0.7"
                    fill="#1D4ED8"
                    stroke="#FFFFFF"
                    strokeWidth="0.5"
                  />
                ),
              )}
              <circle
                cx={miniQuery.x}
                cy={100 - miniQuery.y}
                r="3"
                fill="#FFFFFF"
                stroke="#14213D"
                strokeWidth="1.2"
              />
              {miniDetails ? (
                <circle
                  cx={miniQuery.x}
                  cy={100 - miniQuery.y}
                  r="1.25"
                  fill={miniDetails.label === 'Red' ? '#DC2626' : '#1D4ED8'}
                />
              ) : null}
            </svg>
          </div>
        </div>
      </section>

      {/* Section E: Final Learning Action */}
      <section className="rounded-[20px] border border-[#BCD2C7] bg-[#E8F6F0] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            Ready when you are
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#14213D]">
            Build real Machine Learning intuition in minutes.
          </h2>
          <p className="text-sm text-[#334155]">
            Everything runs transparently in your browser — inspect pixels, word
            weights, genre vectors, and decision boundaries at your own pace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <PrimaryLinkButton to={primaryCtaTarget} size="md">
            <span>{primaryCtaText}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </PrimaryLinkButton>
          <Link to="/learn">
            <SecondaryButton size="md">Explore Lessons</SecondaryButton>
          </Link>
        </div>
      </section>

      {/* Live Demo Modal (Digit Canvas backed by real MNIST model loaded on demand) */}
      <AccessibleDialog
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title="Live Handwriting Recognition Demo"
        maxWidthClass="sm:max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#334155]">
            Draw a digit from 0 to 9 or tap an example digit below. The trained
            MNIST neural network predicts your drawing directly in your browser.
          </p>

          {demoLoading && !digitsModel ? (
            <LoadingState message="Loading MNIST neural network weights…" />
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
                    Draw a digit or click any 0–9 button to test the neural
                    network live.
                  </p>
                )}

                <Link
                  to="/experiments/digit-recognition"
                  onClick={() => setDemoOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline pt-1"
                >
                  <span>Open full Digit Lab &amp; pipeline</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </AccessibleDialog>
    </div>
  );
}
