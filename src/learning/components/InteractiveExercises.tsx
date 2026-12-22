import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_MODULES_META, loadAllCurriculumModules } from '../curriculum';
import type {
  CurriculumModule,
  ExerciseItem,
  KnowledgeCheckItem,
} from '../types/curriculum';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

export function deterministicShuffleOptions<T extends { id: string; text: string }>(
  seedId: string,
  options: T[],
): T[] {
  if (options.length < 2) return options;
  const normalized = options.map((o) => o.text.trim().toLowerCase());
  if (normalized.length === 2 && normalized.every((t) => t === 'true' || t === 'false')) {
    return options;
  }
  // Deterministic FNV-1a hash seeded by question id
  let hash = 2166136261;
  for (let i = 0; i < seedId.length; i++) {
    hash ^= seedId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  const nextRand = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...options];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const KnowledgeCheckQuestion: React.FC<{
  item: KnowledgeCheckItem;
  indexNumber?: number;
  previousCorrect?: boolean;
  onAnswered: (item: KnowledgeCheckItem, correct: boolean) => void;
}> = ({ item, indexNumber, previousCorrect, onAnswered }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const displayOptions = useMemo(
    () => deterministicShuffleOptions(item.id, item.options),
    [item.id, item.options],
  );

  const isCorrect = selectedId === item.correctOptionId;

  const handleSubmit = () => {
    if (!selectedId) return;
    setSubmitted(true);
    onAnswered(item, selectedId === item.correctOptionId);
  };

  const handleReset = () => {
    setSelectedId(null);
    setSubmitted(false);
  };

  return (
    <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
          {indexNumber ? `Question ${indexNumber} · ` : ''}
          {item.concept}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-[6px] border border-[#DCE4DF] bg-[#F9FAF7] text-[#52615D]">
            {item.kind.replace('-', ' ')}
          </span>
          {previousCorrect ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#087F5B]">
              <Check className="w-3 h-3" aria-hidden="true" />
              Mastered
            </span>
          ) : null}
        </div>
      </div>

      <p className="text-sm sm:text-[15px] font-bold text-[#14213D] leading-snug">
        {item.prompt}
      </p>

      <div className="space-y-2" role="radiogroup" aria-label={item.prompt}>
        {displayOptions.map((opt) => {
          const picked = selectedId === opt.id;
          const isRightOption = opt.id === item.correctOptionId;
          let tone =
            'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] text-[#14213D]';
          if (submitted) {
            if (isRightOption) {
              tone = 'border-[#086B57] bg-[#E8F6F0] text-[#075447] font-semibold';
            } else if (picked && !isRightOption) {
              tone = 'border-[#EABBC9] bg-[#FCEBF2] text-[#9F1239]';
            } else {
              tone = 'border-[#DCE4DF] bg-white text-[#52615D] opacity-80';
            }
          } else if (picked) {
            tone = 'border-[#086B57] bg-[#E8F6F0]/70 text-[#14213D] font-semibold';
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={submitted}
              role="radio"
              aria-checked={picked}
              onClick={() => setSelectedId(opt.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-[10px] border text-xs sm:text-sm transition-colors cursor-pointer disabled:cursor-default min-h-[42px] flex items-center justify-between gap-2 ${tone}`}
            >
              <span>{opt.text}</span>
              {submitted && isRightOption ? (
                <CheckCircle2 className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
              ) : null}
              {submitted && picked && !isRightOption ? (
                <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {!submitted ? (
          <PrimaryButton
            size="sm"
            disabled={!selectedId}
            onClick={handleSubmit}
          >
            Check Answer
          </PrimaryButton>
        ) : (
          <SecondaryButton size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </SecondaryButton>
        )}
      </div>

      {submitted ? (
        <div
          className={`rounded-[12px] border p-3.5 text-xs sm:text-sm space-y-1 ${
            isCorrect
              ? 'border-[#BCD2C7] bg-[#E8F6F0] text-[#075447]'
              : 'border-[#E8C5AB] bg-[#FFF0E3] text-[#14213D]'
          }`}
        >
          <p className="font-bold">
            {isCorrect ? 'Correct intuition!' : 'Not quite — scheduled in Smart Revision'}
          </p>
          <p className="leading-relaxed">{item.explanation}</p>
          {item.misconception && !isCorrect ? (
            <p className="text-xs text-[#9A3412] pt-1">
              <span className="font-semibold">Why people miss this: </span>
              {item.misconception}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export const ExerciseRenderer: React.FC<{
  exercise: ExerciseItem;
  alreadyDone: boolean;
  onComplete: (exerciseId: string) => void;
}> = ({ exercise, alreadyDone, onComplete }) => {
  const [showHint, setShowHint] = useState(false);

  // Predict-output state
  const [pickedOpt, setPickedOpt] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  // Numeric state
  const [numInput, setNumInput] = useState('');

  // Ordering state
  const [orderItems, setOrderItems] = useState<string[]>(() => {
    if (exercise.kind !== 'ordering') return [];
    // Deterministic reversed-shifted initial order so it's reliably scrambled
    const copy = [...exercise.correctOrder];
    if (copy.length >= 2) {
      const first = copy.shift()!;
      copy.push(first);
      copy.reverse();
    }
    return copy;
  });

  // Matching state
  const rightOptions = useMemo(() => {
    if (exercise.kind !== 'matching') return [];
    return [...exercise.pairs].reverse().map((p) => ({
      id: p.id,
      text: p.right,
    }));
  }, [exercise]);
  const [selectedMatch, setSelectedMatch] = useState<Record<string, string>>({});

  const moveOrder = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= orderItems.length) return;
    const copy = [...orderItems];
    const tmp = copy[idx];
    copy[idx] = copy[nextIdx];
    copy[nextIdx] = tmp;
    setOrderItems(copy);
    setChecked(false);
  };

  let passed = false;
  if (checked) {
    if (exercise.kind === 'predict-output') {
      passed = pickedOpt === exercise.correctOptionId;
    } else if (exercise.kind === 'numeric') {
      const val = Number(numInput);
      passed =
        numInput.trim() !== '' &&
        !Number.isNaN(val) &&
        Math.abs(val - exercise.expectedValue) <= exercise.tolerance;
    } else if (exercise.kind === 'ordering') {
      passed = orderItems.every((txt, i) => txt === exercise.correctOrder[i]);
    } else if (exercise.kind === 'matching') {
      passed = exercise.pairs.every((p) => selectedMatch[p.id] === p.id);
    }
  }

  const handleCheck = () => {
    setChecked(true);
    let ok = false;
    if (exercise.kind === 'predict-output') {
      ok = pickedOpt === exercise.correctOptionId;
    } else if (exercise.kind === 'numeric') {
      const val = Number(numInput);
      ok =
        numInput.trim() !== '' &&
        !Number.isNaN(val) &&
        Math.abs(val - exercise.expectedValue) <= exercise.tolerance;
    } else if (exercise.kind === 'ordering') {
      ok = orderItems.every((txt, i) => txt === exercise.correctOrder[i]);
    } else if (exercise.kind === 'matching') {
      ok = exercise.pairs.every((p) => selectedMatch[p.id] === p.id);
    }
    if (ok) onComplete(exercise.id);
  };

  return (
    <section
      aria-label={`Interactive exercise: ${exercise.concept}`}
      className="rounded-[18px] border border-[#E5CF8B] bg-[#FFF6D9]/55 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#92400E]">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>Interactive Exercise · {exercise.concept}</span>
        </div>
        {alreadyDone || passed ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[8px] bg-[#C4EF91] border border-[#94C66A] text-[11px] font-mono font-bold text-[#143A25]">
            <Check className="w-3 h-3" aria-hidden="true" />
            Solved
          </span>
        ) : null}
      </div>

      <p className="text-sm sm:text-[15px] font-bold text-[#14213D]">
        {exercise.prompt}
      </p>

      {exercise.kind === 'predict-output' ? (
        <div className="space-y-3">
          <pre className="rounded-[12px] border border-[#E5CF8B] bg-white p-3.5 text-xs font-mono text-[#14213D] overflow-x-auto">
            <code>{exercise.codeOrSetup}</code>
          </pre>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {exercise.options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setPickedOpt(o.id);
                  setChecked(false);
                }}
                className={`text-left px-3.5 py-2.5 rounded-[10px] border text-xs sm:text-sm font-mono cursor-pointer min-h-[42px] ${
                  pickedOpt === o.id
                    ? 'bg-[#086B57] border-[#075447] text-white font-bold'
                    : 'bg-white border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
                }`}
              >
                {o.text}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {exercise.kind === 'numeric' ? (
        <div className="space-y-2.5">
          {exercise.context ? (
            <div className="rounded-[12px] border border-[#E5CF8B] bg-white px-3.5 py-2.5 font-mono text-xs text-[#14213D]">
              {exercise.context}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-bold text-[#14213D]" htmlFor={`num-${exercise.id}`}>
              Your answer:
            </label>
            <input
              id={`num-${exercise.id}`}
              type="number"
              step="any"
              value={numInput}
              onChange={(e) => {
                setNumInput(e.target.value);
                setChecked(false);
              }}
              placeholder="Enter number…"
              className="w-40 rounded-[10px] border border-[#DCE4DF] bg-white px-3 py-2 font-mono text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] min-h-[42px]"
            />
            {exercise.unit ? (
              <span className="text-xs font-mono text-[#52615D]">{exercise.unit}</span>
            ) : null}
          </div>
        </div>
      ) : null}

      {exercise.kind === 'ordering' ? (
        <div className="space-y-2">
          {orderItems.map((step, idx) => (
            <div
              key={step}
              className="rounded-[12px] border border-[#DCE4DF] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#14213D]">
                <span className="w-6 h-6 rounded-full bg-[#F9FAF7] border border-[#DCE4DF] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="font-semibold">{step}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveOrder(idx, -1)}
                  aria-label={`Move "${step}" up`}
                  className="p-2 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderItems.length - 1}
                  onClick={() => moveOrder(idx, 1)}
                  aria-label={`Move "${step}" down`}
                  className="p-2 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {exercise.kind === 'matching' ? (
        <div className="space-y-2.5">
          {exercise.pairs.map((pair) => (
            <div
              key={pair.id}
              className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center"
            >
              <span className="text-xs sm:text-sm font-bold text-[#14213D]">
                {pair.left}
              </span>
              <select
                aria-label={`Match for ${pair.left}`}
                value={selectedMatch[pair.id] ?? ''}
                onChange={(e) => {
                  setSelectedMatch((prev) => ({
                    ...prev,
                    [pair.id]: e.target.value,
                  }));
                  setChecked(false);
                }}
                className="rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 text-xs text-[#14213D] focus:outline-none focus:border-[#086B57] min-h-[40px]"
              >
                <option value="">Choose match…</option>
                {rightOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.text}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <PrimaryButton size="sm" onClick={handleCheck}>
            Check Exercise
          </PrimaryButton>
          <SecondaryButton size="sm" onClick={() => setShowHint((h) => !h)}>
            <HelpCircle className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
          </SecondaryButton>
        </div>
      </div>

      {showHint ? (
        <p className="rounded-[10px] border border-[#E5CF8B] bg-white px-3.5 py-2.5 text-xs text-[#334155]">
          <span className="font-bold text-[#92400E]">Hint: </span>
          {exercise.hint}
        </p>
      ) : null}

      {checked ? (
        <div
          className={`rounded-[12px] border p-3.5 text-xs sm:text-sm ${
            passed
              ? 'border-[#BCD2C7] bg-[#E8F6F0] text-[#075447]'
              : 'border-[#EABBC9] bg-[#FCEBF2] text-[#9F1239]'
          }`}
        >
          <p className="font-bold">
            {passed ? 'Great work — exact match!' : 'Check again and try one more pass.'}
          </p>
          <p className="mt-1 text-[#14213D] leading-relaxed">
            {exercise.explanation}
          </p>
        </div>
      ) : null}
    </section>
  );
};

export const ModuleAssessmentRunner: React.FC<{
  moduleTitle: string;
  moduleId: string;
  questions: KnowledgeCheckItem[];
  answeredResults: Record<string, { correct: boolean }>;
  onRecordCheck: (params: {
    questionId: string;
    concept: string;
    moduleId: string;
    lessonId: string;
    correct: boolean;
  }) => void;
  onSaveAttempt: (attempt: {
    scope: 'module' | 'cumulative' | 'revision';
    moduleId?: string;
    title: string;
    correctCount: number;
    totalQuestions: number;
    incorrectQuestionIds: string[];
  }) => void;
}> = ({
  moduleTitle,
  moduleId,
  questions,
  answeredResults,
  onRecordCheck,
  onSaveAttempt,
}) => {
  const [sessionScores, setSessionScores] = useState<Record<string, boolean>>({});
  const [savedSummary, setSavedSummary] = useState(false);

  const answeredCount = Object.keys(sessionScores).length;
  const correctCount = Object.values(sessionScores).filter(Boolean).length;

  const handleAnswer = (q: KnowledgeCheckItem, correct: boolean) => {
    setSessionScores((prev) => ({ ...prev, [q.id]: correct }));
    onRecordCheck({
      questionId: q.id,
      concept: q.concept,
      moduleId: q.lessonRef.moduleId,
      lessonId: q.lessonRef.lessonId,
      correct,
    });
  };

  const handleFinalize = () => {
    const incorrectQuestionIds = questions
      .filter((q) => sessionScores[q.id] === false)
      .map((q) => q.id);
    onSaveAttempt({
      scope: 'module',
      moduleId,
      title: `${moduleTitle} Assessment`,
      correctCount,
      totalQuestions: questions.length,
      incorrectQuestionIds,
    });
    setSavedSummary(true);
  };

  return (
    <section
      id="module-assessment"
      aria-label="Module assessment"
      className="rounded-[20px] border border-[#BCD2C7] bg-[#F3F6F2] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            End-of-Module Mini Assessment
          </span>
          <h3 className="text-xl font-extrabold text-[#14213D] mt-0.5">
            Verify your understanding of {moduleTitle}
          </h3>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] border border-[#BCD2C7] bg-white font-mono text-xs font-bold text-[#14213D] tabular-nums">
          <Award className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
          <span>
            {correctCount}/{questions.length} score
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {questions.map((q, idx) => (
          <KnowledgeCheckQuestion
            key={q.id}
            item={q}
            indexNumber={idx + 1}
            previousCorrect={answeredResults[q.id]?.correct}
            onAnswered={handleAnswer}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE4DF]">
        <p className="text-xs text-[#334155]">
          Missed questions are automatically added to your Smart Revision queue.
        </p>
        {!savedSummary ? (
          <PrimaryButton
            disabled={answeredCount < questions.length}
            onClick={handleFinalize}
          >
            Save Module Score ({correctCount}/{questions.length})
          </PrimaryButton>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#C4EF91] border border-[#94C66A] text-xs font-bold text-[#143A25]">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Module Assessment Recorded!
          </span>
        )}
      </div>
    </section>
  );
};

export const CumulativeFinalAssessment: React.FC<{
  onRecordCheck: (params: {
    questionId: string;
    concept: string;
    moduleId: string;
    lessonId: string;
    correct: boolean;
  }) => void;
  onSaveAttempt: (attempt: {
    scope: 'module' | 'cumulative' | 'revision';
    moduleId?: string;
    title: string;
    correctCount: number;
    totalQuestions: number;
    incorrectQuestionIds: string[];
  }) => void;
}> = ({ onRecordCheck, onSaveAttempt }) => {
  const [questions, setQuestions] = useState<KnowledgeCheckItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [scores, setScores] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);

  const startExam = async () => {
    setLoading(true);
    setSaved(false);
    setScores({});
    const mods: CurriculumModule[] = await loadAllCurriculumModules();
    // Pick 1 representative question per module across all 16 modules (16 questions)
    const sampled = mods
      .map((m) => m.moduleAssessment[0] ?? m.lessons[0]?.knowledgeChecks[0])
      .filter((q): q is KnowledgeCheckItem => Boolean(q));
    setQuestions(sampled);
    setLoading(false);
  };

  if (!questions) {
    return (
      <div className="rounded-[20px] border border-[#CEC2EF] bg-[#F0EBFF]/60 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#4C1D95]">
              Cumulative Academy Challenge
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#14213D]">
              16-Module Mastery Check
            </h2>
            <p className="text-sm text-[#334155]">
              Test yourself across all {CURRICULUM_MODULES_META.length} curriculum modules—one
              applied question from AI Foundations through MLOps and Responsible AI.
            </p>
          </div>
          <PrimaryButton onClick={() => void startExam()} disabled={loading}>
            {loading ? 'Loading 16 Modules…' : 'Start 16-Question Mastery Check'}
          </PrimaryButton>
        </div>
      </div>
    );
  }

  const correctCount = Object.values(scores).filter(Boolean).length;
  const answeredCount = Object.keys(scores).length;

  return (
    <section className="rounded-[20px] border border-[#CEC2EF] bg-[#F0EBFF]/50 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#4C1D95]">
            16-Module Mastery Check
          </span>
          <h2 className="text-xl font-extrabold text-[#14213D]">
            Score: {correctCount} / {questions.length}
          </h2>
        </div>
        <SecondaryButton size="sm" onClick={() => void startExam()}>
          Reset Challenge
        </SecondaryButton>
      </div>

      <div className="space-y-4">
        {questions.map((q, idx) => (
          <KnowledgeCheckQuestion
            key={q.id}
            item={q}
            indexNumber={idx + 1}
            onAnswered={(item, ok) => {
              setScores((prev) => ({ ...prev, [item.id]: ok }));
              onRecordCheck({
                questionId: item.id,
                concept: item.concept,
                moduleId: item.lessonRef.moduleId,
                lessonId: item.lessonRef.lessonId,
                correct: ok,
              });
            }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#334155]">
          Answered {answeredCount} of {questions.length} questions.
        </p>
        {!saved ? (
          <PrimaryButton
            disabled={answeredCount < questions.length}
            onClick={() => {
              const wrong = questions
                .filter((q) => scores[q.id] === false)
                .map((q) => q.id);
              onSaveAttempt({
                scope: 'cumulative',
                title: '16-Module Mastery Check',
                correctCount,
                totalQuestions: questions.length,
                incorrectQuestionIds: wrong,
              });
              setSaved(true);
            }}
          >
            Record Mastery Attempt
          </PrimaryButton>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#C4EF91] border border-[#94C66A] text-xs font-bold text-[#143A25]">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Mastery Result Saved!
          </span>
        )}
      </div>
    </section>
  );
};
