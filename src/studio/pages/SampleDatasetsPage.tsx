import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Download, Eye, Play, ShieldCheck } from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  Tabs,
} from '../../components/ui/DesignSystem';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { useStudio } from '../hooks/StudioContext';
import { SAMPLE_DATASETS_META, loadSampleDataset } from '../datasets/sampleDatasets';
import { exportRowsToSafeCsv, triggerDownloadText } from '../parsers/datasetParser';
import { DatasetThumbSvg } from '../components/StudioIllustrations';
import type { ProblemType, SampleDatasetMeta } from '../types/studio';

export const SampleDatasetsPage: React.FC = () => {
  usePageTitle(
    'Sample Datasets — ML Studio',
    'Browse 10 offline synthetic educational datasets for regression, classification, and clustering experiments inside Learnbit Studio.',
  );
  const navigate = useNavigate();
  const { startFromSample } = useStudio();
  const [filter, setFilter] = useState<'all' | ProblemType>('all');
  const [previewMeta, setPreviewMeta] = useState<SampleDatasetMeta | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      filter === 'all'
        ? SAMPLE_DATASETS_META
        : SAMPLE_DATASETS_META.filter((d) => d.problemType === filter),
    [filter],
  );

  const previewDataset = useMemo(
    () => (previewMeta ? loadSampleDataset(previewMeta.id) : null),
    [previewMeta],
  );

  const handleUse = async (id: string) => {
    setLoadingId(id);
    try {
      await startFromSample(id);
      navigate('/studio/workspace');
    } finally {
      setLoadingId(null);
    }
  };

  const handleDownload = (meta: SampleDatasetMeta) => {
    const ds = loadSampleDataset(meta.id);
    if (!ds) return;
    const csv = exportRowsToSafeCsv(
      ds.rows,
      ds.columns.map((c) => c.name),
    );
    triggerDownloadText(`${meta.id}.csv`, csv);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#52615D]">
        <Link to="/studio" className="inline-flex items-center gap-1 hover:text-[#086B57]">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          ML Studio
        </Link>
        <span>/</span>
        <span className="text-[#14213D]">Sample Datasets</span>
      </div>

      <PageHeader
        kicker="OFFLINE EDUCATIONAL LIBRARY"
        titleBefore="Sample"
        titleAccent="datasets."
        subtitle="10 deterministic, offline synthetic datasets ready to explore with zero uploads or API keys. Each dataset is clearly attributed and CC0-licensed for learning."
        action={
          <Tabs
            items={[
              { id: 'all', label: `All (${SAMPLE_DATASETS_META.length})` },
              { id: 'classification', label: 'Classification' },
              { id: 'regression', label: 'Regression' },
              { id: 'clustering', label: 'Clustering' },
            ]}
            activeId={filter}
            onChange={(id) => setFilter(id as 'all' | ProblemType)}
          />
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((meta) => (
          <ExperimentPanel key={meta.id} className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge
                      tone={
                        meta.problemType === 'classification'
                          ? 'mint'
                          : meta.problemType === 'regression'
                            ? 'neutral'
                            : 'warning'
                      }
                    >
                      {meta.problemType.toUpperCase()}
                    </StatusBadge>
                    <span className="text-[11px] font-mono font-semibold text-[#52615D]">
                      {meta.difficulty}
                    </span>
                    {meta.isSynthetic ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[#086B57]">
                        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        Synthetic Educational
                      </span>
                    ) : null}
                  </div>
                  <h2 className="text-lg font-extrabold text-[#14213D]">{meta.name}</h2>
                </div>
                <DatasetThumbSvg problemType={meta.problemType} />
              </div>

              <p className="text-sm text-[#334155] leading-relaxed">{meta.shortDescription}</p>

              <div className="grid grid-cols-3 gap-2 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 text-center">
                <div>
                  <p className="text-[10px] font-mono uppercase text-[#52615D]">Rows</p>
                  <p className="text-sm font-extrabold text-[#14213D] tabular-nums">{meta.rowCount}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase text-[#52615D]">Features</p>
                  <p className="text-sm font-extrabold text-[#14213D] tabular-nums">{meta.featureCount}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase text-[#52615D]">Target</p>
                  <p className="text-xs font-mono font-bold text-[#086B57] truncate">
                    {meta.suggestedTarget ?? 'None'}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-[#52615D]">
                <span className="font-semibold text-[#334155]">Licence:</span> {meta.licence}
              </p>
            </div>

            <div className="pt-3 border-t border-[#DCE4DF] flex flex-wrap items-center gap-2">
              <PrimaryButton
                size="sm"
                disabled={loadingId === meta.id}
                onClick={() => void handleUse(meta.id)}
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{loadingId === meta.id ? 'Loading…' : 'Use Dataset'}</span>
              </PrimaryButton>
              <SecondaryButton size="sm" onClick={() => setPreviewMeta(meta)}>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview</span>
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={() => handleDownload(meta)}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </SecondaryButton>
            </div>
          </ExperimentPanel>
        ))}
      </div>

      <AccessibleDialog
        open={Boolean(previewMeta)}
        onClose={() => setPreviewMeta(null)}
        title={previewMeta?.name ?? 'Dataset Preview'}
        maxWidthClass="sm:max-w-3xl"
      >
        {previewMeta && previewDataset ? (
          <div className="space-y-4">
            <p className="text-sm text-[#334155] leading-relaxed">{previewMeta.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F9FAF7] border border-[#DCE4DF] rounded-[12px] p-3">
              <div>
                <p className="font-mono font-bold text-[#52615D] uppercase text-[10px]">Source</p>
                <p className="text-[#14213D] font-medium mt-0.5">{previewMeta.source}</p>
              </div>
              <div>
                <p className="font-mono font-bold text-[#52615D] uppercase text-[10px]">Recommended Algorithms</p>
                <p className="text-[#14213D] font-mono mt-0.5">
                  {previewMeta.recommendedAlgorithms.join(', ')}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-mono font-bold uppercase text-[#52615D]">
                First 8 Rows ({previewDataset.rows.length} total)
              </p>
              <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
                      {previewDataset.columns.map((c) => (
                        <th
                          key={c.name}
                          className="px-2.5 py-2 font-mono text-[11px] font-semibold text-[#52615D] whitespace-nowrap"
                        >
                          {c.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4DF]">
                    {previewDataset.rows.slice(0, 8).map((row, idx) => (
                      <tr key={idx}>
                        {previewDataset.columns.map((c) => (
                          <td
                            key={c.name}
                            className="px-2.5 py-1.5 text-[#14213D] font-mono tabular-nums whitespace-nowrap"
                          >
                            {row[c.name] === null || row[c.name] === undefined || row[c.name] === ''
                              ? '—'
                              : String(row[c.name])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <SecondaryButton size="sm" onClick={() => handleDownload(previewMeta)}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Safe CSV</span>
              </SecondaryButton>
              <PrimaryButton
                size="sm"
                onClick={() => {
                  const id = previewMeta.id;
                  setPreviewMeta(null);
                  void handleUse(id);
                }}
              >
                <span>Open in Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </PrimaryButton>
            </div>
          </div>
        ) : null}
      </AccessibleDialog>
    </div>
  );
};
