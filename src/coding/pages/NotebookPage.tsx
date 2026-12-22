import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { pyodideClient } from '../runtime/pyodideClient';
import { exportNotebookToIpynb, parseIpynbSafely } from '../notebooks/ipynb';
import {
  deleteSavedNotebook,
  listSavedNotebooks,
  saveNotebook,
  saveUnfinishedActivity,
} from '../storage/codingStorage';
import type {
  NotebookCell,
  RuntimeStatusEvent,
  SavedNotebook,
} from '../types/coding';
import { PythonEditor } from '../components/PythonEditor';
import { OutputPanel } from '../components/OutputPanel';

function createCell(type: 'code' | 'markdown', source = ''): NotebookCell {
  return {
    id: `cell-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    source,
    executionCount: null,
    lastRunSource: null,
    output: null,
    collapsed: false,
  };
}

const DEFAULT_CELLS: NotebookCell[] = [
  createCell(
    'markdown',
    '# Learnbit Notebook\nWrite notes in Markdown and run Python cells step by step. Earlier variables stay available in later cells until you restart the runtime.',
  ),
  createCell(
    'code',
    'scores = [72, 85, 90, 78, 94]\nprint("Students:", len(scores))',
  ),
  createCell(
    'code',
    'average = sum(scores) / len(scores)\nprint("Average score:", round(average, 2))',
  ),
];

/**
 * Safe minimal Markdown renderer — never injects raw HTML.
 */
const SafeMarkdownBlock: React.FC<{ source: string }> = ({ source }) => {
  const lines = source.split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-sm text-[#334155] leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={i} className="text-base font-semibold text-[#14213D]">
              {trimmed.slice(4)}
            </h3>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={i} className="text-lg font-semibold text-[#14213D]">
              {trimmed.slice(3)}
            </h2>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h1 key={i} className="text-xl font-semibold text-[#14213D]">
              {trimmed.slice(2)}
            </h1>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex gap-2 pl-2">
              <span className="text-[#086B57]">•</span>
              <span>{trimmed.slice(2)}</span>
            </div>
          );
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
};

export const NotebookPage: React.FC = () => {
  usePageTitle(
    'Notebook Mode — Learnbit',
    'Interactive Python and Markdown notebook running locally in your browser with valid .ipynb export and safe non-executing import.',
  );

  const [notebookId, setNotebookId] = useState<string>('nb-default');
  const [title, setTitle] = useState<string>('My Learnbit Notebook');
  const [cells, setCells] = useState<NotebookCell[]>(DEFAULT_CELLS);
  const [editingMdId, setEditingMdId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [execSeq, setExecSeq] = useState(0);
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusEvent>({
    status: pyodideClient.getStatus(),
    message: 'Python loads only when you run a cell.',
  });
  const [savedNotebooks, setSavedNotebooks] = useState<SavedNotebook[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stopAllRef = useRef(false);

  useEffect(() => pyodideClient.onStatus(setRuntimeStatus), []);

  useEffect(() => {
    void listSavedNotebooks().then((list) => {
      setSavedNotebooks(list);
      if (list.length > 0 && notebookId === 'nb-default') {
        const latest = list[0];
        setNotebookId(latest.id);
        setTitle(latest.title);
        setCells(latest.cells);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2400);
  };

  const handleSave = useCallback(async () => {
    const now = new Date().toISOString();
    const id = notebookId === 'nb-default' ? `nb-${Date.now()}` : notebookId;
    const record: SavedNotebook = {
      id,
      title: title.trim() || 'Untitled Notebook',
      cells,
      createdAt: now,
      updatedAt: now,
    };
    await saveNotebook(record);
    setNotebookId(id);
    setSavedNotebooks(await listSavedNotebooks());
    await saveUnfinishedActivity({
      kind: 'notebook',
      id,
      title: record.title,
      route: '/build/notebook',
      subtitle: `${cells.length} cells`,
      updatedAt: now,
    });
    flashNotice('Notebook saved locally');
  }, [cells, notebookId, title]);

  const runCell = async (cell: NotebookCell, counter: number): Promise<boolean> => {
    if (cell.type !== 'code') return true;
    setRunningCellId(cell.id);
    try {
      const res = await pyodideClient.runCode(cell.source);
      setCells((prev) =>
        prev.map((c) =>
          c.id === cell.id
            ? {
                ...c,
                executionCount: counter,
                lastRunSource: cell.source,
                output: res,
              }
            : c,
        ),
      );
      return res.ok;
    } finally {
      setRunningCellId(null);
    }
  };

  const handleRunSingle = async (cellId: string) => {
    const target = cells.find((c) => c.id === cellId);
    if (!target || target.type !== 'code') return;
    const nextCount = execSeq + 1;
    setExecSeq(nextCount);
    await runCell(target, nextCount);
  };

  const handleRunAll = async () => {
    stopAllRef.current = false;
    let count = execSeq;
    for (const cell of cells) {
      if (stopAllRef.current) break;
      if (cell.type !== 'code') continue;
      count += 1;
      setExecSeq(count);
      const ok = await runCell(cell, count);
      if (!ok) break;
    }
  };

  const handleStop = () => {
    stopAllRef.current = true;
    pyodideClient.stopAndReset('stopped');
    setRunningCellId(null);
  };

  const handleRestart = async () => {
    stopAllRef.current = true;
    await pyodideClient.restart();
    setExecSeq(0);
    setCells((prev) =>
      prev.map((c) => ({
        ...c,
        executionCount: null,
        lastRunSource: null,
        output: null,
      })),
    );
    flashNotice('Runtime restarted — variables cleared');
  };

  const moveCell = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= cells.length) return;
    setCells((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(next, 0, item);
      return copy;
    });
  };

  const handleExport = () => {
    const json = exportNotebookToIpynb(cells, title);
    const blob = new Blob([json], { type: 'application/x-ipynb+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'notebook'}.ipynb`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setWarnings([]);
    try {
      const text = await file.text();
      const parsed = parseIpynbSafely(text);
      setNotebookId(`nb-${Date.now()}`);
      setTitle(file.name.replace(/\.ipynb$/i, '') || 'Imported Notebook');
      setCells(parsed.cells);
      setExecSeq(0);
      setWarnings(parsed.warnings);
      flashNotice('Notebook imported — click Run Cell explicitly to run code');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not import notebook.');
    }
  };

  // Determine first modified cell index to warn downstream cells of stale output
  const firstStaleIdx = cells.findIndex(
    (c) =>
      c.type === 'code' &&
      c.lastRunSource !== null &&
      c.lastRunSource !== c.source,
  );

  return (
    <div className="space-y-5 pb-16">
      <div>
        <Link
          to="/build/python"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#086B57] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Python Playground
        </Link>
      </div>

      {/* Header + primary actions */}
      <header className="rounded-[18px] sm:rounded-[20px] border border-[#DCE4DF] bg-white p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="text-[10.5px] sm:text-[11px] font-mono uppercase tracking-[0.14em] text-[#086B57]">
              Notebook Mode
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Notebook title"
              className="w-full max-w-md text-xl sm:text-3xl font-semibold text-[#14213D] bg-transparent border-b border-transparent focus:border-[#086B57] focus:outline-none pb-0.5"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
            {runningCellId ? (
              <button
                type="button"
                onClick={handleStop}
                className="shrink-0 inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#DC2626] text-white text-xs font-semibold"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleRunAll()}
                className="shrink-0 inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444]"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Run All
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRestart()}
              className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Download className="w-3.5 h-3.5" /> .ipynb
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Upload className="w-3.5 h-3.5" /> Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ipynb,application/json"
              className="hidden"
              onChange={handleImport}
            />
          </div>
        </div>

        {notice && (
          <div className="text-xs font-mono text-[#086B57] bg-[#E8F6F0] border border-[#BCD2C7] rounded-[10px] px-3 py-2">
            {notice}
          </div>
        )}
        {importError && (
          <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[10px] px-3 py-2">
            {importError}
          </div>
        )}
        {warnings.length > 0 && (
          <ul className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-[10px] px-4 py-2 list-disc space-y-0.5">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </header>

      {/* Cells */}
      <div className="space-y-4">
        {cells.map((cell, idx) => {
          const isRunningThis = runningCellId === cell.id;
          const isStale =
            cell.type === 'code' &&
            cell.output !== null &&
            (cell.lastRunSource !== cell.source ||
              (firstStaleIdx >= 0 && idx > firstStaleIdx));

          return (
            <article
              key={cell.id}
              className="rounded-[16px] border border-[#DCE4DF] bg-white overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#F9FAF7] border-b border-[#E5ECE8]">
                <div className="flex items-center gap-2 text-xs font-mono text-[#52615D]">
                  <span>
                    {cell.type === 'code'
                      ? `[${cell.executionCount ?? ' '}]`
                      : 'Markdown'}
                  </span>
                  {isStale && (
                    <span className="text-[#B45309] font-sans font-semibold">
                      Outdated output
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {cell.type === 'code' && (
                    <button
                      type="button"
                      disabled={Boolean(runningCellId)}
                      onClick={() => void handleRunSingle(cell.id)}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-[8px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444] disabled:opacity-50"
                    >
                      <Play className="w-3 h-3 fill-current" /> Run
                    </button>
                  )}
                  {cell.type === 'markdown' && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingMdId((cur) => (cur === cell.id ? null : cell.id))
                      }
                      className="px-2.5 h-8 rounded-[8px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D]"
                    >
                      {editingMdId === cell.id ? 'Preview' : 'Edit'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => moveCell(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move cell up"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] bg-white disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCell(idx, 1)}
                    disabled={idx === cells.length - 1}
                    aria-label="Move cell down"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] bg-white disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dup = createCell(cell.type, cell.source);
                      setCells((prev) => {
                        const copy = [...prev];
                        copy.splice(idx + 1, 0, dup);
                        return copy;
                      });
                    }}
                    aria-label="Duplicate cell"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] bg-white"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(cell.id)}
                    disabled={cells.length <= 1}
                    aria-label="Delete cell"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E5ECE8] bg-white hover:text-[#DC2626] disabled:opacity-35"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {confirmDeleteId === cell.id && (
                <div className="flex items-center justify-between px-4 py-2 bg-[#FEF2F2] border-b border-[#FECACA] text-xs">
                  <span className="text-[#991B1B]">Delete this cell?</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1 rounded border border-[#DCE4DF] bg-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCells((prev) => prev.filter((c) => c.id !== cell.id));
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1 rounded bg-[#DC2626] text-white font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              <div className="p-3 space-y-3">
                {cell.type === 'code' ? (
                  <>
                    <PythonEditor
                      value={cell.source}
                      onChange={(next) =>
                        setCells((prev) =>
                          prev.map((c) =>
                            c.id === cell.id ? { ...c, source: next } : c,
                          ),
                        )
                      }
                      onRunCell={() => void handleRunSingle(cell.id)}
                      onRun={() => void handleRunSingle(cell.id)}
                      onSave={() => void handleSave()}
                      errorLine={cell.output?.error?.line ?? null}
                      minHeight={96}
                    />
                    {(isRunningThis || cell.output) && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setCells((prev) =>
                              prev.map((c) =>
                                c.id === cell.id
                                  ? { ...c, collapsed: !c.collapsed }
                                  : c,
                              ),
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#52615D] mb-1.5"
                        >
                          {cell.collapsed ? (
                            <ChevronRight className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          {cell.collapsed ? 'Show output' : 'Hide output'}
                        </button>
                        {!cell.collapsed && (
                          <OutputPanel
                            result={cell.output}
                            runtimeStatus={runtimeStatus}
                            isRunning={isRunningThis}
                            compact
                          />
                        )}
                      </div>
                    )}
                  </>
                ) : editingMdId === cell.id ? (
                  <textarea
                    value={cell.source}
                    onChange={(e) =>
                      setCells((prev) =>
                        prev.map((c) =>
                          c.id === cell.id ? { ...c, source: e.target.value } : c,
                        ),
                      )
                    }
                    rows={4}
                    className="w-full p-3 rounded-[10px] border border-[#DCE4DF] text-sm text-[#14213D] font-mono focus:outline-none focus:border-[#086B57]"
                  />
                ) : (
                  <div
                    className="cursor-text p-1"
                    onClick={() => setEditingMdId(cell.id)}
                  >
                    <SafeMarkdownBlock source={cell.source} />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Add Cell Bar */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            setCells((prev) => [...prev, createCell('code', '# New code cell\n')])
          }
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
        >
          <Plus className="w-3.5 h-3.5 text-[#086B57]" /> Add Code Cell
        </button>
        <button
          type="button"
          onClick={() => {
            const md = createCell('markdown', '## New note\nWrite your explanation here.');
            setCells((prev) => [...prev, md]);
            setEditingMdId(md.id);
          }}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
        >
          <Plus className="w-3.5 h-3.5 text-[#086B57]" /> Add Markdown Cell
        </button>
      </div>

      {/* Saved Notebooks List */}
      {savedNotebooks.length > 0 && (
        <section className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-2.5">
          <h2 className="text-sm font-semibold text-[#14213D]">
            Saved Notebooks ({savedNotebooks.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {savedNotebooks.map((nb) => (
              <div
                key={nb.id}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E5ECE8] bg-[#F9FAF7] px-3 py-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setNotebookId(nb.id);
                    setTitle(nb.title);
                    setCells(nb.cells);
                    setExecSeq(0);
                  }}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="font-semibold text-[#14213D] truncate">{nb.title}</div>
                  <div className="text-[10px] font-mono text-[#52615D]">
                    {nb.cells.length} cells
                  </div>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSavedNotebook(nb.id);
                    setSavedNotebooks(await listSavedNotebooks());
                  }}
                  aria-label={`Delete ${nb.title}`}
                  className="text-[#52615D] hover:text-[#DC2626]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
