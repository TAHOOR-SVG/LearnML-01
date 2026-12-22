import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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

function formatReadableText(raw: string): string {
  return raw.replace(/<->/g, '↔').replace(/->/g, '→');
}

function formatBoldInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#141329]">
          {formatReadableText(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-[5px] bg-[#F2EFFA] border border-[#E2DEF0] font-mono text-[0.88em] text-[#4E2DD4]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{formatReadableText(part)}</React.Fragment>;
  });
}

export const LearningObjectiveBanner: React.FC<{
  objective: string;
  durationMinutes: number;
  difficulty: string;
}> = ({ objective, durationMinutes, difficulty }) => (
  <div className="rounded-[14px] border border-[#E2DEF0] bg-[#F5F2FF]/65 px-5 py-4 space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#6842FA]">
        <Target className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Learning Goal</span>
      </div>
      <div className="flex items-center gap-2 text-[11.5px] font-mono text-[#5B5873]">
        <span className="font-semibold text-[#141329]">{difficulty}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">~{durationMinutes} min read</span>
      </div>
    </div>
    <p className="text-[15.5px] sm:text-[16.5px] font-medium text-[#141329] leading-[1.6]">
      {objective}
    </p>
  </div>
);

export const ConceptExplanationBlock: React.FC<{
  paragraphs: string[];
  glossaryTermIds: string[];
  onInspectTerm: (entry: GlossaryEntry) => void;
  largeText?: boolean;
  textSize?: 'sm' | 'md' | 'lg';
  lineSpacing?: 'normal' | 'relaxed' | 'loose';
}> = ({
  paragraphs,
  glossaryTermIds,
  onInspectTerm,
  largeText = false,
  textSize,
  lineSpacing = 'relaxed',
}) => {
  const linkedEntries = useMemo(
    () =>
      glossaryTermIds
        .map((id) => GLOSSARY_MAP.get(id))
        .filter((g): g is GlossaryEntry => Boolean(g)),
    [glossaryTermIds],
  );

  const effectiveSize = textSize ?? (largeText ? 'lg' : 'md');
  const sizeClass =
    effectiveSize === 'sm'
      ? 'text-[15.5px] sm:text-[16px]'
      : effectiveSize === 'lg'
        ? 'text-[18px] sm:text-[19.5px]'
        : 'text-[16.5px] sm:text-[17.5px]';
  const leadingClass =
    lineSpacing === 'normal'
      ? 'leading-[1.58]'
      : lineSpacing === 'loose'
        ? 'leading-[1.95]'
        : 'leading-[1.76]';

  return (
    <div className="space-y-6">
      <div className={`space-y-5 text-[#2B2940] font-normal ${sizeClass} ${leadingClass}`}>
        {paragraphs.map((p, idx) => (
          <p key={idx}>{formatBoldInline(p)}</p>
        ))}
      </div>

      {linkedEntries.length > 0 ? (
        <div className="pt-4 border-t border-[#E6E3EE] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[#666380] mr-1">
            Key terms
          </span>
          {linkedEntries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onInspectTerm(entry)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] border border-[#E2DEF0] bg-white hover:bg-[#F5F2FF] hover:border-[#6842FA] text-xs font-semibold text-[#141329] transition-colors cursor-pointer min-h-[34px]"
            >
              <BookOpen className="w-3 h-3 text-[#6842FA]" aria-hidden="true" />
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
    className="rounded-[14px] border border-[#EFE2C6] bg-[#FCF7EC] px-5 py-4 sm:px-6 sm:py-5 space-y-2"
  >
    <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.11em] text-[#8A5A00]">
      <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Intuition · {title}</span>
    </div>
    <p className="text-[15.5px] sm:text-[16.5px] text-[#2B2940] leading-[1.7]">
      {formatBoldInline(scenario)}
    </p>
  </aside>
);

export const HowItWorksSteps: React.FC<{ steps: string[] }> = ({ steps }) => (
  <section className="py-5 border-y border-[#E6E3EE] space-y-4">
    <h2 className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#6842FA]">
      How It Works Step-by-Step
    </h2>
    <ol className="space-y-3.5">
      {steps.map((step, idx) => (
        <li key={idx} className="flex items-start gap-3.5 text-[15.5px] sm:text-[16.5px] text-[#2B2940]">
          <span className="w-6 h-6 rounded-full bg-[#141329] text-[#FCFAF6] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
            {idx + 1}
          </span>
          <span className="leading-[1.68]">{formatBoldInline(step)}</span>
        </li>
      ))}
    </ol>
  </section>
);

export const WorkedExampleCard: React.FC<{
  title: string;
  steps: string[];
  conclusion: string;
}> = ({ title, steps, conclusion }) => (
  <section className="rounded-[14px] border border-[#DCE1F2] bg-[#F5F7FD] p-5 sm:p-6 space-y-3.5">
    <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.11em] text-[#3748A8]">
      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Worked Example · {title}</span>
    </div>
    <ul className="space-y-2.5 text-[15px] text-[#141329]">
      {steps.map((st, idx) => (
        <li
          key={idx}
          className="rounded-[10px] border border-[#DCE1F2] bg-white px-4 py-2.5 leading-[1.6]"
        >
          {formatBoldInline(st)}
        </li>
      ))}
    </ul>
    <p className="text-[15px] font-semibold text-[#141329] pt-1 leading-[1.6]">
      {formatBoldInline(conclusion)}
    </p>
  </section>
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
      className="rounded-[14px] border border-[#D8CEF8] bg-[#F6F3FF] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.11em] text-[#532CE8]">
          <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Math · {formula.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] border text-xs font-semibold cursor-pointer min-h-[34px] ${
              isBookmarked
                ? 'bg-[#C1FA48] border-[#9AD12B] text-[#141329]'
                : 'bg-white border-[#D8CEF8] text-[#532CE8] hover:border-[#6842FA]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBookmarked ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] border border-[#D8CEF8] bg-white text-xs font-semibold text-[#141329] cursor-pointer min-h-[34px]"
          >
            <span>{expanded ? 'Hide breakdown' : 'Show breakdown'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Safe styled formula display — scrollable strictly inside container */}
      <div className="rounded-[10px] border border-[#D8CEF8] bg-white px-4 py-4 overflow-x-auto text-center">
        <code className="font-mono text-[15px] sm:text-[17px] font-bold text-[#141329] tracking-tight whitespace-nowrap">
          {formula.expression}
        </code>
      </div>

      {expanded ? (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {formula.symbols.map((sym) => (
              <div
                key={sym.symbol}
                className="rounded-[9px] border border-[#E2DEF0] bg-white px-3 py-2 flex items-start gap-2.5 text-[13px]"
              >
                <code className="font-mono font-bold text-[#532CE8] bg-[#F2EFFA] px-1.5 py-0.5 rounded shrink-0">
                  {sym.symbol}
                </code>
                <span className="text-[#3C3A52] leading-snug">{sym.meaning}</span>
              </div>
            ))}
          </div>

          <div className="rounded-[10px] border border-[#E2DEF0] bg-white p-4 space-y-2 text-[13.5px]">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#532CE8]">
              Worked Numbers · {formula.workedExample.inputs}
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[#2B2940]">
              {formula.workedExample.steps.map((s, i) => (
                <li key={i} className="font-mono text-[12.5px]">
                  {s}
                </li>
              ))}
            </ol>
            <p className="font-bold text-[#141329] pt-1">
              Result: <span className="text-[#6842FA] font-mono">{formula.workedExample.result}</span>
            </p>
            <p className="text-[#3C3A52] leading-relaxed">{formula.workedExample.interpretation}</p>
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
  const [showLineByLine, setShowLineByLine] = useState(false);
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
      className="rounded-[14px] border border-[#E2DEF0] bg-white overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#E6E3EE] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[#141329]">
          <Code2 className="w-3.5 h-3.5 text-[#6842FA]" aria-hidden="true" />
          <span>Python · {python.title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleTryInPlayground}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[7px] bg-[#6842FA] text-white text-xs font-semibold hover:bg-[#5532E0] cursor-pointer min-h-[34px]"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Run in Playground</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] border border-[#E2DEF0] bg-white text-xs font-semibold text-[#141329] hover:border-[#6842FA] cursor-pointer min-h-[34px]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#6842FA]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <pre className="bg-[#141329] text-[#F4F2FA] px-4 py-4 overflow-x-auto text-[12.5px] sm:text-[13.5px] font-mono leading-[1.65]">
        <code>{python.code}</code>
      </pre>

      <div className="px-4 py-3 bg-[#F6F9EE] border-t border-[#DDE8BF] space-y-1">
        <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.1em] text-[#3E5C00]">
          Expected Output
        </p>
        <pre className="text-[12.5px] font-mono text-[#141329] whitespace-pre-wrap overflow-x-auto">
          {python.expectedOutput}
        </pre>
      </div>

      {python.lineByLine.length > 0 ? (
        <div className="px-4 py-3 border-t border-[#E6E3EE] space-y-2">
          <button
            type="button"
            onClick={() => setShowLineByLine((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6842FA] hover:underline cursor-pointer min-h-[32px]"
          >
            <span>{showLineByLine ? 'Hide line-by-line notes' : 'Show line-by-line notes'}</span>
            {showLineByLine ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          {showLineByLine ? (
            <div className="space-y-2 pt-1">
              {python.lineByLine.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-[13px] border-b border-[#EFECF6] pb-2 last:border-b-0 last:pb-0"
                >
                  <code className="font-mono font-bold text-[#532CE8] shrink-0 break-all sm:break-normal">
                    {item.line}
                  </code>
                  <span className="text-[#3C3A52] leading-relaxed">{item.explanation}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {python.note ? (
        <p className="px-4 pb-3 text-xs text-[#666380] italic">{python.note}</p>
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
    className="rounded-[14px] border border-[#F0CCD5] bg-[#FDF4F6] px-5 py-4 sm:px-6 sm:py-5 space-y-2"
  >
    <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.11em] text-[#9F1239]">
      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Watch Out · {title}</span>
    </div>
    <p className="text-[15px] text-[#2B2940] leading-[1.65]">
      <span className="font-bold text-[#9F1239]">Common trap: </span>
      {formatBoldInline(mistake)}
    </p>
    <p className="text-[15px] text-[#2B2940] leading-[1.65]">
      <span className="font-bold text-[#141329]">Instead: </span>
      {formatBoldInline(correction)}
    </p>
  </aside>
);

export const KeyTakeawaySummary: React.FC<{ text: string }> = ({ text }) => (
  <div className="rounded-[14px] border border-[#CFE49A] bg-[#F4FBE3] px-5 py-4 flex items-start gap-3">
    <CheckCircle2 className="w-5 h-5 text-[#3E5C00] shrink-0 mt-0.5" aria-hidden="true" />
    <div className="space-y-0.5">
      <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] text-[#3E5C00]">
        Key Takeaway
      </p>
      <p className="text-[15.5px] sm:text-[16px] font-semibold text-[#141329] leading-[1.6]">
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
  if (!entry || typeof document === 'undefined') return null;

  const related = entry.relatedIds
    .map((id) => GLOSSARY_ENTRIES.find((g) => g.id === id))
    .filter((x): x is GlossaryEntry => Boolean(x));

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Glossary term: ${entry.term}`}
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-[#141329]/45 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[20px] sm:rounded-[18px] border border-[#E2DEF0] bg-white p-5 sm:p-6 shadow-xl space-y-4 safe-bottom-pad"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#6842FA]">
              Glossary · {entry.category}
            </span>
            <h3 className="text-xl font-extrabold text-[#141329] mt-0.5">
              {entry.term}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close term definition"
            className="p-2 rounded-[10px] border border-[#E2DEF0] text-[#3C3A52] hover:bg-[#F5F2FF] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-[15px] text-[#2B2940] leading-relaxed">
          {entry.definition}
        </p>

        {entry.formula ? (
          <div className="rounded-[10px] border border-[#D8CEF8] bg-[#F6F3FF] px-3 py-2 font-mono text-xs font-bold text-[#141329] overflow-x-auto">
            {entry.formula}
          </div>
        ) : null}

        {entry.example ? (
          <div className="rounded-[12px] border border-[#E2DEF0] bg-[#FCFAF6] p-3.5 text-xs sm:text-sm text-[#2B2940]">
            <span className="font-bold text-[#141329]">Example: </span>
            {entry.example}
          </div>
        ) : null}

        {entry.hinglish ? (
          <div className="rounded-[12px] border border-[#D8CEF8] bg-[#F6F3FF] p-3 text-xs text-[#141329]">
            <span className="font-mono font-bold uppercase tracking-wider text-[#6842FA] mr-1.5">
              Hinglish:
            </span>
            {entry.hinglish}
          </div>
        ) : null}

        {related.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-mono text-[#666380]">Related:</span>
            {related.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectRelated(r)}
                className="px-2 py-0.5 rounded-[6px] border border-[#E2DEF0] bg-white hover:border-[#6842FA] text-xs font-semibold text-[#6842FA] cursor-pointer"
              >
                {r.term}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6E3EE]">
          <button
            type="button"
            onClick={() => onToggleBookmark(entry)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-xs font-semibold cursor-pointer min-h-[38px] ${
              isBookmarked
                ? 'bg-[#C1FA48] border-[#9AD12B] text-[#141329]'
                : 'bg-white border-[#E2DEF0] text-[#141329] hover:border-[#6842FA]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBookmarked ? 'Saved to Bookmarks' : 'Save Term'}</span>
          </button>

          <Link
            to={`/learn/glossary?term=${encodeURIComponent(entry.id)}`}
            onClick={onClose}
            className="text-xs font-bold text-[#6842FA] hover:underline"
          >
            Open in Full Glossary →
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export const LessonCompletionPanel: React.FC<{
  completed: boolean;
  onToggleComplete: () => void;
  lessonTitle: string;
}> = ({ completed, onToggleComplete, lessonTitle }) => (
  <div className="rounded-[14px] border border-[#E2DEF0] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] text-[#6842FA]">
        Lesson Checkpoint
      </p>
      <p className="text-sm sm:text-[15px] font-bold text-[#141329] mt-0.5 truncate">
        {completed
          ? `Completed: ${lessonTitle}`
          : `Ready to mark "${lessonTitle}" complete?`}
      </p>
    </div>
    {completed ? (
      <SecondaryButton onClick={onToggleComplete} className="shrink-0">
        <Check className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
        <span>Completed (Undo)</span>
      </SecondaryButton>
    ) : (
      <PrimaryButton onClick={onToggleComplete} className="shrink-0">
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        <span>Mark Complete</span>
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
        className="flex-1 rounded-[12px] border border-[#E2DEF0] bg-white hover:border-[#6842FA] p-4 flex items-center gap-3 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 text-[#666380] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] font-mono text-[#666380]">Previous</p>
          <p className="text-sm font-bold text-[#141329] truncate">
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
        className="flex-1 rounded-[12px] border border-[#141329] bg-[#141329] hover:bg-[#6842FA] hover:border-[#6842FA] p-4 flex items-center justify-between gap-3 transition-colors text-right"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-mono font-semibold text-[#C1FA48]">
            Next lesson
          </p>
          <p className="text-sm font-bold text-white truncate">
            {nextTarget.title}
          </p>
        </div>
        <ArrowRight className="w-4 h-4 text-[#C1FA48] shrink-0" aria-hidden="true" />
      </Link>
    ) : null}
  </nav>
);

export const LessonReferencesList: React.FC<{
  references: CurriculumLesson['references'];
}> = ({ references }) => {
  if (!references || references.length === 0) return null;
  return (
    <details className="rounded-[12px] border border-[#E2DEF0] bg-white px-4 py-3 text-xs">
      <summary className="cursor-pointer font-mono font-bold text-[#5B5873] hover:text-[#141329]">
        Further reading &amp; trusted references ({references.length})
      </summary>
      <ul className="mt-2.5 space-y-1.5 border-t border-[#E6E3EE] pt-2.5">
        {references.map((ref) => (
          <li key={ref.url} className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#141329]">{ref.title}</span>
            <a
              href={ref.url}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[#6842FA] hover:underline"
            >
              {ref.source} ↗
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
};
