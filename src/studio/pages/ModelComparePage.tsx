import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  GitCompareArrows,
  Play,
  Square,
  Sparkles,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  EmptyState,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
  SelectField,
  StatusBadge,
} from '../../components/ui/DesignSystem';
import { useStudio } from '../hooks/StudioContext';
import { getAlgorithmsForProblem, getDefaultHyperparameters } from '../algorithms/registry';
import { trainModelArtifact } from '../algorithms/mlEngine';
import { evaluateSplit } from '../evaluation/metrics';
import { fitPipeline } from '../preprocessing/pipeline';
import { computeDatasetSplit } from '../training/splitting';
import { isHigherBetterMetric, runBoundedAutoML, type RunAutoMLInput } from '../automl/autoMl';
import { exportMetricsCsv } from '../reports/reportGenerator';
import type { AlgorithmId, AutoMLTrial, ExperimentRun } from '../types/studio';

export const ModelComparePage: React.FC = () => {
  usePageTitle(
    'Compare Models & AutoML — ML Studio',
    'Compare multiple Machine Learning algorithms on identical train/validation splits or run bounded local AutoML.',
  );
  const navigate = useNavigate();
  const { activeProject, cleanedRows, cleanedColumns, updateProject, startTraining, setStage } =
    useStudio();

  const problemType = activeProject?.trainingConfig.problemType ?? 'classification';
  const availableAlgos = useMemo(
    () => getAlgorithmsForProblem(problemType),
    [problemType],
  );

  const [selectedIds, setSelectedIds] = useState<AlgorithmId[]>(() =>
    availableAlgos.slice(0, Math.min(4, availableAlgos.length)).map((a) => a.id),
  );
  const [comparisonRuns, setComparisonRuns] = useState<ExperimentRun[]>([]);
  const [comparing, setComparing] = useState(false);

  const defaultMetric: RunAutoMLInput['metricName'] =
    problemType === 'regression'
      ? 'rmse'
      : problemType === 'clustering'
        ? 'silhouette'
        : 'accuracy';
  const [autoMode, setAutoMode] = useState<'quick' | 'standard'>('quick');
  const [metricName, setMetricName] = useState<RunAutoMLInput['metricName']>(defaultMetric);
  const [maxSeconds, setMaxSeconds] = useState<number>(12);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoTrials, setAutoTrials] = useState<AutoMLTrial[]>([]);
  const [bestTrial, setBestTrial] = useState<AutoMLTrial | null>(null);
  const [stoppedEarly, setStoppedEarly] = useState(false);
  const cancelRef = useRef(false);

  if (!activeProject || cleanedRows.length === 0) {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          kicker="MODEL COMPARISON & AUTOML"
          titleBefore="Compare"
          titleAccent="models."
          subtitle="Load a dataset in ML Studio first so you can benchmark compatible algorithms side by side on the exact same split."
        />
        <EmptyState
          title="No active project dataset"
          description="Choose one of the 10 sample datasets or upload your own file to run fair side-by-side comparisons."
          action={<PrimaryLinkButton to="/studio/datasets">Choose a Dataset</PrimaryLinkButton>}
        />
      </div>
    );
  }

  const metricOptions: { value: RunAutoMLInput['metricName']; label: string }[] =
    problemType === 'classification'
      ? [
          { value: 'accuracy', label: 'Accuracy (higher is better)' },
          { value: 'f1Macro', label: 'Macro F1 (higher is better)' },
          { value: 'rocAuc', label: 'ROC-AUC (higher is better)' },
        ]
      : problemType === 'regression'
        ? [
            { value: 'rmse', label: 'RMSE (lower is better)' },
            { value: 'mae', label: 'MAE (lower is better)' },
            { value: 'r2', label: 'R² Score (higher is better)' },
          ]
        : [{ value: 'silhouette', label: 'Silhouette Score (higher is better)' }];

  const effectiveMetric: RunAutoMLInput['metricName'] = metricOptions.some(
    (o) => o.value === metricName,
  )
    ? metricName
    : defaultMetric;

  const toggleAlgo = (id: AlgorithmId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleRunComparison = () => {
    if (selectedIds.length === 0) return;
    setComparing(true);
    window.setTimeout(() => {
      try {
        const split = computeDatasetSplit(
          cleanedRows,
          activeProject.pipeline.targetColumn,
          problemType,
          activeProject.split,
        );
        const trainRows = split.train.map((i) => cleanedRows[i]);
        const fittedPipe = fitPipeline(trainRows, cleanedColumns, activeProject.pipeline, problemType);
        const evalIdx = split.val.length > 0 ? split.val : split.train;
        const evalLabel = split.val.length > 0 ? 'validation' : 'train';

        const runs: ExperimentRun[] = selectedIds.map((algoId, idx) => {
          const spec = availableAlgos.find((a) => a.id === algoId)!;
          const hypers = getDefaultHyperparameters(algoId);
          const model = trainModelArtifact({
            problemType,
            algorithmId: algoId,
            hyperparameters: hypers,
            pipeline: fittedPipe,
            trainRows,
            valRowCount: split.val.length,
            testRowCount: split.test.length,
            datasetMeta: {
              datasetId: activeProject.datasetMeta.id,
              datasetName: activeProject.datasetMeta.name,
              datasetVersion: activeProject.datasetVersion,
            },
          });
          const res = evaluateSplit(model, cleanedRows, evalIdx, evalLabel);
          const valMetrics: Record<string, number | null> = {};
          if (res.classification) {
            valMetrics.accuracy = Number(res.classification.accuracy.toFixed(4));
            valMetrics.f1Macro = Number(res.classification.f1Macro.toFixed(4));
            valMetrics.rocAuc = res.classification.rocAuc ?? null;
          } else if (res.regression) {
            valMetrics.rmse = Number(res.regression.rmse.toFixed(4));
            valMetrics.mae = Number(res.regression.mae.toFixed(4));
            valMetrics.r2 = res.regression.r2;
          } else if (res.clustering) {
            valMetrics.silhouette = res.clustering.silhouetteScore;
            valMetrics.inertia = res.clustering.inertia;
          }
          return {
            id: `cmp-${Date.now()}-${idx}`,
            name: `${spec.label} (Compare)`,
            createdAt: new Date().toISOString(),
            algorithmId: algoId,
            algorithmLabel: spec.label,
            problemType,
            hyperparameters: hypers,
            trainingTimeMs: model.trainingTimeMs,
            validationMetrics: valMetrics,
            model,
          };
        });

        setComparisonRuns(runs);
        void updateProject((p) => ({
          ...p,
          experimentRuns: [...runs, ...p.experimentRuns].slice(0, 20),
        }));
      } finally {
        setComparing(false);
      }
    }, 20);
  };

  const handleRunAutoML = () => {
    cancelRef.current = false;
    setAutoRunning(true);
    setAutoTrials([]);
    setBestTrial(null);
    setStoppedEarly(false);

    window.setTimeout(() => {
      try {
        const split = computeDatasetSplit(
          cleanedRows,
          activeProject.pipeline.targetColumn,
          problemType,
          activeProject.split,
        );
        const result = runBoundedAutoML({
          problemType,
          metricName: effectiveMetric,
          mode: autoMode,
          maxSeconds,
          allRows: cleanedRows,
          columns: cleanedColumns,
          pipelineConfig: activeProject.pipeline,
          trainIndices: split.train,
          valIndices: split.val,
          datasetMeta: {
            datasetId: activeProject.datasetMeta.id,
            datasetName: activeProject.datasetMeta.name,
            datasetVersion: activeProject.datasetVersion,
          },
          shouldCancel: () => cancelRef.current,
        });
        setAutoTrials(result.trials);
        setBestTrial(result.bestTrial);
        setStoppedEarly(result.stoppedEarly);
      } finally {
        setAutoRunning(false);
      }
    }, 20);
  };

  const handleUseBestModel = async () => {
    if (!bestTrial) return;
    await updateProject((p) => ({
      ...p,
      trainingConfig: {
        ...p.trainingConfig,
        algorithmId: bestTrial.algorithmId,
        hyperparameters: bestTrial.hyperparameters,
      },
    }));
    setStage('train');
    await startTraining({
      algorithmId: bestTrial.algorithmId,
      hyperparameters: bestTrial.hyperparameters,
    });
    navigate('/studio/workspace');
  };

  const allDisplayRuns = comparisonRuns.length > 0 ? comparisonRuns : activeProject.experimentRuns;
  const primaryChartKey =
    problemType === 'regression'
      ? 'rmse'
      : problemType === 'clustering'
        ? 'silhouette'
        : 'accuracy';
  const chartData = allDisplayRuns
    .filter((r) => r.validationMetrics[primaryChartKey] !== null && r.validationMetrics[primaryChartKey] !== undefined)
    .map((r) => ({
      name: r.algorithmLabel.replace(/\s*\(.*\)/, ''),
      score: Number(r.validationMetrics[primaryChartKey]),
      ms: Number(r.trainingTimeMs.toFixed(1)),
    }));

  const metricKeys = Array.from(
    new Set(allDisplayRuns.flatMap((r) => Object.keys(r.validationMetrics))),
  );

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#52615D]">
        <Link to="/studio" className="inline-flex items-center gap-1 hover:text-[#086B57]">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          ML Studio
        </Link>
        <span>/</span>
        <span className="text-[#14213D]">Compare &amp; AutoML</span>
      </div>

      <PageHeader
        kicker={`FAIR BENCHMARK · ${problemType.toUpperCase()}`}
        titleBefore="Compare"
        titleAccent="models."
        subtitle={`Benchmark compatible algorithms on the exact same split (seed ${activeProject.split.seed}, train-only preprocessing) or run bounded local AutoML.`}
        action={
          <SecondaryButton
            size="sm"
            disabled={allDisplayRuns.length === 0}
            onClick={() => exportMetricsCsv(allDisplayRuns)}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </SecondaryButton>
        }
      />

      {/* Side-by-Side Comparison Selector */}
      <ExperimentPanel className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-[#14213D]">Side-by-Side Algorithm Benchmark</h2>
          </div>
          <PrimaryButton
            size="sm"
            disabled={comparing || selectedIds.length === 0}
            onClick={handleRunComparison}
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{comparing ? 'Running…' : `Compare ${selectedIds.length} Algorithm(s)`}</span>
          </PrimaryButton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {availableAlgos.map((algo) => {
            const checked = selectedIds.includes(algo.id);
            return (
              <label
                key={algo.id}
                className={`flex items-start gap-2.5 p-3 rounded-[12px] border cursor-pointer transition-colors ${
                  checked
                    ? 'border-[#086B57] bg-[#E8F6F0]/55'
                    : 'border-[#DCE4DF] bg-white hover:border-[#BCD2C7]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAlgo(algo.id)}
                  className="mt-0.5 accent-[#086B57]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#14213D]">{algo.label}</p>
                  <p className="text-[11px] text-[#52615D] line-clamp-1">{algo.shortDescription}</p>
                </div>
              </label>
            );
          })}
        </div>

        {allDisplayRuns.length > 0 ? (
          <div className="space-y-4 pt-2">
            <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
                    <th className="px-3 py-2.5 font-mono text-[11px] uppercase text-[#52615D]">Run / Algorithm</th>
                    {metricKeys.map((k) => (
                      <th key={k} className="px-3 py-2.5 font-mono text-[11px] uppercase text-[#52615D]">
                        {k}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 font-mono text-[11px] uppercase text-[#52615D]">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4DF]">
                  {allDisplayRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-[#F9FAF7]/60">
                      <td className="px-3 py-2.5 font-semibold text-[#14213D] whitespace-nowrap">
                        {run.algorithmLabel}
                      </td>
                      {metricKeys.map((k) => {
                        const val = run.validationMetrics[k];
                        return (
                          <td key={k} className="px-3 py-2.5 font-mono tabular-nums text-[#14213D]">
                            {val === null || val === undefined ? 'N/A' : val.toFixed(4)}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[#52615D] whitespace-nowrap">
                        {run.trainingTimeMs.toFixed(1)} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {chartData.length > 0 ? (
              <div className="h-[240px] w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE8" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#334155' }}
                      angle={-12}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#DCE4DF',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="score"
                      name={primaryChartKey.toUpperCase()}
                      fill="#086B57"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={72}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : null}
          </div>
        ) : null}
      </ExperimentPanel>

      {/* Lightweight AutoML Section */}
      <ExperimentPanel className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-extrabold text-[#14213D]">Find a Suitable Model (Bounded AutoML)</h2>
              <p className="text-xs text-[#52615D]">
                Evaluates a transparent list of browser-safe presets against your validation split within a strict time cap.
              </p>
            </div>
          </div>
          {autoRunning ? (
            <SecondaryButton
              size="sm"
              onClick={() => {
                cancelRef.current = true;
              }}
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop</span>
            </SecondaryButton>
          ) : (
            <PrimaryButton size="sm" onClick={handleRunAutoML}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Run Search</span>
            </PrimaryButton>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SelectField
            label="Search Budget"
            value={autoMode}
            onChange={(e) => setAutoMode(e.target.value as 'quick' | 'standard')}
            className="w-full"
          >
            <option value="quick">Quick (3–5 candidate presets)</option>
            <option value="standard">Standard (5–10 candidate presets)</option>
          </SelectField>

          <SelectField
            label="Optimise Metric"
            value={effectiveMetric}
            onChange={(e) => setMetricName(e.target.value as RunAutoMLInput['metricName'])}
            className="w-full"
          >
            {metricOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Time Limit"
            value={String(maxSeconds)}
            onChange={(e) => setMaxSeconds(Number(e.target.value))}
            className="w-full"
          >
            <option value="6">6 seconds</option>
            <option value="12">12 seconds</option>
            <option value="20">20 seconds</option>
          </SelectField>
        </div>

        {stoppedEarly ? (
          <StatusBadge tone="warning">Search stopped early (time cap or cancelled)</StatusBadge>
        ) : null}

        {bestTrial ? (
          <ResultPanel tone="mint" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#086B57]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                TOP CANDIDATE ON VALIDATION SPLIT
              </div>
              <p className="text-base font-extrabold text-[#14213D]">
                {bestTrial.algorithmLabel} — {bestTrial.metricName.toUpperCase()} = {bestTrial.validationScore}
              </p>
              <p className="text-xs text-[#334155] font-mono">
                Hyperparameters: {JSON.stringify(bestTrial.hyperparameters)}
              </p>
            </div>
            <PrimaryButton size="sm" onClick={() => void handleUseBestModel()}>
              <span>Use Best Model in Workspace</span>
            </PrimaryButton>
          </ResultPanel>
        ) : null}

        {autoTrials.length > 0 ? (
          <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
                  <th className="px-3 py-2 font-mono text-[11px] uppercase text-[#52615D]">Trial</th>
                  <th className="px-3 py-2 font-mono text-[11px] uppercase text-[#52615D]">Algorithm</th>
                  <th className="px-3 py-2 font-mono text-[11px] uppercase text-[#52615D]">
                    {autoTrials[0]?.metricName ?? effectiveMetric} ({isHigherBetterMetric(autoTrials[0]?.metricName as RunAutoMLInput['metricName'] ?? effectiveMetric) ? '↑' : '↓'})
                  </th>
                  <th className="px-3 py-2 font-mono text-[11px] uppercase text-[#52615D]">Time</th>
                  <th className="px-3 py-2 font-mono text-[11px] uppercase text-[#52615D]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4DF]">
                {autoTrials.map((t) => (
                  <tr key={t.id} className={bestTrial?.id === t.id ? 'bg-[#E8F6F0]/60' : ''}>
                    <td className="px-3 py-2 font-mono text-[#52615D]">{t.id}</td>
                    <td className="px-3 py-2 font-semibold text-[#14213D]">{t.algorithmLabel}</td>
                    <td className="px-3 py-2 font-mono tabular-nums text-[#14213D]">
                      {t.status === 'completed' ? t.validationScore : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-[#52615D]">
                      {t.trainingTimeMs.toFixed(1)} ms
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge tone={t.status === 'completed' ? 'success' : 'error'}>
                        {t.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </ExperimentPanel>
    </div>
  );
};
