import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Columns2,
  Download,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  EmptyState,
  ExperimentPanel,
  InputField,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
  SelectField,
  StatusBadge,
} from '../../components/ui/DesignSystem';
import { useStudio } from '../hooks/StudioContext';
import { predictBatchFromArtifact, predictSingleRow } from '../algorithms/mlEngine';
import { explainSinglePrediction } from '../explainability/explainer';
import { exportRowsToSafeCsv, parseCsvString, triggerDownloadText } from '../parsers/datasetParser';
import type { DataRow, LocalExplanation, PredictionResult } from '../types/studio';

function buildInitialRow(row: DataRow | undefined, features: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  features.forEach((f) => {
    const v = row?.[f];
    out[f] = v === null || v === undefined ? '' : String(v);
  });
  return out;
}

function coerceInputRow(
  inputs: Record<string, string>,
  features: string[],
  inputTypes: Record<string, string>,
): DataRow {
  const row: DataRow = {};
  features.forEach((f) => {
    const raw = (inputs[f] ?? '').trim();
    const t = inputTypes[f];
    if (raw === '') row[f] = null;
    else if (t === 'integer' || t === 'decimal') {
      const n = Number(raw);
      row[f] = Number.isFinite(n) ? n : raw;
    } else if (t === 'boolean') {
      row[f] = raw === 'true' || raw === '1' || raw.toLowerCase() === 'yes';
    } else {
      row[f] = raw;
    }
  });
  return row;
}

export const PredictionStudioPage: React.FC = () => {
  usePageTitle(
    'Prediction Studio — ML Studio',
    'Generate single, side-by-side comparison, and batch CSV predictions with local explanation breakdowns.',
  );
  const { activeProject, cleanedRows } = useStudio();
  const model = activeProject?.activeModel;

  const features = model?.pipeline.config.selectedFeatures ?? [];
  const inputTypes = model?.pipeline.inputFeatureTypes ?? {};
  const colTransforms = model?.pipeline.columnTransforms ?? {};

  const [inputsA, setInputsA] = useState<Record<string, string>>(() =>
    buildInitialRow(cleanedRows[0], features),
  );
  const [inputsB, setInputsB] = useState<Record<string, string>>(() =>
    buildInitialRow(cleanedRows[Math.min(1, Math.max(0, cleanedRows.length - 1))], features),
  );
  const [compareMode, setCompareMode] = useState(false);
  const [predA, setPredA] = useState<PredictionResult | null>(null);
  const [predB, setPredB] = useState<PredictionResult | null>(null);
  const [explanationA, setExplanationA] = useState<LocalExplanation | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchResultRows, setBatchResultRows] = useState<DataRow[] | null>(null);
  const [batchCols, setBatchCols] = useState<string[]>([]);

  const numericBounds = useMemo(() => {
    const out: Record<string, { min: number; max: number }> = {};
    if (!model) return out;
    features.forEach((f) => {
      const min = model.pipeline.columnTransforms[f]?.min;
      const max = model.pipeline.columnTransforms[f]?.max;
      if (typeof min === 'number' && typeof max === 'number') {
        out[f] = { min, max };
      }
    });
    return out;
  }, [model, features]);

  if (!activeProject || !model) {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          kicker="PREDICTION & EXPLAINABILITY"
          titleBefore="Prediction"
          titleAccent="studio."
          subtitle="Train a model inside ML Studio first, then return here to test single inputs, compare two cases, or score a CSV batch locally."
        />
        <EmptyState
          title="No trained model available"
          description="Open your workspace and complete Stage 05 (Train) to enable live predictions and local explanations."
          action={<PrimaryLinkButton to="/studio/workspace">Go to Workspace</PrimaryLinkButton>}
        />
      </div>
    );
  }

  if (model.algorithmId === 'dbscan' || model.algorithmId === 'hierarchical') {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          kicker={`${model.algorithmLabel.toUpperCase()} · CLUSTERING`}
          titleBefore="Prediction"
          titleAccent="studio."
          subtitle="Inspect discovered clusters in the Workspace Evaluation stage."
        />
        <EmptyState
          title={`${model.algorithmLabel} does not assign unseen rows directly`}
          description="Density-based and agglomerative clustering operate on the fitted training dataset only. Switch to K-Means, classification, or regression to score brand-new inputs."
          action={<PrimaryLinkButton to="/studio/workspace">Return to Workspace</PrimaryLinkButton>}
        />
      </div>
    );
  }

  const runPrediction = () => {
    const rowA = coerceInputRow(inputsA, features, inputTypes);
    const resA = predictSingleRow(model, rowA);
    setPredA(resA);
    setExplanationA(explainSinglePrediction(model, rowA, cleanedRows.slice(0, 60)));

    if (compareMode) {
      const rowB = coerceInputRow(inputsB, features, inputTypes);
      setPredB(predictSingleRow(model, rowB));
    }
  };

  const loadSampleRecord = (target: 'A' | 'B') => {
    const idx = Math.floor(Math.random() * Math.max(1, cleanedRows.length));
    const vals = buildInitialRow(cleanedRows[idx], features);
    if (target === 'A') setInputsA(vals);
    else setInputsB(vals);
  };

  const handleBatchUpload = async (file: File) => {
    setBatchError(null);
    setBatchResultRows(null);
    try {
      const text = await file.text();
      const { dataset } = parseCsvString(text, file.name);
      const missing = features.filter((f) => !dataset.columns.some((c) => c.name === f));
      if (missing.length > 0) {
        setBatchError(
          `Uploaded CSV is missing required feature column(s): ${missing.join(', ')}.`,
        );
        return;
      }
      const preds = predictBatchFromArtifact(model, dataset.rows);
      const merged = dataset.rows.map((r, i) => {
        const probs = preds[i]?.probabilities;
        const topProb =
          probs && probs.length > 0
            ? Math.max(...probs.map((p) => p.probability))
            : null;
        return {
          ...r,
          _predicted: String(preds[i]?.predictedLabel ?? ''),
          _confidence: topProb !== null ? Number(topProb.toFixed(4)) : '',
        };
      });
      setBatchCols([...dataset.columns.map((c) => c.name), '_predicted', '_confidence']);
      setBatchResultRows(merged);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Could not parse batch CSV.');
    }
  };

  const renderFormColumn = (
    title: string,
    values: Record<string, string>,
    setValues: React.Dispatch<React.SetStateAction<Record<string, string>>>,
    sampleTarget: 'A' | 'B',
  ) => (
    <div className="space-y-3 rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[#14213D]">{title}</h3>
        <SecondaryButton size="sm" onClick={() => loadSampleRecord(sampleTarget)}>
          Load Sample
        </SecondaryButton>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {features.map((f) => {
          const t = inputTypes[f] ?? 'decimal';
          const cats = colTransforms[f]?.categories;
          const val = values[f] ?? '';
          const bound = numericBounds[f];
          const numVal = Number(val);
          const outOfRange =
            bound && val !== '' && Number.isFinite(numVal) && (numVal < bound.min || numVal > bound.max);

          if (cats && cats.length > 0) {
            return (
              <SelectField
                key={f}
                label={f}
                value={val}
                onChange={(e) => setValues((prev) => ({ ...prev, [f]: e.target.value }))}
                className="w-full"
              >
                <option value="">(missing / unseen)</option>
                {cats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectField>
            );
          }

          return (
            <div key={f} className="space-y-1">
              <InputField
                label={`${f} (${t})`}
                type={t === 'integer' || t === 'decimal' ? 'number' : 'text'}
                step={t === 'integer' ? '1' : 'any'}
                value={val}
                onChange={(e) => setValues((prev) => ({ ...prev, [f]: e.target.value }))}
              />
              {outOfRange ? (
                <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#9A3412]">
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  Outside training range [{bound.min.toFixed(1)}, {bound.max.toFixed(1)}]
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#52615D]">
        <Link to="/studio" className="inline-flex items-center gap-1 hover:text-[#086B57]">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          ML Studio
        </Link>
        <span>/</span>
        <span className="text-[#14213D]">Prediction Studio</span>
      </div>

      <PageHeader
        kicker={`${model.algorithmLabel.toUpperCase()} · ${model.problemType.toUpperCase()}`}
        titleBefore="Prediction"
        titleAccent="studio."
        subtitle={`Enter values for ${features.length} trained feature(s) to generate live browser predictions, inspect local explanations, or score a CSV batch.`}
        action={
          <SecondaryButton
            size="sm"
            onClick={() => {
              setCompareMode((v) => !v);
              setPredB(null);
            }}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{compareMode ? 'Single Mode' : 'Compare Two Inputs'}</span>
          </SecondaryButton>
        }
      />

      {/* Input Forms */}
      <ExperimentPanel className="space-y-4">
        <div className={`grid grid-cols-1 ${compareMode ? 'lg:grid-cols-2' : ''} gap-4`}>
          {renderFormColumn(compareMode ? 'Input Case A' : 'Feature Inputs', inputsA, setInputsA, 'A')}
          {compareMode ? renderFormColumn('Input Case B', inputsB, setInputsB, 'B') : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrimaryButton onClick={runPrediction}>
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{compareMode ? 'Predict Both Cases' : 'Predict'}</span>
          </PrimaryButton>
          <SecondaryButton
            onClick={() => {
              setInputsA(buildInitialRow(cleanedRows[0], features));
              setInputsB(buildInitialRow(cleanedRows[Math.min(1, cleanedRows.length - 1)], features));
              setPredA(null);
              setPredB(null);
              setExplanationA(null);
            }}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </SecondaryButton>
        </div>
      </ExperimentPanel>

      {/* Prediction Results */}
      {predA ? (
        <div className={`grid grid-cols-1 ${compareMode && predB ? 'md:grid-cols-2' : ''} gap-4`}>
          <ResultPanel tone="mint" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-mono font-bold uppercase text-[#086B57]">
                {compareMode ? 'PREDICTION · CASE A' : 'PREDICTED OUTPUT'}
              </p>
              {predA.warnings.length > 0 ? (
                <StatusBadge tone="warning">{predA.warnings.length} warning(s)</StatusBadge>
              ) : null}
            </div>
            <p className="text-3xl font-extrabold text-[#14213D] tabular-nums">
              {String(predA.predictedLabel)}
              {model.targetUnits ? (
                <span className="text-sm font-semibold text-[#52615D] ml-2">
                  {model.targetUnits}
                </span>
              ) : null}
            </p>
            {predA.probabilities && predA.probabilities.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                {[...predA.probabilities]
                  .sort((a, b) => b.probability - a.probability)
                  .map(({ label: lbl, probability: prob }) => (
                    <div key={lbl} className="space-y-0.5 text-xs">
                      <div className="flex justify-between font-semibold text-[#14213D]">
                        <span>{lbl}</span>
                        <span className="font-mono tabular-nums">{(prob * 100).toFixed(1)}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-white border border-[#BCD2C7] overflow-hidden">
                        <div
                          className="h-full bg-[#086B57]"
                          style={{ width: `${Math.max(2, prob * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            ) : null}
            {predA.warnings.map((w, i) => (
              <p key={i} className="text-xs text-[#9A3412] font-medium">
                Warning: {w}
              </p>
            ))}
          </ResultPanel>

          {compareMode && predB ? (
            <ResultPanel tone="blue" className="space-y-3">
              <p className="text-[11px] font-mono font-bold uppercase text-[#1E3A8A]">
                PREDICTION · CASE B
              </p>
              <p className="text-3xl font-extrabold text-[#14213D] tabular-nums">
                {String(predB.predictedLabel)}
                {model.targetUnits ? (
                  <span className="text-sm font-semibold text-[#52615D] ml-2">
                    {model.targetUnits}
                  </span>
                ) : null}
              </p>
              {predB.probabilities && predB.probabilities.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {[...predB.probabilities]
                    .sort((a, b) => b.probability - a.probability)
                    .map(({ label: lbl, probability: prob }) => (
                      <div key={lbl} className="space-y-0.5 text-xs">
                        <div className="flex justify-between font-semibold text-[#14213D]">
                          <span>{lbl}</span>
                          <span className="font-mono tabular-nums">{(prob * 100).toFixed(1)}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-white border border-[#C5D8F5] overflow-hidden">
                          <div
                            className="h-full bg-[#1E3A8A]"
                            style={{ width: `${Math.max(2, prob * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              ) : null}
            </ResultPanel>
          ) : null}
        </div>
      ) : null}

      {/* Local Explanation */}
      {explanationA ? (
        <ExperimentPanel className="space-y-3">
          <div>
            <p className="text-[11px] font-mono font-bold uppercase text-[#086B57]">
              {explanationA.method}
            </p>
            <h2 className="text-base font-extrabold text-[#14213D]">
              Why did the model predict this?
            </h2>
            <p className="text-xs text-[#334155] mt-0.5">{explanationA.summary}</p>
          </div>

          {explanationA.decisionPath && explanationA.decisionPath.length > 0 ? (
            <ol className="space-y-1 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-xs font-mono text-[#14213D]">
              {explanationA.decisionPath.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          ) : null}

          <div className="space-y-1.5">
            {explanationA.items.slice(0, 8).map((item) => {
              const positive = item.contribution >= 0;
              return (
                <div
                  key={item.feature}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-[#DCE4DF] bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#14213D]">{item.feature}</span>
                    <span className="text-[#52615D] font-mono ml-2">= {item.value}</span>
                    {item.note ? (
                      <span className="text-[#52615D] ml-2">({item.note})</span>
                    ) : null}
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums shrink-0 ${
                      positive ? 'text-[#086B57]' : 'text-[#B45309]'
                    }`}
                  >
                    {positive ? '+' : ''}
                    {item.contribution.toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>
        </ExperimentPanel>
      ) : null}

      {/* Batch CSV Scoring */}
      <ExperimentPanel className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#14213D]">Batch Prediction (CSV)</h2>
            <p className="text-xs text-[#52615D]">
              Upload a CSV containing the required feature columns. Predictions are computed locally and exported with CSV formula-injection protection.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#086B57] px-4 py-2.5 text-xs font-bold text-[#14213D] cursor-pointer min-h-[40px] shrink-0">
            <Upload className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <span>Upload CSV to Score</span>
            <input
              type="file"
              accept=".csv,.tsv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleBatchUpload(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {batchError ? (
          <div className="rounded-[10px] border border-[#EABBC9] bg-[#FCEBF2]/60 px-3 py-2 text-xs font-semibold text-[#9F1239]">
            {batchError}
          </div>
        ) : null}

        {batchResultRows ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <StatusBadge tone="success">Scored {batchResultRows.length} row(s)</StatusBadge>
              <PrimaryButton
                size="sm"
                onClick={() => {
                  const csv = exportRowsToSafeCsv(batchResultRows, batchCols);
                  triggerDownloadText('learnml-batch-predictions.csv', csv);
                }}
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Scored CSV</span>
              </PrimaryButton>
            </div>
            <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
                    {batchCols.map((c) => (
                      <th key={c} className="px-2.5 py-2 font-mono text-[11px] text-[#52615D] whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4DF]">
                  {batchResultRows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      {batchCols.map((c) => (
                        <td
                          key={c}
                          className={`px-2.5 py-1.5 font-mono tabular-nums whitespace-nowrap ${
                            c === '_predicted' ? 'font-bold text-[#086B57]' : 'text-[#14213D]'
                          }`}
                        >
                          {String(r[c] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </ExperimentPanel>
    </div>
  );
};
