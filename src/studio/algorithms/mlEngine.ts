import {
  MODEL_EXPORT_FORMAT_VERSION,
  STUDIO_LIMITS,
  type AlgorithmId,
  type DataRow,
  type FittedPipeline,
  type HyperparameterValue,
  type ModelArtifact,
  type PredictionResult,
  type ProblemType,
  type SerializedDecisionNode,
} from '../types/studio';
import { applyPipeline, transformRow } from '../preprocessing/pipeline';
import { createSeededRng } from '../training/splitting';
import { getAlgorithmSpec } from './registry';

function distance(a: number[], b: number[], metric: string): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += metric === 'manhattan' ? Math.abs(diff) : diff * diff;
  }
  return metric === 'manhattan' ? sum : Math.sqrt(sum);
}

function sigmoid(z: number): number {
  const clamped = Math.max(-35, Math.min(35, z));
  return 1 / (1 + Math.exp(-clamped));
}

function softmax(logits: number[]): number[] {
  const maxL = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(Math.max(-35, v - maxL)));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

/** Gaussian elimination with partial pivoting for linear/ridge normal equations. */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > maxAbs) {
        maxAbs = Math.abs(M[r][col]);
        pivotRow = r;
      }
    }
    if (pivotRow !== col) [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
    const diag = M[col][col];
    if (Math.abs(diag) < 1e-12) continue;
    for (let j = col; j <= n; j++) M[col][j] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => (Number.isFinite(row[n]) ? row[n] : 0));
}

function fitClosedFormLinear(
  X: number[][],
  y: number[],
  alpha: number,
  fitIntercept: boolean,
): { weights: number[]; intercept: number } {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  if (n === 0 || d === 0) return { weights: Array(d).fill(0), intercept: 0 };
  const cols = fitIntercept ? d + 1 : d;
  const XtX: number[][] = Array.from({ length: cols }, () => Array(cols).fill(0));
  const Xty: number[] = Array(cols).fill(0);

  for (let i = 0; i < n; i++) {
    const row = fitIntercept ? [1, ...X[i]] : X[i];
    for (let j = 0; j < cols; j++) {
      Xty[j] += row[j] * y[i];
      for (let k = j; k < cols; k++) {
        XtX[j][k] += row[j] * row[k];
      }
    }
  }
  for (let j = 0; j < cols; j++) {
    for (let k = 0; k < j; k++) XtX[j][k] = XtX[k][j];
    // Never penalise intercept term
    if (!(fitIntercept && j === 0)) {
      XtX[j][j] += Math.max(1e-6, alpha);
    } else {
      XtX[j][j] += 1e-8;
    }
  }
  const sol = solveLinearSystem(XtX, Xty);
  if (fitIntercept) return { intercept: sol[0], weights: sol.slice(1) };
  return { intercept: 0, weights: sol };
}

function fitLogisticOvR(
  X: number[][],
  yIdx: number[],
  numClasses: number,
  lr: number,
  iterations: number,
  l2: number,
): { weights: number[][]; biases: number[]; lossHistory: { iteration: number; loss: number }[] } {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const weights: number[][] = Array.from({ length: numClasses }, () => Array(d).fill(0));
  const biases: number[] = Array(numClasses).fill(0);
  const lossHistory: { iteration: number; loss: number }[] = [];
  const stepRecord = Math.max(1, Math.floor(iterations / 25));

  for (let iter = 0; iter < iterations; iter++) {
    let totalLoss = 0;
    for (let c = 0; c < numClasses; c++) {
      // Binary case only trains 1 logit if numClasses === 2
      if (numClasses === 2 && c === 0) continue;
      const w = weights[c];
      const gradW = Array(d).fill(0);
      let gradB = 0;

      for (let i = 0; i < n; i++) {
        const target = yIdx[i] === c ? 1 : 0;
        let z = biases[c];
        for (let j = 0; j < d; j++) z += w[j] * X[i][j];
        const p = sigmoid(z);
        const err = p - target;
        gradB += err;
        for (let j = 0; j < d; j++) gradW[j] += err * X[i][j];
        if (iter % stepRecord === 0 || iter === iterations - 1) {
          const pc = Math.max(1e-7, Math.min(1 - 1e-7, p));
          totalLoss += -(target * Math.log(pc) + (1 - target) * Math.log(1 - pc));
        }
      }
      for (let j = 0; j < d; j++) {
        w[j] -= lr * ((gradW[j] + l2 * w[j]) / Math.max(1, n));
      }
      biases[c] -= lr * (gradB / Math.max(1, n));
    }
    if (iter % stepRecord === 0 || iter === iterations - 1) {
      const denom = Math.max(1, n * (numClasses === 2 ? 1 : numClasses));
      lossHistory.push({ iteration: iter + 1, loss: Number((totalLoss / denom).toFixed(4)) });
    }
  }
  return { weights, biases, lossHistory };
}

function fitLinearSvmOvR(
  X: number[][],
  yIdx: number[],
  numClasses: number,
  C: number,
  lr: number,
  iterations: number,
): { weights: number[][]; biases: number[]; lossHistory: { iteration: number; loss: number }[] } {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const weights: number[][] = Array.from({ length: numClasses }, () => Array(d).fill(0));
  const biases: number[] = Array(numClasses).fill(0);
  const lossHistory: { iteration: number; loss: number }[] = [];
  const stepRecord = Math.max(1, Math.floor(iterations / 20));
  const invC = 1 / Math.max(0.05, C);

  for (let iter = 0; iter < iterations; iter++) {
    let hingeSum = 0;
    const decLr = lr / (1 + iter * 0.008);
    for (let c = 0; c < numClasses; c++) {
      if (numClasses === 2 && c === 0) continue;
      const w = weights[c];
      const gradW = w.map((wj) => invC * wj);
      let gradB = 0;

      for (let i = 0; i < n; i++) {
        const yt = yIdx[i] === c ? 1 : -1;
        let score = biases[c];
        for (let j = 0; j < d; j++) score += w[j] * X[i][j];
        const margin = yt * score;
        if (margin < 1) {
          hingeSum += 1 - margin;
          for (let j = 0; j < d; j++) gradW[j] -= yt * X[i][j] / Math.max(1, n);
          gradB -= yt / Math.max(1, n);
        }
      }
      for (let j = 0; j < d; j++) w[j] -= decLr * gradW[j];
      biases[c] -= decLr * gradB;
    }
    if (iter % stepRecord === 0 || iter === iterations - 1) {
      lossHistory.push({
        iteration: iter + 1,
        loss: Number((hingeSum / Math.max(1, n)).toFixed(4)),
      });
    }
  }
  return { weights, biases, lossHistory };
}

function classImpurity(counts: number[], total: number, criterion: 'gini' | 'entropy'): number {
  if (total === 0) return 0;
  if (criterion === 'gini') {
    let sumSq = 0;
    for (const c of counts) {
      const p = c / total;
      sumSq += p * p;
    }
    return 1 - sumSq;
  }
  let ent = 0;
  for (const c of counts) {
    if (c === 0) continue;
    const p = c / total;
    ent -= p * Math.log2(p);
  }
  return ent;
}

function varianceOf(vals: number[]): number {
  if (vals.length <= 1) return 0;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  return vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length;
}

function buildTreeClassifier(
  X: number[][],
  y: number[],
  indices: number[],
  numClasses: number,
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  criterion: 'gini' | 'entropy',
  featureSubsets: number[] | null,
  importances: number[],
): SerializedDecisionNode {
  const counts = Array(numClasses).fill(0);
  indices.forEach((i) => counts[y[i]]++);
  const n = indices.length;
  const impurity = classImpurity(counts, n, criterion);
  let majority = 0;
  for (let c = 1; c < numClasses; c++) if (counts[c] > counts[majority]) majority = c;

  if (depth >= maxDepth || n < minSamplesLeaf * 2 || impurity <= 1e-8) {
    return { isLeaf: true, value: majority, counts, impurity, n };
  }

  const d = X[0]?.length ?? 0;
  const candidateCols = featureSubsets ?? Array.from({ length: d }, (_, i) => i);
  let bestGain = 1e-6;
  let bestFeat = -1;
  let bestThr = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const f of candidateCols) {
    const uniqueSorted = Array.from(new Set(indices.map((i) => X[i][f]))).sort((a, b) => a - b);
    if (uniqueSorted.length < 2) continue;
    const maxSplits = 20;
    const step = Math.max(1, Math.floor((uniqueSorted.length - 1) / maxSplits));
    for (let s = 0; s < uniqueSorted.length - 1; s += step) {
      const thr = (uniqueSorted[s] + uniqueSorted[s + 1]) / 2;
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];
      const leftCounts = Array(numClasses).fill(0);
      const rightCounts = Array(numClasses).fill(0);
      for (const i of indices) {
        if (X[i][f] <= thr) {
          leftIdx.push(i);
          leftCounts[y[i]]++;
        } else {
          rightIdx.push(i);
          rightCounts[y[i]]++;
        }
      }
      if (leftIdx.length < minSamplesLeaf || rightIdx.length < minSamplesLeaf) continue;
      const gain =
        impurity -
        (leftIdx.length / n) * classImpurity(leftCounts, leftIdx.length, criterion) -
        (rightIdx.length / n) * classImpurity(rightCounts, rightIdx.length, criterion);
      if (gain > bestGain) {
        bestGain = gain;
        bestFeat = f;
        bestThr = thr;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeat === -1) {
    return { isLeaf: true, value: majority, counts, impurity, n };
  }
  importances[bestFeat] = (importances[bestFeat] ?? 0) + bestGain * n;

  return {
    isLeaf: false,
    featureIdx: bestFeat,
    threshold: bestThr,
    counts,
    impurity,
    n,
    left: buildTreeClassifier(X, y, bestLeft, numClasses, depth + 1, maxDepth, minSamplesLeaf, criterion, featureSubsets, importances),
    right: buildTreeClassifier(X, y, bestRight, numClasses, depth + 1, maxDepth, minSamplesLeaf, criterion, featureSubsets, importances),
  };
}

function buildTreeRegressor(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  featureSubsets: number[] | null,
  importances: number[],
): SerializedDecisionNode {
  const n = indices.length;
  const vals = indices.map((i) => y[i]);
  const mean = vals.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const varTotal = varianceOf(vals);

  if (depth >= maxDepth || n < minSamplesLeaf * 2 || varTotal <= 1e-8) {
    return { isLeaf: true, value: mean, impurity: varTotal, n };
  }

  const d = X[0]?.length ?? 0;
  const candidateCols = featureSubsets ?? Array.from({ length: d }, (_, i) => i);
  let bestGain = 1e-6;
  let bestFeat = -1;
  let bestThr = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const f of candidateCols) {
    const uniqueSorted = Array.from(new Set(indices.map((i) => X[i][f]))).sort((a, b) => a - b);
    if (uniqueSorted.length < 2) continue;
    const step = Math.max(1, Math.floor((uniqueSorted.length - 1) / 20));
    for (let s = 0; s < uniqueSorted.length - 1; s += step) {
      const thr = (uniqueSorted[s] + uniqueSorted[s + 1]) / 2;
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];
      const leftY: number[] = [];
      const rightY: number[] = [];
      for (const i of indices) {
        if (X[i][f] <= thr) {
          leftIdx.push(i);
          leftY.push(y[i]);
        } else {
          rightIdx.push(i);
          rightY.push(y[i]);
        }
      }
      if (leftIdx.length < minSamplesLeaf || rightIdx.length < minSamplesLeaf) continue;
      const gain = varTotal - (leftIdx.length / n) * varianceOf(leftY) - (rightIdx.length / n) * varianceOf(rightY);
      if (gain > bestGain) {
        bestGain = gain;
        bestFeat = f;
        bestThr = thr;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeat === -1) return { isLeaf: true, value: mean, impurity: varTotal, n };
  importances[bestFeat] = (importances[bestFeat] ?? 0) + bestGain * n;

  return {
    isLeaf: false,
    featureIdx: bestFeat,
    threshold: bestThr,
    impurity: varTotal,
    n,
    left: buildTreeRegressor(X, y, bestLeft, depth + 1, maxDepth, minSamplesLeaf, featureSubsets, importances),
    right: buildTreeRegressor(X, y, bestRight, depth + 1, maxDepth, minSamplesLeaf, featureSubsets, importances),
  };
}

function evalTreeNode(node: SerializedDecisionNode, x: number[]): SerializedDecisionNode {
  let cur = node;
  while (!cur.isLeaf && cur.left && cur.right && cur.featureIdx !== undefined && cur.threshold !== undefined) {
    cur = x[cur.featureIdx] <= cur.threshold ? cur.left : cur.right;
  }
  return cur;
}

function normalizeImportances(raw: number[]): number[] {
  const sum = raw.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 1e-12) return raw.map(() => 0);
  return raw.map((v) => Number((Math.max(0, v) / sum).toFixed(4)));
}

function runKMeans(
  X: number[][],
  k: number,
  init: string,
  maxIter: number,
  seed: number,
): { centroids: number[][]; labels: number[]; inertia: number } {
  const rng = createSeededRng(seed);
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const clampedK = Math.max(2, Math.min(k, n));
  const centroids: number[][] = [];

  if (init === 'kmeans++') {
    centroids.push([...X[Math.floor(rng() * n)]]);
    while (centroids.length < clampedK) {
      const dists = X.map((pt) => {
        let minD = Infinity;
        for (const c of centroids) minD = Math.min(minD, distance(pt, c, 'euclidean') ** 2);
        return minD;
      });
      const sum = dists.reduce((a, b) => a + b, 0) || 1;
      let r = rng() * sum;
      let chosen = 0;
      for (let i = 0; i < n; i++) {
        r -= dists[i];
        if (r <= 0) {
          chosen = i;
          break;
        }
      }
      centroids.push([...X[chosen]]);
    }
  } else {
    const used = new Set<number>();
    while (centroids.length < clampedK) {
      const idx = Math.floor(rng() * n);
      if (!used.has(idx)) {
        used.add(idx);
        centroids.push([...X[idx]]);
      }
    }
  }

  let labels = Array(n).fill(0);
  let inertia = 0;

  for (let it = 0; it < maxIter; it++) {
    let changed = false;
    inertia = 0;
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < clampedK; c++) {
        const dd = distance(X[i], centroids[c], 'euclidean');
        if (dd < bestD) {
          bestD = dd;
          bestC = c;
        }
      }
      inertia += bestD * bestD;
      if (labels[i] !== bestC) {
        labels[i] = bestC;
        changed = true;
      }
    }

    const sums = Array.from({ length: clampedK }, () => Array(d).fill(0));
    const counts = Array(clampedK).fill(0);
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      counts[c]++;
      for (let j = 0; j < d; j++) sums[c][j] += X[i][j];
    }
    for (let c = 0; c < clampedK; c++) {
      if (counts[c] > 0) {
        centroids[c] = sums[c].map((s) => s / counts[c]);
      }
    }
    if (!changed) break;
  }

  return { centroids, labels, inertia };
}

function runDbscan(X: number[][], eps: number, minPts: number): number[] {
  const n = X.length;
  const labels = Array(n).fill(-2); // -2 unvisited, -1 noise
  let clusterId = 0;

  const regionQuery = (idx: number) => {
    const out: number[] = [];
    for (let j = 0; j < n; j++) {
      if (distance(X[idx], X[j], 'euclidean') <= eps) out.push(j);
    }
    return out;
  };

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const neighbors = regionQuery(i);
    if (neighbors.length < minPts) {
      labels[i] = -1;
      continue;
    }
    labels[i] = clusterId;
    const queue = [...neighbors];
    const inQueue = new Set(queue);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (labels[cur] === -1) labels[cur] = clusterId;
      if (labels[cur] !== -2) continue;
      labels[cur] = clusterId;
      const curNbrs = regionQuery(cur);
      if (curNbrs.length >= minPts) {
        for (const nb of curNbrs) {
          if (!inQueue.has(nb)) {
            inQueue.add(nb);
            queue.push(nb);
          }
        }
      }
    }
    clusterId++;
  }
  return labels;
}

function runHierarchical(X: number[][], k: number, linkage: string): number[] {
  const n = X.length;
  if (n > STUDIO_LIMITS.maxHierarchicalRows) {
    throw new Error(
      `Hierarchical clustering is limited to ${STUDIO_LIMITS.maxHierarchicalRows} rows in the browser (received ${n}). Use K-Means or sample your dataset.`,
    );
  }
  const distMat: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : distance(X[i], X[j], 'euclidean'))),
  );
  const clusters: number[][] = Array.from({ length: n }, (_, i) => [i]);
  const targetK = Math.max(2, Math.min(k, n));

  const clusterDist = (a: number[], b: number[]) => {
    if (linkage === 'single') {
      let m = Infinity;
      for (const i of a) for (const j of b) m = Math.min(m, distMat[i][j]);
      return m;
    }
    if (linkage === 'complete') {
      let m = -Infinity;
      for (const i of a) for (const j of b) m = Math.max(m, distMat[i][j]);
      return m;
    }
    let sum = 0;
    for (const i of a) for (const j of b) sum += distMat[i][j];
    return sum / Math.max(1, a.length * b.length);
  };

  while (clusters.length > targetK) {
    let bestI = 0;
    let bestJ = 1;
    let bestD = Infinity;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const d = clusterDist(clusters[i], clusters[j]);
        if (d < bestD) {
          bestD = d;
          bestI = i;
          bestJ = j;
        }
      }
    }
    clusters[bestI] = [...clusters[bestI], ...clusters[bestJ]];
    clusters.splice(bestJ, 1);
  }

  const labels = Array(n).fill(0);
  clusters.forEach((members, cid) => members.forEach((idx) => (labels[idx] = cid)));
  return labels;
}

export interface TrainArtifactInput {
  id?: string;
  name?: string;
  problemType: ProblemType;
  algorithmId: AlgorithmId;
  hyperparameters: HyperparameterValue;
  pipeline: FittedPipeline;
  trainRows: DataRow[];
  valRowCount: number;
  testRowCount: number;
  datasetMeta: {
    datasetId: string;
    datasetName: string;
    datasetVersion: string;
  };
  targetUnits?: string;
  positiveClass?: string;
}

export function trainModelArtifact(input: TrainArtifactInput): ModelArtifact {
  const startMs = performance.now();
  const spec = getAlgorithmSpec(input.algorithmId);
  const { X, warnings: prepWarnings } = applyPipeline(input.trainRows, input.pipeline);
  const warnings = [...input.pipeline.warnings, ...prepWarnings];
  const d = X[0]?.length ?? 0;

  if (X.length === 0 || d === 0) {
    throw new Error('Cannot train model with zero valid training rows or zero selected input features.');
  }

  const targetCol = input.pipeline.config.targetColumn;
  let parameters: Record<string, unknown> = {};
  let lossHistory: { iteration: number; loss: number }[] | undefined;
  let includesTrainingRows = false;
  const classes = input.pipeline.labelMapping?.classes;

  if (input.problemType === 'classification') {
    if (!targetCol || !classes || classes.length < 2) {
      throw new Error('Classification requires a target column with at least 2 distinct classes in training data.');
    }
    const yIdx = input.trainRows.map(
      (r) => input.pipeline.labelMapping!.classToIndex[String(r[targetCol]).trim()] ?? 0,
    );

    if (input.algorithmId === 'logistic-regression') {
      const res = fitLogisticOvR(
        X,
        yIdx,
        classes.length,
        Number(input.hyperparameters.learningRate ?? 0.2),
        Number(input.hyperparameters.iterations ?? 180),
        Number(input.hyperparameters.l2 ?? 0.1),
      );
      parameters = { weights: res.weights, biases: res.biases, numClasses: classes.length };
      lossHistory = res.lossHistory;
    } else if (input.algorithmId === 'linear-svm') {
      const res = fitLinearSvmOvR(
        X,
        yIdx,
        classes.length,
        Number(input.hyperparameters.c ?? 1.5),
        Number(input.hyperparameters.learningRate ?? 0.05),
        Number(input.hyperparameters.iterations ?? 200),
      );
      parameters = { weights: res.weights, biases: res.biases, numClasses: classes.length };
      lossHistory = res.lossHistory;
    } else if (input.algorithmId === 'knn-classifier') {
      includesTrainingRows = true;
      parameters = {
        trainX: X,
        trainY: yIdx,
        k: Math.max(1, Math.min(X.length, Number(input.hyperparameters.k ?? 5))),
        metric: String(input.hyperparameters.metric ?? 'euclidean'),
        weighted: Boolean(input.hyperparameters.weighted ?? true),
      };
    } else if (input.algorithmId === 'decision-tree-classifier') {
      const imp = Array(d).fill(0);
      const tree = buildTreeClassifier(
        X,
        yIdx,
        X.map((_, i) => i),
        classes.length,
        0,
        Number(input.hyperparameters.maxDepth ?? 4),
        Number(input.hyperparameters.minSamplesLeaf ?? 2),
        (input.hyperparameters.criterion as 'gini' | 'entropy') ?? 'gini',
        null,
        imp,
      );
      parameters = { tree, featureImportances: normalizeImportances(imp) };
    } else if (input.algorithmId === 'random-forest-classifier') {
      const nTrees = Number(input.hyperparameters.nTrees ?? 20);
      const maxDepth = Number(input.hyperparameters.maxDepth ?? 5);
      const minLeaf = Number(input.hyperparameters.minSamplesLeaf ?? 2);
      const rng = createSeededRng(Number(input.hyperparameters.seed ?? 42));
      const mTry = Math.max(1, Math.round(Math.sqrt(d)));
      const imp = Array(d).fill(0);
      const trees: SerializedDecisionNode[] = [];
      for (let t = 0; t < nTrees; t++) {
        const bootIdx = Array.from({ length: X.length }, () => Math.floor(rng() * X.length));
        const featPool = Array.from({ length: d }, (_, i) => i);
        const featSub: number[] = [];
        for (let k = 0; k < mTry; k++) {
          const pick = Math.floor(rng() * featPool.length);
          featSub.push(featPool.splice(pick, 1)[0]);
        }
        trees.push(buildTreeClassifier(X, yIdx, bootIdx, classes.length, 0, maxDepth, minLeaf, 'gini', featSub, imp));
      }
      parameters = { trees, featureImportances: normalizeImportances(imp) };
    } else if (input.algorithmId === 'naive-bayes-gaussian') {
      const smooth = Math.max(1e-6, Number(input.hyperparameters.varSmoothing ?? 0.001));
      const priors: number[] = [];
      const means: number[][] = [];
      const vars: number[][] = [];
      for (let c = 0; c < classes.length; c++) {
        const rowsC = X.filter((_, i) => yIdx[i] === c);
        priors.push(rowsC.length / X.length);
        const mVec = Array(d).fill(0);
        const vVec = Array(d).fill(smooth);
        if (rowsC.length > 0) {
          for (let j = 0; j < d; j++) {
            const m = rowsC.reduce((s, r) => s + r[j], 0) / rowsC.length;
            mVec[j] = m;
            vVec[j] =
              rowsC.reduce((s, r) => s + (r[j] - m) ** 2, 0) / Math.max(1, rowsC.length) + smooth;
          }
        }
        means.push(mVec);
        vars.push(vVec);
      }
      parameters = { priors, means, vars };
    }
  } else if (input.problemType === 'regression') {
    if (!targetCol) throw new Error('Regression requires a numerical target column.');
    const y = input.trainRows.map((r) => Number(r[targetCol]));
    if (y.some((v) => !Number.isFinite(v))) {
      throw new Error(`Target column "${targetCol}" contains non-numeric values.`);
    }

    if (input.algorithmId === 'linear-regression') {
      const res = fitClosedFormLinear(X, y, 0, Boolean(input.hyperparameters.fitIntercept ?? true));
      parameters = { weights: res.weights, intercept: res.intercept };
    } else if (input.algorithmId === 'ridge-regression') {
      const res = fitClosedFormLinear(
        X,
        y,
        Number(input.hyperparameters.alpha ?? 1),
        Boolean(input.hyperparameters.fitIntercept ?? true),
      );
      parameters = { weights: res.weights, intercept: res.intercept };
    } else if (input.algorithmId === 'knn-regressor') {
      includesTrainingRows = true;
      parameters = {
        trainX: X,
        trainY: y,
        k: Math.max(1, Math.min(X.length, Number(input.hyperparameters.k ?? 5))),
        metric: String(input.hyperparameters.metric ?? 'euclidean'),
        weighted: Boolean(input.hyperparameters.weighted ?? true),
      };
    } else if (input.algorithmId === 'decision-tree-regressor') {
      const imp = Array(d).fill(0);
      const tree = buildTreeRegressor(
        X,
        y,
        X.map((_, i) => i),
        0,
        Number(input.hyperparameters.maxDepth ?? 4),
        Number(input.hyperparameters.minSamplesLeaf ?? 3),
        null,
        imp,
      );
      parameters = { tree, featureImportances: normalizeImportances(imp) };
    } else if (input.algorithmId === 'random-forest-regressor') {
      const nTrees = Number(input.hyperparameters.nTrees ?? 20);
      const maxDepth = Number(input.hyperparameters.maxDepth ?? 5);
      const minLeaf = Number(input.hyperparameters.minSamplesLeaf ?? 2);
      const rng = createSeededRng(Number(input.hyperparameters.seed ?? 42));
      const mTry = Math.max(1, Math.round(d * 0.7));
      const imp = Array(d).fill(0);
      const trees: SerializedDecisionNode[] = [];
      for (let t = 0; t < nTrees; t++) {
        const bootIdx = Array.from({ length: X.length }, () => Math.floor(rng() * X.length));
        const featPool = Array.from({ length: d }, (_, i) => i);
        const featSub: number[] = [];
        for (let k = 0; k < mTry; k++) {
          const pick = Math.floor(rng() * featPool.length);
          featSub.push(featPool.splice(pick, 1)[0]);
        }
        trees.push(buildTreeRegressor(X, y, bootIdx, 0, maxDepth, minLeaf, featSub, imp));
      }
      parameters = { trees, featureImportances: normalizeImportances(imp) };
    }
  } else {
    // CLUSTERING
    if (input.algorithmId === 'k-means') {
      const res = runKMeans(
        X,
        Number(input.hyperparameters.k ?? 3),
        String(input.hyperparameters.init ?? 'kmeans++'),
        Number(input.hyperparameters.maxIterations ?? 60),
        Number(input.hyperparameters.seed ?? 42),
      );
      parameters = { centroids: res.centroids, labels: res.labels, inertia: res.inertia };
    } else if (input.algorithmId === 'dbscan') {
      const labels = runDbscan(
        X,
        Number(input.hyperparameters.eps ?? 0.9),
        Number(input.hyperparameters.minPts ?? 4),
      );
      parameters = { labels };
    } else if (input.algorithmId === 'hierarchical') {
      const labels = runHierarchical(
        X,
        Number(input.hyperparameters.k ?? 3),
        String(input.hyperparameters.linkage ?? 'average'),
      );
      parameters = { labels };
    }
  }

  return {
    formatVersion: MODEL_EXPORT_FORMAT_VERSION,
    id: input.id ?? `model-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name ?? `${spec.label} (${input.datasetMeta.datasetName})`,
    problemType: input.problemType,
    algorithmId: input.algorithmId,
    algorithmLabel: spec.label,
    createdAt: new Date().toISOString(),
    trainingTimeMs: Math.max(0.5, Number((performance.now() - startMs).toFixed(2))),
    hyperparameters: { ...input.hyperparameters },
    pipeline: input.pipeline,
    targetColumn: targetCol,
    targetUnits: input.targetUnits,
    classes,
    positiveClass: input.positiveClass ?? (classes && classes.length === 2 ? classes[1] : undefined),
    datasetMeta: {
      ...input.datasetMeta,
      trainRows: X.length,
      valRows: input.valRowCount,
      testRows: input.testRowCount,
      featureCount: d,
    },
    parameters,
    lossHistory,
    warnings,
    includesTrainingRows,
  };
}

export function predictFromVector(
  model: ModelArtifact,
  x: number[],
): {
  predictedLabel: string | number;
  rawScores?: { label: string; score: number }[];
  probabilities?: { label: string; probability: number }[];
} {
  const p = model.parameters;
  const classes = model.classes ?? [];

  if (model.problemType === 'classification') {
    if (model.algorithmId === 'logistic-regression') {
      const weights = p.weights as number[][];
      const biases = p.biases as number[];
      if (classes.length === 2) {
        let z = biases[1] ?? 0;
        const w = weights[1] ?? [];
        for (let j = 0; j < w.length; j++) z += w[j] * (x[j] ?? 0);
        const prob1 = sigmoid(z);
        const probs = [1 - prob1, prob1];
        const idx = prob1 >= 0.5 ? 1 : 0;
        return {
          predictedLabel: classes[idx],
          probabilities: classes.map((label, i) => ({ label, probability: probs[i] })),
          rawScores: classes.map((label, i) => ({ label, score: probs[i] })),
        };
      }
      const logits = classes.map((_, c) => {
        let z = biases[c] ?? 0;
        const w = weights[c] ?? [];
        for (let j = 0; j < w.length; j++) z += w[j] * (x[j] ?? 0);
        return z;
      });
      const probs = softmax(logits);
      let best = 0;
      for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
      return {
        predictedLabel: classes[best],
        probabilities: classes.map((label, i) => ({ label, probability: probs[i] })),
        rawScores: classes.map((label, i) => ({ label, score: logits[i] })),
      };
    }

    if (model.algorithmId === 'linear-svm') {
      const weights = p.weights as number[][];
      const biases = p.biases as number[];
      if (classes.length === 2) {
        let score = biases[1] ?? 0;
        const w = weights[1] ?? [];
        for (let j = 0; j < w.length; j++) score += w[j] * (x[j] ?? 0);
        return {
          predictedLabel: score >= 0 ? classes[1] : classes[0],
          rawScores: [
            { label: classes[0], score: -score },
            { label: classes[1], score },
          ],
        };
      }
      const scores = classes.map((_, c) => {
        let s = biases[c] ?? 0;
        const w = weights[c] ?? [];
        for (let j = 0; j < w.length; j++) s += w[j] * (x[j] ?? 0);
        return s;
      });
      let best = 0;
      for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;
      return {
        predictedLabel: classes[best],
        rawScores: classes.map((label, i) => ({ label, score: scores[i] })),
      };
    }

    if (model.algorithmId === 'knn-classifier') {
      const trainX = p.trainX as number[][];
      const trainY = p.trainY as number[];
      const k = Math.max(1, Number(p.k ?? 5));
      const metric = String(p.metric ?? 'euclidean');
      const weighted = Boolean(p.weighted ?? true);
      const dists = trainX
        .map((rx, idx) => ({ dist: distance(x, rx, metric), y: trainY[idx], idx }))
        .sort((a, b) => a.dist - b.dist || a.idx - b.idx)
        .slice(0, k);
      const votes = Array(classes.length).fill(0);
      dists.forEach((d) => {
        votes[d.y] += weighted ? 1 / (d.dist + 1e-4) : 1;
      });
      const sum = votes.reduce((a, b) => a + b, 0) || 1;
      let best = 0;
      for (let i = 1; i < votes.length; i++) if (votes[i] > votes[best]) best = i;
      return {
        predictedLabel: classes[best],
        probabilities: classes.map((label, i) => ({ label, probability: votes[i] / sum })),
        rawScores: classes.map((label, i) => ({ label, score: votes[i] })),
      };
    }

    if (model.algorithmId === 'decision-tree-classifier') {
      const leaf = evalTreeNode(p.tree as SerializedDecisionNode, x);
      const counts = leaf.counts ?? classes.map(() => 0);
      const sum = counts.reduce((a, b) => a + b, 0) || 1;
      return {
        predictedLabel: classes[leaf.value ?? 0],
        probabilities: classes.map((label, i) => ({ label, probability: counts[i] / sum })),
      };
    }

    if (model.algorithmId === 'random-forest-classifier') {
      const trees = p.trees as SerializedDecisionNode[];
      const votes = Array(classes.length).fill(0);
      trees.forEach((tr) => {
        const leaf = evalTreeNode(tr, x);
        votes[leaf.value ?? 0]++;
      });
      const sum = votes.reduce((a, b) => a + b, 0) || 1;
      let best = 0;
      for (let i = 1; i < votes.length; i++) if (votes[i] > votes[best]) best = i;
      return {
        predictedLabel: classes[best],
        probabilities: classes.map((label, i) => ({ label, probability: votes[i] / sum })),
      };
    }

    if (model.algorithmId === 'naive-bayes-gaussian') {
      const priors = p.priors as number[];
      const means = p.means as number[][];
      const vars = p.vars as number[][];
      const logProbs = classes.map((_, c) => {
        let lp = Math.log(Math.max(1e-9, priors[c] ?? 1e-9));
        for (let j = 0; j < x.length; j++) {
          const v = Math.max(1e-6, vars[c]?.[j] ?? 1);
          const diff = x[j] - (means[c]?.[j] ?? 0);
          lp += -0.5 * (Math.log(2 * Math.PI * v) + (diff * diff) / v);
        }
        return lp;
      });
      const probs = softmax(logProbs);
      let best = 0;
      for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
      return {
        predictedLabel: classes[best],
        probabilities: classes.map((label, i) => ({ label, probability: probs[i] })),
      };
    }
  }

  if (model.problemType === 'regression') {
    if (model.algorithmId === 'linear-regression' || model.algorithmId === 'ridge-regression') {
      const w = p.weights as number[];
      const b = Number(p.intercept ?? 0);
      let pred = b;
      for (let j = 0; j < w.length; j++) pred += w[j] * (x[j] ?? 0);
      return { predictedLabel: Number.isFinite(pred) ? Number(pred.toFixed(4)) : 0 };
    }
    if (model.algorithmId === 'knn-regressor') {
      const trainX = p.trainX as number[][];
      const trainY = p.trainY as number[];
      const k = Math.max(1, Number(p.k ?? 5));
      const metric = String(p.metric ?? 'euclidean');
      const weighted = Boolean(p.weighted ?? true);
      const dists = trainX
        .map((rx, idx) => ({ dist: distance(x, rx, metric), y: trainY[idx], idx }))
        .sort((a, b) => a.dist - b.dist || a.idx - b.idx)
        .slice(0, k);
      let num = 0;
      let den = 0;
      dists.forEach((d) => {
        const w = weighted ? 1 / (d.dist + 1e-4) : 1;
        num += w * d.y;
        den += w;
      });
      return { predictedLabel: Number((num / Math.max(1e-9, den)).toFixed(4)) };
    }
    if (model.algorithmId === 'decision-tree-regressor') {
      const leaf = evalTreeNode(p.tree as SerializedDecisionNode, x);
      return { predictedLabel: Number((leaf.value ?? 0).toFixed(4)) };
    }
    if (model.algorithmId === 'random-forest-regressor') {
      const trees = p.trees as SerializedDecisionNode[];
      const sum = trees.reduce((s, tr) => s + (evalTreeNode(tr, x).value ?? 0), 0);
      return { predictedLabel: Number((sum / Math.max(1, trees.length)).toFixed(4)) };
    }
  }

  // CLUSTERING unseen prediction (K-Means only)
  if (model.algorithmId === 'k-means') {
    const centroids = p.centroids as number[][];
    let best = 0;
    let bestD = Infinity;
    centroids.forEach((c, idx) => {
      const dd = distance(x, c, 'euclidean');
      if (dd < bestD) {
        bestD = dd;
        best = idx;
      }
    });
    return {
      predictedLabel: `Cluster ${best + 1}`,
      rawScores: centroids.map((c, idx) => ({
        label: `Cluster ${idx + 1}`,
        score: Number((-distance(x, c, 'euclidean')).toFixed(3)),
      })),
    };
  }

  throw new Error(`${model.algorithmLabel} does not support assigning unseen records directly.`);
}

export function predictSingleRow(model: ModelArtifact, row: DataRow): PredictionResult {
  const { vector, warnings } = transformRow(row, model.pipeline);
  const res = predictFromVector(model, vector);
  return {
    rowInput: row,
    predictedLabel: res.predictedLabel,
    rawScores: res.rawScores,
    probabilities: res.probabilities,
    warnings,
  };
}

export function predictBatchFromArtifact(
  model: ModelArtifact,
  rows: DataRow[],
): PredictionResult[] {
  return rows.map((row) => predictSingleRow(model, row));
}
