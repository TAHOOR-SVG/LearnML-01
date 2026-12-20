import type { SimulationStep } from '../types/visualiser';

export type ImpurityMetric = 'gini' | 'entropy';
export type DecisionDatasetId = 'cricket' | 'fruit' | 'study';

export interface FeatureDef {
  name: string;
  kind: 'numeric' | 'categorical';
  unit?: string;
  categories?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export interface DecisionRow {
  id: string;
  values: Record<string, number | string>;
  label: string;
}

export interface DecisionDataset {
  id: DecisionDatasetId;
  name: string;
  description: string;
  features: FeatureDef[];
  rows: DecisionRow[];
  classes: string[];
  defaultQuery: Record<string, number | string>;
}

export interface SplitRule {
  featureName: string;
  kind: 'numeric' | 'categorical';
  threshold?: number; // numeric: <= threshold goes left
  category?: string; // categorical: === category goes left
  gain: number;
  leftLabel: string;
  rightLabel: string;
}

export interface DecisionNode {
  id: string;
  depth: number;
  total: number;
  counts: Record<string, number>;
  impurity: number;
  majorityClass: string;
  isLeaf: boolean;
  split?: SplitRule;
  left?: DecisionNode;
  right?: DecisionNode;
}

export interface TreeBuildTraceStep {
  nodeId: string;
  depth: number;
  action: 'split' | 'leaf';
  message: string;
  hinglishMessage: string;
}

export interface TreeRouteStep {
  nodeId: string;
  question: string;
  answer: string;
  branch: 'left' | 'right' | 'leaf';
}

export interface DecisionTreeResult {
  root: DecisionNode;
  metric: ImpurityMetric;
  trace: TreeBuildTraceStep[];
  accuracy: number;
  nodeCount: number;
  leafCount: number;
  maxActualDepth: number;
  pureLeafCount: number;
}

export const DECISION_DATASETS: Record<DecisionDatasetId, DecisionDataset> = {
  cricket: {
    id: 'cricket',
    name: 'Weekend Cricket Match',
    description: 'Predict whether friends play cricket (Yes / No) from weather observations.',
    features: [
      {
        name: 'Outlook',
        kind: 'categorical',
        categories: ['Sunny', 'Overcast', 'Rain'],
      },
      {
        name: 'Humidity',
        kind: 'numeric',
        unit: '%',
        min: 55,
        max: 96,
        step: 1,
      },
      {
        name: 'Temp',
        kind: 'numeric',
        unit: '°C',
        min: 18,
        max: 34,
        step: 1,
      },
      {
        name: 'Windy',
        kind: 'categorical',
        categories: ['No', 'Yes'],
      },
    ],
    classes: ['Yes', 'No'],
    defaultQuery: { Outlook: 'Sunny', Humidity: 82, Temp: 28, Windy: 'No' },
    rows: [
      { id: 'c1', values: { Outlook: 'Sunny', Temp: 30, Humidity: 85, Windy: 'No' }, label: 'No' },
      { id: 'c2', values: { Outlook: 'Sunny', Temp: 29, Humidity: 90, Windy: 'Yes' }, label: 'No' },
      { id: 'c3', values: { Outlook: 'Overcast', Temp: 28, Humidity: 78, Windy: 'No' }, label: 'Yes' },
      { id: 'c4', values: { Outlook: 'Rain', Temp: 22, Humidity: 92, Windy: 'No' }, label: 'Yes' },
      { id: 'c5', values: { Outlook: 'Rain', Temp: 20, Humidity: 80, Windy: 'No' }, label: 'Yes' },
      { id: 'c6', values: { Outlook: 'Rain', Temp: 19, Humidity: 70, Windy: 'Yes' }, label: 'No' },
      { id: 'c7', values: { Outlook: 'Overcast', Temp: 21, Humidity: 65, Windy: 'Yes' }, label: 'Yes' },
      { id: 'c8', values: { Outlook: 'Sunny', Temp: 25, Humidity: 95, Windy: 'No' }, label: 'No' },
      { id: 'c9', values: { Outlook: 'Sunny', Temp: 21, Humidity: 68, Windy: 'No' }, label: 'Yes' },
      { id: 'c10', values: { Outlook: 'Rain', Temp: 24, Humidity: 76, Windy: 'No' }, label: 'Yes' },
      { id: 'c11', values: { Outlook: 'Sunny', Temp: 24, Humidity: 66, Windy: 'Yes' }, label: 'Yes' },
      { id: 'c12', values: { Outlook: 'Overcast', Temp: 26, Humidity: 86, Windy: 'Yes' }, label: 'Yes' },
      { id: 'c13', values: { Outlook: 'Overcast', Temp: 29, Humidity: 72, Windy: 'No' }, label: 'Yes' },
      { id: 'c14', values: { Outlook: 'Rain', Temp: 23, Humidity: 88, Windy: 'Yes' }, label: 'No' },
    ],
  },
  fruit: {
    id: 'fruit',
    name: 'Fruit Sorter (Apple vs Orange)',
    description: 'Distinguish Apples and Oranges by weight, sweetness, and crunchiness.',
    features: [
      { name: 'Weight', kind: 'numeric', unit: 'g', min: 110, max: 240, step: 5 },
      { name: 'Sweetness', kind: 'numeric', unit: '/10', min: 3, max: 10, step: 1 },
      { name: 'Crunch', kind: 'numeric', unit: '/10', min: 1, max: 10, step: 1 },
    ],
    classes: ['Apple', 'Orange'],
    defaultQuery: { Weight: 165, Sweetness: 7, Crunch: 8 },
    rows: [
      { id: 'f1', values: { Weight: 150, Sweetness: 7, Crunch: 9 }, label: 'Apple' },
      { id: 'f2', values: { Weight: 165, Sweetness: 8, Crunch: 8 }, label: 'Apple' },
      { id: 'f3', values: { Weight: 140, Sweetness: 6, Crunch: 9 }, label: 'Apple' },
      { id: 'f4', values: { Weight: 175, Sweetness: 8, Crunch: 7 }, label: 'Apple' },
      { id: 'f5', values: { Weight: 135, Sweetness: 7, Crunch: 8 }, label: 'Apple' },
      { id: 'f6', values: { Weight: 155, Sweetness: 6, Crunch: 7 }, label: 'Apple' },
      { id: 'f7', values: { Weight: 195, Sweetness: 6, Crunch: 3 }, label: 'Orange' },
      { id: 'f8', values: { Weight: 210, Sweetness: 7, Crunch: 2 }, label: 'Orange' },
      { id: 'f9', values: { Weight: 185, Sweetness: 5, Crunch: 3 }, label: 'Orange' },
      { id: 'f10', values: { Weight: 220, Sweetness: 8, Crunch: 2 }, label: 'Orange' },
      { id: 'f11', values: { Weight: 205, Sweetness: 6, Crunch: 4 }, label: 'Orange' },
      { id: 'f12', values: { Weight: 170, Sweetness: 5, Crunch: 3 }, label: 'Orange' },
    ],
  },
  study: {
    id: 'study',
    name: 'Exam Outcome (with Borderline Noise)',
    description: 'Includes subtle noise so you can compare shallow (depth 2) vs overfitted (depth 5) trees.',
    features: [
      { name: 'StudyHours', kind: 'numeric', unit: 'h', min: 1, max: 10, step: 0.5 },
      { name: 'PracticeTests', kind: 'numeric', unit: '', min: 0, max: 8, step: 1 },
      { name: 'SleepHours', kind: 'numeric', unit: 'h', min: 4, max: 9, step: 0.5 },
    ],
    classes: ['Pass', 'Fail'],
    defaultQuery: { StudyHours: 5.5, PracticeTests: 3, SleepHours: 7 },
    rows: [
      { id: 's1', values: { StudyHours: 2.0, PracticeTests: 1, SleepHours: 6.0 }, label: 'Fail' },
      { id: 's2', values: { StudyHours: 2.5, PracticeTests: 1, SleepHours: 7.5 }, label: 'Fail' },
      { id: 's3', values: { StudyHours: 3.5, PracticeTests: 2, SleepHours: 5.0 }, label: 'Fail' },
      { id: 's4', values: { StudyHours: 4.0, PracticeTests: 1, SleepHours: 6.5 }, label: 'Fail' },
      { id: 's5', values: { StudyHours: 4.5, PracticeTests: 4, SleepHours: 7.0 }, label: 'Pass' },
      { id: 's6', values: { StudyHours: 5.0, PracticeTests: 2, SleepHours: 4.5 }, label: 'Fail' }, // tired outlier
      { id: 's7', values: { StudyHours: 5.5, PracticeTests: 3, SleepHours: 7.5 }, label: 'Pass' },
      { id: 's8', values: { StudyHours: 6.5, PracticeTests: 4, SleepHours: 7.0 }, label: 'Pass' },
      { id: 's9', values: { StudyHours: 7.0, PracticeTests: 2, SleepHours: 8.0 }, label: 'Pass' },
      { id: 's10', values: { StudyHours: 8.0, PracticeTests: 5, SleepHours: 7.0 }, label: 'Pass' },
      { id: 's11', values: { StudyHours: 8.5, PracticeTests: 6, SleepHours: 6.5 }, label: 'Pass' },
      { id: 's12', values: { StudyHours: 3.0, PracticeTests: 4, SleepHours: 8.0 }, label: 'Pass' },
    ],
  },
};

export function computeGini(counts: number[]): number {
  const total = counts.reduce((acc, c) => acc + c, 0);
  if (total <= 0) return 0;
  let sumSq = 0;
  for (const c of counts) {
    const p = c / total;
    sumSq += p * p;
  }
  return Math.max(0, 1 - sumSq);
}

export function computeEntropy(counts: number[]): number {
  const total = counts.reduce((acc, c) => acc + c, 0);
  if (total <= 0) return 0;
  let ent = 0;
  for (const c of counts) {
    if (c <= 0) continue;
    const p = c / total;
    ent -= p * Math.log2(p);
  }
  return Math.max(0, ent);
}

export function computeImpurity(counts: Record<string, number>, metric: ImpurityMetric): number {
  const arr = Object.values(counts);
  return metric === 'gini' ? computeGini(arr) : computeEntropy(arr);
}

function tallyClasses(rows: DecisionRow[], classes: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of classes) counts[c] = 0;
  for (const r of rows) {
    counts[r.label] = (counts[r.label] ?? 0) + 1;
  }
  return counts;
}

function pickMajority(counts: Record<string, number>, classes: string[]): string {
  let best = classes[0] ?? Object.keys(counts)[0] ?? 'Unknown';
  let bestCount = -1;
  for (const cls of Object.keys(counts)) {
    if (counts[cls] > bestCount) {
      bestCount = counts[cls];
      best = cls;
    }
  }
  return best;
}

export interface TrainTreeOptions {
  metric?: ImpurityMetric;
  maxDepth?: number;
  minSamplesLeaf?: number;
  maxFeatures?: number; // used by Random Forest feature subsampling
  rng?: () => number;
}

export function trainDecisionTree(
  dataset: DecisionDataset,
  rowsOverride?: DecisionRow[],
  options: TrainTreeOptions = {},
): DecisionTreeResult {
  const metric = options.metric ?? 'gini';
  const maxDepth = Math.max(1, Math.min(8, Math.round(options.maxDepth ?? 3)));
  const minSamplesLeaf = Math.max(1, Math.round(options.minSamplesLeaf ?? 1));
  const rows = rowsOverride ?? dataset.rows;
  const trace: TreeBuildTraceStep[] = [];
  let nodeCounter = 0;

  function selectCandidateFeatures(): FeatureDef[] {
    const all = dataset.features;
    if (!options.maxFeatures || options.maxFeatures >= all.length) {
      return all;
    }
    const rng = options.rng ?? Math.random;
    const pool = [...all];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, Math.max(1, options.maxFeatures));
  }

  function buildNode(subset: DecisionRow[], depth: number): DecisionNode {
    nodeCounter += 1;
    const id = `n-${nodeCounter}`;
    const counts = tallyClasses(subset, dataset.classes);
    const total = subset.length;
    const impurity = computeImpurity(counts, metric);
    const majorityClass = pickMajority(counts, dataset.classes);

    const stopReason =
      impurity <= 1e-9
        ? 'pure node'
        : depth >= maxDepth
          ? `max depth ${maxDepth}`
          : total < minSamplesLeaf * 2
            ? `fewer than ${minSamplesLeaf * 2} samples`
            : null;

    if (stopReason) {
      trace.push({
        nodeId: id,
        depth,
        action: 'leaf',
        message: `Leaf (${id}) predicts ${majorityClass} [${total} samples, ${stopReason}, ${metric}=${impurity.toFixed(3)}].`,
        hinglishMessage: `Leaf (${id}) ne ${majorityClass} predict kiya (${total} samples, ${stopReason}).`,
      });
      return { id, depth, total, counts, impurity, majorityClass, isLeaf: true };
    }

    const candidates = selectCandidateFeatures();
    let bestGain = 1e-9;
    let bestRule: SplitRule | null = null;
    let bestLeft: DecisionRow[] = [];
    let bestRight: DecisionRow[] = [];

    for (const feat of candidates) {
      if (feat.kind === 'numeric') {
        const vals = Array.from(
          new Set(subset.map((r) => Number(r.values[feat.name])).filter((v) => Number.isFinite(v))),
        ).sort((a, b) => a - b);

        for (let i = 0; i < vals.length - 1; i++) {
          const threshold = Number(((vals[i] + vals[i + 1]) / 2).toFixed(3));
          const left = subset.filter((r) => Number(r.values[feat.name]) <= threshold);
          const right = subset.filter((r) => Number(r.values[feat.name]) > threshold);
          if (left.length < minSamplesLeaf || right.length < minSamplesLeaf) continue;

          const impL = computeImpurity(tallyClasses(left, dataset.classes), metric);
          const impR = computeImpurity(tallyClasses(right, dataset.classes), metric);
          const weighted = (left.length / total) * impL + (right.length / total) * impR;
          const gain = impurity - weighted;

          if (gain > bestGain) {
            bestGain = gain;
            bestRule = {
              featureName: feat.name,
              kind: 'numeric',
              threshold,
              gain,
              leftLabel: `≤ ${threshold}${feat.unit ?? ''}`,
              rightLabel: `> ${threshold}${feat.unit ?? ''}`,
            };
            bestLeft = left;
            bestRight = right;
          }
        }
      } else {
        const cats = Array.from(new Set(subset.map((r) => String(r.values[feat.name]))));
        for (const cat of cats) {
          const left = subset.filter((r) => String(r.values[feat.name]) === cat);
          const right = subset.filter((r) => String(r.values[feat.name]) !== cat);
          if (left.length < minSamplesLeaf || right.length < minSamplesLeaf) continue;

          const impL = computeImpurity(tallyClasses(left, dataset.classes), metric);
          const impR = computeImpurity(tallyClasses(right, dataset.classes), metric);
          const weighted = (left.length / total) * impL + (right.length / total) * impR;
          const gain = impurity - weighted;

          if (gain > bestGain) {
            bestGain = gain;
            bestRule = {
              featureName: feat.name,
              kind: 'categorical',
              category: cat,
              gain,
              leftLabel: `= ${cat}`,
              rightLabel: `≠ ${cat}`,
            };
            bestLeft = left;
            bestRight = right;
          }
        }
      }
    }

    if (!bestRule) {
      trace.push({
        nodeId: id,
        depth,
        action: 'leaf',
        message: `Leaf (${id}) predicts ${majorityClass} [${total} samples, no valid split improves ${metric}].`,
        hinglishMessage: `Leaf (${id}) ne ${majorityClass} predict kiya kyunki aur split se impurity kam nahi hui.`,
      });
      return { id, depth, total, counts, impurity, majorityClass, isLeaf: true };
    }

    trace.push({
      nodeId: id,
      depth,
      action: 'split',
      message: `Split (${id}) on ${bestRule.featureName} (${bestRule.leftLabel} vs ${bestRule.rightLabel}) — ${metric} gain = ${bestRule.gain.toFixed(3)}.`,
      hinglishMessage: `Node (${id}) ne ${bestRule.featureName} par split kiya (gain = ${bestRule.gain.toFixed(3)}).`,
    });

    const leftNode = buildNode(bestLeft, depth + 1);
    const rightNode = buildNode(bestRight, depth + 1);

    return {
      id,
      depth,
      total,
      counts,
      impurity,
      majorityClass,
      isLeaf: false,
      split: bestRule,
      left: leftNode,
      right: rightNode,
    };
  }

  const root = buildNode(rows, 0);

  let nodeCount = 0;
  let leafCount = 0;
  let maxActualDepth = 0;
  let pureLeafCount = 0;

  function walkStats(n: DecisionNode) {
    nodeCount += 1;
    maxActualDepth = Math.max(maxActualDepth, n.depth);
    if (n.isLeaf) {
      leafCount += 1;
      if (n.impurity <= 1e-9) pureLeafCount += 1;
    } else {
      if (n.left) walkStats(n.left);
      if (n.right) walkStats(n.right);
    }
  }
  walkStats(root);

  const correct = rows.filter((r) => routeSampleThroughTree(root, r.values).prediction === r.label).length;
  const accuracy = rows.length > 0 ? correct / rows.length : 0;

  return {
    root,
    metric,
    trace,
    accuracy,
    nodeCount,
    leafCount,
    maxActualDepth,
    pureLeafCount,
  };
}

export function routeSampleThroughTree(
  root: DecisionNode,
  sample: Record<string, number | string>,
): { prediction: string; pathNodeIds: string[]; steps: TreeRouteStep[] } {
  const pathNodeIds: string[] = [];
  const steps: TreeRouteStep[] = [];
  let current: DecisionNode | undefined = root;

  while (current) {
    pathNodeIds.push(current.id);
    if (current.isLeaf || !current.split || !current.left || !current.right) {
      steps.push({
        nodeId: current.id,
        question: `Leaf reached (${current.total} samples)`,
        answer: `Predict ${current.majorityClass}`,
        branch: 'leaf',
      });
      return { prediction: current.majorityClass, pathNodeIds, steps };
    }

    const rule = current.split;
    const rawVal = sample[rule.featureName];
    let goesLeft = false;
    let q = '';
    let a = '';
    if (rule.kind === 'numeric') {
      const num = Number(rawVal);
      goesLeft = Number.isFinite(num) && num <= (rule.threshold ?? 0);
      q = `${rule.featureName} ≤ ${rule.threshold}?`;
      a = `${rawVal} -> ${goesLeft ? 'Yes (Left)' : 'No (Right)'}`;
    } else {
      goesLeft = String(rawVal) === rule.category;
      q = `${rule.featureName} = ${rule.category}?`;
      a = `${rawVal} -> ${goesLeft ? 'Yes (Left)' : 'No (Right)'}`;
    }

    steps.push({
      nodeId: current.id,
      question: q,
      answer: a,
      branch: goesLeft ? 'left' : 'right',
    });

    current = goesLeft ? current.left : current.right;
  }

  return { prediction: root.majorityClass, pathNodeIds, steps };
}

export function buildTreePlaybackSteps(
  treeResult: DecisionTreeResult,
): SimulationStep<{ visibleStepCount: number; activeNodeId: string }>[] {
  return treeResult.trace.map((step, idx) => ({
    stepIndex: idx,
    iteration: idx + 1,
    title: step.action === 'split' ? `Node Split (Depth ${step.depth})` : `Leaf Created (Depth ${step.depth})`,
    explanation: step.message,
    hinglishExplanation: step.hinglishMessage,
    parameters: { metric: treeResult.metric, depth: step.depth },
    calculatedValues: { nodesBuilt: idx + 1, totalNodes: treeResult.nodeCount },
    state: {
      visibleStepCount: idx + 1,
      activeNodeId: step.nodeId,
    },
    terminated: idx === treeResult.trace.length - 1,
    terminationReason: idx === treeResult.trace.length - 1 ? 'completed' : undefined,
  }));
}
