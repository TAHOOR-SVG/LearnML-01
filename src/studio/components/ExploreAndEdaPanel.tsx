import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, EyeOff, Redo2, Search, Undo2 } from 'lucide-react';
import type { ColumnType, DataColumn, DataRow } from '../types/studio';
import {
  computeCorrelationMatrix,
  estimateDatasetMemoryBytes,
  findDuplicateRowIndices,
  generateEdaObservations,
  getEffectiveColumnType,
  isMissingCell,
  profileColumn,
  toNumberSafe,
} from '../preprocessing/profiler';
import { ExperimentPanel, SecondaryButton } from '../../components/ui/DesignSystem';

interface ExploreAndEdaPanelProps {
  rows: DataRow[];
  columns: DataColumn[];
  targetColumn: string | null;
  onEditRows: (nextRows: DataRow[]) => void;
  onOverrideType: (col: string, type: ColumnType | undefined) => void;
}

const COLUMN_TYPES: ColumnType[] = [
  'integer',
  'decimal',
  'categorical',
  'boolean',
  'date',
  'text',
  'identifier',
];

export const ExploreAndEdaPanel: React.FC<ExploreAndEdaPanelProps> = ({
  rows,
  columns,
  targetColumn,
  onEditRows,
  onOverrideType,
}) => {
  const [subTab, setSubTab] = useState<'table' | 'eda'>('table');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [selectedCol, setSelectedCol] = useState<string | null>(columns[0]?.name ?? null);
  const [editingCell, setEditingCell] = useState<{ rowIdx: number; col: string; value: string } | null>(null);
  const [undoStack, setUndoStack] = useState<DataRow[][]>([]);
  const [redoStack, setRedoStack] = useState<DataRow[][]>([]);

  // EDA controls
  const numericCols = useMemo(
    () => columns.filter((c) => ['integer', 'decimal'].includes(getEffectiveColumnType(c))).map((c) => c.name),
    [columns],
  );
  const [chartType, setChartType] = useState<'histogram' | 'bar' | 'scatter' | 'line' | 'missing' | 'corr'>(
    numericCols.length > 0 ? 'histogram' : 'bar',
  );
  const [xCol, setXCol] = useState<string>(columns[0]?.name ?? '');
  const [yCol, setYCol] = useState<string>(numericCols[1] ?? numericCols[0] ?? columns[0]?.name ?? '');

  const visibleCols = useMemo(() => columns.filter((c) => !hiddenCols.has(c.name)), [columns, hiddenCols]);
  const dupSet = useMemo(() => new Set(findDuplicateRowIndices(rows)), [rows]);
  const totalMissing = useMemo(() => columns.reduce((s, c) => s + c.missingCount, 0), [columns]);
  const memKb = useMemo(() => (estimateDatasetMemoryBytes(rows) / 1024).toFixed(1), [rows]);
  const observations = useMemo(
    () => generateEdaObservations(rows, columns, targetColumn),
    [rows, columns, targetColumn],
  );

  const filteredIndexed = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = rows.map((row, idx) => ({ row, idx }));
    if (q) {
      list = list.filter(({ row }) =>
        Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q)),
      );
    }
    if (sortCol) {
      list.sort((a, b) => {
        const va = a.row[sortCol];
        const vb = b.row[sortCol];
        const na = toNumberSafe(va);
        const nb = toNumberSafe(vb);
        let cmp = 0;
        if (na !== null && nb !== null) cmp = na - nb;
        else cmp = String(va ?? '').localeCompare(String(vb ?? ''));
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, search, sortCol, sortDir]);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filteredIndexed.length / pageSize));
  const pageRows = filteredIndexed.slice(page * pageSize, (page + 1) * pageSize);

  const activeColObj = columns.find((c) => c.name === selectedCol) ?? columns[0];
  const colProfile = useMemo(
    () => (activeColObj ? profileColumn(rows, activeColObj) : null),
    [rows, activeColObj],
  );

  const commitEdit = () => {
    if (!editingCell) return;
    setUndoStack((s) => [...s.slice(-9), rows]);
    setRedoStack([]);
    const next = rows.map((r, i) => {
      if (i !== editingCell.rowIdx) return r;
      const trimmed = editingCell.value.trim();
      const num = trimmed !== '' && /^-?\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : null;
      return { ...r, [editingCell.col]: trimmed === '' ? null : num !== null ? num : trimmed };
    });
    onEditRows(next);
    setEditingCell(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, rows]);
    onEditRows(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((u) => [...u, rows]);
    onEditRows(next);
  };

  const activeXCol = columns.find((c) => c.name === xCol) ?? columns[0];
  const xProfile = useMemo(() => (activeXCol ? profileColumn(rows, activeXCol) : null), [rows, activeXCol]);
  const scatterData = useMemo(() => {
    if (!xCol || !yCol) return [];
    return rows
      .slice(0, 350)
      .map((r, idx) => ({
        x: toNumberSafe(r[xCol]),
        y: toNumberSafe(r[yCol]),
        idx,
      }))
      .filter((d): d is { x: number; y: number; idx: number } => d.x !== null && d.y !== null);
  }, [rows, xCol, yCol]);

  const corrData = useMemo(
    () => computeCorrelationMatrix(rows, numericCols.slice(0, 8)),
    [rows, numericCols],
  );

  const missingData = useMemo(
    () =>
      columns.map((c) => ({
        name: c.name,
        missingPct: Number((c.missingRatio * 100).toFixed(1)),
      })),
    [columns],
  );

  const downloadChartSvg = () => {
    const svg = document.querySelector('#eda-chart-box svg');
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnml-eda-${chartType}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* KPI Summary Strip: 3-column compact grid on mobile, 6-column on desktop */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 text-xs font-mono">
        {[
          ['Rows', rows.length.toLocaleString()],
          ['Cols', columns.length],
          ['Missing', totalMissing],
          ['Dupes', dupSet.size],
          ['Numeric', numericCols.length],
          ['Memory', `${memKb} KB`],
        ].map(([lbl, val]) => (
          <div key={String(lbl)} className="rounded-[10px] sm:rounded-[12px] border border-[#DCE4DF] bg-white p-2 sm:p-3">
            <p className="text-[10px] uppercase tracking-wider text-[#52615D]">{lbl}</p>
            <p className="text-sm sm:text-base font-extrabold text-[#14213D] tabular-nums mt-0.5 truncate">{val}</p>
          </div>
        ))}
      </div>

      {/* Sub-mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[10px] border border-[#DCE4DF] bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('table')}
            className={`px-3 sm:px-3.5 py-1.5 rounded-[8px] font-bold cursor-pointer ${
              subTab === 'table' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
            }`}
          >
            <span className="sm:hidden">Table</span>
            <span className="hidden sm:inline">Interactive Table &amp; Profiles</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('eda')}
            className={`px-3 sm:px-3.5 py-1.5 rounded-[8px] font-bold cursor-pointer ${
              subTab === 'eda' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
            }`}
          >
            <span className="sm:hidden">Charts</span>
            <span className="hidden sm:inline">Exploratory Charts (EDA Lab)</span>
          </button>
        </div>

        {subTab === 'table' ? (
          <div className="flex items-center gap-1.5">
            <SecondaryButton size="sm" onClick={handleUndo} disabled={undoStack.length === 0} className="!px-2.5">
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Undo</span>
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={handleRedo} disabled={redoStack.length === 0} className="!px-2.5">
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Redo</span>
            </SecondaryButton>
          </div>
        ) : null}
      </div>

      {subTab === 'table' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <ExperimentPanel className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#52615D] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search rows…"
                  className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:border-[#086B57] focus:outline-none"
                />
              </div>
              {hiddenCols.size > 0 ? (
                <button
                  type="button"
                  onClick={() => setHiddenCols(new Set())}
                  className="px-2.5 py-1.5 rounded-[8px] border border-[#DCE4DF] text-xs font-semibold text-[#086B57] cursor-pointer"
                >
                  Show all ({hiddenCols.size} hidden)
                </button>
              ) : null}
            </div>

            <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF] max-h-[420px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F9FAF7] sticky top-0 z-10 text-[#14213D]">
                  <tr>
                    <th className="px-2.5 py-2 border-b border-[#DCE4DF] font-mono text-[10px] text-[#52615D]">#</th>
                    {visibleCols.map((c) => {
                      const isTarget = targetColumn === c.name;
                      const isSelected = selectedCol === c.name;
                      return (
                        <th
                          key={c.name}
                          className={`px-3 py-2 border-b border-[#DCE4DF] whitespace-nowrap ${
                            isTarget ? 'bg-[#E8F6F0]' : isSelected ? 'bg-[#EAF2FF]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCol(c.name);
                                if (sortCol === c.name) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                                else {
                                  setSortCol(c.name);
                                  setSortDir('asc');
                                }
                              }}
                              className="font-mono font-bold hover:text-[#086B57] cursor-pointer flex items-center gap-1"
                            >
                              <span>{c.name}</span>
                              {sortCol === c.name ? <span>{sortDir === 'asc' ? '↑' : '↓'}</span> : null}
                            </button>
                            <button
                              type="button"
                              title={`Hide ${c.name}`}
                              aria-label={`Hide ${c.name}`}
                              onClick={() => setHiddenCols((s) => new Set([...s, c.name]))}
                              className="text-[#94A3B8] hover:text-[#14213D] cursor-pointer"
                            >
                              <EyeOff className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="text-[10px] font-mono font-normal text-[#086B57]">
                            {getEffectiveColumnType(c)}
                            {isTarget ? ' · TARGET' : ''}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ row, idx }) => {
                    const isDup = dupSet.has(idx);
                    return (
                      <tr
                        key={idx}
                        className={`border-b border-[#EDF2EE] last:border-b-0 ${
                          isDup ? 'bg-[#FFF6D9]/60' : 'hover:bg-[#F9FAF7]'
                        }`}
                      >
                        <td className="px-2.5 py-1.5 font-mono text-[10px] text-[#52615D]">
                          {idx + 1}
                          {isDup ? ' *' : ''}
                        </td>
                        {visibleCols.map((c) => {
                          const val = row[c.name];
                          const isEditing = editingCell?.rowIdx === idx && editingCell.col === c.name;
                          return (
                            <td
                              key={c.name}
                              onDoubleClick={() =>
                                setEditingCell({
                                  rowIdx: idx,
                                  col: c.name,
                                  value: isMissingCell(val) ? '' : String(val),
                                })
                              }
                              className={`px-3 py-1.5 font-mono whitespace-nowrap ${
                                isMissingCell(val) ? 'bg-[#FFF0E3]/60 text-[#B45309] italic' : 'text-[#334155]'
                              }`}
                            >
                              {isEditing ? (
                                <input
                                  autoFocus
                                  value={editingCell.value}
                                  onChange={(e) => setEditingCell({ ...editingCell, value: e.target.value })}
                                  onBlur={commitEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-24 px-1 py-0.5 rounded border border-[#086B57] bg-white text-[#14213D]"
                                />
                              ) : isMissingCell(val) ? (
                                'missing'
                              ) : (
                                String(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52615D]">
              <span>Double-click any cell to edit · Yellow rows = exact duplicates</span>
              <div className="flex items-center gap-2 font-mono">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded-[7px] border border-[#DCE4DF] bg-white disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span>
                  {page + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded-[7px] border border-[#DCE4DF] bg-white disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </ExperimentPanel>

          {/* Column Inspector Sidebar */}
          <ExperimentPanel className="lg:col-span-4 space-y-3">
            {colProfile && activeColObj ? (
              <>
                <div className="space-y-1">
                  <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                    Column Profile
                  </p>
                  <select
                    value={activeColObj.name}
                    onChange={(e) => setSelectedCol(e.target.value)}
                    className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 text-sm font-extrabold text-[#14213D]"
                  >
                    {columns.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#52615D]">Data Type (override if misdetected)</span>
                  <select
                    value={getEffectiveColumnType(activeColObj)}
                    onChange={(e) => onOverrideType(activeColObj.name, e.target.value as ColumnType)}
                    className="w-full rounded-[8px] border border-[#DCE4DF] bg-white px-2.5 py-1.5 font-mono"
                  >
                    {COLUMN_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                {colProfile.numeric ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      {[
                        ['Min', colProfile.numeric.min.toFixed(2)],
                        ['Max', colProfile.numeric.max.toFixed(2)],
                        ['Mean', colProfile.numeric.mean.toFixed(2)],
                        ['Median', colProfile.numeric.median.toFixed(2)],
                        ['Std Dev', colProfile.numeric.std.toFixed(2)],
                        ['IQR', colProfile.numeric.iqr.toFixed(2)],
                        ['Q1 / Q3', `${colProfile.numeric.q1.toFixed(1)} / ${colProfile.numeric.q3.toFixed(1)}`],
                        ['Missing', `${colProfile.missingPct.toFixed(1)}%`],
                      ].map(([k, v]) => (
                        <div key={String(k)} className="rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5">
                          <span className="text-[10px] text-[#52615D] block">{k}</span>
                          <strong className="text-[#14213D]">{v}</strong>
                        </div>
                      ))}
                    </div>
                    <div className="h-32">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={colProfile.numeric.histogram}>
                          <XAxis dataKey="label" tick={{ fontSize: 9 }} />
                          <YAxis hide />
                          <Tooltip />
                          <Bar dataKey="count" fill="#086B57" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : colProfile.categorical ? (
                  <div className="space-y-2 text-xs">
                    <p className="font-mono text-[#52615D]">
                      {colProfile.uniqueCount} unique categories · {colProfile.missingPct.toFixed(1)}% missing
                    </p>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto">
                      {colProfile.categorical.frequencies.slice(0, 12).map((f) => (
                        <div key={f.value} className="space-y-0.5">
                          <div className="flex justify-between font-mono text-[11px]">
                            <span className="truncate max-w-[140px] text-[#14213D]">{f.value}</span>
                            <span className="text-[#52615D]">
                              {f.count} ({f.pct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EDF2EE] overflow-hidden">
                            <div
                              className="h-full bg-[#086B57]"
                              style={{ width: `${Math.max(4, f.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}
          </ExperimentPanel>
        </div>
      ) : (
        /* EDA Lab */
        <ExperimentPanel className="!p-3 sm:!p-5 space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-2 sm:gap-3 text-xs">
              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="font-bold text-[#14213D]">Chart Type</span>
                <select
                  value={chartType}
                  onChange={(e) => setChartType(e.target.value as typeof chartType)}
                  className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 sm:px-3 py-1.5 font-semibold"
                >
                  <option value="histogram">Histogram (Numeric)</option>
                  <option value="bar">Bar / Category Counts</option>
                  <option value="scatter">Scatter Plot (X vs Y)</option>
                  <option value="line">Line Trend</option>
                  <option value="missing">Missing Values (%)</option>
                  <option value="corr">Correlation Heatmap</option>
                </select>
              </label>

              {chartType !== 'missing' && chartType !== 'corr' ? (
                <label className="space-y-1">
                  <span className="font-bold text-[#14213D]">X-Axis</span>
                  <select
                    value={xCol}
                    onChange={(e) => setXCol(e.target.value)}
                    className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 sm:px-3 py-1.5"
                  >
                    {columns.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {(chartType === 'scatter' || chartType === 'line') ? (
                <label className="space-y-1">
                  <span className="font-bold text-[#14213D]">Y-Axis</span>
                  <select
                    value={yCol}
                    onChange={(e) => setYCol(e.target.value)}
                    className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 sm:px-3 py-1.5"
                  >
                    {numericCols.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>

            {chartType !== 'corr' ? (
              <div className="hidden sm:block">
                <SecondaryButton size="sm" onClick={downloadChartSvg}>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download SVG</span>
                </SecondaryButton>
              </div>
            ) : null}
          </div>

          <div id="eda-chart-box" className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 sm:p-4">
            {chartType === 'corr' ? (
              corrData.cols.length < 2 ? (
                <p className="text-xs text-[#52615D]">Need at least 2 numeric columns to compute correlations.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="text-[11px] font-mono border-collapse mx-auto">
                    <thead>
                      <tr>
                        <th className="p-2" />
                        {corrData.cols.map((c) => (
                          <th key={c} className="p-2 text-[#14213D] max-w-[90px] truncate">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {corrData.cols.map((rowName, i) => (
                        <tr key={rowName}>
                          <td className="p-2 font-bold text-[#14213D]">{rowName}</td>
                          {corrData.matrix[i].map((r, j) => {
                            const val = r ?? 0;
                            const bg =
                              val >= 0
                                ? `rgba(8, 107, 87, ${Math.min(0.85, Math.abs(val)) * 0.65})`
                                : `rgba(180, 83, 9, ${Math.min(0.85, Math.abs(val)) * 0.55})`;
                            return (
                              <td
                                key={j}
                                style={{ backgroundColor: bg }}
                                className={`p-2 text-center border border-white rounded ${
                                  Math.abs(val) > 0.6 ? 'text-white font-bold' : 'text-[#14213D]'
                                }`}
                              >
                                {r !== null ? r.toFixed(2) : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="h-[230px] sm:h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'histogram' && xProfile?.numeric ? (
                    <BarChart data={xProfile.numeric.histogram}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#086B57" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : chartType === 'bar' && xProfile?.categorical ? (
                    <BarChart data={xProfile.categorical.frequencies.slice(0, 12)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                      <XAxis dataKey="value" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0F766E" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : chartType === 'scatter' ? (
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                      <XAxis dataKey="x" name={xCol} type="number" tick={{ fontSize: 10 }} />
                      <YAxis dataKey="y" name={yCol} type="number" tick={{ fontSize: 10 }} />
                      <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                      <Scatter data={scatterData} fill="#086B57" />
                    </ScatterChart>
                  ) : chartType === 'line' ? (
                    <LineChart data={rows.slice(0, 160).map((r, i) => ({ i, y: toNumberSafe(r[yCol]) }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                      <XAxis dataKey="i" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="y" stroke="#086B57" dot={false} strokeWidth={2} />
                    </LineChart>
                  ) : (
                    <BarChart data={missingData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis unit="%" tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="missingPct" fill="#B45309" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Traceable real observations */}
          <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-4 space-y-2">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Traceable Data Observations (Computed Live)
            </p>
            <ul className="space-y-1.5 text-xs text-[#14213D]">
              {observations.map((o) => (
                <li key={o.id}>
                  <span className="font-semibold">{o.text}</span>{' '}
                  <span className="font-mono text-[11px] text-[#52615D]">({o.evidence})</span>
                </li>
              ))}
            </ul>
          </div>
        </ExperimentPanel>
      )}
    </div>
  );
};
