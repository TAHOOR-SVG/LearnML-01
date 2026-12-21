import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  GitCompare,
  Search,
  Trash2,
} from 'lucide-react';
import { EmptyHistorySvg } from '../assets/ExperimentIllustrations';
import { LearningReportModal } from '../components/LearningReportModal';
import {
  ConfirmationDialog,
  EmptyState,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/DesignSystem';
import { usePageTitle } from '../hooks/usePageTitle';
import {
  buildHistoryCsv,
  clearHistoryRecords,
  deleteHistoryRecord,
  formatExperimentTypeLabel,
  readHistoryRecords,
} from '../services/historyDb';
import type { ExperimentHistoryRecord, ExperimentType } from '../types';

const FILTER_OPTIONS: { id: 'all' | ExperimentType; label: string }[] = [
  { id: 'all', label: 'All Experiments' },
  { id: 'digit', label: 'Handwriting Digits' },
  { id: 'spam', label: 'SMS Spam Filter' },
  { id: 'movie', label: 'Movie Recommender' },
  { id: 'knn', label: 'KNN Playground' },
  { id: 'train', label: 'Train Fruit Model' },
];

export function HistoryPage() {
  usePageTitle(
    'Experiment History',
    'Review, filter, compare, and export your locally saved ML experiment runs.',
  );

  const [records, setRecords] = useState<ExperimentHistoryRecord[]>([]);
  const [filterType, setFilterType] = useState<'all' | ExperimentType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const refresh = () => {
    readHistoryRecords().then(setRecords);
  };

  useEffect(() => {
    refresh();
    window.addEventListener('learnml.history', refresh);
    return () => window.removeEventListener('learnml.history', refresh);
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (filterType !== 'all' && rec.type !== filterType) return false;
      if (
        q &&
        !rec.inputSummary.toLowerCase().includes(q) &&
        !rec.prediction.toLowerCase().includes(q) &&
        !formatExperimentTypeLabel(rec.type).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, filterType, searchQuery]);

  const feedbackCount = useMemo(
    () => records.filter((r) => Boolean(r.feedback)).length,
    [records],
  );

  const toggleCompareId = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedRecords = selectedIds
    .map((id) => records.find((r) => r.id === id))
    .filter((x): x is ExperimentHistoryRecord => Boolean(x));

  const handleExportCsv = () => {
    const csv = buildHistoryCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'learnbit-experiment-history.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDeleteOne = async (id: string) => {
    const remaining = await deleteHistoryRecord(id);
    setRecords(remaining);
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleClearAll = async () => {
    await clearHistoryRecords();
    setRecords([]);
    setSelectedIds([]);
    setConfirmClearAll(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Local IndexedDB & Browser Storage"
        titleBefore="Review your"
        titleAccent="progress."
        subtitle="Inspect saved predictions, compare two runs side by side, export CSV logs, or generate your personal PDF Learning Report."
        action={
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PrimaryButton size="md" onClick={() => setReportOpen(true)}>
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Learning Report (PDF)</span>
            </PrimaryButton>
            <SecondaryButton
              size="md"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Export CSV</span>
            </SecondaryButton>
          </div>
        }
      />

      {/* Quick Summary Strip */}
      <section
        aria-label="Experiment history summary"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] px-4 py-3">
          <p className="text-[11px] font-mono font-semibold text-[#086B57]">
            Saved Runs
          </p>
          <p className="text-xl font-extrabold text-[#14213D] tabular-nums">
            {records.length}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#E8C5AB] bg-[#FFF0E3] px-4 py-3">
          <p className="text-[11px] font-mono font-semibold text-[#B45309]">
            Runs with Feedback
          </p>
          <p className="text-xl font-extrabold text-[#14213D] tabular-nums">
            {feedbackCount}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#CEC2EF] bg-[#F0EBFF] px-4 py-3">
          <p className="text-[11px] font-mono font-semibold text-[#4C1D95]">
            Compare Selection
          </p>
          <p className="text-xl font-extrabold text-[#14213D] tabular-nums">
            {comparedRecords.length} / 2
          </p>
        </div>
      </section>

      {/* Filters & Search */}
      <ExperimentPanel className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#52615D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search experiment history"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by prediction, input, or lab..."
              className="w-full rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] pl-9 pr-3 py-2 text-sm text-[#14213D] placeholder:text-[#52615D]/70 focus:outline-none focus:border-[#086B57] focus:bg-white min-h-[42px]"
            />
          </div>

          {records.length > 0 ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#EABBC9] bg-[#FCEBF2]/55 hover:bg-[#FCEBF2] text-xs font-bold text-[#B91C1C] min-h-[40px] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear All History</span>
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={filterType === opt.id}
              onClick={() => setFilterType(opt.id)}
              className={`px-3 py-1.5 rounded-[10px] border text-xs font-semibold min-h-[36px] cursor-pointer transition-colors ${
                filterType === opt.id
                  ? 'border-[#086B57] bg-[#086B57] text-white'
                  : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </ExperimentPanel>

      {/* Side-by-Side Comparison of 2 Saved Records */}
      {comparedRecords.length > 0 ? (
        <ResultPanel tone="mint" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#14213D] flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>
                Compare Saved Runs ({comparedRecords.length}/2 selected)
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-semibold text-[#086B57] hover:underline cursor-pointer"
            >
              Clear selection
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {comparedRecords.map((rec, i) => (
              <div
                key={rec.id}
                className="rounded-[12px] border border-[#DCE4DF] bg-white p-3.5 space-y-2 text-xs"
              >
                <p className="font-mono font-bold text-[#086B57]">
                  Run {i === 0 ? 'A' : 'B'} ·{' '}
                  {formatExperimentTypeLabel(rec.type)}
                </p>
                <p className="text-sm font-bold text-[#14213D]">
                  {rec.prediction}
                </p>
                <p className="text-[#334155]">{rec.inputSummary}</p>
                {rec.score !== null ? (
                  <p className="font-mono text-[#14213D] tabular-nums">
                    Score: {(rec.score * 100).toFixed(1)}%
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </ResultPanel>
      ) : null}

      {/* History List */}
      {filtered.length === 0 ? (
        <EmptyState
          illustration={<EmptyHistorySvg />}
          title={
            records.length === 0
              ? 'No saved experiment runs yet'
              : 'No records match your current filter'
          }
          description='Try any experiment and click "Save to History" to build your local portfolio of ML observations.'
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <PrimaryLinkButton to="/experiments/digit-recognition" size="sm">
                Try Digit Recognition
              </PrimaryLinkButton>
              <PrimaryLinkButton
                to="/train"
                size="sm"
                className="!bg-white !border !border-[#DCE4DF] !shadow-none !text-[#14213D] hover:!border-[#086B57]"
              >
                Train Fruit Model
              </PrimaryLinkButton>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => {
            const isSelected = selectedIds.includes(rec.id);
            return (
              <article
                key={rec.id}
                className={`rounded-[16px] border bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-[#086B57] bg-[#E8F6F0]/45'
                    : 'border-[#DCE4DF]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {rec.imageDataUrl ? (
                    <div className="flex gap-1.5 shrink-0">
                      <img
                        src={rec.imageDataUrl}
                        alt="Saved drawing thumbnail"
                        className="w-12 h-12 object-contain rounded-[8px] border border-[#DCE4DF] bg-white"
                      />
                      {rec.processedImageDataUrl ? (
                        <img
                          src={rec.processedImageDataUrl}
                          alt="28x28 processed digit"
                          className="w-12 h-12 object-contain rounded-[8px] border border-[#DCE4DF] bg-white"
                        />
                      ) : null}
                    </div>
                  ) : null}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="font-bold text-[#086B57]">
                        {formatExperimentTypeLabel(rec.type)}
                      </span>
                      <span className="text-[#52615D]">·</span>
                      <span className="text-[#52615D]">
                        {new Date(rec.timestamp).toLocaleString()}
                      </span>
                      {rec.feedback ? (
                        <StatusBadge
                          tone={rec.feedback === 'correct' ? 'success' : 'error'}
                        >
                          Feedback: {rec.feedback}
                        </StatusBadge>
                      ) : null}
                    </div>
                    <h2 className="text-base font-bold text-[#14213D]">
                      {rec.prediction}
                      {rec.score !== null && Number.isFinite(rec.score) ? (
                        <span className="ml-2 text-xs font-mono text-[#086B57] tabular-nums">
                          ({(rec.score * 100).toFixed(1)}%)
                        </span>
                      ) : null}
                    </h2>
                    <p className="text-xs text-[#334155] break-words">
                      {rec.inputSummary}
                    </p>
                    {rec.comparisonSummary ? (
                      <p className="text-[11px] font-mono text-[#52615D]">
                        {rec.comparisonSummary}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleCompareId(rec.id)}
                    className={`px-3 py-1.5 rounded-[10px] border text-xs font-semibold min-h-[38px] cursor-pointer ${
                      isSelected
                        ? 'border-[#086B57] bg-[#086B57] text-white'
                        : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Compare'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteOne(rec.id)}
                    aria-label={`Delete run ${rec.prediction}`}
                    className="p-2 rounded-[10px] border border-[#DCE4DF] text-[#52615D] hover:text-[#B91C1C] hover:border-[#EABBC9] min-h-[38px] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        open={confirmClearAll}
        title="Delete all saved runs?"
        message={`This will permanently remove all ${records.length} locally saved experiment runs from IndexedDB in this browser.`}
        confirmLabel="Confirm Delete"
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClearAll(false)}
      />

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
