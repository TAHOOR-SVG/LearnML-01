import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, FlaskConical, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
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
  Slider,
  StatusBadge,
  Tabs,
} from '../../components/ui/DesignSystem';
import { useStudio } from '../hooks/StudioContext';
import { predictSingleRow, trainModelArtifact } from '../algorithms/mlEngine';
import { evaluateSplit } from '../evaluation/metrics';
import { fitPipeline } from '../preprocessing/pipeline';
import { computeDatasetSplit, createSeededRng } from '../training/splitting';
import { getEffectiveColumnType, toNumberSafe } from '../preprocessing/profiler';
import type { DataRow } from '../types/studio';

type PerturbationId =
  | 'reduce-50'
  | 'flip-noise-15'
  | 'add-outliers'
  | 'missing-20'
  | 'drop-first-feature'
  | 'add-noise-feature';

interface PerturbationResult {
  experimentLabel: string;
  metricLabel: string;
  beforeVal: number;
  afterVal: number;
  delta: number;
  note: string;
}

export const WhatIfSimulatorPage: React.FC = () => {
  usePageTitle(
    'What-If Simulator — ML Studio',
    'Explore how changing input features shifts predictions or how corrupting training data impacts model accuracy on a fixed test set.',
  );
  const { activeProject, cleanedRows, cleanedColumns } = useStudio();
  const model = activeProject?.activeModel;

  const [mode, setMode] = useState<'inputs' | 'training'>('inputs');

  const numericFeatures = useMemo(() => {
    if (!model) return [];
    return model.pipeline.config.selectedFeatures.filter((f) => {
      const t = model.pipeline.inputFeatureTypes[f];
      return t === 'integer' || t === 'decimal';
    });
  }, [model]);

  const baseRow = useMemo(() => cleanedRows[0] ?? {}, [cleanedRows]);
  const [sliderOverrides, setSliderOverrides] = useState<Record<string, number>>({});
  const [curveFeature, setCurveFeature] = useState<string>('');
  const [perturbation, setPerturbation] = useState<PerturbationId>('reduce-50');
  const [perturbResult, setPerturbResult] = useState<PerturbationResult | null>(null);
  const [runningPerturb, setRunningPerturb] = useState(false);

  if (!activeProject || !model || cleanedRows.length === 0) {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          kicker="SENSITIVITY & ROBUSTNESS"
          titleBefore="What happens if you change the"
          titleAccent="data?"
          subtitle="Train a model inside ML Studio first, then test how inputs or training-data perturbations alter real predictions and test metrics."
        />
        <EmptyState
          title="No trained model yet"
          description="Train any classification, regression, or clustering model in the workspace to unlock What-If experiments."
          action={<PrimaryLinkButton to="/studio/workspace">Open Workspace</PrimaryLinkButton>}
        />
      </div>
    );
  }

  if (model.algorithmId === 'dbscan' || model.algorithmId === 'hierarchical') {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          kicker={`${model.algorithmLabel.toUpperCase()} · CLUSTERING`}
          titleBefore="What happens if you change the"
          titleAccent="data?"
          subtitle="DBSCAN and Hierarchical clustering fit groups on the training set directly and do not support out-of-sample What-If scoring."
        />
        <EmptyState
          title={`Switch to K-Means or a supervised model for What-If`}
          description="Train K-Means, classification, or regression in your workspace to drag input sliders and measure sensitivity."
          action={<PrimaryLinkButton to="/studio/workspace">Open Workspace</PrimaryLinkButton>}
        />
      </div>
    );
  }

  const activeCurveFeat =
    numericFeatures.includes(curveFeature) ? curveFeature : numericFeatures[0] ?? '';

  const modifiedRow: DataRow = { ...baseRow };
  numericFeatures.forEach((f) => {
    if (sliderOverrides[f] !== undefined) modifiedRow[f] = sliderOverrides[f];
  });

  const basePred = predictSingleRow(model, baseRow);
  const modPred = predictSingleRow(model, modifiedRow);

  const getTopProbability = (pred: ReturnType<typeof predictSingleRow>): number | undefined =>
    pred.probabilities && pred.probabilities.length > 0
      ? Math.max(...pred.probabilities.map((p) => p.probability))
      : undefined;

  const responseCurveData = (() => {
    if (!activeCurveFeat) return [];
    const min = model.pipeline.columnTransforms[activeCurveFeat]?.min ?? 0;
    const max = model.pipeline.columnTransforms[activeCurveFeat]?.max ?? 10;
    const span = Math.max(0.01, max - min);
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 16; i++) {
      const x = min + (span * i) / 16;
      const probe: DataRow = { ...modifiedRow, [activeCurveFeat]: x };
      const p = predictSingleRow(model, probe);
      const yVal =
        model.problemType === 'regression'
          ? Number(p.predictedLabel)
          : getTopProbability(p) ?? 0;
      pts.push({
        x: Number(x.toFixed(2)),
        y: Number.isFinite(yVal) ? Number(yVal.toFixed(3)) : 0,
      });
    }
    return pts;
  })();

  const runTrainingPerturbation = () => {
    setRunningPerturb(true);
    setPerturbResult(null);

    window.setTimeout(() => {
      try {
        const problemType = model.problemType;
        const targetCol = activeProject.pipeline.targetColumn;
        const split = computeDatasetSplit(cleanedRows, targetCol, problemType, activeProject.split);
        const testIdx = split.test.length > 0 ? split.test : split.val.length > 0 ? split.val : split.train;
        const testLabel = split.test.length > 0 ? 'test' : split.val.length > 0 ? 'validation' : 'train';
        const rng = createSeededRng(2026);

        // Baseline on original train rows evaluated on fixed test split
        const origTrain = split.train.map((i) => cleanedRows[i]);
        const origPipe = fitPipeline(origTrain, cleanedColumns, activeProject.pipeline, problemType);
        const origModel = trainModelArtifact({
          problemType,
          algorithmId: model.algorithmId,
          hyperparameters: model.hyperparameters,
          pipeline: origPipe,
          trainRows: origTrain,
          valRowCount: split.val.length,
          testRowCount: split.test.length,
          datasetMeta: {
            datasetId: activeProject.datasetMeta.id,
            datasetName: activeProject.datasetMeta.name,
            datasetVersion: activeProject.datasetVersion,
          },
        });
        const beforeEval = evaluateSplit(origModel, cleanedRows, testIdx, testLabel);

        // Build isolated perturbed training copy
        let nextTrain: DataRow[] = origTrain.map((r) => ({ ...r }));
        let nextCols = [...cleanedColumns];
        let nextPipeConfig = {
          ...activeProject.pipeline,
          selectedFeatures: [...activeProject.pipeline.selectedFeatures],
        };
        let label = '';
        let note = '';

        if (perturbation === 'reduce-50') {
          label = 'Reduce training data by 50%';
          nextTrain = nextTrain.slice(0, Math.max(8, Math.floor(nextTrain.length * 0.5)));
          note = `Trained on ${nextTrain.length} instead of ${origTrain.length} rows while keeping the test split fixed.`;
        } else if (perturbation === 'flip-noise-15') {
          label = problemType === 'classification' ? 'Flip 15% of training labels' : 'Add target noise to 25% of training rows';
          if (targetCol) {
            const uniqueVals = Array.from(new Set(nextTrain.map((r) => String(r[targetCol] ?? ''))));
            nextTrain.forEach((r) => {
              if (problemType === 'classification' && uniqueVals.length > 1 && rng() < 0.15) {
                const others = uniqueVals.filter((v) => v !== String(r[targetCol]));
                r[targetCol] = others[Math.floor(rng() * others.length)];
              } else if (problemType === 'regression' && rng() < 0.25) {
                const n = toNumberSafe(r[targetCol]);
                if (n !== null) r[targetCol] = n * (1 + (rng() - 0.5) * 0.8);
              }
            });
          }
          note = 'Demonstrates how label noise degrades generalisation on clean test examples.';
        } else if (perturbation === 'add-outliers') {
          label = 'Inject extreme outliers into first numeric feature';
          const f = numericFeatures[0];
          if (f) {
            const count = Math.max(2, Math.floor(nextTrain.length * 0.08));
            const maxV = model.pipeline.columnTransforms[f]?.max ?? 100;
            for (let i = 0; i < count; i++) {
              nextTrain[i] = { ...nextTrain[i], [f]: maxV * 6 + 50 };
            }
          }
          note = 'Extreme outliers distort unclipped means, linear slopes, and scaling parameters.';
        } else if (perturbation === 'missing-20') {
          label = 'Introduce 20% missing cells in training features';
          nextTrain.forEach((r) => {
            nextPipeConfig.selectedFeatures.forEach((f) => {
              if (rng() < 0.2) r[f] = null;
            });
          });
          note = 'Shows how imputation handles degraded feature completeness.';
        } else if (perturbation === 'drop-first-feature') {
          const dropped = nextPipeConfig.selectedFeatures[0];
          label = `Drop feature "${dropped ?? 'first'}"`;
          if (nextPipeConfig.selectedFeatures.length > 1) {
            nextPipeConfig.selectedFeatures = nextPipeConfig.selectedFeatures.slice(1);
          }
          note = 'Measures whether the model loses accuracy without one predictor.';
        } else {
          label = 'Add irrelevant random noise feature';
          const noiseCol = '_noise_random';
          nextTrain.forEach((r) => {
            r[noiseCol] = Number((rng() * 100).toFixed(2));
          });
          cleanedRows.forEach((r) => {
            void r;
          });
          nextCols = [
            ...nextCols,
            {
              name: noiseCol,
              originalName: noiseCol,
              inferredType: 'decimal',
              missingCount: 0,
              missingRatio: 0,
              uniqueCount: nextTrain.length,
              sampleValues: [12.3, 87.4],
            },
          ];
          nextPipeConfig.selectedFeatures = [...nextPipeConfig.selectedFeatures, noiseCol];
          note = 'Tests whether your algorithm resists overfitting to useless random columns.';
        }

        const evalRows =
          perturbation === 'add-noise-feature'
            ? cleanedRows.map((r) => ({ ...r, _noise_random: Number((rng() * 100).toFixed(2)) }))
            : cleanedRows;

        const pertPipe = fitPipeline(nextTrain, nextCols, nextPipeConfig, problemType);
        const pertModel = trainModelArtifact({
          problemType,
          algorithmId: model.algorithmId,
          hyperparameters: model.hyperparameters,
          pipeline: pertPipe,
          trainRows: nextTrain,
          valRowCount: split.val.length,
          testRowCount: split.test.length,
          datasetMeta: {
            datasetId: activeProject.datasetMeta.id,
            datasetName: activeProject.datasetMeta.name,
            datasetVersion: `${activeProject.datasetVersion}-whatif`,
          },
        });
        const afterEval = evaluateSplit(pertModel, evalRows, testIdx, testLabel);

        let metricLabel = 'Test Accuracy';
        let beforeVal = 0;
        let afterVal = 0;
        if (problemType === 'classification' && beforeEval.classification && afterEval.classification) {
          metricLabel = 'Test Accuracy';
          beforeVal = Number((beforeEval.classification.accuracy * 100).toFixed(2));
          afterVal = Number((afterEval.classification.accuracy * 100).toFixed(2));
        } else if (problemType === 'regression' && beforeEval.regression && afterEval.regression) {
          metricLabel = 'Test RMSE';
          beforeVal = Number(beforeEval.regression.rmse.toFixed(3));
          afterVal = Number(afterEval.regression.rmse.toFixed(3));
        } else if (beforeEval.clustering && afterEval.clustering) {
          metricLabel = 'Silhouette Score';
          beforeVal = Number((beforeEval.clustering.silhouetteScore ?? 0).toFixed(3));
          afterVal = Number((afterEval.clustering.silhouetteScore ?? 0).toFixed(3));
        }

        setPerturbResult({
          experimentLabel: label,
          metricLabel,
          beforeVal,
          afterVal,
          delta: Number((afterVal - beforeVal).toFixed(3)),
          note,
        });
      } finally {
        setRunningPerturb(false);
      }
    }, 20);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#52615D]">
        <Link to="/studio" className="inline-flex items-center gap-1 hover:text-[#086B57]">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          ML Studio
        </Link>
        <span>/</span>
        <span className="text-[#14213D]">What-If Simulator</span>
      </div>

      <PageHeader
        kicker={`${model.algorithmLabel.toUpperCase()} · ISOLATED SANDBOX`}
        titleBefore="What happens if you change the"
        titleAccent="data?"
        subtitle="Your saved workspace dataset is never modified here. Test feature sliders or run isolated training-data corruption experiments against a fixed test set."
        action={
          <Tabs
            items={[
              { id: 'inputs', label: 'Mode A · Change Inputs' },
              { id: 'training', label: 'Mode B · Perturb Training Data' },
            ]}
            activeId={mode}
            onChange={(id) => setMode(id as 'inputs' | 'training')}
          />
        }
      />

      {mode === 'inputs' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <ExperimentPanel className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[#14213D]">Adjust Feature Sliders</h2>
              </div>
              <SecondaryButton size="sm" onClick={() => setSliderOverrides({})}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </SecondaryButton>
            </div>

            {numericFeatures.length === 0 ? (
              <p className="text-xs text-[#52615D]">
                No numeric input features are selected in this model. Switch to Mode B to perturb training data instead.
              </p>
            ) : (
              <div className="space-y-4">
                {numericFeatures.slice(0, 8).map((f) => {
                  const min = model.pipeline.columnTransforms[f]?.min ?? 0;
                  const max = model.pipeline.columnTransforms[f]?.max ?? 100;
                  const cur =
                    sliderOverrides[f] ??
                    toNumberSafe(baseRow[f]) ??
                    (min + max) / 2;
                  const colMeta = cleanedColumns.find((c) => c.name === f);
                  const isInt = colMeta ? getEffectiveColumnType(colMeta) === 'integer' : false;
                  const step = isInt ? 1 : Math.max(0.01, Number(((max - min) / 100).toFixed(2)));
                  return (
                    <Slider
                      key={f}
                      label={f}
                      value={Number(cur.toFixed(isInt ? 0 : 2))}
                      min={Number(min.toFixed(isInt ? 0 : 2))}
                      max={Number(max.toFixed(isInt ? 0 : 2))}
                      step={step}
                      onChange={(val) =>
                        setSliderOverrides((prev) => ({ ...prev, [f]: val }))
                      }
                    />
                  );
                })}
              </div>
            )}
          </ExperimentPanel>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ResultPanel tone="white" className="space-y-1">
                <p className="text-[11px] font-mono font-bold uppercase text-[#52615D]">Original Record</p>
                <p className="text-3xl font-extrabold text-[#14213D] tabular-nums">
                  {String(basePred.predictedLabel)}
                </p>
                {getTopProbability(basePred) !== undefined ? (
                  <p className="text-xs font-mono text-[#52615D]">
                    Confidence: {(getTopProbability(basePred)! * 100).toFixed(1)}%
                  </p>
                ) : null}
              </ResultPanel>

              <ResultPanel tone="mint" className="space-y-1">
                <p className="text-[11px] font-mono font-bold uppercase text-[#086B57]">Modified What-If</p>
                <p className="text-3xl font-extrabold text-[#14213D] tabular-nums">
                  {String(modPred.predictedLabel)}
                </p>
                {model.problemType === 'regression' ? (
                  <p className="text-xs font-mono font-bold text-[#086B57] tabular-nums">
                    Delta:{' '}
                    {(Number(modPred.predictedLabel) - Number(basePred.predictedLabel) >= 0 ? '+' : '')}
                    {(Number(modPred.predictedLabel) - Number(basePred.predictedLabel)).toFixed(3)}
                  </p>
                ) : getTopProbability(modPred) !== undefined ? (
                  <p className="text-xs font-mono text-[#086B57]">
                    Confidence: {(getTopProbability(modPred)! * 100).toFixed(1)}%
                  </p>
                ) : null}
              </ResultPanel>
            </div>

            {activeCurveFeat ? (
              <ExperimentPanel className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#14213D]">Response Curve</h3>
                    <p className="text-xs text-[#52615D]">
                      Sweeps {activeCurveFeat} across its observed training range while holding other sliders constant.
                    </p>
                  </div>
                  <SelectField
                    value={activeCurveFeat}
                    onChange={(e) => setCurveFeature(e.target.value)}
                  >
                    {numericFeatures.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </SelectField>
                </div>

                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={responseCurveData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE8" />
                      <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#334155' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#DCE4DF',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="y"
                        name={model.problemType === 'regression' ? 'Prediction' : 'Confidence'}
                        stroke="#086B57"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </ExperimentPanel>
            ) : null}
          </div>
        </div>
      ) : (
        <ExperimentPanel className="space-y-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-extrabold text-[#14213D]">Isolated Training-Data Perturbation</h2>
              <p className="text-xs text-[#52615D]">
                Retrains a temporary copy of {model.algorithmLabel} on modified training rows while keeping your held-out test set completely untouched.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(
              [
                ['reduce-50', 'Reduce training data 50%', 'Test how scarce data lowers stability and accuracy.'],
                ['flip-noise-15', 'Inject label / target noise', 'Corrupt training targets to simulate human labelling errors.'],
                ['add-outliers', 'Inject extreme outliers', 'Check sensitivity of scaling and slopes to wild values.'],
                ['missing-20', 'Introduce 20% missing cells', 'See how well train-only imputation recovers signal.'],
                ['drop-first-feature', 'Drop first selected feature', 'Measure performance without a core input column.'],
                ['add-noise-feature', 'Add irrelevant noise feature', 'Check whether the model resists distractor columns.'],
              ] as [PerturbationId, string, string][]
            ).map(([id, title, desc]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPerturbation(id)}
                className={`text-left p-3.5 rounded-[12px] border transition-colors cursor-pointer ${
                  perturbation === id
                    ? 'border-[#086B57] bg-[#E8F6F0]/60'
                    : 'border-[#DCE4DF] bg-white hover:border-[#BCD2C7]'
                }`}
              >
                <p className="text-xs font-extrabold text-[#14213D]">{title}</p>
                <p className="text-[11px] text-[#52615D] mt-0.5">{desc}</p>
              </button>
            ))}
          </div>

          <PrimaryButton disabled={runningPerturb} onClick={runTrainingPerturbation}>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>{runningPerturb ? 'Running Isolated Retrain…' : 'Run Experiment'}</span>
          </PrimaryButton>

          {perturbResult ? (
            <ResultPanel tone="yellow" className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-mono font-bold uppercase text-[#92400E]">
                  {perturbResult.experimentLabel}
                </p>
                <StatusBadge tone="neutral">{perturbResult.metricLabel}</StatusBadge>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-[10px] border border-[#E5CF8B] bg-white p-3">
                  <p className="text-[10px] font-mono uppercase text-[#52615D]">Before</p>
                  <p className="text-xl font-extrabold text-[#14213D] tabular-nums">
                    {perturbResult.beforeVal}
                    {perturbResult.metricLabel === 'Test Accuracy' ? '%' : ''}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#E5CF8B] bg-white p-3">
                  <p className="text-[10px] font-mono uppercase text-[#52615D]">After</p>
                  <p className="text-xl font-extrabold text-[#14213D] tabular-nums">
                    {perturbResult.afterVal}
                    {perturbResult.metricLabel === 'Test Accuracy' ? '%' : ''}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#E5CF8B] bg-white p-3">
                  <p className="text-[10px] font-mono uppercase text-[#52615D]">Delta</p>
                  <p
                    className={`text-xl font-extrabold tabular-nums ${
                      perturbResult.delta === 0
                        ? 'text-[#334155]'
                        : perturbResult.metricLabel === 'Test RMSE'
                          ? perturbResult.delta > 0
                            ? 'text-[#9F1239]'
                            : 'text-[#086B57]'
                          : perturbResult.delta < 0
                            ? 'text-[#9F1239]'
                            : 'text-[#086B57]'
                    }`}
                  >
                    {perturbResult.delta > 0 ? '+' : ''}
                    {perturbResult.delta}
                    {perturbResult.metricLabel === 'Test Accuracy' ? '%' : ''}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#334155] leading-relaxed">{perturbResult.note}</p>
            </ResultPanel>
          ) : null}
        </ExperimentPanel>
      )}
    </div>
  );
};
