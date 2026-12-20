import type {
  ClassificationMetrics,
  ClusteringMetrics,
  DataRow,
  EvaluationBundle,
  EvaluationResult,
  ModelArtifact,
  RegressionMetrics,
} from '../types/studio';
import { applyPipeline } from '../preprocessing/pipeline';
import { predictFromVector } from '../algorithms/mlEngine';
import { quantile } from '../preprocessing/profiler';

function safeDiv(num: number, den: number): number {
  return den > 0 ? num / den : 0;
}

function computeAuc(curve: { fpr: number; tpr: number }[]): number {
  let auc = 0;
  for (let i = 1; i < curve.length; i++) {
    const dx = curve[i].fpr - curve[i - 1].fpr;
    const avgY = (curve[i].tpr + curve[i - 1].tpr) / 2;
    auc += dx * avgY;
  }
  return Math.max(0, Math.min(1, auc));
}

export function evaluateSplit(
  model: ModelArtifact,
  allRows: DataRow[],
  indices: number[],
  splitLabel: EvaluationResult['splitLabel'],
  positiveClassOverride?: string,
): EvaluationResult {
  const start = performance.now();
  const warnings: string[] = [];
  const subsetRows = indices.map((i) => allRows[i]).filter(Boolean);
  if (subsetRows.length === 0) {
    return {
      splitLabel,
      sampleCount: 0,
      problemType: model.problemType,
      predictionTimeMs: 0,
      warnings: ['No records available in this split.'],
    };
  }

  const { X, warnings: pipeWarnings } = applyPipeline(subsetRows, model.pipeline);
  warnings.push(...pipeWarnings);
  const targetCol = model.targetColumn;

  if (model.problemType === 'classification' && targetCol && model.classes) {
    const labels = model.classes;
    const nC = labels.length;
    const counts = Array.from({ length: nC }, () => Array(nC).fill(0));
    const rowIdxBuckets: number[][][] = Array.from({ length: nC }, () =>
      Array.from({ length: nC }, () => []),
    );
    const labelToIdx = new Map(labels.map((l, i) => [l, i]));
    const actualCounts = Array(nC).fill(0);
    const posClass = positiveClassOverride ?? model.positiveClass ?? (nC === 2 ? labels[1] : undefined);
    const posIdx = posClass ? labelToIdx.get(posClass) ?? 1 : 1;
    const scoredPairs: { actualPos: number; score: number }[] = [];

    let correct = 0;
    let totalValid = 0;
    for (let i = 0; i < subsetRows.length; i++) {
      const actualLabel = String(subsetRows[i][targetCol]).trim();
      const aIdx = labelToIdx.get(actualLabel);
      if (aIdx === undefined) {
        warnings.push(`Unseen target label "${actualLabel}" ignored during evaluation.`);
        continue;
      }
      const pred = predictFromVector(model, X[i]);
      const pIdx = labelToIdx.get(String(pred.predictedLabel)) ?? 0;
      counts[aIdx][pIdx]++;
      rowIdxBuckets[aIdx][pIdx].push(indices[i]);
      actualCounts[aIdx]++;
      if (aIdx === pIdx) correct++;
      totalValid++;

      if (nC === 2) {
        const s =
          pred.probabilities?.find((x) => x.label === labels[posIdx])?.probability ??
          pred.rawScores?.find((x) => x.label === labels[posIdx])?.score ??
          (pIdx === posIdx ? 1 : 0);
        scoredPairs.push({ actualPos: aIdx === posIdx ? 1 : 0, score: s });
      }
    }

    const perClass = labels.map((label, c) => {
      const tp = counts[c][c];
      const support = actualCounts[c];
      const predictedTotal = counts.reduce((sum, row) => sum + row[c], 0);
      const precision = safeDiv(tp, predictedTotal);
      const recall = safeDiv(tp, support);
      const f1 = safeDiv(2 * precision * recall, precision + recall);
      return { label, precision, recall, f1, support };
    });

    const precisionMacro = safeDiv(perClass.reduce((s, c) => s + c.precision, 0), nC);
    const recallMacro = safeDiv(perClass.reduce((s, c) => s + c.recall, 0), nC);
    const f1Macro = safeDiv(perClass.reduce((s, c) => s + c.f1, 0), nC);
    const precisionWeighted = safeDiv(
      perClass.reduce((s, c) => s + c.precision * c.support, 0),
      totalValid,
    );
    const recallWeighted = safeDiv(
      perClass.reduce((s, c) => s + c.recall * c.support, 0),
      totalValid,
    );
    const f1Weighted = safeDiv(
      perClass.reduce((s, c) => s + c.f1 * c.support, 0),
      totalValid,
    );

    let majIdx = 0;
    for (let c = 1; c < nC; c++) if (actualCounts[c] > actualCounts[majIdx]) majIdx = c;

    let rocCurve: ClassificationMetrics['rocCurve'];
    let prCurve: ClassificationMetrics['prCurve'];
    let rocAuc: number | null = null;
    let binaryBreakdown: ClassificationMetrics['binaryBreakdown'];

    if (nC === 2 && scoredPairs.length >= 2) {
      const tp = counts[posIdx][posIdx];
      const negIdx = posIdx === 1 ? 0 : 1;
      const tn = counts[negIdx][negIdx];
      const fp = counts[negIdx][posIdx];
      const fn = counts[posIdx][negIdx];
      binaryBreakdown = { tp, tn, fp, fn };

      const posTotal = tp + fn;
      const negTotal = tn + fp;
      if (posTotal > 0 && negTotal > 0) {
        const sortedScores = Array.from(new Set(scoredPairs.map((p) => p.score))).sort((a, b) => b - a);
        const thresholds = [Infinity, ...sortedScores, -Infinity];
        rocCurve = thresholds.map((thr) => {
          let cTp = 0;
          let cFp = 0;
          for (const sp of scoredPairs) {
            if (sp.score >= thr) {
              if (sp.actualPos === 1) cTp++;
              else cFp++;
            }
          }
          return {
            fpr: Number((cFp / negTotal).toFixed(4)),
            tpr: Number((cTp / posTotal).toFixed(4)),
            threshold: Number.isFinite(thr) ? Number(thr.toFixed(4)) : thr > 0 ? 1 : 0,
          };
        });
        rocCurve.sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
        rocAuc = computeAuc(rocCurve);

        prCurve = sortedScores.slice(0, 40).map((thr) => {
          let cTp = 0;
          let cFp = 0;
          for (const sp of scoredPairs) {
            if (sp.score >= thr) {
              if (sp.actualPos === 1) cTp++;
              else cFp++;
            }
          }
          return {
            recall: Number((cTp / posTotal).toFixed(4)),
            precision: Number(safeDiv(cTp, cTp + cFp).toFixed(4)),
            threshold: Number(thr.toFixed(4)),
          };
        });
      }
    }

    const classification: ClassificationMetrics = {
      accuracy: safeDiv(correct, totalValid),
      precisionMacro,
      recallMacro,
      f1Macro,
      precisionWeighted,
      recallWeighted,
      f1Weighted,
      perClass,
      confusionMatrix: { labels, counts, rowIndices: rowIdxBuckets },
      rocCurve,
      rocAuc,
      prCurve,
      baselineMajorityLabel: labels[majIdx],
      baselineMajorityAccuracy: safeDiv(actualCounts[majIdx], totalValid),
      positiveClass: posClass,
      binaryBreakdown,
    };

    return {
      splitLabel,
      sampleCount: totalValid,
      problemType: 'classification',
      predictionTimeMs: Number((performance.now() - start).toFixed(2)),
      classification,
      warnings,
    };
  }

  if (model.problemType === 'regression' && targetCol) {
    const actuals: number[] = [];
    const preds: number[] = [];
    const actualVsPredicted: RegressionMetrics['actualVsPredicted'] = [];

    for (let i = 0; i < subsetRows.length; i++) {
      const a = Number(subsetRows[i][targetCol]);
      if (!Number.isFinite(a)) continue;
      const p = Number(predictFromVector(model, X[i]).predictedLabel);
      const safeP = Number.isFinite(p) ? p : 0;
      actuals.push(a);
      preds.push(safeP);
      actualVsPredicted.push({
        rowIndex: indices[i],
        actual: a,
        predicted: safeP,
        residual: Number((a - safeP).toFixed(4)),
      });
    }

    const n = actuals.length;
    const meanY = n > 0 ? actuals.reduce((s, v) => s + v, 0) / n : 0;
    const medianY = n > 0 ? quantile([...actuals].sort((a, b) => a - b), 0.5) : 0;
    const mae = safeDiv(
      actuals.reduce((s, a, i) => s + Math.abs(a - preds[i]), 0),
      n,
    );
    const mse = safeDiv(
      actuals.reduce((s, a, i) => s + (a - preds[i]) ** 2, 0),
      n,
    );
    const rmse = Math.sqrt(mse);
    const ssTot = actuals.reduce((s, a) => s + (a - meanY) ** 2, 0);
    const r2 = ssTot > 1e-12 ? 1 - (mse * n) / ssTot : null;
    if (r2 === null) {
      warnings.push('Target values are constant inside this split, so R² is undefined.');
    }

    const baselineMeanRmse = Math.sqrt(safeDiv(ssTot, n));
    const baselineMeanMae = safeDiv(
      actuals.reduce((s, a) => s + Math.abs(a - meanY), 0),
      n,
    );
    const baselineMedianMae = safeDiv(
      actuals.reduce((s, a) => s + Math.abs(a - medianY), 0),
      n,
    );

    const largestErrors = actualVsPredicted
      .map((item) => ({
        rowIndex: item.rowIndex,
        actual: item.actual,
        predicted: item.predicted,
        absError: Math.abs(item.residual),
      }))
      .sort((a, b) => b.absError - a.absError)
      .slice(0, 6);

    const regression: RegressionMetrics = {
      mae,
      mse,
      rmse,
      r2,
      baselineMeanRmse,
      baselineMeanMae,
      baselineMedianMae,
      actualVsPredicted: actualVsPredicted.slice(0, 250),
      largestErrors,
    };

    return {
      splitLabel,
      sampleCount: n,
      problemType: 'regression',
      predictionTimeMs: Number((performance.now() - start).toFixed(2)),
      regression,
      warnings,
    };
  }

  // CLUSTERING evaluation
  const labels = (model.parameters.labels as number[]) ?? [];
  const inertia =
    typeof model.parameters.inertia === 'number' ? model.parameters.inertia : null;
  const countsMap = new Map<number, number>();
  labels.forEach((l) => countsMap.set(l, (countsMap.get(l) ?? 0) + 1));
  const noiseCount = countsMap.get(-1) ?? 0;
  const nonNoiseClusters = Array.from(countsMap.keys()).filter((k) => k >= 0).sort((a, b) => a - b);

  const clusterSizes = Array.from(countsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([cid, count]) => ({
      cluster: cid === -1 ? 'Noise (-1)' : `Cluster ${cid + 1}`,
      count,
      pct: safeDiv(count * 100, labels.length),
    }));

  // Silhouette score (bounded to 180 points for fast browser responsiveness)
  let silhouetteScore: number | null = null;
  if (nonNoiseClusters.length >= 2 && X.length >= 4) {
    const step = Math.max(1, Math.floor(X.length / 180));
    const sampleIdxs: number[] = [];
    for (let i = 0; i < X.length; i += step) {
      if (labels[i] >= 0) sampleIdxs.push(i);
    }
    const euclid = (u: number[], v: number[]) => {
      let s = 0;
      for (let j = 0; j < u.length; j++) s += (u[j] - v[j]) ** 2;
      return Math.sqrt(s);
    };
    let silSum = 0;
    let silCount = 0;
    for (const i of sampleIdxs) {
      const ci = labels[i];
      const same = sampleIdxs.filter((j) => j !== i && labels[j] === ci);
      if (same.length === 0) continue;
      const a = same.reduce((s, j) => s + euclid(X[i], X[j]), 0) / same.length;
      let b = Infinity;
      for (const ck of nonNoiseClusters) {
        if (ck === ci) continue;
        const other = sampleIdxs.filter((j) => labels[j] === ck);
        if (other.length === 0) continue;
        const avgD = other.reduce((s, j) => s + euclid(X[i], X[j]), 0) / other.length;
        b = Math.min(b, avgD);
      }
      if (Number.isFinite(b) && Math.max(a, b) > 1e-12) {
        silSum += (b - a) / Math.max(a, b);
        silCount++;
      }
    }
    if (silCount > 0) silhouetteScore = silSum / silCount;
  }

  const fNames = model.pipeline.featureNamesOut;
  const xLabel = fNames[0] ?? 'Feature 1';
  const yLabel = fNames[1] ?? fNames[0] ?? 'Feature 2';
  const isProjected = fNames.length > 2;
  const points2D = X.slice(0, 300).map((vec, idx) => ({
    rowIndex: indices[idx],
    x: Number((vec[0] ?? 0).toFixed(3)),
    y: Number((vec[1] ?? vec[0] ?? 0).toFixed(3)),
    cluster: labels[idx] ?? 0,
    xLabel,
    yLabel,
    isProjected,
  }));

  const representatives = nonNoiseClusters.slice(0, 6).map((cid) => {
    const pos = labels.findIndex((l) => l === cid);
    return {
      cluster: `Cluster ${cid + 1}`,
      rowIndex: pos >= 0 ? indices[pos] : 0,
      preview: pos >= 0 ? subsetRows[pos] : {},
    };
  });

  const clustering: ClusteringMetrics = {
    clusterCount: nonNoiseClusters.length,
    noiseCount,
    inertia,
    silhouetteScore,
    clusterSizes,
    points2D,
    representatives,
  };

  return {
    splitLabel,
    sampleCount: X.length,
    problemType: 'clustering',
    predictionTimeMs: Number((performance.now() - start).toFixed(2)),
    clustering,
    warnings,
  };
}

export function evaluateModelBundle(
  model: ModelArtifact,
  allRows: DataRow[],
  splits: { train: number[]; val: number[]; test: number[] },
  positiveClass?: string,
): EvaluationBundle {
  const train = evaluateSplit(model, allRows, splits.train, 'train', positiveClass);
  const validation =
    splits.val.length > 0
      ? evaluateSplit(model, allRows, splits.val, 'validation', positiveClass)
      : undefined;
  const test =
    splits.test.length > 0
      ? evaluateSplit(model, allRows, splits.test, 'test', positiveClass)
      : undefined;
  return { train, validation, test };
}
