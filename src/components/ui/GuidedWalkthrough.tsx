import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useExperienceMode } from '../../hooks/useExperienceMode';

export interface WalkthroughStep {
  title: string;
  body: string;
  tip?: string;
}

const WALKTHROUGH_STORAGE_PREFIX = 'learnml_walkthrough_done_v1_';

function isWalkthroughCompleted(id: string): boolean {
  try {
    return window.localStorage.getItem(`${WALKTHROUGH_STORAGE_PREFIX}${id}`) === '1';
  } catch {
    return false;
  }
}

function markWalkthroughCompleted(id: string): void {
  try {
    window.localStorage.setItem(`${WALKTHROUGH_STORAGE_PREFIX}${id}`, '1');
  } catch {
    // Ignore storage issues safely
  }
}

export function ExperienceModeToggle({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const { mode, setMode } = useExperienceMode();

  return (
    <div
      role="group"
      aria-label="Experience mode"
      className={`inline-flex items-center rounded-[10px] border border-[#DCE4DF] bg-[#F2F6F3] p-0.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => setMode('guided')}
        aria-pressed={mode === 'guided'}
        className={`inline-flex items-center gap-1.5 rounded-[8px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-[11px] min-h-[34px]' : 'px-3 py-2 text-xs min-h-[40px]'
        } ${
          mode === 'guided'
            ? 'bg-white text-[#086B57] shadow-[0_1px_2px_rgba(20,33,61,0.08)]'
            : 'text-[#52615D] hover:text-[#14213D]'
        }`}
      >
        <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Guided</span>
      </button>
      <button
        type="button"
        onClick={() => setMode('free')}
        aria-pressed={mode === 'free'}
        className={`inline-flex items-center gap-1.5 rounded-[8px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-[11px] min-h-[34px]' : 'px-3 py-2 text-xs min-h-[40px]'
        } ${
          mode === 'free'
            ? 'bg-white text-[#14213D] shadow-[0_1px_2px_rgba(20,33,61,0.08)]'
            : 'text-[#52615D] hover:text-[#14213D]'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Free Exploration</span>
      </button>
    </div>
  );
}

export function GuidedWalkthrough({
  id,
  heading,
  steps,
  triggerLabel = 'How does this work?',
  autoOpenOnce = false,
  className = '',
}: {
  id: string;
  heading: string;
  steps: WalkthroughStep[];
  triggerLabel?: string;
  autoOpenOnce?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [completed, setCompleted] = useState(() => isWalkthroughCompleted(id));

  useEffect(() => {
    setCompleted(isWalkthroughCompleted(id));
    if (autoOpenOnce && !isWalkthroughCompleted(id)) {
      setOpen(true);
    }
  }, [id, autoOpenOnce]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === 'ArrowRight') {
        setStepIdx((i) => Math.min(steps.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, steps.length]);

  const finish = () => {
    markWalkthroughCompleted(id);
    setCompleted(true);
    setOpen(false);
    setStepIdx(0);
  };

  const openGuide = () => {
    setStepIdx(0);
    setOpen(true);
  };

  const current = steps[stepIdx];
  if (!steps.length) return null;

  return (
    <>
      <button
        type="button"
        onClick={openGuide}
        className={`inline-flex items-center gap-1.5 rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0]/70 hover:bg-[#E8F6F0] px-3 py-2 text-xs font-semibold text-[#086B57] min-h-[40px] sm:min-h-[38px] cursor-pointer transition-colors whitespace-nowrap ${className}`}
      >
        {completed ? (
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{triggerLabel}</span>
      </button>

      {open && current ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6 bg-[#14213D]/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`walkthrough-title-${id}`}
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-[460px] rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-[0_18px_48px_rgba(20,33,61,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#086B57] font-semibold">
                  Step {stepIdx + 1} of {steps.length} · {heading}
                </p>
                <h2
                  id={`walkthrough-title-${id}`}
                  className="mt-1 text-lg font-extrabold text-[#14213D] leading-snug"
                >
                  {current.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close guide"
                className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-[#DCE4DF] text-[#52615D] hover:text-[#14213D] hover:bg-[#F9FAF7] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm text-[#334155] leading-relaxed">
              {current.body}
            </p>

            {current.tip ? (
              <div className="mt-3 rounded-[10px] border border-[#D4E2DA] bg-[#F4F8F6] px-3.5 py-2.5 flex items-start gap-2.5">
                <Lightbulb
                  className="w-4 h-4 text-[#086B57] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-[#334155] leading-relaxed">{current.tip}</p>
              </div>
            ) : null}

            {/* Progress dots */}
            <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
              {steps.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIdx
                      ? 'w-6 bg-[#086B57]'
                      : idx < stepIdx
                        ? 'w-2.5 bg-[#94C66A]'
                        : 'w-2.5 bg-[#DCE4DF]'
                  }`}
                />
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={finish}
                className="text-xs font-semibold text-[#52615D] hover:text-[#14213D] min-h-[44px] px-2 cursor-pointer"
              >
                Skip guide
              </button>

              <div className="flex items-center gap-2">
                {stepIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:bg-[#F9FAF7] min-h-[44px] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                ) : null}
                {stepIdx < steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setStepIdx((i) => Math.min(steps.length - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1 px-4 py-2.5 rounded-[10px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#075A49] min-h-[44px] cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finish}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#C4EF91] border border-[#94C66A] text-[#14213D] text-xs font-bold hover:bg-[#B8E681] min-h-[44px] cursor-pointer"
                  >
                    <span>Got it, let&apos;s try</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function OutcomeCard({
  whatHappened,
  whyItHappened,
  tryNext,
  nextActionLabel,
  nextActionTo,
  onNextAction,
  className = '',
}: {
  whatHappened: string;
  whyItHappened: string;
  tryNext?: string;
  nextActionLabel?: string;
  nextActionTo?: string;
  onNextAction?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[16px] border border-[#BCD2C7] bg-[#F4F9F6] p-4 sm:p-5 space-y-3 ${className}`}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#086B57]">
            What just happened
          </p>
          <p className="mt-1 text-sm font-medium text-[#14213D] leading-relaxed">
            {whatHappened}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#086B57]">
            Why
          </p>
          <p className="mt-1 text-sm text-[#334155] leading-relaxed">
            {whyItHappened}
          </p>
        </div>
      </div>

      {tryNext || nextActionLabel ? (
        <div className="pt-3 border-t border-[#D4E2DA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {tryNext ? (
            <p className="text-xs text-[#334155] leading-relaxed">
              <span className="font-semibold text-[#14213D]">Try next: </span>
              {tryNext}
            </p>
          ) : (
            <span />
          )}

          {nextActionLabel && nextActionTo ? (
            <Link
              to={nextActionTo}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#C4EF91] border border-[#94C66A] text-[#14213D] text-xs font-bold hover:bg-[#B8E681] min-h-[44px] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{nextActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          ) : nextActionLabel && onNextAction ? (
            <button
              type="button"
              onClick={onNextAction}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#C4EF91] border border-[#94C66A] text-[#14213D] text-xs font-bold hover:bg-[#B8E681] min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>{nextActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
