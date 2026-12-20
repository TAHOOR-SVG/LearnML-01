import React, { useMemo, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { CodingExercise } from '../types/coding';
import { explainPythonCode } from '../explanations/codeExplainer';

interface ExplainCodeDrawerProps {
  open: boolean;
  onClose: () => void;
  code: string;
  exercise?: CodingExercise | null;
}

export const ExplainCodeDrawer: React.FC<ExplainCodeDrawerProps> = ({
  open,
  onClose,
  code,
  exercise,
}) => {
  const [lang, setLang] = useState<'en' | 'hinglish'>('en');
  const explanation = useMemo(
    () => explainPythonCode(code, exercise),
    [code, exercise],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14213D]/40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Explain this example"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-[#DCE4DF] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#DCE4DF]">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#086B57] shrink-0" />
            <h2 className="text-sm font-semibold text-[#14213D] truncate">
              Explain This Example
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] overflow-hidden text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 ${lang === 'en' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hinglish')}
                className={`px-2 py-1 ${lang === 'hinglish' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'}`}
              >
                Hinglish
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close explanation panel"
              className="h-9 w-9 inline-flex items-center justify-center rounded-[10px] border border-[#DCE4DF] hover:bg-[#F9FAF7]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3 space-y-1.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#086B57]">
              {explanation.source === 'curated'
                ? 'Curated lesson guide'
                : 'Rule-based walkthrough (offline)'}
            </div>
            <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
              {lang === 'en' ? explanation.summaryEn : explanation.summaryHinglish}
            </p>
          </div>

          {explanation.variables.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-[#14213D] mb-2">
                Variables created
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {explanation.variables.map((v) => (
                  <span
                    key={v}
                    className="px-2 py-0.5 rounded-[6px] bg-[#E8F6F0] border border-[#BCD2C7] text-xs font-mono text-[#086B57]"
                  >
                    {v}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-[#14213D] mb-2">
              Line by line
            </h3>
            <div className="space-y-2">
              {explanation.lines.map((line) => (
                <div
                  key={line.lineNumber}
                  className="rounded-[10px] border border-[#E5ECE8] bg-white p-2.5"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-mono text-[#52615D]">
                      Line {line.lineNumber}
                    </span>
                    {line.concept && (
                      <span className="text-[10px] font-mono text-[#086B57]">
                        {line.concept}
                      </span>
                    )}
                  </div>
                  <code className="block text-[11px] font-mono text-[#14213D] bg-[#F9FAF7] rounded px-2 py-1 overflow-x-auto whitespace-pre">
                    {line.code}
                  </code>
                  <p className="text-xs text-[#334155] mt-1.5 leading-relaxed">
                    {lang === 'en' ? line.en : line.hinglish}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] p-3 space-y-1.5">
            <h3 className="text-xs font-semibold text-[#92400E]">
              Common mistakes to avoid
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[#78350F]">
              {explanation.commonMistakes.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
