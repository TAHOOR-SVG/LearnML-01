import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FileText,
  History,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { QuizIntroSvg } from '../assets/ExperimentIllustrations';
import { LearningReportModal } from '../components/LearningReportModal';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  ResultPanel,
  SecondaryButton,
} from '../components/ui/DesignSystem';
import { LEARN_LESSONS } from '../content/learnContent';
import { QUIZ_QUESTIONS, QUIZ_TOPICS } from '../data/quizBlueprint';
import { usePageTitle } from '../hooks/usePageTitle';
import {
  clearQuizResults,
  markGuidedStep,
  readQuizResults,
  saveQuizResult,
} from '../services/storage';
import type {
  QuizAttemptRecord,
  QuizQuestionDraft,
  QuizTopicStat,
} from '../types';

type QuizStage = 'intro' | 'active' | 'summary';
type QuizMode = 'quick' | 'full' | 'retry';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function prepareQuestions(pool: QuizQuestionDraft[], count: number): QuizQuestionDraft[] {
  const picked: QuizQuestionDraft[] = [];
  const usedIds = new Set<string>();
  const shuffledTopics = shuffleArray([...QUIZ_TOPICS]);

  for (const topic of shuffledTopics) {
    if (picked.length >= count) break;
    const candidates = shuffleArray(pool.filter((q) => q.topic === topic));
    if (candidates[0] && !usedIds.has(candidates[0].id)) {
      usedIds.add(candidates[0].id);
      picked.push(candidates[0]);
    }
  }

  if (picked.length < count) {
    for (const q of shuffleArray(pool)) {
      if (picked.length >= count) break;
      if (!usedIds.has(q.id)) {
        usedIds.add(q.id);
        picked.push(q);
      }
    }
  }

  return shuffleArray(picked).map((q) => ({
    ...q,
    options: shuffleArray(q.options),
  }));
}

export const QuizPage: React.FC = () => {
  usePageTitle(
    'Knowledge Quiz & Assessment',
    'Check your Machine Learning understanding with Quick (5) or Full (10) randomized assessments and topic feedback.',
  );

  const [mode, setMode] = useState<QuizMode>('quick');
  const [questions, setQuestions] = useState<QuizQuestionDraft[]>(() =>
    prepareQuestions(QUIZ_QUESTIONS, 5),
  );
  const [stage, setStage] = useState<QuizStage>('intro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savedAttempts, setSavedAttempts] = useState<QuizAttemptRecord[]>(() =>
    readQuizResults(),
  );
  const [reportOpen, setReportOpen] = useState(false);

  const currentQuestion = questions[currentIdx];
  const selectedOptionId = currentQuestion ? answers[currentQuestion.id] ?? null : null;
  const hasAnsweredCurrent = selectedOptionId !== null;

  const personalBest = useMemo(() => {
    if (!savedAttempts.length) return null;
    return savedAttempts.reduce((best, cur) => {
      const pctCur = cur.correctCount / cur.totalQuestions;
      const pctBest = best.correctCount / best.totalQuestions;
      return pctCur > pctBest ? cur : best;
    }, savedAttempts[0]);
  }, [savedAttempts]);

  const startNewQuiz = (selectedMode: 'quick' | 'full') => {
    const count = selectedMode === 'quick' ? 5 : 10;
    setMode(selectedMode);
    setQuestions(prepareQuestions(QUIZ_QUESTIONS, count));
    setAnswers({});
    setCurrentIdx(0);
    setStage('active');
  };

  const startRetryIncorrect = () => {
    const missed = questions.filter((q) => answers[q.id] !== q.correctOptionId);
    if (!missed.length) return;
    setMode('retry');
    setQuestions(
      shuffleArray(missed).map((q) => ({
        ...q,
        options: shuffleArray(q.options),
      })),
    );
    setAnswers({});
    setCurrentIdx(0);
    setStage('active');
  };

  const handleSelectOption = (optionId: string) => {
    if (hasAnsweredCurrent || !currentQuestion) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionId,
    }));
  };

  const topicBreakdown: QuizTopicStat[] = useMemo(() => {
    const map = new Map<string, { correct: number; total: number }>();
    for (const q of questions) {
      const cur = map.get(q.topic) || { correct: 0, total: 0 };
      cur.total += 1;
      if (answers[q.id] === q.correctOptionId) cur.correct += 1;
      map.set(q.topic, cur);
    }
    return Array.from(map.entries()).map(([topic, stats]) => ({
      topic,
      correct: stats.correct,
      total: stats.total,
    }));
  }, [questions, answers]);

  const handleNext = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((idx) => idx + 1);
    } else {
      const correctCount = questions.filter(
        (q) => answers[q.id] === q.correctOptionId,
      ).length;
      const record: QuizAttemptRecord = {
        id: `attempt-${Date.now()}`,
        completedAtIso: new Date().toISOString(),
        totalQuestions: questions.length,
        correctCount,
        answers,
        mode,
        topicBreakdown,
      };
      const updated = saveQuizResult(record);
      setSavedAttempts(updated);
      markGuidedStep('quiz');
      setStage('summary');
    }
  };

  const handleClearHistory = () => {
    clearQuizResults();
    setSavedAttempts([]);
  };

  const correctCount = questions.filter(
    (q) => answers[q.id] === q.correctOptionId,
  ).length;
  const incorrectCount = questions.length - correctCount;
  const scorePercent = questions.length
    ? Math.round((correctCount / questions.length) * 100)
    : 0;
  const [animatedScorePct, setAnimatedScorePct] = useState(0);

  useEffect(() => {
    if (stage !== 'summary') {
      setAnimatedScorePct(0);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || scorePercent === 0) {
      setAnimatedScorePct(scorePercent);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const duration = 650;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScorePct(Math.round(scorePercent * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, scorePercent]);

  const progressPercent = questions.length
    ? Math.round(
        ((currentIdx + (hasAnsweredCurrent ? 1 : 0)) / questions.length) * 100,
      )
    : 0;

  const missedLessonLinks = useMemo(() => {
    const ids = new Set<string>();
    for (const q of questions) {
      if (answers[q.id] !== q.correctOptionId && q.suggestedLessonId) {
        ids.add(q.suggestedLessonId);
      }
    }
    return Array.from(ids)
      .map((id) => LEARN_LESSONS.find((l) => l.id === id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [questions, answers]);

  const suggestedLessonForCurrent = currentQuestion?.suggestedLessonId
    ? LEARN_LESSONS.find((l) => l.id === currentQuestion.suggestedLessonId)
    : null;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <PageHeader
        kicker={`Step 06 · Knowledge Assessment (${QUIZ_QUESTIONS.length}-Question Bank)`}
        titleBefore="Test your"
        titleAccent="knowledge."
        subtitle="Questions and answer choices randomize each round across all 9 Machine Learning topics with instant feedback."
        action={
          personalBest ? (
            <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] px-4 py-2.5 flex items-center gap-2.5 shrink-0">
              <Award className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-mono font-bold text-[#086B57]">Personal Best</p>
                <p className="font-bold text-[#14213D] tabular-nums">
                  {personalBest.correctCount}/{personalBest.totalQuestions} (
                  {Math.round(
                    (personalBest.correctCount / personalBest.totalQuestions) * 100,
                  )}
                  %)
                </p>
              </div>
            </div>
          ) : undefined
        }
      />

      {/* Stage 1: Intro */}
      {stage === 'intro' && (
        <ExperimentPanel className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-5 border-b border-[#DCE4DF]">
            <div className="space-y-1.5 max-w-md">
              <h2 className="text-xl font-extrabold text-[#14213D]">
                Choose an Assessment Mode
              </h2>
              <p className="text-sm text-[#334155] leading-relaxed">
                Every question includes an immediate explanation, a common
                misconception check, and a direct link back to the matching
                lesson.
              </p>
            </div>
            <QuizIntroSvg className="w-48 sm:w-52 h-auto shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[16px] border border-[#BCD2C7] bg-[#E8F6F0] p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-bold text-[#086B57]">
                  Recommended Start
                </p>
                <h3 className="mt-1 text-lg font-extrabold text-[#14213D]">
                  Quick Quiz (5 Questions)
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-[#334155]">
                  Fast 2-minute check sampled across different core concepts and
                  experiment takeaways.
                </p>
              </div>
              <PrimaryButton
                size="md"
                onClick={() => startNewQuiz('quick')}
                className="w-full"
              >
                <span>Start Quick Quiz</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </PrimaryButton>
            </div>

            <div className="rounded-[16px] border border-[#E8C5AB] bg-[#FFF0E3] p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-bold text-[#B45309]">
                  Complete Coverage
                </p>
                <h3 className="mt-1 text-lg font-extrabold text-[#14213D]">
                  Full Assessment (10 Questions)
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-[#334155]">
                  Covers every topic from Supervised Learning and Feature
                  Extraction to KNN, Testing, and Model Limits.
                </p>
              </div>
              <button
                type="button"
                onClick={() => startNewQuiz('full')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#086B57] hover:bg-[#075447] text-white text-sm font-bold transition-colors min-h-[44px] cursor-pointer"
              >
                <span>Start Full Assessment</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </ExperimentPanel>
      )}

      {/* Stage 2: Active Question */}
      {stage === 'active' && currentQuestion && (
        <ExperimentPanel className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-[#086B57]">
                {currentQuestion.topic}
              </span>
              <span className="text-[#52615D] tabular-nums">
                Question {currentIdx + 1} of {questions.length}
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full bg-[#F9FAF7] border border-[#DCE4DF] overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-[#086B57] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <h2 className="text-lg sm:text-xl font-extrabold text-[#14213D] leading-snug">
            {currentQuestion.prompt}
          </h2>

          <div
            className="space-y-3"
            role="radiogroup"
            aria-label="Answer options"
          >
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOptionId === opt.id;
              const isCorrect = opt.id === currentQuestion.correctOptionId;
              const showOutcome = hasAnsweredCurrent;

              let borderClass =
                'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] hover:bg-white cursor-pointer';
              if (showOutcome && isCorrect) {
                borderClass = 'border-[#086B57] bg-[#E8F6F0]';
              } else if (showOutcome && isSelected && !isCorrect) {
                borderClass = 'border-[#B91C1C] bg-[#FCEBF2]';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(opt.id)}
                  disabled={hasAnsweredCurrent}
                  className={`w-full flex items-center justify-between gap-3 text-left p-4 rounded-[12px] border transition-colors min-h-[52px] ${borderClass}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs font-bold text-[#52615D] mt-0.5 uppercase">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="text-sm font-medium text-[#14213D]">
                      {opt.text}
                    </span>
                  </div>
                  {showOutcome && isCorrect ? (
                    <CheckCircle2
                      className="w-5 h-5 text-[#086B57] shrink-0"
                      aria-label="Correct answer"
                    />
                  ) : null}
                  {showOutcome && isSelected && !isCorrect ? (
                    <XCircle
                      className="w-5 h-5 text-[#B91C1C] shrink-0"
                      aria-label="Incorrect answer"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {hasAnsweredCurrent ? (
            <ResultPanel
              tone={
                selectedOptionId === currentQuestion.correctOptionId
                  ? 'mint'
                  : 'peach'
              }
              className="space-y-3"
            >
              <p className="text-xs font-bold text-[#14213D]">
                {selectedOptionId === currentQuestion.correctOptionId
                  ? 'Correct — Explanation'
                  : 'Explanation'}
              </p>
              <p className="text-sm text-[#334155] leading-relaxed">
                {currentQuestion.explanation}
              </p>
              {currentQuestion.misconception ? (
                <p className="text-xs text-[#334155] bg-white rounded-[10px] border border-[#DCE4DF] p-2.5">
                  <strong className="text-[#14213D]">
                    Common misconception:
                  </strong>{' '}
                  {currentQuestion.misconception}
                </p>
              ) : null}
              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                {suggestedLessonForCurrent ? (
                  <Link
                    to={`/learn?lesson=${suggestedLessonForCurrent.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Review Lesson: {suggestedLessonForCurrent.title}</span>
                  </Link>
                ) : (
                  <span />
                )}
                <PrimaryButton size="md" onClick={handleNext}>
                  <span>
                    {currentIdx < questions.length - 1
                      ? 'Next Question'
                      : 'View Summary'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </PrimaryButton>
              </div>
            </ResultPanel>
          ) : null}
        </ExperimentPanel>
      )}

      {/* Stage 3: Summary */}
      {stage === 'summary' && (
        <ExperimentPanel className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DCE4DF]">
            <div>
              <div className="anim-pop-in inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#C4EF91]/70 border border-[#94C66A] text-[11px] font-mono font-bold text-[#143A25]">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {scorePercent >= 80
                    ? 'Strong Understanding!'
                    : 'Assessment Complete'}
                </span>
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums">
                Score: {correctCount} / {questions.length} ({animatedScorePct}%)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {incorrectCount > 0 ? (
                <button
                  type="button"
                  onClick={startRetryIncorrect}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-[#086B57] hover:bg-[#075447] text-white text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Retry {incorrectCount} Missed Question(s)</span>
                </button>
              ) : null}
              <SecondaryButton size="md" onClick={() => setStage('intro')}>
                <span>New Quiz</span>
              </SecondaryButton>
              <PrimaryButton size="md" onClick={() => setReportOpen(true)}>
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>Download PDF Report</span>
              </PrimaryButton>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { category: 'Correct', count: correctCount },
                    { category: 'Incorrect', count: incorrectCount },
                  ]}
                  margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, questions.length]}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    <Cell fill="#086B57" />
                    <Cell fill="#E11D48" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Topic-wise breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-mono font-bold text-[#086B57]">
                Topic-Wise Breakdown
              </h3>
              <div className="space-y-1.5">
                {topicBreakdown.map((t) => (
                  <div
                    key={t.topic}
                    className="flex items-center justify-between rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#14213D]">
                      {t.topic}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        t.correct === t.total ? 'text-[#086B57]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {t.correct}/{t.total}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {missedLessonLinks.length > 0 ? (
            <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-2">
              <p className="text-xs font-bold text-[#086B57]">
                Suggested Lessons to Review
              </p>
              <div className="flex flex-wrap gap-2">
                {missedLessonLinks.map((lesson) => (
                  <Link
                    key={lesson.id}
                    to={`/learn?lesson=${lesson.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#BCD2C7] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                    <span>{lesson.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </ExperimentPanel>
      )}

      {/* LocalStorage Attempt History */}
      <ExperimentPanel className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-[#14213D]">
              Saved Quiz Attempts
            </h2>
          </div>
          {savedAttempts.length > 0 ? (
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#B91C1C] min-h-[36px] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          ) : null}
        </div>

        {savedAttempts.length === 0 ? (
          <p className="text-sm text-[#52615D]">
            No completed quiz attempts saved locally yet.
          </p>
        ) : (
          <div className="divide-y divide-[#DCE4DF]">
            {savedAttempts.slice(0, 6).map((attempt) => (
              <div
                key={attempt.id}
                className="py-2.5 flex items-center justify-between gap-4 text-sm"
              >
                <span className="text-xs font-mono text-[#52615D]">
                  {new Date(attempt.completedAtIso).toLocaleString()}
                  {attempt.mode ? ` · ${attempt.mode}` : ''}
                </span>
                <span className="font-mono font-bold text-[#14213D] tabular-nums">
                  {attempt.correctCount} / {attempt.totalQuestions} (
                  {Math.round(
                    (attempt.correctCount / attempt.totalQuestions) * 100,
                  )}
                  %)
                </span>
              </div>
            ))}
          </div>
        )}
      </ExperimentPanel>

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
};
