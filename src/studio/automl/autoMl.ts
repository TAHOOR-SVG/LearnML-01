import type {
  AlgorithmId,
  AutoMLTrial,
  DataColumn,
  DataRow,
  HyperparameterValue,
  PipelineConfig,
  ProblemType,
} from '../types/studio';
import { getAlgorithmSpec } from '../algorithms/registry';
import { trainModelArtifact } from '../algorithms/mlEngine';
import { evaluateSplit } from '../evaluation/metrics';
import { fitPipeline } from '../preprocessing/pipeline';

export interface AutoMLCandidate {
  algorithmId: AlgorithmId;
  hyperparameters: HyperparameterValue;
}

export function getAutoMLCandidates(
  problemType: ProblemType,
  mode: 'quick' | 'standard',
): AutoMLCandidate[] {
  if (problemType === 'classification') {
    const quick: AutoMLCandidate[] = [
      { algorithmId: 'logistic-regression', hyperparameters: { learningRate: 0.2, iterations: 180, l2: 0.1 } },
      { algorithmId: 'knn-classifier', hyperparameters: { k: 5, metric: 'euclidean', weighted: true } },
      { algorithmId: 'decision-tree-classifier', hyperparameters: { maxDepth: 4, minSamplesLeaf: 2, criterion: 'gini' } },
      { algorithmId: 'naive-bayes-gaussian', hyperparameters: { varSmoothing: 0.001 } },
      { algorithmId: 'random-forest-classifier', hyperparameters: { nTrees: 20, maxDepth: 5, minSamplesLeaf: 2, seed: 42 } },
    ];
    if (mode === 'quick') return quick;
    return [
      ...quick,
      { algorithmId: 'logistic-regression', hyperparameters: { learningRate: 0.25, iterations: 260, l2: 0.5 } },
      { algorithmId: 'knn-classifier', hyperparameters: { k: 9, metric: 'manhattan', weighted: true } },
      { algorithmId: 'decision-tree-classifier', hyperparameters: { maxDepth: 6, minSamplesLeaf: 2, criterion: 'entropy' } },
      { algorithmId: 'random-forest-classifier', hyperparameters: { nTrees: 30, maxDepth: 6, minSamplesLeaf: 2, seed: 42 } },
      { algorithmId: 'linear-svm', hyperparameters: { c: 1.5, learningRate: 0.05, iterations: 200 } },
    ];
  }

  if (problemType === 'regression') {
    const quick: AutoMLCandidate[] = [
      { algorithmId: 'linear-regression', hyperparameters: { fitIntercept: true } },
      { algorithmId: 'ridge-regression', hyperparameters: { alpha: 1.0, fitIntercept: true } },
      { algorithmId: 'knn-regressor', hyperparameters: { k: 5, metric: 'euclidean', weighted: true } },
      { algorithmId: 'decision-tree-regressor', hyperparameters: { maxDepth: 4, minSamplesLeaf: 3 } },
      { algorithmId: 'random-forest-regressor', hyperparameters: { nTrees: 20, maxDepth: 5, minSamplesLeaf: 2, seed: 42 } },
    ];
    if (mode === 'quick') return quick;
    return [
      ...quick,
      { algorithmId: 'ridge-regression', hyperparameters: { alpha: 10.0, fitIntercept: true } },
      { algorithmId: 'knn-regressor', hyperparameters: { k: 9, metric: 'manhattan', weighted: true } },
      { algorithmId: 'decision-tree-regressor', hyperparameters: { maxDepth: 6, minSamplesLeaf: 2 } },
      { algorithmId: 'random-forest-regressor', hyperparameters: { nTrees: 30, maxDepth: 6, minSamplesLeaf: 2, seed: 42 } },
    ];
  }

  // Clustering
  const quick: AutoMLCandidate[] = [
    { algorithmId: 'k-means', hyperparameters: { k: 2, init: 'kmeans++', maxIterations: 60, seed: 42 } },
    { algorithmId: 'k-means', hyperparameters: { k: 3, init: 'kmeans++', maxIterations: 60, seed: 42 } },
    { algorithmId: 'k-means', hyperparameters: { k: 4, init: 'kmeans++', maxIterations: 60, seed: 42 } },
  ];
  if (mode === 'quick') return quick;
  return [
    ...quick,
    { algorithmId: 'k-means', hyperparameters: { k: 5, init: 'kmeans++', maxIterations: 60, seed: 42 } },
    { algorithmId: 'dbscan', hyperparameters: { eps: 0.9, minPts: 4 } },
  ];
}

export interface RunAutoMLInput {
  problemType: ProblemType;
  metricName: 'accuracy' | 'f1Macro' | 'rocAuc' | 'rmse' | 'mae' | 'r2' | 'silhouette';
  mode: 'quick' | 'standard';
  maxSeconds?: number;
  allRows: DataRow[];
  columns: DataColumn[];
  pipelineConfig: PipelineConfig;
  trainIndices: number[];
  valIndices: number[];
  datasetMeta: { datasetId: string; datasetName: string; datasetVersion: string };
  shouldCancel?: () => boolean;
  onTrial?: (trial: AutoMLTrial, completed: number, total: number) => void;
}

export function isHigherBetterMetric(metric: RunAutoMLInput['metricName']): boolean {
  return metric !== 'rmse' && metric !== 'mae';
}

export function runBoundedAutoML(input: RunAutoMLInput): {
  trials: AutoMLTrial[];
  bestTrial: AutoMLTrial | null;
  stoppedEarly: boolean;
} {
  const candidates = getAutoMLCandidates(input.problemType, input.mode);
  const trials: AutoMLTrial[] = [];
  const startAll = performance.now();
  const maxMs = (input.maxSeconds ?? 15) * 1000;
  let stoppedEarly = false;

  const trainRows = input.trainIndices.map((i) => input.allRows[i]);
  const fittedPipe = fitPipeline(trainRows, input.columns, input.pipelineConfig, input.problemType);

  candidates.forEach((cand, idx) => {
    if (stoppedEarly) return;
    if (input.shouldCancel?.() || performance.now() - startAll > maxMs) {
      stoppedEarly = true;
      return;
    }

    const spec = getAlgorithmSpec(cand.algorithmId);
    const t0 = performance.now();
    try {
      const model = trainModelArtifact({
        problemType: input.problemType,
        algorithmId: cand.algorithmId,
        hyperparameters: cand.hyperparameters,
        pipeline: fittedPipe,
        trainRows,
        valRowCount: input.valIndices.length,
        testRowCount: 0,
        datasetMeta: input.datasetMeta,
      });

      const evalTargetIdx = input.valIndices.length > 0 ? input.valIndices : input.trainIndices;
      const evalRes = evaluateSplit(
        model,
        input.allRows,
        evalTargetIdx,
        input.valIndices.length > 0 ? 'validation' : 'train',
      );

      let score = 0;
      if (input.problemType === 'classification' && evalRes.classification) {
        score =
          input.metricName === 'f1Macro'
            ? evalRes.classification.f1Macro
            : input.metricName === 'rocAuc'
              ? evalRes.classification.rocAuc ?? evalRes.classification.accuracy
              : evalRes.classification.accuracy;
      } else if (input.problemType === 'regression' && evalRes.regression) {
        score =
          input.metricName === 'mae'
            ? evalRes.regression.mae
            : input.metricName === 'r2'
              ? evalRes.regression.r2 ?? -Infinity
              : evalRes.regression.rmse;
      } else if (input.problemType === 'clustering' && evalRes.clustering) {
        score = evalRes.clustering.silhouetteScore ?? -1;
      }

      const trial: AutoMLTrial = {
        id: `trial-${idx + 1}`,
        algorithmId: cand.algorithmId,
        algorithmLabel: spec.label,
        hyperparameters: cand.hyperparameters,
        metricName: input.metricName,
        validationScore: Number.isFinite(score) ? Number(score.toFixed(4)) : 0,
        trainingTimeMs: Number((performance.now() - t0).toFixed(2)),
        status: 'completed',
      };
      trials.push(trial);
      input.onTrial?.(trial, idx + 1, candidates.length);
    } catch (err) {
      const trial: AutoMLTrial = {
        id: `trial-${idx + 1}`,
        algorithmId: cand.algorithmId,
        algorithmLabel: spec.label,
        hyperparameters: cand.hyperparameters,
        metricName: input.metricName,
        validationScore: 0,
        trainingTimeMs: Number((performance.now() - t0).toFixed(2)),
        status: 'failed',
        error: err instanceof Error ? err.message : 'Trial failed',
      };
      trials.push(trial);
      input.onTrial?.(trial, idx + 1, candidates.length);
    }
  });

  const valid = trials.filter((t) => t.status === 'completed');
  const higher = isHigherBetterMetric(input.metricName);
  const bestTrial =
    valid.length > 0
      ? [...valid].sort((a, b) =>
          higher ? b.validationScore - a.validationScore : a.validationScore - b.validationScore,
        )[0]
      : null;

  return { trials, bestTrial, stoppedEarly };
}
