import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, FileText } from 'lucide-react';
import {
  GUIDED_STEPS,
  markGuidedStep,
  resetGuidedJourney,
} from '../services/storage';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import type { GuidedStepId } from '../types';
import { LearningReportModal } from './LearningReportModal';
import { PageHeader, PrimaryButton, SecondaryButton } from './ui/DesignSystem';

export const stops = [
  [
    'Handwriting',
    '/experiments/digit-recognition',
    'Draw a number and check the model’s guess.',
    'The model practised on 60,000 labelled digits. Your drawing tests how well it recognises a new one.',
  ],
  [
    'Spam filter',
    '/experiments/spam-detection',
    'Change the words in an SMS.',
    'The filter uses word patterns from past messages. A regular label cannot guarantee a message is safe.',
  ],
  [
    'Film finder',
    '/experiments/movie-recommendation',
    'Choose films and see what gets recommended.',
    'A genre match measures similarity. It cannot tell how much you will enjoy a film.',
  ],
  [
    'Playground',
    '/playground',
    'Add points to change a prediction.',
    'Nearby examples vote. Adding points can flip the answer even when the test location stays the same.',
  ],
  [
    'Final quiz',
    '/quiz',
    'Check your understanding in five or ten questions.',
    'Review what you tried and revisit any experiment.',
  ],
  ['Recap', '/recap', 'See what changed across the labs.', ''],
];

const INDEX_TO_STEP_ID: Record<number, GuidedStepId> = {
  0: 'digits',
  1: 'spam',
  2: 'movies',
  3: 'classifier',
  4: 'quiz',
};

export function mark(i: number) {
  const id = INDEX_TO_STEP_ID[i];
  if (id) {
    markGuidedStep(id);
  }
}

export function clear() {
  resetGuidedJourney();
}

export function useJourney(): number[] {
  const { journey } = useUnifiedProgress();
  const map: Record<GuidedStepId, number> = {
    basics: -1,
    digits: 0,
    spam: 1,
    movies: 2,
    classifier: 3,
    quiz: 4,
  };
  return journey.completedStepIds
    .map((id) => map[id])
    .filter((n) => n >= 0);
}

export function Step({ n }: { n: number }) {
  const done = useJourney();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs font-mono text-[#52615D]">
      <Link
        to={n ? stops[n - 1][1] : '/'}
        className="inline-flex items-center gap-1 font-semibold text-[#14213D] hover:text-[#086B57]"
      >
        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        <span>{n ? stops[n - 1][0] : 'Overview'}</span>
      </Link>
      <span>Activity {n + 1} of 5</span>
      <div className="flex items-center gap-1.5">
        {stops.slice(0, 5).map(([title, url], i) => (
          <Link
            aria-label={title}
            key={title}
            to={url}
            className={`h-2 rounded-full transition-all ${
              n === i
                ? 'w-6 bg-[#086B57]'
                : done.includes(i)
                  ? 'w-3 bg-[#94C66A]'
                  : 'w-2 bg-[#DCE4DF]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function Next({ n }: { n: number }) {
  const done = useJourney();
  return (
    <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <strong className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#086B57]">
          {done.includes(n) ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>What changed</span>
            </>
          ) : (
            <span>Key idea</span>
          )}
        </strong>
        <p className="text-sm text-[#334155]">{stops[n][3]}</p>
      </div>
      <Link
        className="cta-lime inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] text-sm font-bold whitespace-nowrap shrink-0"
        to={stops[n + 1][1]}
      >
        <span>Next · {stops[n + 1][0]}</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function Recap() {
  const { journey, completedCount, totalSteps } = useUnifiedProgress();
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <div className="max-w-[920px] mx-auto space-y-6">
      <PageHeader
        kicker="Progress Summary"
        titleBefore="Your learning"
        titleAccent="recap."
        subtitle={`${completedCount} of ${totalSteps} guided activities completed. Reopen any lab or download your personal Learning Report PDF.`}
        action={
          <PrimaryButton onClick={() => setReportOpen(true)}>
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Generate Report</span>
          </PrimaryButton>
        }
      />

      <div className="space-y-3">
        {GUIDED_STEPS.map((step) => {
          const isDone = journey.completedStepIds.includes(step.id);
          return (
            <Link
              key={step.id}
              to={step.route}
              className={`rounded-[16px] border p-4 sm:p-5 flex items-center justify-between gap-4 transition-all hover:-translate-y-0.5 ${
                isDone
                  ? 'border-[#BCD2C7] bg-[#E8F6F0]'
                  : 'border-[#DCE4DF] bg-white hover:border-[#086B57]'
              }`}
            >
              <div className="space-y-1">
                <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57]">
                  {isDone ? 'Completed' : `Activity ${step.number}`}
                </p>
                <p className="text-base font-extrabold text-[#14213D]">
                  {step.number} — {step.title}
                </p>
                <p className="text-sm text-[#334155]">{step.objective}</p>
              </div>
              <ArrowRight
                className="w-4 h-4 text-[#086B57] shrink-0"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/history">
          <SecondaryButton size="sm">View Experiment History →</SecondaryButton>
        </Link>
        <Link to="/learn">
          <SecondaryButton size="sm">Explore Interactive Lessons →</SecondaryButton>
        </Link>
      </div>

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
