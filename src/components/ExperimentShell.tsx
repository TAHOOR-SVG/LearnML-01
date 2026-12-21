import React, { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { hasSeenWalkthrough, setWalkthroughSeen } from '../services/storage';
import { usePageTitle } from '../hooks/usePageTitle';
import {
  Accordion,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
} from './ui/DesignSystem';
import { ExperienceModeToggle } from './ui/GuidedWalkthrough';

export interface WalkthroughItem {
  target: string;
  instruction: string;
}

export interface ExperimentShellProps {
  walkthroughKey: string;
  title: string;
  titleAccent?: string;
  subtitle: string;
  flowSteps: string[];
  understandText: string;
  tryItContent: ReactNode;
  observeContent: ReactNode;
  whyContent: ReactNode;
  experimentAgainPrompt: string;
  experimentAgainActions?: ReactNode;
  nextLabel: string;
  nextTo: string;
  advancedTitle?: string;
  advancedContent?: ReactNode;
  walkthroughSteps: WalkthroughItem[];
  headerBadge?: string;
  resultTone?: 'mint' | 'peach' | 'lavender' | 'yellow' | 'blue' | 'white' | 'rose';
}

export const ExperimentShell: React.FC<ExperimentShellProps> = ({
  walkthroughKey,
  title,
  titleAccent,
  subtitle,
  flowSteps,
  understandText,
  tryItContent,
  observeContent,
  whyContent,
  experimentAgainPrompt,
  experimentAgainActions,
  nextLabel,
  nextTo,
  advancedTitle = 'Model details & limitations',
  advancedContent,
  walkthroughSteps,
  headerBadge,
  resultTone = 'mint',
}) => {
  usePageTitle(title, subtitle);
  const [searchParams] = useSearchParams();
  const returnToLesson = searchParams.get('from');
  const safeReturnLesson =
    returnToLesson && returnToLesson.startsWith('/learn')
      ? returnToLesson
      : null;

  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(
    () => !hasSeenWalkthrough(walkthroughKey),
  );
  const [walkStep, setWalkStep] = useState(0);

  const dismissWalkthrough = () => {
    setWalkthroughSeen(walkthroughKey, true);
    setShowWalkthrough(false);
  };

  const replayWalkthrough = () => {
    setWalkStep(0);
    setShowWalkthrough(true);
  };

  const renderedTitle = (() => {
    if (!titleAccent || !title.toLowerCase().includes(titleAccent.toLowerCase())) {
      return { before: title, accent: undefined, after: '' };
    }
    const idx = title.toLowerCase().indexOf(titleAccent.toLowerCase());
    return {
      before: title.slice(0, idx).trimEnd(),
      accent: title.slice(idx, idx + titleAccent.length),
      after: title.slice(idx + titleAccent.length),
    };
  })();

  return (
    <div className="space-y-4 md:space-y-6 anim-fade-lift">
      {/* Desktop Top Back + Mode Bar */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57] min-h-[38px] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ExperienceModeToggle compact />
          {safeReturnLesson ? (
            <Link
              to={safeReturnLesson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#BCD2C7] bg-[#E8F6F0] text-xs font-bold text-[#086B57] hover:border-[#086B57] min-h-[38px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Lesson</span>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Mobile compact intro */}
      <div className="md:hidden space-y-1">
        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#14213D] leading-tight">
          {title}
        </h1>
        <p className="text-[12.5px] text-[#52615D] leading-snug">{subtitle}</p>
      </div>

      <div className="hidden md:block">
        <PageHeader
          kicker={headerBadge}
          titleBefore={renderedTitle.before}
          titleAccent={renderedTitle.accent}
          titleAfter={renderedTitle.after}
          subtitle={subtitle}
          action={
            <SecondaryButton size="sm" onClick={replayWalkthrough}>
              <HelpCircle className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Walkthrough</span>
            </SecondaryButton>
          }
        />
      </div>

      {/* First-Time Contextual Walkthrough (desktop + dismissible) */}
      {showWalkthrough && walkthroughSteps.length > 0 ? (
        <section
          aria-label="First-time walkthrough"
          className="hidden md:block rounded-[18px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#086B57]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                Guided Walkthrough · Tip {walkStep + 1} of{' '}
                {walkthroughSteps.length}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissWalkthrough}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-xs font-semibold text-[#334155] hover:text-[#14213D] hover:bg-white/80 min-h-[34px] cursor-pointer"
              aria-label="Skip walkthrough"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Skip</span>
            </button>
          </div>
          <div>
            <p className="text-sm font-extrabold text-[#14213D]">
              {walkthroughSteps[walkStep].target}
            </p>
            <p className="mt-1 text-sm text-[#334155]">
              {walkthroughSteps[walkStep].instruction}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              {walkthroughSteps.map((item, idx) => (
                <button
                  key={item.target}
                  type="button"
                  onClick={() => setWalkStep(idx)}
                  aria-label={`Jump to tip ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === walkStep
                      ? 'w-6 bg-[#086B57]'
                      : 'w-2 bg-[#086B57]/30 hover:bg-[#086B57]/55'
                  }`}
                />
              ))}
            </div>
            {walkStep < walkthroughSteps.length - 1 ? (
              <PrimaryButton size="sm" onClick={() => setWalkStep((s) => s + 1)}>
                <span>Next Tip</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </PrimaryButton>
            ) : (
              <PrimaryButton size="sm" onClick={dismissWalkthrough}>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Got It</span>
              </PrimaryButton>
            )}
          </div>
        </section>
      ) : null}

      {/* Compact Pipeline Flow Strip (desktop) */}
      <div
        aria-label="Experiment workflow"
        className="hidden md:flex rounded-[14px] border border-[#DCE4DF] bg-white px-4 py-3 flex-wrap items-center gap-2 text-xs font-mono text-[#52615D]"
      >
        {flowSteps.map((step, idx) => (
          <React.Fragment key={step}>
            <span className="font-semibold text-[#14213D]">{step}</span>
            {idx < flowSteps.length - 1 ? (
              <ArrowRight
                className="w-3.5 h-3.5 text-[#086B57] shrink-0"
                aria-hidden="true"
              />
            ) : null}
          </React.Fragment>
        ))}
      </div>

      {/* Understand Concept Card (desktop) */}
      <ExperimentPanel className="hidden md:block py-4 sm:py-5">
        <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#086B57]">
          01 · Understand
        </p>
        <p className="mt-1 text-sm sm:text-[15px] text-[#14213D] leading-relaxed">
          {understandText}
        </p>
      </ExperimentPanel>

      {/* Main Two-Column Lab Stage: Input (left) + Live Output (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 items-start">
        <ExperimentPanel className="lg:col-span-6 space-y-3 md:space-y-4 !p-4 md:!p-6">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#086B57]">
            Try It
          </p>
          {tryItContent}
        </ExperimentPanel>

        <ResultPanel tone={resultTone} className="lg:col-span-6 space-y-3 md:space-y-4 !p-4 md:!p-6">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#086B57]">
            Live Prediction
          </p>
          {observeContent}
        </ResultPanel>
      </div>

      {/* Mobile collapsible explanation */}
      <div className="md:hidden">
        <Accordion title="Why it made that prediction">{whyContent}</Accordion>
      </div>

      {/* Desktop Understand Why */}
      <ExperimentPanel className="hidden md:block space-y-4">
        <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#086B57]">
          04 · Why It Made That Guess
        </p>
        {whyContent}
      </ExperimentPanel>

      {/* Experiment Again */}
      <ExperimentPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 sm:py-5">
        <div>
          <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#086B57]">
            05 · Experiment Again
          </p>
          <p className="mt-1 text-sm font-semibold text-[#14213D]">
            {experimentAgainPrompt}
          </p>
        </div>
        {experimentAgainActions ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {experimentAgainActions}
          </div>
        ) : null}
      </ExperimentPanel>

      {/* Expandable Technical Notes */}
      {advancedContent ? (
        <Accordion title={advancedTitle}>{advancedContent}</Accordion>
      ) : null}

      {/* Next Step */}
      <ExperimentPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 sm:py-5">
        <div>
          <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#086B57]">
            06 · Next Activity
          </p>
          <p className="mt-1 text-sm text-[#334155]">
            Ready for the next machine learning concept? Keep going.
          </p>
        </div>
        <PrimaryLinkButton to={nextTo}>
          <span>{nextLabel}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </PrimaryLinkButton>
      </ExperimentPanel>
    </div>
  );
};
