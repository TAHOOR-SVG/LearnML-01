import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  RotateCcw,
} from 'lucide-react';
import { LEARN_LESSONS } from '../content/learnContent';
import { useLearningProgress } from '../hooks/useLearningProgress';
import { usePageTitle } from '../hooks/usePageTitle';
import { WorkflowStepper } from '../components/WorkflowStepper';
import { AiMlDlDiagram } from '../components/AiMlDlDiagram';

export const LearnPage: React.FC = () => {
  usePageTitle(
    'Learn Machine Learning Basics',
    'Beginner-friendly interactive lessons covering datasets, features, labels, training, accuracy, overfitting, and the ML workflow.'
  );

  const {
    progress,
    completedCount,
    completionPercentage,
    toggleLessonComplete,
    setLastVisited,
    resetProgress,
  } = useLearningProgress(LEARN_LESSONS.length);

  const [activeIndex, setActiveIndex] = useState<number>(() => {
    if (progress.lastVisitedLessonId) {
      const idx = LEARN_LESSONS.findIndex(
        (l) => l.id === progress.lastVisitedLessonId
      );
      if (idx >= 0) return idx;
    }
    return 0;
  });

  const currentLesson = LEARN_LESSONS[activeIndex];
  const isCompleted = progress.completedLessonIds.includes(currentLesson.id);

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
      {/* Header + Progress Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-mono text-[#0D9488]">
            Core Foundations · {LEARN_LESSONS.length} Lessons
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            How Machines Learn From Examples
          </h1>
          <p className="mt-2 text-base text-slate-600 max-w-2xl">
            Step through each concept in plain English, track your completion locally, and explore the six-stage machine learning workflow.
          </p>
        </div>

        <div className="w-full md:w-72 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium mb-2">
            <span className="text-slate-600">
              Your Progress
            </span>
            <span className="font-mono text-[#2563EB] tabular-nums">
              {completedCount} / {LEARN_LESSONS.length} ({completionPercentage}%)
            </span>
          </div>
          <div
            className="w-full h-2 rounded-full bg-slate-100 overflow-hidden"
            role="progressbar"
            aria-valuenow={completionPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Lesson completion progress"
          >
            <div
              className="h-full bg-[#0D9488] transition-all duration-200"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
          {completedCount > 0 ? (
            <button
              type="button"
              onClick={resetProgress}
              className="mt-2.5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset saved progress</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Lesson Selector + Active Lesson Reader */}
      <section
        aria-label="Interactive Lesson Reader"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Lesson List Sidebar */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-3">
          <h2 className="px-2 py-1.5 text-xs font-semibold text-slate-500">
            Curriculum Topics
          </h2>
          <div className="mt-1 space-y-1">
            {LEARN_LESSONS.map((lesson, idx) => {
              const selected = idx === activeIndex;
              const done = progress.completedLessonIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-current={selected ? 'step' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors min-h-[44px] ${
                    selected
                      ? 'bg-blue-50 text-[#2563EB] font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {done ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#0D9488] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-slate-300 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                    {String(lesson.order).padStart(2, '0')}
                  </span>
                  <span className="leading-snug">{lesson.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Lesson Content Area */}
        <article className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <span className="text-xs font-mono text-[#0D9488] tabular-nums">
              Lesson {currentLesson.order} of {LEARN_LESSONS.length}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {isCompleted ? 'Completed' : 'In Progress'}
            </span>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              {currentLesson.title}
            </h2>
            <p className="mt-2 text-base font-medium text-[#2563EB] leading-relaxed">
              {currentLesson.summary}
            </p>
          </div>

          <div className="space-y-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            {currentLesson.explanation.map((paragraph, pIdx) => (
              <p key={pIdx}>{paragraph}</p>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-xs font-semibold text-[#0F172A]">
                Everyday Analogy · {currentLesson.everydayExample.title}
              </p>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {currentLesson.everydayExample.scenario}
              </p>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-xs font-semibold text-[#0D9488]">
                Key Takeaway
              </p>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                {currentLesson.keyTakeaway}
              </p>
              {currentLesson.technicalNote ? (
                <p className="mt-2.5 text-xs font-mono text-slate-500">
                  {currentLesson.technicalNote}
                </p>
              ) : null}
            </div>
          </div>

          {/* Navigation & Completion Controls */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={activeIndex === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLessonComplete(currentLesson.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors min-h-[44px] ${
                isCompleted
                  ? 'bg-[#0D9488] text-white hover:bg-teal-700'
                  : 'border border-[#0D9488] text-[#0D9488] hover:bg-teal-50'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{isCompleted ? 'Completed' : 'Mark as Complete'}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={activeIndex === LEARN_LESSONS.length - 1}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-sm font-semibold transition-colors min-h-[44px]"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>

      {/* Step-by-Step Interactive ML Workflow */}
      <section aria-labelledby="learn-workflow-heading" className="space-y-4">
        <div>
          <p className="text-xs font-mono text-[#2563EB]">
            Interactive Process Map
          </p>
          <h2
            id="learn-workflow-heading"
            className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A]"
          >
            The Six-Step Machine Learning Workflow
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Click any stage below to inspect what happens, a concrete example, and what engineers check before moving forward.
          </p>
        </div>
        <WorkflowStepper />
      </section>

      {/* AI vs ML vs Deep Learning Visual */}
      <section aria-label="Relationship between AI, ML, and Deep Learning">
        <AiMlDlDiagram />
      </section>

      {/* Next Step Callout */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Ready to inspect real-world setups?
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore how these principles apply to movies, spam text, handwritten digits, and 2D coordinates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/experiments"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors min-h-[44px]"
          >
            <span>Explore Experiments</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/quiz"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
          >
            <span>Take Quiz</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
