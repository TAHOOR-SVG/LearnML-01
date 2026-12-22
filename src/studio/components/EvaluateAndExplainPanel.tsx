import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { Download, FileText, Printer, Sparkles, Upload } from 'lucide-react';
import type { DataRow, ModelArtifact, StudioProject } from '../types/studio';
import {
  computeGlobalFeatureImportance,
  explainSinglePrediction,
} from '../explainability/explainer';
import { generateExperimentPdfReport } from '../reports/reportGenerator';
import {
  serializeModelForExport,
  validateAndImportModelJson,
} from '../storage/projectStorage';
import { triggerDownloadText } from '../parsers/datasetParser';
import { ExperimentPanel, PrimaryButton, ResultPanel, SecondaryButton } from '../../components/ui/DesignSystem';
import { useAskLearnML } from '../../services/AskLearnMLContext';

interface EvaluateAndExplainPanelProps {
  mode: 'evaluate' | 'predict';
  project: StudioProject;
  model?: ModelArtifact;
  allRows: DataRow[];
  onImportModel: (model: ModelArtifact) => void;
}

export const EvaluateAndExplainPanel: React.FC<EvaluateAndExplainPanelProps> = ({
  mode,
  project,
  model,
  allRows,
  onImportModel,
}) => {
  const [activeSplit, setActiveSplit] = useState<'validation' | 'test' | 'train'>('validation');
  const [selectedCell, setSelectedCell] = useState<{ actual: string; pred: string; rows: number[] } | null>(null);
  const [studentName, setStudentName] = useState('');
  const [includeKnnRows, setIncludeKnnRows] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importOk, setImportOk] = useState<string | null>(null);
  const { openWithPrompt } = useAskLearnML();

  const evalBundle = model?.evaluation;
  const activeEval =
    (activeSplit === 'validation' ? evalBundle?.validation : activeSplit === 'test' ? evalBundle?.test : evalBundle?.train) ??
    evalBundle?.validation ??
    evalBundle?.test ??
    evalBundle?.train;

  const sampleRow = allRows[0] ?? {};
  const localExplanation = useMemo(
    () => (model && allRows.length > 0 ? explainSinglePrediction(model, sampleRow, allRows) : null),
    [model, sampleRow, allRows],
  );
  const globalImp = useMemo(
    () => (model ? computeGlobalFeatureImportance(model, allRows.slice(0, 60)).slice(0, 10) : []),
    [model, allRows],
  );

  if (!model) {
    return (
      <ExperimentPanel className="text-center py-10 space-y-2">
        <p className="text-sm font-bold text-[#14213D]">No trained model yet</p>
        <p className="text-xs text-[#52615D]">
          Run Stage 05 (Train) first to unlock evaluation metrics, explainability, prediction forms, and PDF reports.
        </p>
      </ExperimentPanel>
    );
  }

  const handleExportModel = () => {
    const json = serializeModelForExport(model, { includeTrainingRows: includeKnnRows });
    triggerDownloadText(
      `${model.algorithmId}-learnml-model.json`,
      json,
      'application/json;charset=utf-8;',
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportOk(null);
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const txt = await f.text();
      const imported = validateAndImportModelJson(txt);
      onImportModel(imported);
      setImportOk(`Imported "${imported.name}" (format v${imported.formatVersion}).`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid model export file.');
    } finally {
      e.target.value = '';
    }
  };

  if (mode === 'predict') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Quick Links to Dedicated Studios */}
        <ExperimentPanel className="lg:col-span-6 space-y-4">
          <h3 className="text-base font-extrabold text-[#14213D]">Predict &amp; Test Scenarios</h3>
          <div className="grid grid-cols-1 gap-3">
            <Link
              to="/studio/predict"
              className="rounded-[14px] border border-[#94C66A] bg-[#C4EF91]/35 p-4 flex items-center justify-between gap-3 hover:border-[#086B57]"
            >
              <div>
                <p className="text-sm font-extrabold text-[#14213D]">Open Prediction Studio</p>
                <p className="text-xs text-[#334155]">
                  Auto-generated form, compare two inputs side-by-side, and batch CSV predictions.
                </p>
              </div>
              <span className="font-mono font-bold text-xs text-[#143A25] shrink-0">Open →</span>
            </Link>

            <Link
              to="/studio/what-if"
              className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 flex items-center justify-between gap-3 hover:border-[#086B57]"
            >
              <div>
                <p className="text-sm font-extrabold text-[#14213D]">Open What-If Simulator</p>
                <p className="text-xs text-[#334155]">
                  Slide features to see prediction shifts, or perturb training data safely in isolation.
                </p>
              </div>
              <span className="font-mono font-bold text-xs text-[#086B57] shrink-0">Open →</span>
            </Link>
          </div>

          {/* Model Export / Import */}
          <div className="pt-3 border-t border-[#DCE4DF] space-y-3 text-xs">
            <p className="font-bold text-[#14213D]">Export / Import Model JSON (Learnbit Native Format v1)</p>
            {model.includesTrainingRows ? (
              <label className="flex items-start gap-2 rounded-[9px] border border-[#E5CF8B] bg-[#FFF6D9] p-2.5 text-[#92400E]">
                <input
                  type="checkbox"
                  checked={includeKnnRows}
                  onChange={(e) => setIncludeKnnRows(e.target.checked)}
                  className="mt-0.5 accent-[#92400E]"
                />
                <span>
                  KNN requires stored training records for prediction. Check this box to explicitly include training rows in the exported JSON.
                </span>
              </label>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <SecondaryButton size="sm" onClick={handleExportModel}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export Model JSON</span>
              </SecondaryButton>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-semibold text-[#14213D] cursor-pointer min-h-[38px]">
                <Upload className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                <span>Import Model JSON</span>
                <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
              </label>
            </div>
            <p className="text-[11px] text-[#52615D]">
              Exports use Learnbit&apos;s strict JSON schema (not pickle, TensorFlow, or ONNX).
            </p>
            {importError ? <p className="text-[#9D174D] font-semibold">{importError}</p> : null}
            {importOk ? <p className="text-[#086B57] font-semibold">{importOk}</p> : null}
          </div>
        </ExperimentPanel>

        {/* PDF Report Generator */}
        <ResultPanel tone="mint" className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Experiment Report Generator</span>
          </div>
          <h3 className="text-lg font-extrabold text-[#14213D]">Download a printable PDF summary</h3>
          <p className="text-xs text-[#334155]">
            Includes project details, dataset metadata, preprocessing pipeline, actual metrics, limitations, and privacy notice — zero raw personal rows bundled.
          </p>

          <label className="block space-y-1 text-xs">
            <span className="font-bold text-[#14213D]">Student Name (Optional)</span>
            <input
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="e.g. Mulla Tahoor Irfan"
              className="w-full rounded-[9px] border border-[#BCD2C7] bg-white px-3 py-2"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <PrimaryButton
              size="sm"
              onClick={() =>
                generateExperimentPdfReport(project, model, {
                  studentName: studentName.trim() || undefined,
                  includeDataQuality: true,
                  includeComparison: true,
                  includeLimitations: true,
                  comparisonRuns: project.experimentRuns,
                })
              }
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download PDF Report</span>
            </PrimaryButton>
            <SecondaryButton size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print Page</span>
            </SecondaryButton>
          </div>
        </ResultPanel>
      </div>
    );
  }

  /* STAGE 06: EVALUATION DASHBOARD + EXPLAINABILITY */
  return (
    <div className="space-y-4">
      {/* Split Selector */}
      {model.problemType !== 'clustering' ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-[10px] border border-[#DCE4DF] bg-white p-0.5 text-xs">
            {(['validation', 'test', 'train'] as const).map((sp) => {
              const available =
                sp === 'train'
                  ? Boolean(evalBundle?.train)
                  : sp === 'validation'
                    ? Boolean(evalBundle?.validation)
                    : Boolean(evalBundle?.test);
              return (
                <button
                  key={sp}
                  type="button"
                  disabled={!available}
                  onClick={() => setActiveSplit(sp)}
                  className={`px-3 py-1.5 rounded-[8px] font-bold capitalize cursor-pointer disabled:opacity-40 ${
                    activeEval?.splitLabel === sp ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
                  }`}
                >
                  {sp} {sp === 'test' ? '(Held-out)' : ''}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-mono text-[#52615D]">
            Evaluating {activeEval?.sampleCount ?? 0} rows ({activeEval?.splitLabel.toUpperCase()} split) ·{' '}
            {activeEval?.predictionTimeMs ?? 0} ms
          </span>
        </div>
      ) : null}

      {/* Ask Bitty aggregate metrics-only actions */}
      <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[#CBE5D8] bg-[#F2F8F5] px-3.5 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#086B57] mr-1">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Explain my model (metrics only, no raw rows sent):
        </span>
        {[
          ['Performance', 'Explain what my model evaluation scores mean simply.'],
          ['Overfitting check', 'Check whether my train vs validation/test metrics suggest overfitting or underfitting.'],
          ['Improve score', 'What 2–3 practical steps could improve this model responsibly?'],
        ].map(([label, promptText]) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              const summaryMetrics: Record<string, string | number | boolean> = {
                algorithm: model.name,
                problemType: model.problemType,
                split: activeEval?.splitLabel ?? 'validation',
                sampleCount: activeEval?.sampleCount ?? 0,
              };
              if (activeEval?.classification) {
                summaryMetrics.accuracy = Number(activeEval.classification.accuracy.toFixed(4));
                summaryMetrics.precision = Number(activeEval.classification.precisionMacro.toFixed(4));
                summaryMetrics.recall = Number(activeEval.classification.recallMacro.toFixed(4));
                summaryMetrics.f1 = Number(activeEval.classification.f1Macro.toFixed(4));
              }
              if (evalBundle?.train?.classification) {
                summaryMetrics.trainAccuracy = Number(evalBundle.train.classification.accuracy.toFixed(4));
              }
              if (activeEval?.regression) {
                summaryMetrics.rmse = Number(activeEval.regression.rmse.toFixed(4));
                summaryMetrics.mae = Number(activeEval.regression.mae.toFixed(4));
                if (activeEval.regression.r2 !== null) {
                  summaryMetrics.r2 = Number(activeEval.regression.r2.toFixed(4));
                }
              }
              if (activeEval?.clustering) {
                summaryMetrics.clusters = activeEval.clustering.clusterCount;
                if (activeEval.clustering.silhouetteScore !== null) {
                  summaryMetrics.silhouette = Number(activeEval.clustering.silhouetteScore.toFixed(4));
                }
              }
              openWithPrompt(promptText, {
                pageType: 'studio',
                route: '/studio/workspace',
                algorithm: model.name,
                metrics: summaryMetrics,
                parameters: undefined,
                codeSnippet: undefined,
              });
            }}
            className="px-2.5 py-1 rounded-lg bg-white border border-[#BCD2C7] text-[11px] font-semibold text-[#086B57] hover:bg-[#E8F6F0] cursor-pointer"
          >
            {label}
          </button>
        ))}
      </div>

      {/* CLASSIFICATION */}
      {activeEval?.classification ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 font-mono text-xs">
            {[
              ['Accuracy', `${(activeEval.classification.accuracy * 100).toFixed(1)}%`, `Baseline: ${(activeEval.classification.baselineMajorityAccuracy * 100).toFixed(1)}%`],
              ['Precision (Macro)', `${(activeEval.classification.precisionMacro * 100).toFixed(1)}%`, 'Avoid false alarms'],
              ['Recall (Macro)', `${(activeEval.classification.recallMacro * 100).toFixed(1)}%`, 'Catch actual positives'],
              ['F1 Score (Macro)', `${(activeEval.classification.f1Macro * 100).toFixed(1)}%`, 'Harmonic balance'],
            ].map(([k, v, sub]) => (
              <div key={String(k)} className="rounded-[10px] sm:rounded-[12px] border border-[#DCE4DF] bg-white p-2.5 sm:p-3.5">
                <p className="text-[10px] text-[#52615D] uppercase truncate">{k}</p>
                <p className="text-lg sm:text-xl font-extrabold text-[#14213D] tabular-nums">{v}</p>
                <p className="text-[10px] text-[#086B57] mt-0.5 truncate">{sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Clickable Confusion Matrix */}
            <ExperimentPanel className="lg:col-span-6 space-y-3">
              <p className="text-xs font-extrabold text-[#14213D]">
                Confusion Matrix (Click any cell to inspect matching records)
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2 text-[10px] text-[#52615D]">Actual \ Pred</th>
                      {activeEval.classification.confusionMatrix.labels.map((l) => (
                        <th key={l} className="p-2 text-[#14213D] border-b border-[#DCE4DF]">{l}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeEval.classification.confusionMatrix.labels.map((act, r) => (
                      <tr key={act}>
                        <td className="p-2 font-bold text-[#14213D] border-r border-[#DCE4DF]">{act}</td>
                        {activeEval.classification!.confusionMatrix.counts[r].map((cnt, c) => {
                          const isDiag = r === c;
                          return (
                            <td key={c} className="p-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedCell({
                                    actual: act,
                                    pred: activeEval.classification!.confusionMatrix.labels[c],
                                    rows: activeEval.classification!.confusionMatrix.rowIndices[r][c],
                                  })
                                }
                                className={`w-full py-2.5 rounded-[8px] border font-bold cursor-pointer ${
                                  isDiag
                                    ? 'bg-[#C4EF91]/70 border-[#94C66A] text-[#143A25]'
                                    : cnt > 0
                                      ? 'bg-[#FFF0E3] border-[#E8C5AB] text-[#9A3412]'
                                      : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#94A3B8]'
                                }`}
                              >
                                {cnt}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {selectedCell ? (
                <div className="rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3 text-xs font-mono">
                  <p className="font-bold text-[#086B57]">
                    Actual "{selectedCell.actual}" → Predicted "{selectedCell.pred}" ({selectedCell.rows.length} rows)
                  </p>
                  <p className="text-[#334155] mt-1">
                    Row indices: {selectedCell.rows.slice(0, 12).map((x) => x + 1).join(', ') || 'None'}
                  </p>
                </div>
              ) : null}
            </ExperimentPanel>

            {/* Binary ROC Curve or Per-Class Breakdown */}
            <ExperimentPanel className="lg:col-span-6 space-y-3">
              {activeEval.classification.rocCurve && activeEval.classification.rocAuc !== null ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#14213D]">ROC Curve (Positive: {activeEval.classification.positiveClass})</span>
                    <span className="font-mono font-bold text-[#086B57]">
                      AUC = {activeEval.classification.rocAuc?.toFixed(3)}
                    </span>
                  </div>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={activeEval.classification.rocCurve}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                        <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                        <YAxis dataKey="tpr" type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="tpr" stroke="#086B57" strokeWidth={2.5} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-extrabold text-[#14213D]">Per-Class Metrics</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono border-collapse">
                      <thead>
                        <tr className="text-left text-[#52615D] border-b border-[#DCE4DF]">
                          <th className="py-1.5">Class</th>
                          <th className="py-1.5">Prec</th>
                          <th className="py-1.5">Recall</th>
                          <th className="py-1.5">F1</th>
                          <th className="py-1.5">Support</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeEval.classification.perClass.map((pc) => (
                          <tr key={pc.label} className="border-b border-[#EDF2EE]">
                            <td className="py-1.5 font-bold text-[#14213D]">{pc.label}</td>
                            <td className="py-1.5">{(pc.precision * 100).toFixed(1)}%</td>
                            <td className="py-1.5">{(pc.recall * 100).toFixed(1)}%</td>
                            <td className="py-1.5">{(pc.f1 * 100).toFixed(1)}%</td>
                            <td className="py-1.5">{pc.support}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </ExperimentPanel>
          </div>
        </div>
      ) : null}

      {/* REGRESSION */}
      {activeEval?.regression ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 font-mono text-xs">
            {[
              ['RMSE', activeEval.regression.rmse.toFixed(3), `Baseline: ${activeEval.regression.baselineMeanRmse.toFixed(3)}`],
              ['MAE', activeEval.regression.mae.toFixed(3), `Median base: ${activeEval.regression.baselineMedianMae.toFixed(3)}`],
              ['MSE', activeEval.regression.mse.toFixed(3), 'Squared error'],
              ['R² Score', activeEval.regression.r2 !== null ? activeEval.regression.r2.toFixed(3) : 'N/A', 'Explained variance'],
            ].map(([k, v, sub]) => (
              <div key={String(k)} className="rounded-[10px] sm:rounded-[12px] border border-[#DCE4DF] bg-white p-2.5 sm:p-3.5">
                <p className="text-[10px] text-[#52615D] uppercase truncate">{k}</p>
                <p className="text-lg sm:text-xl font-extrabold text-[#14213D] tabular-nums">{v}</p>
                <p className="text-[10px] text-[#086B57] mt-0.5 truncate">{sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
            <ExperimentPanel className="lg:col-span-7 !p-3 sm:!p-5 space-y-2">
              <p className="text-xs font-extrabold text-[#14213D]">Actual vs Predicted</p>
              <div className="h-44 sm:h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                    <XAxis dataKey="actual" name="Actual" type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="predicted" name="Predicted" type="number" tick={{ fontSize: 10 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter data={activeEval.regression.actualVsPredicted} fill="#086B57" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </ExperimentPanel>

            <ExperimentPanel className="lg:col-span-5 space-y-2">
              <p className="text-xs font-extrabold text-[#14213D]">Largest Prediction Errors</p>
              <div className="space-y-1.5 text-xs font-mono">
                {activeEval.regression.largestErrors.map((er) => (
                  <div key={er.rowIndex} className="flex justify-between rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5">
                    <span>Row #{er.rowIndex + 1}</span>
                    <span>Act {er.actual.toFixed(1)} → Pred {er.predicted.toFixed(1)}</span>
                    <strong className="text-[#9A3412]">Δ {er.absError.toFixed(1)}</strong>
                  </div>
                ))}
              </div>
            </ExperimentPanel>
          </div>
        </div>
      ) : null}

      {/* CLUSTERING */}
      {activeEval?.clustering ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
            <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3.5">
              <p className="text-[10px] text-[#52615D]">CLUSTERS</p>
              <p className="text-xl font-extrabold text-[#14213D]">{activeEval.clustering.clusterCount}</p>
            </div>
            <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3.5">
              <p className="text-[10px] text-[#52615D]">SILHOUETTE SCORE</p>
              <p className="text-xl font-extrabold text-[#086B57]">
                {activeEval.clustering.silhouetteScore !== null ? activeEval.clustering.silhouetteScore.toFixed(3) : 'N/A'}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3.5">
              <p className="text-[10px] text-[#52615D]">INERTIA / NOISE</p>
              <p className="text-xl font-extrabold text-[#14213D]">
                {activeEval.clustering.inertia !== null ? activeEval.clustering.inertia.toFixed(1) : `${activeEval.clustering.noiseCount} noise`}
              </p>
            </div>
          </div>

          <ExperimentPanel className="space-y-2">
            <p className="text-xs font-extrabold text-[#14213D]">
              2D Feature Space View ({activeEval.clustering.points2D[0]?.xLabel} vs {activeEval.clustering.points2D[0]?.yLabel})
            </p>
            {activeEval.clustering.points2D[0]?.isProjected ? (
              <p className="text-[11px] font-mono text-[#52615D]">
                Note: Clustering ran across all scaled features; this plot displays the first two scaled axes for inspection.
              </p>
            ) : null}
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                  <XAxis dataKey="x" type="number" tick={{ fontSize: 10 }} />
                  <YAxis dataKey="y" type="number" tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Scatter data={activeEval.clustering.points2D} fill="#086B57" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </ExperimentPanel>
        </div>
      ) : null}

      {/* EXPLAINABILITY SECTION */}
      {model.problemType !== 'clustering' ? (
        <ExperimentPanel className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Why did the model predict this? (Explainable ML)</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-2">
              <p className="text-xs font-extrabold text-[#14213D]">Global Feature Importance</p>
              <p className="text-[11px] text-[#52615D]">
                Measures how strongly each feature influences model behaviour ({globalImp[0]?.method ?? 'permutation'}) — never proof of causation.
              </p>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={globalImp} layout="vertical" margin={{ left: 20 }}>
                    <XAxis type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="feature" width={110} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="importance" fill="#086B57" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {localExplanation ? (
              <div className="lg:col-span-6 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 space-y-2 text-xs">
                <p className="font-extrabold text-[#14213D]">{localExplanation.method}</p>
                <p className="text-[#334155]">{localExplanation.summary}</p>
                {localExplanation.decisionPath ? (
                  <div className="font-mono text-[11px] space-y-0.5 text-[#086B57]">
                    {localExplanation.decisionPath.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                ) : null}
                <div className="space-y-1 max-h-36 overflow-y-auto font-mono text-[11px]">
                  {localExplanation.items.slice(0, 6).map((item) => (
                    <div key={item.feature} className="flex justify-between gap-2 border-b border-[#DCE4DF] pb-1">
                      <span className="truncate text-[#14213D]">{item.feature} ({item.value})</span>
                      <strong className={item.contribution >= 0 ? 'text-[#086B57]' : 'text-[#9A3412]'}>
                        {item.contribution >= 0 ? '+' : ''}
                        {item.contribution.toFixed(3)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </ExperimentPanel>
      ) : null}
    </div>
  );
};
