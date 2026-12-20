import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  RotateCcw,
} from 'lucide-react';
import { AiMlDlDiagram } from '../components/AiMlDlDiagram';
import { LessonInteractiveWidget } from '../components/LessonInteractiveWidget';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/DesignSystem';
import { WorkflowStepper } from '../components/WorkflowStepper';
import { LEARN_LESSONS } from '../content/learnContent';
import { useLearningProgress } from '../hooks/useLearningProgress';
import { usePageTitle } from '../hooks/usePageTitle';

export const LearnPage: React.FC = () => {
  usePageTitle(
    'Learn Machine Learning Basics',
    'Beginner-friendly interactive lessons covering supervised learning, features, training, testing, accuracy, overfitting, and model limits.',
  );

  const [searchParams] = useSearchParams();
  const {
    progress,
    completedCount,
    completionPercentage,
    toggleLessonComplete,
    setLastVisited,
    resetProgress,
  } = useLearningProgress(LEARN_LESSONS.length);

  const [activeIndex, setActiveIndex] = useState<number>(() => {
    const requestedId = searchParams.get('lesson');
    if (requestedId) {
      const matchIdx = LEARN_LESSONS.findIndex((l) => l.id === requestedId);
      if (matchIdx >= 0) return matchIdx;
    }
    if (progress.lastVisitedLessonId) {
      const idx = LEARN_LESSONS.findIndex(
        (l) => l.id === progress.lastVisitedLessonId,
      );
      if (idx >= 0) return idx;
    }
    return 0;
  });

  useEffect(() => {
    const requestedId = searchParams.get('lesson');
    if (requestedId) {
      const matchIdx = LEARN_LESSONS.findIndex((l) => l.id === requestedId);
      if (matchIdx >= 0) {
        setActiveIndex(matchIdx);
      }
    }
  }, [searchParams]);

  const [checkSelections, setCheckSelections] = useState<Record<string, number>>(
    {},
  );

  const currentLesson = LEARN_LESSONS[activeIndex];
  const isCompleted = progress.completedLessonIds.includes(currentLesson.id);
  const selectedCheck = checkSelections[currentLesson.id];

  useEffect(() => {
    setLastVisited(currentLesson.id);
  }, [currentLesson.id, setLastVisited]);

  const handlePrev = () => {
    setActiveIndex((idx) => Math.max(0, idx - 1));
  };

  const handleNext = () => {
    setActiveIndex((idx) => Math.min(LEARN_LESSONS.length - 1, idx + 1));
  };

  return (
    <div className="space-y-10">
      <PageHeader
        kicker={`Step 01 · Core Foundations (${LEARN_LESSONS.length} Interactive Lessons)`}
        titleBefore="Understand the"
        titleAccent="basics."
        subtitle="Read short explanations, test mini interactive visuals, and check your grasp of each Machine Learning building block."
        action={
          <div className="w-full sm:w-72 rounded-[14px] border border-[#DCE4DF] bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-2">
              <span className="text-[#52615D]">Lesson Progress</span>
              <span className="font-mono text-[#086B57] tabular-nums">
                {completedCount} / {LEARN_LESSONS.length} ({completionPercentage}%)
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full bg-[#F9FAF7] border border-[#DCE4DF] overflow-hidden"
              role="progressbar"
              aria-valuenow={completionPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Lesson completion progress"
            >
              <div
                className="h-full bg-[#086B57] transition-all duration-200"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
            {completedCount > 0 ? (
              <button
                type="button"
                onClick={resetProgress}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#52615D] hover:text-[#14213D] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset lesson progress</span>
              </button>
            ) : null}
          </div>
        }
      />

      {/* Lesson Selector + Active Lesson Reader */}
      <section
        aria-label="Interactive Lesson Reader"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Mobile Collapsible Topic Switcher */}
        <details className="lg:hidden rounded-[16px] border border-[#DCE4DF] bg-white p-3.5 group">
          <summary className="flex items-center justify-between gap-3 cursor-pointer list-none min-h-[40px]">
            <div className="min-w-0">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                Topic {String(currentLesson.order).padStart(2, '0')} of {LEARN_LESSONS.length}
              </p>
              <p className="text-sm font-extrabold text-[#14213D] truncate">
                {currentLesson.title}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#086B57] shrink-0">
              <span>Topics</span>
              <ChevronDown
                className="w-4 h-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </span>
          </summary>
          <div className="mt-3 pt-3 border-t border-[#DCE4DF] space-y-1">
            {LEARN_LESSONS.map((lesson, idx) => {
              const selected = idx === activeIndex;
              const done = progress.completedLessonIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={(e) => {
                    setActiveIndex(idx);
                    const detailsEl = e.currentTarget.closest('details');
                    if (detailsEl) detailsEl.open = false;
                  }}
                  aria-current={selected ? 'step' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-left text-xs transition-colors min-h-[40px] cursor-pointer ${
                    selected
                      ? 'bg-[#E8F6F0] text-[#086B57] font-bold border border-[#BCD2C7]'
                      : 'text-[#14213D] hover:bg-[#F9FAF7] font-medium border border-transparent'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#CBD5E1] shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-mono text-[11px] text-[#52615D] tabular-nums">
                    {String(lesson.order).padStart(2, '0')}
                  </span>
                  <span className="leading-snug">{lesson.title}</span>
                </button>
              );
            })}
          </div>
        </details>

        {/* Desktop Curriculum Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 rounded-[18px] border border-[#DCE4DF] bg-white p-3.5 shadow-[0_2px_10px_rgba(20,33,61,0.03)]">
          <h2 className="px-2.5 py-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#52615D]">
            Curriculum Topics
          </h2>
          <div className="mt-1.5 space-y-1">
            {LEARN_LESSONS.map((lesson, idx) => {
              const selected = idx === activeIndex;
              const done = progress.completedLessonIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-current={selected ? 'step' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-left text-sm transition-colors min-h-[44px] cursor-pointer ${
                    selected
                      ? 'bg-[#E8F6F0] text-[#086B57] font-bold border border-[#BCD2C7]'
                      : 'text-[#14213D] hover:bg-[#F9FAF7] font-medium border border-transparent'
                  }`}
                >
                  {done ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#086B57] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-[#CBD5E1] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-mono text-xs text-[#52615D] tabular-nums shrink-0">
                    {String(lesson.order).padStart(2, '0')}
                  </span>
                  <span className="leading-snug">{lesson.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Lesson Content */}
        <article className="lg:col-span-8 rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-7 space-y-5 shadow-[0_2px_10px_rgba(20,33,61,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#DCE4DF]">
            <span className="text-xs font-mono font-bold text-[#086B57] tabular-nums">
              Lesson {currentLesson.order} of {LEARN_LESSONS.length}
            </span>
            <StatusBadge tone={isCompleted ? 'success' : 'neutral'}>
              {isCompleted ? 'Completed' : 'In Progress'}
            </StatusBadge>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#14213D]">
              {currentLesson.title}
            </h2>
            <p className="mt-2 text-base font-semibold text-[#086B57] leading-relaxed">
              {currentLesson.summary}
            </p>
          </div>

          <div className="space-y-3 text-sm sm:text-base text-[#334155] leading-relaxed">
            {currentLesson.explanation.map((paragraph, pIdx) => (
              <p key={pIdx}>{paragraph}</p>
            ))}
          </div>

          <LessonInteractiveWidget
            key={currentLesson.id}
            type={currentLesson.interactiveType}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-[14px] bg-[#FFF0E3]/65 border border-[#E8C5AB]">
              <p className="text-xs font-bold text-[#9A3412]">
                Everyday Analogy · {currentLesson.everydayExample.title}
              </p>
              <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">
                {currentLesson.everydayExample.scenario}
              </p>
            </div>

            <div className="p-4 rounded-[14px] bg-[#E8F6F0] border border-[#BCD2C7]">
              <p className="text-xs font-bold text-[#086B57]">Key Takeaway</p>
              <p className="mt-1.5 text-sm text-[#14213D] leading-relaxed">
                {currentLesson.keyTakeaway}
              </p>
              {currentLesson.technicalNote ? (
                <p className="mt-2 text-xs font-mono text-[#52615D]">
                  {currentLesson.technicalNote}
                </p>
              ) : null}
            </div>
          </div>

          {currentLesson.checkQuestion ? (
            <div className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 space-y-2.5">
              <p className="text-xs font-mono font-bold text-[#086B57]">
                Quick Lesson Check
              </p>
              <p className="text-sm font-bold text-[#14213D]">
                {currentLesson.checkQuestion.prompt}
              </p>
              <div className="space-y-2">
                {currentLesson.checkQuestion.options.map((opt, oIdx) => {
                  const chosen = selectedCheck === oIdx;
                  const isCorrect =
                    oIdx === currentLesson.checkQuestion!.correctIndex;
                  const answered = selectedCheck !== undefined;
                  let style =
                    'border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57]';
                  if (answered && isCorrect) {
                    style =
                      'border-[#086B57] bg-[#E8F6F0] text-[#075447] font-bold';
                  } else if (answered && chosen && !isCorrect) {
                    style = 'border-[#B91C1C] bg-[#FCEBF2] text-[#B91C1C]';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setCheckSelections((prev) => ({
                          ...prev,
                          [currentLesson.id]: oIdx,
                        }))
                      }
                      className={`w-full text-left px-3.5 py-2.5 rounded-[10px] border text-xs sm:text-sm transition-colors min-h-[42px] cursor-pointer ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {selectedCheck !== undefined ? (
                <p className="text-xs text-[#334155] pt-1">
                  <strong className="text-[#14213D]">Explanation:</strong>{' '}
                  {currentLesson.checkQuestion.explanation}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="pt-4 border-t border-[#DCE4DF] flex flex-wrap items-center justify-between gap-3">
            <SecondaryButton
              size="md"
              onClick={handlePrev}
              disabled={activeIndex === 0}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </SecondaryButton>

            <button
              type="button"
              onClick={() => toggleLessonComplete(currentLesson.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-[12px] text-sm font-bold transition-colors min-h-[44px] cursor-pointer ${
                isCompleted
                  ? 'bg-[#086B57] text-white hover:bg-[#075447]'
                  : 'border border-[#086B57] bg-white text-[#086B57] hover:bg-[#E8F6F0]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{isCompleted ? 'Completed' : 'Mark as Complete'}</span>
            </button>

            <PrimaryButton
              size="md"
              onClick={handleNext}
              disabled={activeIndex === LEARN_LESSONS.length - 1}
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryButton>
          </div>
        </article>
      </section>

      {/* Six-Step ML Workflow */}
      <section aria-labelledby="learn-workflow-heading" className="space-y-4">
        <div>
          <p className="text-xs font-mono font-bold text-[#086B57]">
            Interactive Process Map
          </p>
          <h2
            id="learn-workflow-heading"
            className="mt-1 text-xl sm:text-2xl font-extrabold text-[#14213D]"
          >
            The Six-Step Machine Learning Workflow
          </h2>
          <p className="mt-1 text-sm text-[#334155]">
            Click any stage below to inspect what happens, a concrete example,
            and what engineers verify before moving forward.
          </p>
        </div>
        <WorkflowStepper />
      </section>

      {/* AI vs ML vs Deep Learning Visual */}
      <section aria-label="Relationship between AI, ML, and Deep Learning">
        <AiMlDlDiagram />
      </section>

      {/* Next Step Callout */}
      <ExperimentPanel className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#14213D]">
            Ready to test these ideas on live models?
          </h2>
          <p className="mt-1 text-sm text-[#334155]">
            Jump straight into Digit Recognition, Spam Detection, Movie
            Recommendations, KNN, or Train Your First Classifier.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PrimaryLinkButton to="/experiments/digit-recognition">
            <span>Start Digit Lab</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </PrimaryLinkButton>
          <Link
            to="/quiz"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-sm font-bold text-[#14213D] hover:border-[#086B57] transition-colors min-h-[44px]"
          >
            <span>Take Quiz</span>
          </Link>
        </div>
      </ExperimentPanel>
    </div>
  );
};
