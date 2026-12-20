import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Lightbulb,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { GLOSSARY_ENTRIES, GLOSSARY_MAP } from '../glossary/glossaryData';
import type {
  CurriculumLesson,
  FormulaSection,
  GlossaryEntry,
  PythonCodeSection,
} from '../types/curriculum';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

function formatBoldInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-[#14213D]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-[6px] bg-[#F3F6F2] border border-[#DCE4DF] font-mono text-[13px] text-[#086B57]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const LearningObjectiveBanner: React.FC<{
  objective: string;
  durationMinutes: number;
  difficulty: string;
}> = ({ objective, durationMinutes, difficulty }) => (
  <div className="rounded-[16px] border border-[#BCD2C7] bg-[#E8F6F0]/65 p-4 sm:p-5 space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#086B57]">
        <Target className="w-4 h-4" aria-hidden="true" />
        <span>Learning Goal</span>
      </div>
      <div className="flex items-center gap-2 text-xs font-mono text-[#52615D]">
        <span className="px-2 py-0.5 rounded-[6px] bg-white border border-[#DCE4DF] text-[#14213D] font-semibold">
          {difficulty}
        </span>
        <span className="tabular-nums">~{durationMinutes} min read</span>
      </div>
    </div>
    <p className="text-sm sm:text-[15px] font-semibold text-[#14213D] leading-relaxed">
      {objective}
    </p>
  </div>
);

export const ConceptExplanationBlock: React.FC<{
  paragraphs: string[];
  glossaryTermIds: string[];
  onInspectTerm: (entry: GlossaryEntry) => void;
}> = ({ paragraphs, glossaryTermIds, onInspectTerm }) => {
  const linkedEntries = useMemo(
    () =>
      glossaryTermIds
        .map((id) => GLOSSARY_MAP.get(id))
        .filter((g): g is GlossaryEntry => Boolean(g)),
    [glossaryTermIds],
  );

  return (
    <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 space-y-4">
      <div className="space-y-3.5 text-[15px] sm:text-base text-[#334155] leading-[1.7]">
        {paragraphs.map((p, idx) => (
          <p key={idx}>{formatBoldInline(p)}</p>
        ))}
      </div>

      {linkedEntries.length > 0 ? (
        <div className="pt-3 border-t border-[#DCE4DF] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#52615D] mr-1">
            Key terms (tap for quick definition):
          </span>
          {linkedEntries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onInspectTerm(entry)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-[#BCD2C7] bg-[#F3F6F2] hover:bg-[#E8F6F0] hover:border-[#086B57] text-xs font-semibold text-[#086B57] transition-colors cursor-pointer min-h-[32px]"
            >
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              <span>{entry.term}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export const AnalogyBox: React.FC<{
  title: string;
  scenario: string;
}> = ({ title, scenario }) => (
  <aside
    aria-label="Real-world analogy"
    className="rounded-[18px] border border-[#E8C5AB] bg-[#FFF0E3]/75 p-5 sm:p-6 space-y-2"
  >
    <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#9A3412]">
      <Lightbulb className="w-4 h-4" aria-hidden="true" />
      <span>Everyday Analogy · {title}</span>
    </div>
    <p className="text-sm sm:text-[15px] text-[#14213D] leading-relaxed">
      {formatBoldInline(scenario)}
    </p>
  </aside>
);

export const HowItWorksSteps: React.FC<{ steps: string[] }> = ({ steps }) => (
  <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 space-y-3.5">
    <p className="text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#086B57]">
      How It Works Step-by-Step
    </p>
    <ol className="space-y-2.5">
      {steps.map((step, idx) => (
        <li key={idx} className="flex items-start gap-3 text-sm sm:text-[15px] text-[#334155]">
          <span className="w-6 h-6 rounded-full bg-[#E8F6F0] border border-[#BCD2C7] text-[#086B57] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
            {idx + 1}
          </span>
          <span className="leading-relaxed">{formatBoldInline(step)}</span>
        </li>
      ))}
    </ol>
  </div>
);

export const WorkedExampleCard: React.FC<{
  title: string;
  steps: string[];
  conclusion: string;
}> = ({ title, steps, conclusion }) => (
  <div className="rounded-[18px] border border-[#C5D8F5] bg-[#EAF2FF]/60 p-5 sm:p-6 space-y-3">
    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#1E3A8A]">
      <Sparkles className="w-4 h-4" aria-hidden="true" />
      <span>Worked Example · {title}</span>
    </div>
    <ul className="space-y-2 text-sm text-[#14213D]">
      {steps.map((st, idx) => (
        <li
          key={idx}
          className="rounded-[10px] border border-[#C5D8F5] bg-white px-3.5 py-2.5 leading-relaxed"
        >
          {formatBoldInline(st)}
        </li>
      ))}
    </ul>
    <p className="text-sm font-bold text-[#14213D] pt-1">
      {formatBoldInline(conclusion)}
    </p>
  </div>
);

export const FormulaExplainer: React.FC<{
  formula: FormulaSection;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}> = ({ formula, isBookmarked, onToggleBookmark }) => {
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      aria-label={`Mathematical intuition: ${formula.title}`}
      className="rounded-[18px] border border-[#CEC2EF] bg-[#F0EBFF]/65 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#4C1D95]">
          <Calculator className="w-4 h-4" aria-hidden="true" />
          <span>Math Behind the Concept · {formula.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-xs font-semibold cursor-pointer min-h-[34px] ${
              isBookmarked
                ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                : 'bg-white border-[#CEC2EF] text-[#4C1D95] hover:border-[#086B57]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBookmarked ? 'Formula Saved' : 'Save Formula'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#CEC2EF] bg-white text-xs font-semibold text-[#14213D] cursor-pointer min-h-[34px]"
          >
            <span>{expanded ? 'Hide steps' : 'Break down formula'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Safe styled formula display — zero dangerouslySetInnerHTML */}
      <div className="rounded-[12px] border border-[#CEC2EF] bg-white px-4 py-3.5 overflow-x-auto">
        <code className="font-mono text-sm sm:text-base font-bold text-[#14213D] tracking-tight whitespace-pre-wrap">
          {formula.expression}
        </code>
      </div>

      {expanded ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {formula.symbols.map((sym) => (
              <div
                key={sym.symbol}
                className="rounded-[10px] border border-[#CEC2EF] bg-white/90 px-3 py-2 flex items-start gap-2.5 text-xs"
              >
                <code className="font-mono font-bold text-[#4C1D95] bg-[#F0EBFF] px-1.5 py-0.5 rounded shrink-0">
                  {sym.symbol}
                </code>
                <span className="text-[#334155] leading-snug">{sym.meaning}</span>
              </div>
            ))}
          </div>

          <div className="rounded-[12px] border border-[#CEC2EF] bg-white p-4 space-y-2 text-xs sm:text-sm">
            <p className="font-mono font-bold text-[#4C1D95]">
              WORKED NUMBERS: {formula.workedExample.inputs}
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[#334155]">
              {formula.workedExample.steps.map((s, i) => (
                <li key={i} className="font-mono text-xs">
                  {s}
                </li>
              ))}
            </ol>
            <p className="font-bold text-[#14213D] pt-1">
              Result: <span className="text-[#086B57] font-mono">{formula.workedExample.result}</span>
            </p>
            <p className="text-[#334155]">{formula.workedExample.interpretation}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
};

export const CodeExampleBlock: React.FC<{ python: PythonCodeSection }> = ({
  python,
}) => {
  const [copied, setCopied] = useState(false);
  const [showLineByLine, setShowLineByLine] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(python.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unsupported in sandbox; ignore gracefully
    }
  };

  const handleTryInPlayground = () => {
    navigate('/build/python', {
      state: {
        preloadCode: python.code,
        preloadTitle: python.title,
        fromRoute: location.pathname,
        fromLabel: 'Return to Lesson',
      },
    });
  };

  return (
    <section
      aria-label={`Python example: ${python.title}`}
      className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#086B57]">
          <Code2 className="w-4 h-4" aria-hidden="true" />
          <span>Python Walkthrough · {python.title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTryInPlayground}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444] cursor-pointer min-h-[34px]"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try This Code</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLineByLine((v) => !v)}
            className="px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs font-semibold text-[#334155] hover:border-[#086B57] cursor-pointer min-h-[34px]"
          >
            {showLineByLine ? 'Hide line notes' : 'Line-by-line notes'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs font-semibold text-[#14213D] hover:border-[#086B57] cursor-pointer min-h-[34px]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <pre className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 overflow-x-auto text-xs sm:text-[13px] font-mono text-[#14213D] leading-relaxed">
        <code>{python.code}</code>
      </pre>

      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 px-4 py-3 space-y-1">
        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
          Verified Expected Output (Offline Reference)
        </p>
        <pre className="text-xs font-mono text-[#14213D] whitespace-pre-wrap">
          {python.expectedOutput}
        </pre>
      </div>

      {showLineByLine && python.lineByLine.length > 0 ? (
        <div className="space-y-1.5 pt-1">
          {python.lineByLine.map((item, idx) => (
            <div
              key={idx}
              className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 text-xs border-b border-[#DCE4DF]/70 pb-1.5 last:border-b-0"
            >
              <code className="font-mono font-bold text-[#086B57] shrink-0">
                {item.line}
              </code>
              <span className="text-[#334155]">{item.explanation}</span>
            </div>
          ))}
        </div>
      ) : null}

      {python.note ? (
        <p className="text-xs text-[#52615D] italic">{python.note}</p>
      ) : null}
    </section>
  );
};

export const MisconceptionWarning: React.FC<{
  title: string;
  mistake: string;
  correction: string;
}> = ({ title, mistake, correction }) => (
  <aside
    aria-label="Common misconception"
    className="rounded-[18px] border border-[#EABBC9] bg-[#FCEBF2]/60 p-5 sm:p-6 space-y-2.5"
  >
    <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#9F1239]">
      <AlertCircle className="w-4 h-4" aria-hidden="true" />
      <span>Watch Out · {title}</span>
    </div>
    <p className="text-sm text-[#14213D]">
      <span className="font-bold text-[#9F1239]">Common trap: </span>
      {formatBoldInline(mistake)}
    </p>
    <p className="text-sm text-[#14213D]">
      <span className="font-bold text-[#086B57]">Fix: </span>
      {formatBoldInline(correction)}
    </p>
  </aside>
);

export const KeyTakeawaySummary: React.FC<{ text: string }> = ({ text }) => (
  <div className="rounded-[16px] border border-[#94C66A] bg-[#C4EF91]/35 p-4 sm:p-5 flex items-start gap-3">
    <CheckCircle2 className="w-5 h-5 text-[#086B57] shrink-0 mt-0.5" aria-hidden="true" />
    <div>
      <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#143A25]">
        Key Takeaway
      </p>
      <p className="mt-0.5 text-sm sm:text-[15px] font-bold text-[#14213D] leading-relaxed">
        {formatBoldInline(text)}
      </p>
    </div>
  </div>
);

export const GlossaryTermPopover: React.FC<{
  entry: GlossaryEntry | null;
  isBookmarked: boolean;
  onToggleBookmark: (entry: GlossaryEntry) => void;
  onSelectRelated: (entry: GlossaryEntry) => void;
  onClose: () => void;
}> = ({ entry, isBookmarked, onToggleBookmark, onSelectRelated, onClose }) => {
  if (!entry) return null;

  const related = entry.relatedIds
    .map((id) => GLOSSARY_ENTRIES.find((g) => g.id === id))
    .filter((x): x is GlossaryEntry => Boolean(x));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Glossary term: ${entry.term}`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14213D]/35 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[20px] sm:rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-xl space-y-4 safe-bottom-pad"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57]">
              Glossary · {entry.category}
            </span>
            <h3 className="text-xl font-extrabold text-[#14213D] mt-0.5">
              {entry.term}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close term definition"
            className="p-2 rounded-[10px] border border-[#DCE4DF] text-[#334155] hover:bg-[#F9FAF7] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed">
          {entry.definition}
        </p>

        {entry.formula ? (
          <div className="rounded-[10px] border border-[#CEC2EF] bg-[#F0EBFF]/60 px-3 py-2 font-mono text-xs font-bold text-[#14213D]">
            {entry.formula}
          </div>
        ) : null}

        {entry.example ? (
          <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 text-xs sm:text-sm text-[#334155]">
            <span className="font-bold text-[#14213D]">Example: </span>
            {entry.example}
          </div>
        ) : null}

        {entry.hinglish ? (
          <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3 text-xs text-[#143A25]">
            <span className="font-mono font-bold uppercase tracking-wider mr-1.5">
              Hinglish:
            </span>
            {entry.hinglish}
          </div>
        ) : null}

        {related.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-mono text-[#52615D]">Related:</span>
            {related.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectRelated(r)}
                className="px-2 py-0.5 rounded-[6px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-semibold text-[#086B57] cursor-pointer"
              >
                {r.term}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCE4DF]">
          <button
            type="button"
            onClick={() => onToggleBookmark(entry)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-xs font-semibold cursor-pointer min-h-[38px] ${
              isBookmarked
                ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                : 'bg-white border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBookmarked ? 'Saved to Bookmarks' : 'Save Term'}</span>
          </button>

          <Link
            to={`/learn/glossary?term=${encodeURIComponent(entry.id)}`}
            onClick={onClose}
            className="text-xs font-bold text-[#086B57] hover:underline"
          >
            Open in Full Glossary →
          </Link>
        </div>
      </div>
    </div>
  );
};

export const LessonCompletionPanel: React.FC<{
  completed: boolean;
  onToggleComplete: () => void;
  lessonTitle: string;
}> = ({ completed, onToggleComplete, lessonTitle }) => (
  <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
        Lesson Checkpoint
      </p>
      <p className="text-sm sm:text-base font-bold text-[#14213D] mt-0.5">
        {completed
          ? `Completed: ${lessonTitle}`
          : `Mark "${lessonTitle}" as completed once you feel confident`}
      </p>
    </div>
    {completed ? (
      <SecondaryButton onClick={onToggleComplete}>
        <Check className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
        <span>Completed (Undo)</span>
      </SecondaryButton>
    ) : (
      <PrimaryButton onClick={onToggleComplete}>
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        <span>Mark Lesson Complete</span>
      </PrimaryButton>
    )}
  </div>
);

export const LessonPrevNextNav: React.FC<{
  prevTarget: { moduleId: string; lessonId: string; title: string } | null;
  nextTarget: { moduleId: string; lessonId: string; title: string } | null;
  onOpenModuleQuiz?: () => void;
  isLastInModule: boolean;
}> = ({ prevTarget, nextTarget, onOpenModuleQuiz, isLastInModule }) => (
  <nav
    aria-label="Lesson sequence navigation"
    className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2"
  >
    {prevTarget ? (
      <Link
        to={`/learn/${prevTarget.moduleId}/${prevTarget.lessonId}`}
        className="flex-1 rounded-[14px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-4 flex items-center gap-3 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 text-[#52615D] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] font-mono text-[#52615D]">Previous lesson</p>
          <p className="text-sm font-bold text-[#14213D] truncate">
            {prevTarget.title}
          </p>
        </div>
      </Link>
    ) : (
      <div className="flex-1 hidden sm:block" />
    )}

    {isLastInModule && onOpenModuleQuiz ? (
      <PrimaryButton size="lg" onClick={onOpenModuleQuiz}>
        <span>Take Module Check</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </PrimaryButton>
    ) : null}

    {nextTarget ? (
      <Link
        to={`/learn/${nextTarget.moduleId}/${nextTarget.lessonId}`}
        className="flex-1 rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0]/65 hover:bg-[#E8F6F0] hover:border-[#086B57] p-4 flex items-center justify-between gap-3 transition-colors text-right"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-mono font-semibold text-[#086B57]">
            Next lesson
          </p>
          <p className="text-sm font-bold text-[#14213D] truncate">
            {nextTarget.title}
          </p>
        </div>
        <ArrowRight className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
      </Link>
    ) : null}
  </nav>
);

export const LessonReferencesList: React.FC<{
  references: CurriculumLesson['references'];
}> = ({ references }) => {
  if (!references || references.length === 0) return null;
  return (
    <details className="rounded-[14px] border border-[#DCE4DF] bg-white px-4 py-3 text-xs">
      <summary className="cursor-pointer font-mono font-bold text-[#52615D] hover:text-[#14213D]">
        Further reading &amp; trusted references ({references.length})
      </summary>
      <ul className="mt-2.5 space-y-1.5 border-t border-[#DCE4DF] pt-2.5">
        {references.map((ref) => (
          <li key={ref.url} className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#14213D]">{ref.title}</span>
            <a
              href={ref.url}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[#086B57] hover:underline"
            >
              {ref.source} ↗
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
};
