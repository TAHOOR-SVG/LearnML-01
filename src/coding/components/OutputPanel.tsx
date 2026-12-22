import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Maximize2,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DataFramePreview,
  ExecutionResult,
  MatplotlibFigure,
  RuntimeStatusEvent,
} from '../types/coding';
import { explainPythonError } from '../explanations/errorExplainer';

export interface OutputPanelProps {
  result: ExecutionResult | null;
  runtimeStatus: RuntimeStatusEvent;
  isRunning: boolean;
  emptyHint?: string;
  compact?: boolean;
  onRetry?: () => void;
  onReturnToCode?: () => void;
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadBase64Png(base64: string, filename: string) {
  const a = document.createElement('a');
  a.href = `data:image/png;base64,${base64}`;
  a.download = filename;
  a.click();
}

const DataFrameTableCard: React.FC<{ df: DataFramePreview }> = ({ df }) => {
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(df.rows.length / pageSize));
  const slice = df.rows.slice(page * pageSize, (page + 1) * pageSize);

  const tableContent = (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs font-mono">
        <thead>
          <tr className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
            {df.columns.map((col) => (
              <th
                key={col}
                className="px-3 py-2 font-semibold text-[#14213D] whitespace-nowrap"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slice.map((row, rIdx) => (
            <tr
              key={rIdx}
              className="border-b border-[#EEF2EF] last:border-b-0 hover:bg-[#F9FAF7]"
            >
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className="px-3 py-1.5 text-[#334155] whitespace-nowrap"
                >
                  {cell === null ? (
                    <span className="text-[#94A3B8] italic">NaN</span>
                  ) : (
                    String(cell)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="rounded-[12px] border border-[#DCE4DF] bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F9FAF7] border-b border-[#DCE4DF]">
        <div className="min-w-0">
          <span className="text-xs font-semibold text-[#14213D]">{df.name}</span>
          <span className="ml-2 text-[11px] font-mono text-[#52615D]">
            {df.totalRows} rows × {df.totalCols} cols
            {df.truncated ? ' (preview first 50)' : ''}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {df.csv && (
            <button
              type="button"
              onClick={() => downloadBlob(df.csv, 'learnml_table.csv', 'text/csv')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-white text-[11px] font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Download className="w-3 h-3" /> CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Expand DataFrame table"
            className="inline-flex items-center justify-center h-7 w-7 rounded-[8px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57]"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {tableContent}

      {pageCount > 1 && (
        <div className="flex items-center justify-between px-3 py-1.5 border-t border-[#E5ECE8] bg-[#F9FAF7] text-[11px] text-[#52615D]">
          <span>
            Page {page + 1} of {pageCount}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-2 py-0.5 rounded border border-[#DCE4DF] bg-white disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pageCount - 1}
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              className="px-2 py-0.5 rounded border border-[#DCE4DF] bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {expanded && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl max-h-[85vh] bg-white rounded-[18px] border border-[#DCE4DF] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCE4DF]">
              <div className="font-semibold text-sm text-[#14213D]">
                {df.name} ({df.totalRows} × {df.totalCols})
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close table preview"
                className="h-9 w-9 inline-flex items-center justify-center rounded-[10px] border border-[#DCE4DF] hover:bg-[#F9FAF7]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-auto flex-1">{tableContent}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const FigureCard: React.FC<{ fig: MatplotlibFigure }> = ({ fig }) => {
  const [zoomed, setZoomed] = useState(false);

  return (
    <div className="rounded-[12px] border border-[#DCE4DF] bg-white overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#F9FAF7] border-b border-[#DCE4DF]">
        <span className="text-[11px] font-mono text-[#52615D]">
          Chart {fig.index + 1}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              downloadBase64Png(fig.base64, `learnml_chart_${fig.index + 1}.png`)
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-white text-[11px] font-semibold text-[#14213D] hover:border-[#086B57]"
          >
            <Download className="w-3 h-3" /> PNG
          </button>
          <button
            type="button"
            onClick={() => setZoomed(true)}
            aria-label="Expand chart"
            className="inline-flex items-center justify-center h-7 w-7 rounded-[8px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57]"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
      <div className="p-2 flex justify-center bg-white">
        <img
          src={`data:image/png;base64,${fig.base64}`}
          alt={`Matplotlib output chart ${fig.index + 1}`}
          className="max-w-full h-auto rounded-[8px]"
        />
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomed(false)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-[18px] p-4 shadow-2xl border border-[#DCE4DF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setZoomed(false)}
                aria-label="Close chart preview"
                className="h-9 w-9 inline-flex items-center justify-center rounded-[10px] border border-[#DCE4DF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={`data:image/png;base64,${fig.base64}`}
              alt={`Expanded Matplotlib chart ${fig.index + 1}`}
              className="w-full h-auto max-h-[75vh] object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export const OutputPanel: React.FC<OutputPanelProps> = ({
  result,
  runtimeStatus,
  isRunning,
  emptyHint = 'Click Run Code to see your real Python output here.',
  compact = false,
  onRetry,
  onReturnToCode,
}) => {
  const [lang, setLang] = useState<'en' | 'hinglish'>('en');
  const [showTraceback, setShowTraceback] = useState(false);

  const friendlyError = result?.error ? explainPythonError(result.error) : null;
  const hasAnyOutput =
    Boolean(result) &&
    Boolean(
      result!.stdout ||
        result!.stderr ||
        result!.lastValue !== null ||
        result!.dataframes.length > 0 ||
        result!.figures.length > 0 ||
        result!.error ||
        (result!.testResults && result!.testResults.length > 0),
    );

  return (
    <div
      className={`rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] flex flex-col overflow-hidden ${
        compact ? 'min-h-[84px]' : 'min-h-[280px] flex-1 h-full'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[#E5ECE8] bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-[#086B57] shrink-0" />
          <span className="text-xs font-semibold text-[#14213D]">Output</span>
          {isRunning && (
            <span className="text-[11px] font-mono text-[#086B57] truncate">
              {runtimeStatus.message}
            </span>
          )}
          {!isRunning && result && (
            <span className="text-[11px] font-mono text-[#52615D]">
              {result.durationMs} ms
            </span>
          )}
        </div>
        {onReturnToCode && (
          <button
            type="button"
            onClick={onReturnToCode}
            className="text-xs font-semibold text-[#086B57] hover:underline lg:hidden shrink-0"
          >
            Return to Code
          </button>
        )}
      </div>

      <div className="p-3.5 space-y-3 flex-1 overflow-auto">
        {isRunning && (
          <div className="flex items-start gap-3 p-3 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] text-sm text-[#086B57]">
            <span className="w-4 h-4 mt-0.5 border-2 border-[#086B57] border-t-transparent rounded-full animate-spin shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-xs text-[#14213D]">
                {runtimeStatus.status === 'stopped' || runtimeStatus.status === 'idle'
                  ? 'Starting isolated Python runtime…'
                  : runtimeStatus.message}
              </p>
              <p className="text-xs text-[#52615D] mt-0.5">
                {runtimeStatus.status === 'loading-packages'
                  ? 'Preparing only the scientific libraries your code imports.'
                  : runtimeStatus.status === 'running'
                    ? 'Executing inside an isolated browser sandbox.'
                    : 'First run downloads the browser Python engine once. Subsequent runs are instant.'}
              </p>
            </div>
          </div>
        )}

        {!isRunning && !result && runtimeStatus.status === 'error' && (
          <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Python could not start
            </div>
            <p className="text-xs text-[#7F1D1D]">{runtimeStatus.message}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-3 py-1.5 rounded-[8px] bg-white border border-[#FECACA] text-xs font-semibold text-[#B91C1C]"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {!isRunning && !result && runtimeStatus.status !== 'error' && (
          <div className="py-6 text-center space-y-1">
            <p className="text-sm text-[#52615D]">{emptyHint}</p>
            <p className="text-xs font-mono text-[#7A8882]">
              Runs locally in your browser via Pyodide
            </p>
          </div>
        )}

        {!isRunning && result && !hasAnyOutput && (
          <p className="text-xs font-mono text-[#52615D]">
            Code ran successfully with no printed output.
          </p>
        )}

        {result?.stdout && (
          <pre
            className="text-xs sm:text-[13px] font-mono text-[#14213D] bg-white border border-[#E5ECE8] rounded-[10px] p-3 whitespace-pre-wrap break-words overflow-x-auto leading-relaxed"
            data-testid="python-stdout"
          >
            {result.stdout}
          </pre>
        )}

        {result?.lastValue !== null && result?.lastValue !== undefined && (
          <div className="rounded-[10px] bg-white border border-[#DCE4DF] p-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#52615D] mb-1">
              Result
            </div>
            <pre className="text-xs font-mono text-[#086B57] whitespace-pre-wrap break-words">
              {result.lastValue}
            </pre>
          </div>
        )}

        {result?.dataframes.map((df, i) => (
          <DataFrameTableCard key={i} df={df} />
        ))}

        {result?.figures.map((fig) => (
          <FigureCard key={fig.index} fig={fig} />
        ))}

        {result?.stderr && (
          <pre className="text-xs font-mono text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-[10px] p-3 whitespace-pre-wrap break-words overflow-x-auto">
            {result.stderr}
          </pre>
        )}

        {friendlyError && (
          <div
            className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 space-y-2.5"
            data-testid="python-error-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#B91C1C] font-semibold text-sm min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="break-words">
                  {lang === 'en' ? friendlyError.titleEn : friendlyError.titleHinglish}
                </span>
              </div>
              <div className="inline-flex rounded-[8px] border border-[#FECACA] bg-white overflow-hidden text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-1 ${lang === 'en' ? 'bg-[#B91C1C] text-white' : 'text-[#7F1D1D]'}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hinglish')}
                  className={`px-2 py-1 ${lang === 'hinglish' ? 'bg-[#B91C1C] text-white' : 'text-[#7F1D1D]'}`}
                >
                  Hinglish
                </button>
              </div>
            </div>

            {friendlyError.line && (
              <div className="text-[11px] font-mono text-[#991B1B]">
                Line {friendlyError.line} · {friendlyError.errorType}
              </div>
            )}

            <p className="text-xs sm:text-[13px] text-[#7F1D1D] leading-relaxed">
              {lang === 'en' ? friendlyError.summaryEn : friendlyError.summaryHinglish}
            </p>
            <p className="text-xs text-[#14213D] bg-white border border-[#FEE2E2] rounded-[8px] px-2.5 py-2">
              <strong>How to fix:</strong>{' '}
              {lang === 'en' ? friendlyError.fixEn : friendlyError.fixHinglish}
            </p>

            {friendlyError.traceback && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowTraceback((s) => !s)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#991B1B] hover:underline"
                >
                  {showTraceback ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  {showTraceback ? 'Hide' : 'Show'} technical traceback
                </button>
                {showTraceback && (
                  <pre className="mt-2 text-[11px] font-mono text-[#7F1D1D] bg-white border border-[#FEE2E2] rounded-[8px] p-2.5 whitespace-pre-wrap overflow-x-auto max-h-48">
                    {friendlyError.traceback}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {result?.testResults && result.testResults.length > 0 && (
          <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-2">
            <div className="text-xs font-semibold text-[#14213D]">
              Challenge Checks (
              {result.testResults.filter((t) => t.passed).length}/
              {result.testResults.length} passed)
            </div>
            <ul className="space-y-1.5">
              {result.testResults.map((t, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs leading-snug"
                >
                  {t.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#086B57] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-[#14213D]">{t.name}</div>
                    {!t.passed && (
                      <div className="text-[#991B1B] mt-0.5">{t.message}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
