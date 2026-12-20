import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  FileText,
  HelpCircle,
  History,
  NotebookPen,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ActivityCard,
  PageHeader,
  PrimaryLinkButton,
  SecondaryButton,
} from '../components/ui/DesignSystem';
import { ExperienceModeToggle } from '../components/ui/GuidedWalkthrough';
import { LearningReportModal } from '../components/LearningReportModal';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { useAcademyProgress } from '../learning/hooks/useAcademyProgress';
import { CURRICULUM_MODULES_META } from '../learning/curriculum';
import { CODING_EXERCISES } from '../coding/exercises/catalog';
import { GUIDED_PYTHON_PROJECTS } from '../coding/projects/catalog';
import { getCodingProgressSnapshot } from '../coding/storage/codingStorage';
import type { CodingProgressSnapshot } from '../coding/types/coding';

export function MyProgressPage() {
  const [reportOpen, setReportOpen] = useState(false);
  const [codingOpen, setCodingOpen] = useState(false);
  const [codingStats, setCodingStats] = useState<CodingProgressSnapshot | null>(null);
  const { completedCount, totalSteps, nextIncompleteStep, quizzes } =
    useUnifiedProgress();
  const { progress, bookmarks, notes, dueRevisionCount } = useAcademyProgress();

  useEffect(() => {
    void getCodingProgressSnapshot(
      CODING_EXERCISES.length,
      GUIDED_PYTHON_PROJECTS.length,
    ).then(setCodingStats);
  }, []);

  const totalLessons = CURRICULUM_MODULES_META.reduce(
    (sum, mod) => sum + mod.lessonSummaries.length,
    0,
  );
  const completedLessons = progress.completedLessonKeys.length;
  const lessonPct =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const journeyPct =
    totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  const latestQuiz = quizzes[0] ?? null;

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="My Progress"
        titleBefore="Your learning"
        titleAccent="journey"
        subtitle="Track completed lessons, quiz performance, saved notes, bookmarks, and experiment history in one calm place."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton size="sm" onClick={() => setReportOpen(true)}>
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Export PDF Report</span>
            </SecondaryButton>
            <ExperienceModeToggle compact />
          </div>
        }
      />

      {/* Compact Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#52615D]">
            <span>Guided Path</span>
            <span className="font-mono text-[#086B57] tabular-nums">
              {completedCount}/{totalSteps}
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#14213D] tabular-nums">
            {journeyPct}%
          </p>
          <div className="h-2 rounded-full bg-[#E8F0EB] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#086B57] transition-all"
              style={{ width: `${journeyPct}%` }}
            />
          </div>
          <p className="text-xs text-[#52615D]">
            Core experiments, lessons, and practice quiz.
          </p>
        </div>

        <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#52615D]">
            <span>Academy Lessons</span>
            <span className="font-mono text-[#086B57] tabular-nums">
              {completedLessons}/{totalLessons}
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#14213D] tabular-nums">
            {lessonPct}%
          </p>
          <div className="h-2 rounded-full bg-[#E8F0EB] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#94C66A] transition-all"
              style={{ width: `${lessonPct}%` }}
            />
          </div>
          <p className="text-xs text-[#52615D]">
            Across 4 structured learning stages.
          </p>
        </div>

        <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#52615D]">
            <span>Latest Quiz Score</span>
            <span className="font-mono text-[#086B57] tabular-nums">
              {quizzes.length} {quizzes.length === 1 ? 'attempt' : 'attempts'}
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#14213D] tabular-nums">
            {latestQuiz
              ? `${latestQuiz.correctCount}/${latestQuiz.totalQuestions}`
              : 'Not taken yet'}
          </p>
          <p className="text-xs text-[#52615D]">
            {dueRevisionCount > 0
              ? `${dueRevisionCount} revision card${dueRevisionCount === 1 ? '' : 's'} due today.`
              : 'Take a short quiz whenever you feel ready.'}
          </p>
        </div>
      </section>

      {/* Recommended Next Step */}
      <section className="rounded-[18px] border border-[#BCD2C7] bg-[#F4F9F6] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Recommended next step</span>
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#14213D]">
            {nextIncompleteStep
              ? `${nextIncompleteStep.number} · ${nextIncompleteStep.title}`
              : 'All core steps completed'}
          </h2>
          <p className="text-sm text-[#334155]">
            {nextIncompleteStep
              ? nextIncompleteStep.objective
              : 'Revisit any lab, review your study notes, or build a custom model in ML Studio.'}
          </p>
        </div>
        <PrimaryLinkButton
          to={nextIncompleteStep ? nextIncompleteStep.route : '/studio'}
          size="md"
        >
          <span>{nextIncompleteStep ? 'Continue' : 'Open Studio'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </PrimaryLinkButton>
      </section>

      {/* Expandable Python Coding Practice Summary */}
      <section className="rounded-[18px] border border-[#DCE4DF] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setCodingOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F9FAF7] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#14213D]">
                Python Coding Practice
              </h2>
              <p className="text-xs text-[#52615D]">
                {codingStats
                  ? `${codingStats.completedExercises}/${codingStats.totalExercises} exercises · ${codingStats.completedProjects}/${codingStats.totalProjects} projects`
                  : 'Loading local practice summary…'}
              </p>
            </div>
          </div>
          {codingOpen ? (
            <ChevronUp className="w-4 h-4 text-[#52615D] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#52615D] shrink-0" aria-hidden="true" />
          )}
        </button>
        {codingOpen && codingStats && (
          <div className="px-5 pb-5 pt-1 border-t border-[#E5ECE8] space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Attempted</div>
                <div className="text-xl font-extrabold text-[#14213D] tabular-nums">
                  {codingStats.attemptedExercises}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Validated</div>
                <div className="text-xl font-extrabold text-[#086B57] tabular-nums">
                  {codingStats.validatedChallenges}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Projects Done</div>
                <div className="text-xl font-extrabold text-[#14213D] tabular-nums">
                  {codingStats.completedProjects}/{codingStats.totalProjects}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Saved Files</div>
                <div className="text-xl font-extrabold text-[#14213D] tabular-nums">
                  {codingStats.savedScriptsCount + codingStats.savedNotebooksCount}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {codingStats.unfinishedActivity ? (
                <Link
                  to={codingStats.unfinishedActivity.route}
                  className="font-semibold text-[#086B57] hover:underline"
                >
                  Resume: {codingStats.unfinishedActivity.title} →
                </Link>
              ) : (
                <span className="text-[#52615D]">
                  Start your first exercise in the Python Playground.
                </span>
              )}
              <Link
                to="/build/python"
                className="font-semibold text-[#14213D] hover:text-[#086B57] hover:underline"
              >
                Open Python Playground →
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Study Tools & Saved Records */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#14213D]">
          Saved Study Tools &amp; History
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <ActivityCard
            to="/quiz"
            meta={`${quizzes.length} attempts`}
            title="Practice Quiz"
            description="Test core Machine Learning concepts with instant plain-language explanations."
            accent="mint"
            icon={<HelpCircle className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/history"
            meta="Saved runs"
            title="Experiment History"
            description="Review previous experiments and export your records as CSV."
            accent="blue"
            icon={<History className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn/revision"
            meta={dueRevisionCount > 0 ? `${dueRevisionCount} due` : 'Caught up'}
            title="Smart Revision"
            description="Quick flashcards scheduled to help you retain key concepts."
            accent="peach"
            icon={<Clock className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn/notes"
            meta={`${notes.length} notes`}
            title="Study Notes"
            description="Your local learning notebook with Markdown and text export."
            accent="yellow"
            icon={<NotebookPen className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn/bookmarks"
            meta={`${bookmarks.length} saved`}
            title="Bookmarks"
            description="Pinned lessons, formulas, and visualisers for quick return."
            accent="lavender"
            icon={<Bookmark className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/recap"
            meta="Full overview"
            title="Progress Recap"
            description="View your complete LearnML checklist across all guided labs."
            accent="pink"
            icon={<Sparkles className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>

      {/* Secondary utility link */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE4DF] text-xs text-[#52615D]">
        <p className="flex items-center gap-1.5">
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>All progress is stored privately in this browser on your device.</span>
        </p>
        <div className="flex items-center gap-4">
          <Link to="/onboarding" className="font-semibold text-[#086B57] hover:underline">
            Adjust learning roadmap
          </Link>
          <Link to="/about" className="font-semibold text-[#086B57] hover:underline">
            About &amp; datasets
          </Link>
        </div>
      </div>

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
