import React, { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Camera,
  CheckCircle2,
  FlaskConical,
  GitCompare,
  HelpCircle,
  Maximize2,
  Minimize2,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useAcademyProgress } from '../../learning/hooks/useAcademyProgress';
import { useAskLearnML } from '../../services/AskLearnMLContext';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  ResultPanel,
  SecondaryButton,
} from '../../components/ui/DesignSystem';
import {
  ExperienceModeToggle,
  GuidedWalkthrough,
} from '../../components/ui/GuidedWalkthrough';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import {
  deleteVisualiserSnapshot,
  markChallengeCompleted,
  readVisualiserStorage,
  recordRecentVisualiser,
  saveVisualiserSnapshot,
  setStoredLearningMode,
  toggleBookmarkVisualiser,
} from '../services/visualiserStorage';
import type {
  LearningMode,
  SavedSimulationSnapshot,
  SimulationStep,
  VisualiserCatalogEntry,
} from '../types/visualiser';
import type { SimulationEngineApi } from '../hooks/useSimulationEngine';
import { AnimationControls } from './AnimationControls';
import { BottomSheet } from '../../components/mobile/BottomSheet';

export interface ChallengeEvalResult {
  challengeId: string;
  passed: boolean;
  feedback?: string;
}

export interface WhatIfScenarioSpec {
  id: string;
  title: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  applyModification: () => void;
  restoreBaseline: () => void;
  explainResult: () => string;
}

interface VisualiserLayoutProps<TState = unknown> {
  meta: VisualiserCatalogEntry;
  canvasContent: ReactNode;
  legendContent?: ReactNode;
  controlsContent: ReactNode;
  understandControlsContent?: ReactNode;
  liveCalculationContent: ReactNode;
  engine?: SimulationEngineApi<TState>;
  currentStep?: SimulationStep<TState> | null;
  onResetCustom?: () => void;
  evaluateChallenge?: (challengeId: string) => ChallengeEvalResult;
  currentSnapshotParams?: Record<string, string | number | boolean>;
  currentSnapshotMetrics?: Record<string, string | number>;
  whatIfScenarios?: WhatIfScenarioSpec[];
  extraComparisonSection?: ReactNode;
}

export function VisualiserLayout<TState>({
  meta,
  canvasContent,
  legendContent,
  controlsContent,
  understandControlsContent,
  liveCalculationContent,
  engine,
  currentStep,
  onResetCustom,
  evaluateChallenge,
  currentSnapshotParams,
  currentSnapshotMetrics,
  whatIfScenarios = [],
  extraComparisonSection,
}: VisualiserLayoutProps<TState>) {
  usePageTitle(`${meta.name} Visualiser`, meta.oneLineExplanation);
  const [searchParams] = useSearchParams();
  const returnToLesson = searchParams.get('from');
  const safeReturnLesson =
    returnToLesson && returnToLesson.startsWith('/learn') ? returnToLesson : null;

  const { progress, setLanguage } = useAcademyProgress();
  const isHinglish = progress.language === 'hinglish';
  const { updateTutorContext, openWithPrompt, setHideTrigger } = useAskLearnML();

  const { isGuided, setMode: setGlobalMode } = useExperienceMode();
  const [store, setStore] = useState(() => readVisualiserStorage());
  const [mode, setMode] = useState<LearningMode>(() =>
    isGuided ? 'understand' : readVisualiserStorage().preferredMode,
  );
  const [showAdvancedInGuided, setShowAdvancedInGuided] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [mobileParamsOpen, setMobileParamsOpen] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'visual' | 'explanation' | 'advanced'>('visual');
  const [challengeFeedback, setChallengeFeedback] = useState<Record<string, ChallengeEvalResult>>({});
  const [whatIfState, setWhatIfState] = useState<
    Record<string, { picked?: number; ran?: boolean; explanation?: string }>
  >({});

  useEffect(() => {
    if (isGuided && mode !== 'understand' && !showAdvancedInGuided) {
      setMode('understand');
    }
  }, [isGuided, mode, showAdvancedInGuided]);

  useEffect(() => {
    const updated = recordRecentVisualiser(meta.slug);
    setStore(updated);
  }, [meta.slug]);

  useEffect(() => {
    setHideTrigger(fullscreen);
    return () => setHideTrigger(false);
  }, [fullscreen, setHideTrigger]);

  useEffect(() => {
    updateTutorContext({
      pageType: 'visualiser',
      route: meta.route,
      algorithm: meta.name,
      learningObjective: meta.objective,
      parameters: currentSnapshotParams,
      metrics: currentSnapshotMetrics,
    });
  }, [meta.route, meta.name, meta.objective, currentSnapshotParams, currentSnapshotMetrics, updateTutorContext]);

  useEffect(() => {
    if (!fullscreen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [fullscreen]);

  const isBookmarked = store.bookmarkedSlugs.includes(meta.slug);
  const moduleSnapshots: SavedSimulationSnapshot[] = store.snapshots.filter(
    (s) => s.slug === meta.slug,
  );

  const handleModeChange = (nextMode: LearningMode) => {
    setMode(nextMode);
    setStore(setStoredLearningMode(nextMode));
  };

  const handleBookmark = () => {
    setStore(toggleBookmarkVisualiser(meta.slug));
  };

  const handleCheckChallenge = (challengeId: string) => {
    if (!evaluateChallenge) return;
    const res = evaluateChallenge(challengeId);
    setChallengeFeedback((prev) => ({ ...prev, [challengeId]: res }));
    if (res.passed) {
      setStore(markChallengeCompleted(challengeId));
    }
  };

  const handleSaveSnapshot = () => {
    if (!currentSnapshotParams || !currentSnapshotMetrics) return;
    const label = `Run #${moduleSnapshots.length + 1} (${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })})`;
    setStore(
      saveVisualiserSnapshot({
        slug: meta.slug,
        label,
        parameters: currentSnapshotParams,
        metrics: currentSnapshotMetrics,
      }),
    );
  };

  const handleDeleteSnapshot = (id: string) => {
    setStore(deleteVisualiserSnapshot(id));
  };

  const diffTone =
    meta.difficulty === 'Beginner'
      ? 'bg-[#E8F6F0] border-[#BCD2C7] text-[#075447]'
      : meta.difficulty === 'Intermediate'
        ? 'bg-[#EAF2FF] border-[#C5D8F5] text-[#1E3A8A]'
        : 'bg-[#FFF0E3] border-[#E8C5AB] text-[#9A3412]';

  const latestSnapshot = moduleSnapshots[0];

  return (
    <div className="space-y-3 sm:space-y-6 anim-fade-lift">
      {/* Top Bar: Compact single row on mobile (secondary controls tucked in Options), full row on desktop */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to={safeReturnLesson ?? '/visualise'}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57] whitespace-nowrap shrink-0 md:hidden"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{safeReturnLesson ? 'Lesson' : 'Visualise'}</span>
            </Link>
            <div className="hidden md:flex flex-wrap items-center gap-2.5">
              <Link
                to="/visualise"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57]"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Visualise Studio</span>
              </Link>
              {safeReturnLesson ? (
                <Link
                  to={safeReturnLesson}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border border-[#BCD2C7] bg-[#E8F6F0] text-xs font-bold text-[#086B57] hover:border-[#086B57]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Return to Lesson</span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <GuidedWalkthrough
              id={`vis-${meta.slug}`}
              heading={meta.name}
              steps={[
                {
                  title: `Watch ${meta.name} move`,
                  body: meta.oneLineExplanation,
                  tip: 'Press Play or Step Forward right below the visual to see one step at a time.',
                },
                {
                  title: 'Read the plain-language explanation',
                  body: 'Each step updates the caption below the chart so you always know what changed and why it matters.',
                },
                {
                  title: 'Go deeper when ready',
                  body: 'Use Adjust settings, Try challenge, or View math & code below whenever you want to experiment further.',
                },
              ]}
            />

            {/* Mobile collapsible Options button */}
            <button
              type="button"
              onClick={() => setMobileOptionsOpen((v) => !v)}
              aria-expanded={mobileOptionsOpen}
              className={`md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border text-xs font-bold min-h-[36px] cursor-pointer ${
                mobileOptionsOpen
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#14213D]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Options</span>
            </button>

            {/* Desktop secondary controls */}
            <div className="hidden md:flex flex-wrap items-center gap-2">
              <ExperienceModeToggle compact />

              <div
                role="group"
                aria-label="Language toggle"
                className="inline-flex rounded-[10px] border border-[#DCE4DF] bg-white p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-2.5 py-1.5 rounded-[8px] text-xs font-bold min-h-[34px] cursor-pointer ${
                    !isHinglish ? 'bg-[#086B57] text-white' : 'text-[#52615D] hover:text-[#14213D]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hinglish')}
                  className={`px-2.5 py-1.5 rounded-[8px] text-xs font-bold min-h-[34px] cursor-pointer ${
                    isHinglish ? 'bg-[#086B57] text-white' : 'text-[#52615D] hover:text-[#14213D]'
                  }`}
                >
                  Hinglish
                </button>
              </div>

              <button
                type="button"
                onClick={handleBookmark}
                aria-pressed={isBookmarked}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-xs font-bold min-h-[38px] cursor-pointer ${
                  isBookmarked
                    ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                    : 'border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isBookmarked ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  openWithPrompt(
                    isHinglish
                      ? `${meta.name} visualiser ke current graph aur numbers ko simple Hinglish mein samjhao.`
                      : `Explain the current ${meta.name} graph, parameters, and metrics simply.`,
                    {
                      pageType: 'visualiser',
                      route: meta.route,
                      algorithm: meta.name,
                      parameters: currentSnapshotParams,
                      metrics: currentSnapshotMetrics,
                    },
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#086B57]/30 bg-[#E8F6F0] text-xs font-bold text-[#086B57] hover:bg-[#D5ECE1] min-h-[38px] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explain This</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Settings BottomSheet (clean native panel instead of inline stack) */}
        <BottomSheet
          open={mobileOptionsOpen}
          onClose={() => setMobileOptionsOpen(false)}
          title={meta.name}
          subtitle={`${meta.category} · ${meta.difficulty}`}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#52615D]">
                Experience Mode
              </p>
              <ExperienceModeToggle compact className="w-full justify-between" />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#52615D]">
                Language
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`min-h-[42px] rounded-[11px] border text-sm font-bold cursor-pointer ${
                    !isHinglish ? 'bg-[#086B57] text-white border-[#086B57]' : 'bg-[#F9FAF7] text-[#14213D] border-[#DCE4DF]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hinglish')}
                  className={`min-h-[42px] rounded-[11px] border text-sm font-bold cursor-pointer ${
                    isHinglish ? 'bg-[#086B57] text-white border-[#086B57]' : 'bg-[#F9FAF7] text-[#14213D] border-[#DCE4DF]'
                  }`}
                >
                  Hinglish
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E5ECE8]">
              <button
                type="button"
                onClick={handleBookmark}
                aria-pressed={isBookmarked}
                className="w-full min-h-[44px] px-4 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] flex items-center justify-between text-sm font-bold text-[#14213D] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-[#086B57] text-[#086B57]' : 'text-[#52615D]'}`} aria-hidden="true" />
                  <span>{isBookmarked ? 'Saved to Bookmarks' : 'Bookmark Visualiser'}</span>
                </span>
              </button>

              {meta.relatedLessons[0] ? (
                <Link
                  to={`/learn/${meta.relatedLessons[0].moduleId}/${meta.relatedLessons[0].lessonId}`}
                  onClick={() => setMobileOptionsOpen(false)}
                  className="w-full min-h-[44px] px-4 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] flex items-center gap-2 text-sm font-bold text-[#14213D]"
                >
                  <BookOpen className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                  <span>Open Related Lesson</span>
                </Link>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setMobileOptionsOpen(false);
                  openWithPrompt(
                    isHinglish
                      ? `${meta.name} graph ko simple Hinglish mein samjhao.`
                      : `Explain the current ${meta.name} graph and parameters simply.`,
                    {
                      pageType: 'visualiser',
                      route: meta.route,
                      algorithm: meta.name,
                      parameters: currentSnapshotParams,
                      metrics: currentSnapshotMetrics,
                    },
                  );
                }}
                className="w-full min-h-[44px] px-4 rounded-[12px] bg-[#086B57] text-white flex items-center justify-center gap-2 text-sm font-bold cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C4EF91]" aria-hidden="true" />
                <span>Ask LearnML to Explain</span>
              </button>
            </div>
          </div>
        </BottomSheet>
      </div>

      {/* Header + Mobile Visual/Explanation/Advanced segmented control */}
      <div className="md:hidden space-y-2.5">
        <div className="space-y-0.5">
          <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#14213D] leading-tight">
            {meta.name}
          </h1>
          <p className="text-xs text-[#52615D] leading-snug line-clamp-2">
            {isHinglish ? meta.hinglishExplanation : meta.oneLineExplanation}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Visualiser view"
          className="grid grid-cols-3 rounded-[11px] bg-[#EEF3EF] p-1 border border-[#DCE4DF]"
        >
          {(
            [
              { id: 'visual', label: 'Visual' },
              { id: 'explanation', label: 'Explain' },
              { id: 'advanced', label: 'Controls' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === t.id}
              onClick={() => {
                setMobileTab(t.id);
                if (t.id === 'advanced') setMobileParamsOpen(true);
              }}
              className={`min-h-[36px] rounded-[8px] text-[12px] font-bold transition-all cursor-pointer ${
                mobileTab === t.id
                  ? 'bg-white text-[#086B57] shadow-xs'
                  : 'text-[#52615D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="hidden md:block">
        <PageHeader
          kicker={`${meta.category} · ${meta.modelTypeTag}`}
          titleBefore={meta.titleBefore}
          titleAccent={meta.titleAccent}
          titleAfter={meta.titleAfter}
          subtitle={isHinglish ? meta.hinglishExplanation : meta.objective}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-1 rounded-[8px] border text-xs font-mono font-bold ${diffTone}`}>
                {meta.difficulty}
              </span>
              {meta.relatedLessons[0] ? (
                <Link
                  to={`/learn/${meta.relatedLessons[0].moduleId}/${meta.relatedLessons[0].lessonId}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                  <span>Related Lesson</span>
                </Link>
              ) : null}
            </div>
          }
        />
      </div>

      {/* Three Learning Mode Selector (desktop + mobile Controls tab) */}
      {!isGuided || showAdvancedInGuided ? (
        <div
          role="tablist"
          aria-label="Learning depth mode"
          className={`${mobileTab === 'advanced' ? 'grid' : 'hidden md:grid'} grid-cols-3 gap-1.5 sm:gap-2 rounded-[14px] border border-[#DCE4DF] bg-white p-1 sm:p-1.5`}
        >
          {(
            [
              ['understand', 'Understand', 'Plain intuition & guided steps'],
              ['experiment', 'Experiment', 'Controls, challenges & compare'],
              ['deep-dive', 'Math & Code', 'Formula, pseudocode & Python'],
            ] as const
          ).map(([mId, title, desc]) => {
            const active = mode === mId;
            return (
              <button
                key={mId}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleModeChange(mId)}
                className={`text-left px-3 py-2.5 rounded-[10px] min-h-[44px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C4EF91] border border-[#94C66A] text-[#143A25]'
                    : 'border border-transparent hover:bg-[#F9FAF7] text-[#14213D]'
                }`}
              >
                <p className="text-xs sm:text-sm font-extrabold truncate">{title}</p>
                <p className="hidden sm:block text-[11px] opacity-80 truncate">{desc}</p>
              </button>
            );
          })}
        </div>
      ) : (
        <ResultPanel tone="mint" className="hidden md:flex py-3.5 px-5 flex-row items-center justify-between gap-3">
          <p className="text-sm text-[#14213D] leading-relaxed">
            {isHinglish
              ? `${meta.hinglishExplanation} Play ya Next Step daba kar ek-ek step aaram se dekhein.`
              : `${meta.oneLineExplanation} Press Play or Step Forward below to watch how each step works.`}
          </p>
        </ResultPanel>
      )}

      {/* Main Split Stage: 65% Interactive Canvas + Legend/Playback | 35% Parameters + Live Calculations */}
      <div
        className={
          fullscreen
            ? 'fixed inset-0 z-50 bg-[#F9FAF7] overflow-y-auto p-3 sm:p-6 space-y-3 sm:space-y-4'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-start'
        }
      >
        {/* Left ~65% Column (8/12) — kept mounted to preserve simulation state */}
        <div className={fullscreen ? 'max-w-[1320px] mx-auto space-y-3 sm:space-y-4' : `${mobileTab === 'visual' ? 'block' : 'hidden md:block'} lg:col-span-8 space-y-3 sm:space-y-4 min-w-0`}>
          <ExperimentPanel className="!p-3 sm:!p-5 space-y-2.5 sm:space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                <span className="sm:hidden">Interactive Stage</span>
                <span className="hidden sm:inline">Interactive Visualisation Stage</span>
              </span>
              <button
                type="button"
                onClick={() => setFullscreen((f) => !f)}
                aria-label={fullscreen ? 'Exit fullscreen' : 'Open fullscreen workspace'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs font-semibold text-[#14213D] hover:border-[#086B57] cursor-pointer"
              >
                {fullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </>
                )}
              </button>
            </div>

            <div className="w-full overflow-hidden rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7]/60 p-1.5 sm:p-3">
              {canvasContent}
            </div>

            {legendContent ? (
              <div className="pt-1.5 border-t border-[#DCE4DF] text-[11px] sm:text-xs text-[#334155]">
                {legendContent}
              </div>
            ) : null}
          </ExperimentPanel>

          {/* Playback bar directly below canvas for desktop + mobile ergonomics */}
          {engine ? (
            <AnimationControls engine={engine} onResetCustom={onResetCustom} />
          ) : null}

          {/* Step Explanation Banner */}
          {currentStep ? (
            <ResultPanel tone="blue" className="!py-2.5 !px-3 sm:!py-3.5 sm:!px-4 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider text-[#1E3A8A]">
                  Step {currentStep.iteration} · {currentStep.title}
                </p>
                {currentStep.terminated ? (
                  <span className="px-2 py-0.5 rounded-[6px] bg-[#C4EF91] border border-[#94C66A] text-[10px] font-mono font-bold text-[#143A25]">
                    {currentStep.terminationReason ?? 'COMPLETED'}
                  </span>
                ) : null}
              </div>
              <p className="text-xs sm:text-sm text-[#14213D] leading-snug sm:leading-relaxed">
                {isHinglish && currentStep.hinglishExplanation
                  ? currentStep.hinglishExplanation
                  : currentStep.explanation}
              </p>
            </ResultPanel>
          ) : null}
        </div>

        {/* Right ~35% Column: Parameters & Live Calculated Summary */}
        <div
          className={
            fullscreen
              ? 'max-w-[1320px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-4'
              : `${mobileTab === 'visual' || mobileTab === 'advanced' || mobileTab === 'explanation' ? 'block' : 'hidden md:block'} lg:col-span-4 space-y-4 min-w-0`
          }
        >
          {/* Live Calculation Summary (always visible right beside / beneath controls) */}
          <ResultPanel tone="mint" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                Live Calculation &amp; State
              </span>
              {meta.hasComparison && currentSnapshotParams && currentSnapshotMetrics ? (
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#BCD2C7] bg-white text-[11px] font-bold text-[#086B57] hover:border-[#086B57] cursor-pointer"
                >
                  <Camera className="w-3 h-3" aria-hidden="true" />
                  <span>Save Snapshot</span>
                </button>
              ) : null}
            </div>
            <div className="text-xs sm:text-sm text-[#14213D] space-y-2">
              {liveCalculationContent}
            </div>
          </ResultPanel>

          {/* Progressive Disclosure Controls: Calm summary buttons in Guided Mode */}
          {isGuided && !showAdvancedInGuided && mode === 'understand' ? (
            <div className="rounded-[14px] border border-[#DCE4DF] bg-white p-4 space-y-2.5">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#52615D]">
                Want to explore further?
              </p>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    setShowAdvancedInGuided(true);
                    setMobileParamsOpen(true);
                    handleModeChange('experiment');
                  }}
                >
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Adjust settings</span>
                </SecondaryButton>
                {meta.challenges.length > 0 ? (
                  <SecondaryButton
                    size="sm"
                    onClick={() => {
                      setShowAdvancedInGuided(true);
                      handleModeChange('experiment');
                    }}
                  >
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Try challenge</span>
                  </SecondaryButton>
                ) : null}
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    setShowAdvancedInGuided(true);
                    handleModeChange('deep-dive');
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>View math &amp; code</span>
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    setGlobalMode('free');
                    setShowAdvancedInGuided(true);
                  }}
                >
                  <span>Full exploration</span>
                </SecondaryButton>
              </div>
            </div>
          ) : (
            <ExperimentPanel className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {mode === 'understand' ? 'Guided Controls' : 'Parameters & Dataset'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileParamsOpen((v) => !v)}
                  className="lg:hidden text-xs font-semibold text-[#086B57] min-h-[36px] px-2 cursor-pointer"
                >
                  {mobileParamsOpen ? 'Collapse' : 'Expand'}
                </button>
              </div>
              <div className={mobileParamsOpen ? 'block space-y-3' : 'hidden lg:block space-y-3'}>
                {mode === 'understand' && understandControlsContent
                  ? understandControlsContent
                  : controlsContent}
              </div>
            </ExperimentPanel>
          )}
        </div>
      </div>

      {/* Mode 02 Extra Sections: Comparison + Challenges + What-If */}
      {mode === 'experiment' ? (
        <div className="space-y-5">
          {extraComparisonSection ? (
            <ExperimentPanel className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                <GitCompare className="w-4 h-4" aria-hidden="true" />
                <span>Side-by-Side Configuration Comparison</span>
              </div>
              {extraComparisonSection}
            </ExperimentPanel>
          ) : null}

          {/* Saved Snapshot Comparison History */}
          {meta.hasComparison && latestSnapshot && currentSnapshotMetrics ? (
            <ExperimentPanel className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                  <GitCompare className="w-4 h-4" aria-hidden="true" />
                  <span>Saved Snapshot vs Current Run ({moduleSnapshots.length} saved)</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSnapshot(latestSnapshot.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#52615D] hover:text-[#9F1239] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear Latest</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 space-y-1.5">
                  <p className="font-mono font-bold text-[#52615D]">BEFORE · {latestSnapshot.label}</p>
                  {Object.entries(latestSnapshot.parameters).map(([k, v]) => (
                    <p key={k} className="font-mono text-[#334155]">
                      {k}: <strong className="text-[#14213D]">{String(v)}</strong>
                    </p>
                  ))}
                  <div className="pt-1 border-t border-[#DCE4DF]">
                    {Object.entries(latestSnapshot.metrics).map(([k, v]) => (
                      <p key={k} className="font-mono text-[#086B57]">
                        {k}: <strong>{String(v)}</strong>
                      </p>
                    ))}
                  </div>
                </div>
                <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3.5 space-y-1.5">
                  <p className="font-mono font-bold text-[#086B57]">AFTER · Current Active Run</p>
                  {currentSnapshotParams
                    ? Object.entries(currentSnapshotParams).map(([k, v]) => (
                        <p key={k} className="font-mono text-[#334155]">
                          {k}: <strong className="text-[#14213D]">{String(v)}</strong>
                        </p>
                      ))
                    : null}
                  <div className="pt-1 border-t border-[#BCD2C7]">
                    {Object.entries(currentSnapshotMetrics).map(([k, v]) => (
                      <p key={k} className="font-mono text-[#075447]">
                        {k}: <strong>{String(v)}</strong>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </ExperimentPanel>
          ) : null}

          {/* Interactive Challenges with Real Validation */}
          {meta.challenges.length > 0 ? (
            <ExperimentPanel className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                <Award className="w-4 h-4" aria-hidden="true" />
                <span>Hands-On Verification Challenges ({meta.challenges.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {meta.challenges.map((ch) => {
                  const completed = store.completedChallengeIds.includes(ch.id);
                  const evalState = challengeFeedback[ch.id];
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-[14px] border p-4 space-y-2.5 ${
                        completed
                          ? 'border-[#94C66A] bg-[#E8F6F0]/60'
                          : 'border-[#DCE4DF] bg-[#F9FAF7]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[#14213D]">{ch.title}</h3>
                        {completed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#C4EF91] border border-[#94C66A] text-[10px] font-mono font-bold text-[#143A25]">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Verified
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs sm:text-sm text-[#334155]">
                        {isHinglish && ch.hinglishObjective ? ch.hinglishObjective : ch.objective}
                      </p>
                      <p className="text-[11px] text-[#52615D]">
                        <strong>Hint:</strong> {ch.hint}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <PrimaryButton
                          size="sm"
                          onClick={() => handleCheckChallenge(ch.id)}
                          disabled={!evaluateChallenge}
                        >
                          Verify Current State
                        </PrimaryButton>
                        {onResetCustom ? (
                          <SecondaryButton size="sm" onClick={onResetCustom}>
                            Reset Workspace
                          </SecondaryButton>
                        ) : null}
                      </div>
                      {evalState ? (
                        <p
                          className={`text-xs font-semibold ${
                            evalState.passed ? 'text-[#086B57]' : 'text-[#9A3412]'
                          }`}
                        >
                          {evalState.passed
                            ? evalState.feedback || ch.successDescription
                            : evalState.feedback || 'Keep adjusting the simulation and check again!'}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </ExperimentPanel>
          ) : null}

          {/* Integrated What-If Experiments */}
          {whatIfScenarios.length > 0 ? (
            <ExperimentPanel className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                <FlaskConical className="w-4 h-4" aria-hidden="true" />
                <span>What-If Experiments (Predict First, Then Run!)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {whatIfScenarios.map((sc) => {
                  const st = whatIfState[sc.id] || {};
                  return (
                    <div
                      key={sc.id}
                      className="rounded-[14px] border border-[#DCE4DF] bg-white p-4 space-y-2.5"
                    >
                      <p className="text-sm font-extrabold text-[#14213D]">{sc.title}</p>
                      <p className="text-xs text-[#334155]">{sc.question}</p>
                      <div className="space-y-1.5">
                        {sc.options.map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setWhatIfState((prev) => ({
                                ...prev,
                                [sc.id]: { ...prev[sc.id], picked: idx },
                              }))
                            }
                            className={`w-full text-left px-3 py-2 rounded-[8px] border text-xs cursor-pointer ${
                              st.picked === idx
                                ? 'border-[#086B57] bg-[#E8F6F0] text-[#075447] font-bold'
                                : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D]'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <PrimaryButton
                          size="sm"
                          disabled={st.picked === undefined}
                          onClick={() => {
                            sc.applyModification();
                            setWhatIfState((prev) => ({
                              ...prev,
                              [sc.id]: {
                                ...prev[sc.id],
                                ran: true,
                                explanation: sc.explainResult(),
                              },
                            }));
                          }}
                        >
                          Run Experiment
                        </PrimaryButton>
                        <SecondaryButton
                          size="sm"
                          onClick={() => {
                            sc.restoreBaseline();
                            setWhatIfState((prev) => ({
                              ...prev,
                              [sc.id]: { picked: undefined, ran: false },
                            }));
                          }}
                        >
                          Restore Baseline
                        </SecondaryButton>
                      </div>
                      {st.ran ? (
                        <div className="rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0] p-2.5 text-xs text-[#14213D] space-y-1">
                          <p className="font-bold text-[#086B57]">
                            {st.picked === sc.correctAnswerIndex
                              ? 'Your prediction matched the observed behaviour!'
                              : 'Unexpected result — inspect why below:'}
                          </p>
                          <p>{st.explanation}</p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </ExperimentPanel>
          ) : null}
        </div>
      ) : null}

      {/* Mode 03 Technical Deep Dive: Formula, Variables, Pseudocode, Python, Complexity & Limitations */}
      {mode === 'deep-dive' ? (
        <div className="space-y-4">
          <ExperimentPanel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#14213D]">
                {meta.deepDive.formulaTitle}
              </h2>
              <span className="px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] font-mono text-[11px] font-semibold text-[#52615D]">
                {meta.deepDive.complexity}
              </span>
            </div>

            <div className="rounded-[12px] border border-[#CEC2EF] bg-[#F0EBFF]/75 px-4 py-3 font-mono text-sm sm:text-base font-bold text-[#14213D] overflow-x-auto">
              {meta.deepDive.formulaExpression}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                  Variable Definitions
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#334155]">
                  {meta.deepDive.variables.map((v) => (
                    <li key={v.symbol} className="flex items-start gap-2">
                      <code className="px-1.5 py-0.5 rounded bg-[#F9FAF7] border border-[#DCE4DF] font-mono font-bold text-[#14213D] shrink-0">
                        {v.symbol}
                      </code>
                      <span>{v.meaning}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                  Algorithm Pseudocode
                </p>
                <ol className="space-y-1 text-xs font-mono text-[#14213D] bg-[#F9FAF7] rounded-[10px] border border-[#DCE4DF] p-3">
                  {meta.deepDive.pseudocode.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                Reference Python Logic
              </p>
              <pre className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 font-mono text-xs text-[#14213D] overflow-x-auto">
                <code>{meta.deepDive.pythonSnippet}</code>
              </pre>
            </div>

            <div className="rounded-[12px] border border-[#E8C5AB] bg-[#FFF0E3]/70 p-3.5 space-y-1.5">
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#9A3412]">
                Key Mathematical Limitations
              </p>
              <ul className="list-disc pl-5 text-xs sm:text-sm text-[#14213D] space-y-1">
                {meta.deepDive.limitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>
          </ExperimentPanel>
        </div>
      ) : null}

      {/* Curriculum & Glossary Two-Way Footer */}
      <ExperimentPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 sm:py-5">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Continue in the Academy</span>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {meta.relatedLessons.map((lesson) => (
              <Link
                key={`${lesson.moduleId}/${lesson.lessonId}`}
                to={`/learn/${lesson.moduleId}/${lesson.lessonId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0]/70 text-xs font-bold text-[#075447] hover:border-[#086B57]"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Module {lesson.moduleNumber} · {lesson.title}
                </span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/learn/glossary"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            <span>Glossary Terms ({meta.glossaryTermIds.length})</span>
          </Link>
        </div>
      </ExperimentPanel>
    </div>
  );
}
