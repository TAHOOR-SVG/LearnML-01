import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, CheckCircle2, LoaderCircle, Play, RotateCcw, Sparkles, Square } from 'lucide-react';
import type {
  AlgorithmId,
  DataColumn,
  DataRow,
  HyperparameterValue,
  ModelArtifact,
  ProblemType,
  SplitConfig,
  SplitStrategy,
} from '../types/studio';
import {
  getAlgorithmSpec,
  getAlgorithmsForProblem,
  getDefaultHyperparameters,
} from '../algorithms/registry';
import { computeDatasetSplit, suggestProblemType } from '../training/splitting';
import type { TrainingStatus } from '../hooks/StudioContext';
import { ExperimentPanel, PrimaryButton, ResultPanel, SecondaryButton } from '../../components/ui/DesignSystem';

interface ConfigureAndTrainPanelProps {
  mode: 'configure' | 'train';
  rows: DataRow[];
  columns: DataColumn[];
  problemType: ProblemType;
  targetColumn: string | null;
  algorithmId: AlgorithmId;
  hyperparameters: HyperparameterValue;
  split: SplitConfig;
  featureCount: number;
  activeModel?: ModelArtifact;
  modelStaleReason?: string | null;
  trainingStatus: TrainingStatus;
  onUpdateConfig: (patch: {
    problemType?: ProblemType;
    targetColumn?: string | null;
    algorithmId?: AlgorithmId;
    hyperparameters?: HyperparameterValue;
    split?: SplitConfig;
  }, invalidateReason: string) => void;
  onStartTraining: () => void;
  onCancelTraining: () => void;
  onResetHyperparams: () => void;
}

const TRAINING_STAGES = [
  'Preparing Data',
  'Splitting dataset',
  'Fitting preprocessing pipeline (train only)',
  'Training model',
  'Evaluating held-out splits',
  'Ready for Evaluation',
];

export const ConfigureAndTrainPanel: React.FC<ConfigureAndTrainPanelProps> = ({
  mode,
  rows,
  columns,
  problemType,
  targetColumn,
  algorithmId,
  hyperparameters,
  split,
  featureCount,
  activeModel,
  modelStaleReason,
  trainingStatus,
  onUpdateConfig,
  onStartTraining,
  onCancelTraining,
  onResetHyperparams,
}) => {
  const [configLevel, setConfigLevel] = useState<'beginner' | 'advanced'>('beginner');
  const suggestion = useMemo(
    () => suggestProblemType(columns, targetColumn),
    [columns, targetColumn],
  );
  const compatibleAlgos = useMemo(
    () => getAlgorithmsForProblem(problemType),
    [problemType],
  );
  const currentSpec = getAlgorithmSpec(algorithmId);
  const previewSplit = useMemo(
    () => computeDatasetSplit(rows, problemType === 'clustering' ? null : targetColumn, problemType, split),
    [rows, targetColumn, problemType, split],
  );

  const handleProblemTypeChange = (nextType: ProblemType) => {
    const nextAlgos = getAlgorithmsForProblem(nextType);
    const nextAlgo = nextAlgos[0].id;
    onUpdateConfig(
      {
        problemType: nextType,
        targetColumn: nextType === 'clustering' ? null : targetColumn ?? columns[columns.length - 1]?.name ?? null,
        algorithmId: nextAlgo,
        hyperparameters: getDefaultHyperparameters(nextAlgo),
        split:
          nextType === 'clustering'
            ? { ...split, trainRatio: 1, valRatio: 0, testRatio: 0, strategy: 'random' }
            : { ...split, trainRatio: 0.7, valRatio: 0.15, testRatio: 0.15, strategy: nextType === 'classification' ? 'stratified' : 'random' },
      },
      'Problem type changed — please retrain model.',
    );
  };

  const setPresetSplit = (tr: number, va: number, te: number) => {
    onUpdateConfig(
      { split: { ...split, trainRatio: tr, valRatio: va, testRatio: te } },
      'Dataset split ratio changed — retrain required.',
    );
  };

  if (mode === 'configure') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Problem Type, Target & Algorithm */}
          <ExperimentPanel className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#14213D]">Problem Type &amp; Algorithm</h3>
              <div className="inline-flex rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setConfigLevel('beginner')}
                  className={`px-2.5 py-1 rounded-[7px] font-bold cursor-pointer ${
                    configLevel === 'beginner' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
                  }`}
                >
                  Beginner
                </button>
                <button
                  type="button"
                  onClick={() => setConfigLevel('advanced')}
                  className={`px-2.5 py-1 rounded-[7px] font-bold cursor-pointer ${
                    configLevel === 'advanced' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
                  }`}
                >
                  Advanced
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-xs">
              {(['classification', 'regression', 'clustering'] as ProblemType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => handleProblemTypeChange(pt)}
                  className={`rounded-[10px] sm:rounded-[11px] border p-2 sm:p-3 text-left cursor-pointer ${
                    problemType === pt
                      ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                      : 'border-[#DCE4DF] bg-white text-[#334155]'
                  }`}
                >
                  <p className="font-extrabold capitalize truncate text-[11px] sm:text-xs">{pt}</p>
                  <p className="hidden sm:block text-[11px] text-[#52615D] mt-0.5">
                    {pt === 'classification'
                      ? 'Predict category'
                      : pt === 'regression'
                        ? 'Predict number'
                        : 'Discover groups'}
                  </p>
                </button>
              ))}
            </div>

            {problemType !== 'clustering' ? (
              <div className="space-y-1.5 text-xs">
                <label className="font-bold text-[#14213D] block">Target Column (What to predict)</label>
                <select
                  value={targetColumn ?? ''}
                  onChange={(e) =>
                    onUpdateConfig(
                      { targetColumn: e.target.value },
                      `Target changed to "${e.target.value}" — retrain required.`,
                    )
                  }
                  className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 font-mono font-semibold"
                >
                  {columns.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.uniqueCount} unique)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#086B57] font-mono">Suggestion: {suggestion.reason}</p>
              </div>
            ) : (
              <div className="rounded-[10px] border border-[#E5CF8B] bg-[#FFF6D9] px-3 py-2 text-xs text-[#92400E]">
                Clustering is unsupervised — no target label is used, and accuracy metrics will never be shown.
              </div>
            )}

            {/* Algorithm Cards */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#14213D]">Select Algorithm</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {compatibleAlgos.map((algo) => {
                  const active = algo.id === algorithmId;
                  return (
                    <button
                      key={algo.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig(
                          {
                            algorithmId: algo.id,
                            hyperparameters: getDefaultHyperparameters(algo.id),
                          },
                          `Algorithm switched to ${algo.label} — retrain required.`,
                        )
                      }
                      className={`rounded-[12px] border p-3 text-left space-y-1 cursor-pointer transition-colors ${
                        active
                          ? 'border-[#086B57] bg-[#E8F6F0]/75'
                          : 'border-[#DCE4DF] bg-white hover:border-[#086B57]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#14213D]">{algo.label}</span>
                        {algo.visualiserRoute ? (
                          <Link
                            to={algo.visualiserRoute}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[10px] font-mono text-[#086B57] hover:underline shrink-0"
                          >
                            Visualise →
                          </Link>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-[#334155] leading-snug">{algo.beginnerSummary}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hyperparameters */}
            {configLevel === 'advanced' ? (
              <div className="pt-3 border-t border-[#DCE4DF] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#14213D]">
                    Hyperparameters · {currentSpec.label}
                  </p>
                  <button
                    type="button"
                    onClick={onResetHyperparams}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52615D] hover:text-[#14213D] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset defaults</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {currentSpec.hyperparameters.map((spec) => (
                    <label key={spec.key} className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 space-y-1">
                      <div className="flex items-center justify-between font-bold text-[#14213D]">
                        <span>{spec.label}</span>
                        <span className="font-mono text-[#086B57]">
                          {String(hyperparameters[spec.key] ?? spec.defaultValue)}
                        </span>
                      </div>
                      {spec.type === 'number' ? (
                        <input
                          type="range"
                          min={spec.min}
                          max={spec.max}
                          step={spec.step}
                          value={Number(hyperparameters[spec.key] ?? spec.defaultValue)}
                          onChange={(e) =>
                            onUpdateConfig(
                              {
                                hyperparameters: {
                                  ...hyperparameters,
                                  [spec.key]: Number(e.target.value),
                                },
                              },
                              `Hyperparameter "${spec.label}" changed — retrain required.`,
                            )
                          }
                          className="w-full accent-[#086B57]"
                        />
                      ) : spec.type === 'select' ? (
                        <select
                          value={String(hyperparameters[spec.key] ?? spec.defaultValue)}
                          onChange={(e) =>
                            onUpdateConfig(
                              {
                                hyperparameters: {
                                  ...hyperparameters,
                                  [spec.key]: e.target.value,
                                },
                              },
                              `Hyperparameter "${spec.label}" changed — retrain required.`,
                            )
                          }
                          className="w-full rounded-[7px] border border-[#DCE4DF] bg-white px-2 py-1"
                        >
                          {spec.options?.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="checkbox"
                          checked={Boolean(hyperparameters[spec.key] ?? spec.defaultValue)}
                          onChange={(e) =>
                            onUpdateConfig(
                              {
                                hyperparameters: {
                                  ...hyperparameters,
                                  [spec.key]: e.target.checked,
                                },
                              },
                              `Hyperparameter "${spec.label}" changed — retrain required.`,
                            )
                          }
                          className="accent-[#086B57]"
                        />
                      )}
                      <p className="text-[10px] text-[#52615D]">{spec.effectHint}</p>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 py-2.5 text-xs text-[#334155]">
                <strong>Beginner Mode:</strong> Recommended defaults selected for {currentSpec.label}. Switch to{' '}
                <strong>Advanced</strong> above to tune parameters.
              </div>
            )}
          </ExperimentPanel>

          {/* Right: Data Splitting & Validation */}
          <ExperimentPanel className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-extrabold text-[#14213D]">Data Splitting &amp; Validation</h3>

            {problemType === 'clustering' ? (
              <p className="text-xs text-[#334155]">
                Clustering evaluates all <strong>{previewSplit.train.length}</strong> valid records together without a held-out label split.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    [0.6, 0.2, 0.2, '60 / 20 / 20'],
                    [0.7, 0.15, 0.15, '70 / 15 / 15'],
                    [0.8, 0.1, 0.1, '80 / 10 / 10'],
                  ].map(([tr, va, te, lbl]) => (
                    <button
                      key={String(lbl)}
                      type="button"
                      onClick={() => setPresetSplit(Number(tr), Number(va), Number(te))}
                      className={`px-2.5 py-1.5 rounded-[8px] border font-mono font-bold cursor-pointer ${
                        Math.abs(split.trainRatio - Number(tr)) < 0.01
                          ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                          : 'bg-white border-[#DCE4DF] text-[#334155]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {/* Proportional Visual Bar */}
                <div className="space-y-1.5">
                  <div className="flex h-4 w-full rounded-full overflow-hidden border border-[#DCE4DF]">
                    <div
                      style={{ width: `${split.trainRatio * 100}%` }}
                      className="bg-[#086B57]"
                      title={`Train: ${previewSplit.train.length}`}
                    />
                    <div
                      style={{ width: `${split.valRatio * 100}%` }}
                      className="bg-[#C4EF91]"
                      title={`Validation: ${previewSplit.val.length}`}
                    />
                    <div
                      style={{ width: `${split.testRatio * 100}%` }}
                      className="bg-[#14213D]"
                      title={`Test: ${previewSplit.test.length}`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-center">
                    <div className="rounded-[8px] border border-[#BCD2C7] bg-[#E8F6F0] py-1.5">
                      <span className="text-[#086B57] font-bold block">Train</span>
                      <strong>{previewSplit.train.length} rows</strong>
                    </div>
                    <div className="rounded-[8px] border border-[#94C66A] bg-[#C4EF91]/35 py-1.5">
                      <span className="text-[#143A25] font-bold block">Val</span>
                      <strong>{previewSplit.val.length} rows</strong>
                    </div>
                    <div className="rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] py-1.5">
                      <span className="text-[#14213D] font-bold block">Test</span>
                      <strong>{previewSplit.test.length} rows</strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-bold text-[#14213D]">Split Strategy</span>
                    <select
                      value={split.strategy}
                      onChange={(e) =>
                        onUpdateConfig(
                          { split: { ...split, strategy: e.target.value as SplitStrategy } },
                          'Split strategy changed — retrain required.',
                        )
                      }
                      className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5"
                    >
                      <option value="stratified">Stratified (keep class balance)</option>
                      <option value="random">Random Shuffled</option>
                      <option value="chronological">Chronological (ordered)</option>
                      <option value="group">Group-Aware</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-bold text-[#14213D]">Random Seed</span>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={split.seed}
                      onChange={(e) =>
                        onUpdateConfig(
                          { split: { ...split, seed: Number(e.target.value) || 42 } },
                          'Split seed changed — retrain required.',
                        )
                      }
                      className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 font-mono"
                    />
                  </label>
                </div>

                {previewSplit.warnings.length > 0 ? (
                  <div className="rounded-[10px] border border-[#E5CF8B] bg-[#FFF6D9] px-3 py-2 text-[11px] text-[#92400E]">
                    {previewSplit.warnings.map((w, i) => (
                      <p key={i}>• {w}</p>
                    ))}
                  </div>
                ) : null}

                <p className="text-[11px] text-[#52615D]">
                  Keep the <strong>Test</strong> split untouched while comparing algorithms or tuning hyperparameters.
                </p>
              </>
            )}

            <div className="pt-2 border-t border-[#DCE4DF]">
              <Link
                to="/studio/compare"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Not sure which algorithm fits? Run AutoML &amp; Compare →</span>
              </Link>
            </div>
          </ExperimentPanel>
        </div>
      </div>
    );
  }

  /* STAGE 05: LIVE TRAINING EXPERIENCE */
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-start">
        <ExperimentPanel className="lg:col-span-7 !p-3.5 sm:!p-5 space-y-3.5 sm:space-y-5">
          <div>
            <p className="hidden sm:block text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Stage 05 · Local Browser Training Worker
            </p>
            <h2 className="text-xl sm:text-[28px] font-extrabold tracking-tight text-[#14213D]">
              Watch your model <span className="editorial-accent">learn.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!trainingStatus.isTraining ? (
              <PrimaryButton onClick={onStartTraining}>
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>{activeModel ? 'Retrain Model' : 'Start Training'}</span>
              </PrimaryButton>
            ) : (
              <SecondaryButton onClick={onCancelTraining}>
                <Square className="w-4 h-4 text-[#9D174D]" aria-hidden="true" />
                <span>Cancel Training</span>
              </SecondaryButton>
            )}
            <SecondaryButton onClick={onResetHyperparams} disabled={trainingStatus.isTraining} size="sm">
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </SecondaryButton>
          </div>

          {trainingStatus.error ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[#EABBC9] bg-[#FCEBF2] p-3 text-xs text-[#9D174D] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{trainingStatus.error}</span>
            </div>
          ) : null}

          {/* Loss Curve (real iterative training only) */}
          {activeModel?.lossHistory && activeModel.lossHistory.length > 1 ? (
            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 sm:p-3.5 space-y-2">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                Optimisation Loss ({activeModel.algorithmLabel})
              </p>
              <div className="h-40 sm:h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={activeModel.lossHistory}>
                    <XAxis dataKey="iteration" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="loss" stroke="#086B57" strokeWidth={2.4} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}

          {/* Pipeline Progress Steps */}
          <ol className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
            {TRAINING_STAGES.map((st, idx) => {
              const curIdx = TRAINING_STAGES.indexOf(trainingStatus.stageLabel);
              const done =
                (!trainingStatus.isTraining && activeModel && !modelStaleReason) ||
                (curIdx >= 0 && idx < curIdx);
              const active = trainingStatus.isTraining && trainingStatus.stageLabel === st;
              return (
                <li
                  key={st}
                  className={`flex items-center gap-1.5 sm:gap-2 rounded-[10px] border px-2.5 py-1.5 sm:px-3 sm:py-2 font-semibold ${
                    active
                      ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                      : done
                        ? 'border-[#BCD2C7] bg-white text-[#14213D]'
                        : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#52615D]'
                  }`}
                >
                  {active ? (
                    <LoaderCircle className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  ) : done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#086B57] shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-[#CBD5E1] shrink-0" />
                  )}
                  <span className="truncate">{st}</span>
                </li>
              );
            })}
          </ol>
        </ExperimentPanel>

        <ResultPanel tone="mint" className="lg:col-span-5 space-y-3">
          <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
            Training Summary (Real Values)
          </p>
          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
            {[
              ['Algorithm', currentSpec.label],
              ['Train Rows', previewSplit.train.length],
              ['Val Rows', previewSplit.val.length],
              ['Features', featureCount],
              ['Elapsed', `${trainingStatus.elapsedMs || activeModel?.trainingTimeMs || 0} ms`],
              ['Status', trainingStatus.isTraining ? 'Running…' : modelStaleReason ? 'Needs Retrain' : activeModel ? 'Trained' : 'Ready'],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
                <span className="text-[10px] text-[#52615D] block">{k}</span>
                <strong className="text-[#14213D] text-xs break-words">{v}</strong>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#334155] leading-relaxed">
            Closed-form algorithms (OLS, Ridge, Naive Bayes) finish in milliseconds without fake percentage bars; iterative algorithms report genuine loss history.
          </p>
        </ResultPanel>
      </div>
    </div>
  );
};
