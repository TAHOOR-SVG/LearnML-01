import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Play,
  RotateCcw,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { markGuidedStep } from '../services/storage';
import { inferWithDetails, type Digits } from '../models/live';
import warmupSamples from '../data/warmup.json';
import { HeroStationeryIllustration } from '../assets/ExperimentIllustrations';
import { AccessibleDialog } from '../components/AccessibleDialog';
import { DigitCanvas, type DigitPipelineSnapshots } from '../components/DigitCanvas';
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
    'Learn how Machine Learning works step by step through simple lessons, visual experiments, and hands-on model building.',
  );

  const {
    completedCount,
    totalSteps,
    nextIncompleteStep,
  } = useUnifiedProgress();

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

  const isReturning = completedCount > 0;
  const journeyPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  const primaryCtaTarget = isReturning
    ? nextIncompleteStep
      ? nextIncompleteStep.route
      : '/progress'
    : '/learn';

  const primaryCtaText = isReturning
    ? nextIncompleteStep
      ? `Continue Learning`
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

  return (
    <div className="space-y-12 sm:space-y-14 pb-4">
      {/* Section 1: Calm Split Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center pt-1 sm:pt-4">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-[0.1em] text-[#086B57]">
            Interactive Machine Learning for beginners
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
              <span className="text-xs font-mono text-[#52615D]">
                Sample:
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

      {/* Section 3: Continue Your Journey (or 3-Step Intro for New Users) */}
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
                How LearnML works in 3 simple steps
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
    </div>
  );
}
