import React, { useRef, useState } from 'react';
import { Copy, Download, FileCode2, Trash2, Upload, X } from 'lucide-react';
import type { SavedScript } from '../types/coding';

interface SavedScriptsDrawerProps {
  open: boolean;
  onClose: () => void;
  scripts: SavedScript[];
  currentCode: string;
  onLoadScript: (script: SavedScript) => void;
  onSaveCurrent: (title: string) => Promise<void>;
  onDeleteScript: (id: string) => Promise<void>;
  onDuplicateScript: (script: SavedScript) => Promise<void>;
  onImportCode: (title: string, code: string) => void;
}

export const SavedScriptsDrawer: React.FC<SavedScriptsDrawerProps> = ({
  open,
  onClose,
  scripts,
  currentCode,
  onLoadScript,
  onSaveCurrent,
  onDeleteScript,
  onDuplicateScript,
  onImportCode,
}) => {
  const [title, setTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim() || `Script ${scripts.length + 1}`;
    await onSaveCurrent(clean);
    setTitle('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 500_000) {
      setError('File is too large (max 500 KB for Python script import).');
      return;
    }
    setError('');
    const text = await file.text();
    const cleanName = file.name.replace(/\.py$/i, '') || 'Imported script';
    onImportCode(cleanName, text);
    onClose();
  };

  const downloadPy = (script: SavedScript) => {
    const blob = new Blob([script.code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${script.title.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'script'}.py`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14213D]/40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Python scripts"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-[#DCE4DF] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#DCE4DF]">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-[#086B57]" />
            <h2 className="text-sm font-semibold text-[#14213D]">Saved Scripts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved scripts"
            className="h-9 w-9 inline-flex items-center justify-center rounded-[10px] border border-[#DCE4DF] hover:bg-[#F9FAF7]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-[#E5ECE8] space-y-3 bg-[#F9FAF7]">
          <form onSubmit={handleSave} className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name this script…"
              className="flex-1 min-w-0 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-sm text-[#14213D] focus:outline-none focus:border-[#086B57]"
            />
            <button
              type="submit"
              disabled={!currentCode.trim()}
              className="px-3.5 h-10 rounded-[10px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444] disabled:opacity-40"
            >
              Save
            </button>
          </form>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#52615D]">
              Stored locally on this device only.
            </span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#086B57] hover:underline"
            >
              <Upload className="w-3.5 h-3.5" /> Import .py
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".py,text/x-python,text/plain"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {scripts.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#52615D]">
              No saved scripts yet. Save your code above to revisit it anytime.
            </div>
          ) : (
            scripts.map((script) => (
              <div
                key={script.id}
                className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadScript(script);
                      onClose();
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-sm font-semibold text-[#14213D] truncate">
                      {script.title}
                    </div>
                    <div className="text-[11px] font-mono text-[#52615D] mt-0.5">
                      {new Date(script.updatedAt).toLocaleDateString()} ·{' '}
                      {script.code.split('\n').length} lines
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateScript(script)}
                      aria-label={`Duplicate ${script.title}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] text-[#52615D] hover:border-[#086B57] hover:text-[#086B57]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPy(script)}
                      aria-label={`Download ${script.title}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] text-[#52615D] hover:border-[#086B57] hover:text-[#086B57]"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(script.id)}
                      aria-label={`Delete ${script.title}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] text-[#52615D] hover:border-[#DC2626] hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {confirmDeleteId === script.id && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#FEE2E2] text-xs">
                    <span className="text-[#991B1B]">Delete this script?</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded border border-[#DCE4DF]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteScript(script.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded bg-[#DC2626] text-white font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
