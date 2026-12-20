import { mark, Step, Next } from "../components/Journey";
import React, { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  History,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { QUIZ_QUESTIONS } from "../data/quizBlueprint";
import {
  clearQuizResults,
  readQuizResults,
  saveQuizResult,
} from "../services/storage";
import type { QuizAttemptRecord } from "../types";
import { usePageTitle } from "../hooks/usePageTitle";

type QuizStage = "intro" | "active" | "summary";

export const QuizPage: React.FC = () => {
  usePageTitle(
    "Knowledge Quiz",
    "Test your understanding of Machine Learning concepts with instant explanations and LocalStorage result history.",
  );

  const questions = QUIZ_QUESTIONS;
  const [stage, setStage] = useState<QuizStage>("intro");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savedAttempts, setSavedAttempts] = useState<QuizAttemptRecord[]>(() =>
    readQuizResults(),
  );

  const currentQuestion = questions[currentIdx];
  const selectedOptionId = answers[currentQuestion?.id] ?? null;
  const hasAnsweredCurrent = selectedOptionId !== null;

  const handleStart = () => {
    setAnswers({});
    setCurrentIdx(0);
    setStage("active");
  };

  const handleSelectOption = (optionId: string) => {
    if (hasAnsweredCurrent) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionId,
    }));
  };

  const handleNext = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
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
      };
      const updated = saveQuizResult(record);
      setSavedAttempts(updated);
      mark(4);
      setStage("summary");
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
  const scorePercent = Math.round((correctCount / questions.length) * 100);
  const progressPercent = Math.round(
    ((currentIdx + (hasAnsweredCurrent ? 1 : 0)) / questions.length) * 100,
  );

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <Step n={4} />
      <div className="pb-6 border-b border-slate-200">
        <p className="text-xs font-mono text-[#0D9488]">Concept check</p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
          What did you learn?
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Pick one answer. You’ll see an explanation after each choice.
        </p>
      </div>

      {/* Stage 1: Intro */}
      {stage === "intro" && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <h2 className="text-xl font-bold">10 questions · No time limit</h2>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors min-h-[44px]"
            >
              <span>Start quiz</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Stage 2: Active Question */}
      {stage === "active" && currentQuestion && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#0D9488]">{currentQuestion.topic}</span>
              <span className="text-slate-500 tabular-nums">
                Question {currentIdx + 1} of {questions.length}
              </span>
            </div>
            <div
              className="w-full h-2 rounded-full bg-slate-100 overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-[#2563EB] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] leading-snug">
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
                "border-slate-200 bg-slate-50/60 hover:border-[#2563EB]";
              if (showOutcome && isCorrect) {
                borderClass = "border-[#0D9488] bg-teal-50/70";
              } else if (showOutcome && isSelected && !isCorrect) {
                borderClass = "border-rose-500 bg-rose-50/70";
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(opt.id)}
                  disabled={hasAnsweredCurrent}
                  className={`w-full flex items-center justify-between gap-3 text-left p-4 rounded-xl border transition-colors min-h-[52px] ${borderClass}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 uppercase">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="text-sm text-[#0F172A]">{opt.text}</span>
                  </div>
                  {showOutcome && isCorrect ? (
                    <CheckCircle2
                      className="w-5 h-5 text-[#0D9488] shrink-0"
                      aria-label="Correct answer"
                    />
                  ) : null}
                  {showOutcome && isSelected && !isCorrect ? (
                    <XCircle
                      className="w-5 h-5 text-rose-600 shrink-0"
                      aria-label="Incorrect answer"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {hasAnsweredCurrent ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-[#0F172A]">
                {selectedOptionId === currentQuestion.correctOptionId
                  ? "Correct — Explanation"
                  : "Explanation"}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                {currentQuestion.explanation}
              </p>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors min-h-[44px]"
                >
                  <span>
                    {currentIdx < questions.length - 1
                      ? "Next Question"
                      : "View Summary"}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Stage 3: Summary */}
      {stage === "summary" && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-mono text-[#0D9488]">Quiz complete</p>
              <h2 className="mt-1 text-2xl font-bold text-[#0F172A]">
                Score Summary: {correctCount} / {questions.length} (
                {scorePercent}%)
              </h2>
            </div>
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors min-h-[44px] self-start sm:self-auto"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Retry Quiz</span>
            </button>
          </div>

          <Next n={4} />
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { category: "Correct", count: correctCount },
                  { category: "Incorrect", count: incorrectCount },
                ]}
                margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  className="stroke-slate-200"
                />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis
                  allowDecimals={false}
                  domain={[0, questions.length]}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  <Cell fill="#0D9488" />
                  <Cell fill="#E11D48" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* LocalStorage Attempt History */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A]">
              Saved Local Attempt History
            </h2>
          </div>
          {savedAttempts.length > 0 ? (
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-600 min-h-[36px]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          ) : null}
        </div>

        {savedAttempts.length === 0 ? (
          <p className="text-sm text-slate-500">
            No completed quiz attempts saved in browser LocalStorage yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedAttempts.slice(0, 5).map((attempt) => (
              <div
                key={attempt.id}
                className="py-2.5 flex items-center justify-between gap-4 text-sm"
              >
                <span className="text-xs font-mono text-slate-500">
                  {new Date(attempt.completedAtIso).toLocaleString()}
                </span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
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
      </section>
    </div>
  );
};
