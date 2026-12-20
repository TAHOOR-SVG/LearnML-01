import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Code2, Copy, Download, ExternalLink, Info, X } from 'lucide-react';
import type { StudioProject } from '../../studio/types/studio';
import { generateStudioPythonCode } from '../generators/studioCodeGenerator';

interface StudioPythonCodeModalProps {
  open: boolean;
  onClose: () => void;
  project: StudioProject;
}

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const StudioPythonCodeModal: React.FC<StudioPythonCodeModalProps> = ({
  open,
  onClose,
  project,
}) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const artifact = useMemo(
    () => generateStudioPythonCode(project),
    [project],
  );

  if (!open) return null;

  const baseName =
    project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') ||
    'learnml_experiment';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.pythonCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in some contexts
    }
  };

  const handleOpenInPlayground = () => {
    onClose();
    navigate('/build/python', {
      state: {
        preloadCode: artifact.pythonCode,
        preloadTitle: `${project.name} (Python)`,
        fromRoute: '/studio/workspace',
        fromLabel: 'Return to ML Studio',
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Equivalent Python code"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white rounded-[20px] border border-[#DCE4DF] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#DCE4DF]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center shrink-0">
              <Code2 className="w-4 h-4 text-[#086B57]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#14213D] truncate">
                See the Python Code
              </h2>
              <p className="text-xs text-[#52615D] truncate">
                scikit-learn equivalent for {artifact.modelSummary}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Python code modal"
            className="h-9 w-9 inline-flex items-center justify-center rounded-[10px] border border-[#DCE4DF] hover:bg-[#F9FAF7]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3 text-xs text-[#334155] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#14213D]">
              <Info className="w-3.5 h-3.5 text-[#086B57]" />
              Good to know
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[#52615D]">
              {artifact.differences.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>

          <pre className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 text-xs font-mono text-[#14213D] overflow-x-auto leading-relaxed max-h-[380px]">
            {artifact.pythonCode}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[#DCE4DF] bg-[#F9FAF7]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#086B57]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadText(artifact.pythonCode, `${baseName}.py`, 'text/x-python')
              }
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Download className="w-3.5 h-3.5" /> .py
            </button>
            <button
              type="button"
              onClick={() =>
                downloadText(
                  artifact.notebookJson,
                  `${baseName}.ipynb`,
                  'application/x-ipynb+json',
                )
              }
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Download className="w-3.5 h-3.5" /> .ipynb
            </button>
          </div>
          <button
            type="button"
            onClick={handleOpenInPlayground}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-[10px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444]"
          >
            Open in Playground <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
