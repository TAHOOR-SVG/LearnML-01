import { createSeededRng } from '../services/visualiserStorage';
import type { SimulationStep } from '../types/visualiser';
import {
  routeSampleThroughTree,
  trainDecisionTree,
  type DecisionDataset,
  type DecisionNode,
  type ImpurityMetric,
} from './decisionTree';

export interface ForestTreeEntry {
  treeIndex: number;
  root: DecisionNode;
  bootstrapIndices: number[];
  oobCount: number;
  treeAccuracyOnDataset: number;
  nodeCount: number;
}

export interface RandomForestModel {
  trees: ForestTreeEntry[];
  metric: ImpurityMetric;
  maxDepth: number;
  maxFeatures: number;
  ensembleAccuracy: number;
  singleTreeAccuracy: number;
}

export interface ForestVoteSummary {
  prediction: string;
  voteCounts: Record<string, number>;
  totalTrees: number;
  voteFraction: number;
  perTreePredictions: Array<{
    treeIndex: number;
    prediction: string;
    pathNodeIds: string[];
  }>;
}

export function trainRandomForest(
  dataset: DecisionDataset,
  options: {
    nTrees: number;
    maxDepth: number;
    metric?: ImpurityMetric;
    seed?: number;
    maxFeatures?: number;
  },
): RandomForestModel {
  const nTrees = Math.max(1, Math.min(15, Math.round(options.nTrees)));
  const maxDepth = Math.max(1, Math.min(6, Math.round(options.maxDepth)));
  const metric = options.metric ?? 'gini';
  const maxFeatures =
    options.maxFeatures ?? Math.max(1, Math.floor(Math.sqrt(dataset.features.length)));
  const rng = createSeededRng(options.seed ?? 2026);
  const n = dataset.rows.length;

  const trees: ForestTreeEntry[] = [];
  for (let t = 0; t < nTrees; t++) {
    const bootstrapIndices: number[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(rng() * n);
      bootstrapIndices.push(idx);
      seen.add(idx);
    }
    const bootRows = bootstrapIndices.map((idx) => dataset.rows[idx]);
    const trained = trainDecisionTree(dataset, bootRows, {
      metric,
      maxDepth,
      minSamplesLeaf: 1,
      maxFeatures,
      rng,
    });
    const fullCorrect = dataset.rows.filter(
      (r) => routeSampleThroughTree(trained.root, r.values).prediction === r.label,
    ).length;

    trees.push({
      treeIndex: t + 1,
      root: trained.root,
      bootstrapIndices,
      oobCount: n - seen.size,
      treeAccuracyOnDataset: n > 0 ? fullCorrect / n : 0,
      nodeCount: trained.nodeCount,
    });
  }

  const singleTree = trainDecisionTree(dataset, dataset.rows, {
    metric,
    maxDepth,
    minSamplesLeaf: 1,
  });

  const model: RandomForestModel = {
    trees,
    metric,
    maxDepth,
    maxFeatures,
    ensembleAccuracy: 0,
    singleTreeAccuracy: singleTree.accuracy,
  };

  const correct = dataset.rows.filter(
    (r) => predictRandomForest(model, r.values, dataset.classes).prediction === r.label,
  ).length;
  model.ensembleAccuracy = n > 0 ? correct / n : 0;

  return model;
}

export function predictRandomForest(
  model: RandomForestModel,
  sample: Record<string, number | string>,
  classes: string[],
  limitTrees?: number,
): ForestVoteSummary {
  const activeTrees =
    typeof limitTrees === 'number' ? model.trees.slice(0, limitTrees) : model.trees;
  const voteCounts: Record<string, number> = {};
  for (const c of classes) voteCounts[c] = 0;

  const perTreePredictions = activeTrees.map((entry) => {
    const routed = routeSampleThroughTree(entry.root, sample);
    voteCounts[routed.prediction] = (voteCounts[routed.prediction] ?? 0) + 1;
    return {
      treeIndex: entry.treeIndex,
      prediction: routed.prediction,
      pathNodeIds: routed.pathNodeIds,
    };
  });

  let prediction = classes[0] ?? 'Unknown';
  let topVotes = -1;
  for (const [cls, count] of Object.entries(voteCounts)) {
    if (count > topVotes) {
      topVotes = count;
      prediction = cls;
    }
  }

  const totalTrees = activeTrees.length;
  return {
    prediction,
    voteCounts,
    totalTrees,
    voteFraction: totalTrees > 0 ? topVotes / totalTrees : 0,
    perTreePredictions,
  };
}

export function buildRandomForestSteps(
  model: RandomForestModel,
  sample: Record<string, number | string>,
  classes: string[],
): SimulationStep<ForestVoteSummary>[] {
  return model.trees.map((_, idx) => {
    const count = idx + 1;
    const summary = predictRandomForest(model, sample, classes, count);
    const lastVote = summary.perTreePredictions[idx]?.prediction ?? '?';
    const isFinal = count === model.trees.length;
    return {
      stepIndex: idx,
      iteration: count,
      title: isFinal
        ? `Final Ensemble Vote (${count}/${model.trees.length} trees)`
        : `Tree #${count} Casts Vote: ${lastVote}`,
      explanation: `Tree #${count} predicted "${lastVote}". Running majority: ${summary.prediction} (${Object.entries(
        summary.voteCounts,
      )
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ')}).`,
      hinglishExplanation: `Tree #${count} ne "${lastVote}" vote diya. Ab tak majority "${summary.prediction}" hai.`,
      parameters: { treesCounted: count, maxDepth: model.maxDepth },
      calculatedValues: {
        predicted: summary.prediction,
        voteSharePct: Math.round(summary.voteFraction * 100),
      },
      state: summary,
      terminated: isFinal,
      terminationReason: isFinal ? 'completed' : undefined,
    };
  });
}
