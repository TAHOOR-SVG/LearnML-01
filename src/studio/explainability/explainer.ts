import type {
  DataRow,
  GlobalImportanceItem,
  LocalExplanation,
  ModelArtifact,
  SerializedDecisionNode,
} from '../types/studio';
import { applyPipeline, transformRow } from '../preprocessing/pipeline';
import { predictFromVector } from '../algorithms/mlEngine';
import { createSeededRng } from '../training/splitting';

export function explainSinglePrediction(
  model: ModelArtifact,
  row: DataRow,
  trainRowsForPreview?: DataRow[],
): LocalExplanation {
  const { vector } = transformRow(row, model.pipeline);
  const fNames = model.pipeline.featureNamesOut;
  const p = model.parameters;

  // Linear / Ridge Regression
  if (model.algorithmId === 'linear-regression' || model.algorithmId === 'ridge-regression') {
    const weights = (p.weights as number[]) ?? [];
    const intercept = Number(p.intercept ?? 0);
    const items = fNames
      .map((feature, idx) => ({
        feature,
        value: (vector[idx] ?? 0).toFixed(2),
        contribution: Number(((weights[idx] ?? 0) * (vector[idx] ?? 0)).toFixed(3)),
        note: `weight ${(weights[idx] ?? 0).toFixed(3)}`,
      }))
      .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
    return {
      method: 'Linear Coefficient Contributions (scaled input × weight)',
      summary: `Prediction starts at intercept ${intercept.toFixed(2)} and adds each scaled feature's weighted contribution.`,
      items,
    };
  }

  // Logistic Regression / Linear SVM
  if (model.algorithmId === 'logistic-regression' || model.algorithmId === 'linear-svm') {
    const weights = (p.weights as number[][]) ?? [];
    const pred = predictFromVector(model, vector);
    const classes = model.classes ?? [];
    const targetIdx =
      classes.length === 2 ? 1 : Math.max(0, classes.indexOf(String(pred.predictedLabel)));
    const w = weights[targetIdx] ?? [];
    const items = fNames
      .map((feature, idx) => ({
        feature,
        value: (vector[idx] ?? 0).toFixed(2),
        contribution: Number(((w[idx] ?? 0) * (vector[idx] ?? 0)).toFixed(3)),
        note: `w=${(w[idx] ?? 0).toFixed(3)}`,
      }))
      .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
    return {
      method:
        model.algorithmId === 'logistic-regression'
          ? 'Log-Odds Linear Contributions'
          : 'Margin Linear Contributions',
      summary: `Contributions shown for class "${classes[targetIdx] ?? pred.predictedLabel}" on the linear score scale (not SHAP).`,
      items,
    };
  }

  // Decision Tree (Classifier or Regressor)
  if (
    model.algorithmId === 'decision-tree-classifier' ||
    model.algorithmId === 'decision-tree-regressor'
  ) {
    const path: string[] = [];
    const items: LocalExplanation['items'] = [];
    let cur = p.tree as SerializedDecisionNode;
    let step = 1;
    while (cur && !cur.isLeaf && cur.featureIdx !== undefined && cur.threshold !== undefined) {
      const fName = fNames[cur.featureIdx] ?? `Feature ${cur.featureIdx}`;
      const val = vector[cur.featureIdx] ?? 0;
      const goLeft = val <= cur.threshold;
      path.push(
        `${step}. ${fName} (${val.toFixed(2)}) ${goLeft ? '≤' : '>'} ${cur.threshold.toFixed(2)}`,
      );
      items.push({
        feature: fName,
        value: val.toFixed(2),
        contribution: Number((goLeft ? 1 : -1) * Math.max(0.05, cur.impurity)),
        note: `split threshold ${cur.threshold.toFixed(2)}`,
      });
      cur = goLeft ? cur.left! : cur.right!;
      step++;
    }
    return {
      method: 'Decision Tree Path Trace',
      summary: `Followed ${path.length} split rule(s) to reach a leaf holding ${cur?.n ?? 0} training record(s).`,
      items,
      decisionPath: path,
    };
  }

  // Random Forest Classifier / Regressor
  if (
    model.algorithmId === 'random-forest-classifier' ||
    model.algorithmId === 'random-forest-regressor'
  ) {
    const trees = (p.trees as SerializedDecisionNode[]) ?? [];
    const importances = (p.featureImportances as number[]) ?? [];
    const classes = model.classes ?? [];
    let treeVotes: LocalExplanation['treeVotes'];

    if (model.algorithmId === 'random-forest-classifier') {
      const tally = new Map<string, number>();
      trees.forEach((tr) => {
        let cur = tr;
        while (!cur.isLeaf && cur.featureIdx !== undefined && cur.threshold !== undefined) {
          cur = (vector[cur.featureIdx] ?? 0) <= cur.threshold ? cur.left! : cur.right!;
        }
        const lbl = classes[cur.value ?? 0] ?? String(cur.value ?? 0);
        tally.set(lbl, (tally.get(lbl) ?? 0) + 1);
      });
      treeVotes = Array.from(tally.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    }

    const items = fNames
      .map((feature, idx) => ({
        feature,
        value: (vector[idx] ?? 0).toFixed(2),
        contribution: Number((importances[idx] ?? 0).toFixed(3)),
        note: 'global tree split importance',
      }))
      .sort((a, b) => b.contribution - a.contribution)
      .slice(0, 8);

    return {
      method: 'Random Forest Ensemble Votes & Global Importance',
      summary: `Aggregated ${trees.length} independent trees. Bar magnitudes show global split importance, not local causal effect.`,
      items,
      treeVotes,
    };
  }

  // KNN Classifier / Regressor
  if (model.algorithmId === 'knn-classifier' || model.algorithmId === 'knn-regressor') {
    const trainX = (p.trainX as number[][]) ?? [];
    const trainY = (p.trainY as number[]) ?? [];
    const k = Math.max(1, Number(p.k ?? 5));
    const metric = String(p.metric ?? 'euclidean');
    const classes = model.classes ?? [];
    const neighbors = trainX
      .map((rx, idx) => {
        let d = 0;
        for (let j = 0; j < vector.length; j++) {
          const diff = (vector[j] ?? 0) - (rx[j] ?? 0);
          d += metric === 'manhattan' ? Math.abs(diff) : diff * diff;
        }
        return {
          rowIndex: idx,
          distance: Number((metric === 'manhattan' ? d : Math.sqrt(d)).toFixed(3)),
          label:
            model.algorithmId === 'knn-classifier'
              ? classes[trainY[idx]] ?? String(trainY[idx])
              : Number(trainY[idx]).toFixed(2),
          preview: trainRowsForPreview?.[idx] ?? {},
        };
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, k);

    return {
      method: `Nearest Neighbours (${k} closest via ${metric})`,
      summary: `Prediction derived directly from the ${k} nearest stored training example(s) in scaled feature space.`,
      items: neighbors.map((nb, i) => ({
        feature: `Neighbour #${i + 1}`,
        value: `Label: ${nb.label}`,
        contribution: Number((1 / (nb.distance + 0.01)).toFixed(3)),
        note: `distance ${nb.distance}`,
      })),
      neighbors,
    };
  }

  // Gaussian Naive Bayes
  if (model.algorithmId === 'naive-bayes-gaussian') {
    const priors = (p.priors as number[]) ?? [];
    const means = (p.means as number[][]) ?? [];
    const vars = (p.vars as number[][]) ?? [];
    const classes = model.classes ?? [];
    const pred = predictFromVector(model, vector);
    const cIdx = Math.max(0, classes.indexOf(String(pred.predictedLabel)));
    const items = fNames
      .map((feature, j) => {
        const v = Math.max(1e-6, vars[cIdx]?.[j] ?? 1);
        const diff = (vector[j] ?? 0) - (means[cIdx]?.[j] ?? 0);
        const logLik = -0.5 * (Math.log(2 * Math.PI * v) + (diff * diff) / v);
        return {
          feature,
          value: (vector[j] ?? 0).toFixed(2),
          contribution: Number(logLik.toFixed(3)),
          note: `class μ=${(means[cIdx]?.[j] ?? 0).toFixed(2)}`,
        };
      })
      .sort((a, b) => b.contribution - a.contribution);

    return {
      method: 'Gaussian Naive Bayes Log-Likelihoods',
      summary: `Prior P(${classes[cIdx]}) = ${((priors[cIdx] ?? 0) * 100).toFixed(1)}%. Values show feature log-likelihood support for "${classes[cIdx]}".`,
      items,
    };
  }

  return {
    method: 'Distance / Cluster Summary',
    summary: 'Unsupervised clustering groups records based on geometry across all scaled features.',
    items: fNames.slice(0, 8).map((feature, idx) => ({
      feature,
      value: (vector[idx] ?? 0).toFixed(2),
      contribution: 0,
    })),
  };
}

export function computeGlobalFeatureImportance(
  model: ModelArtifact,
  valRows: DataRow[],
): GlobalImportanceItem[] {
  const fNames = model.pipeline.featureNamesOut;
  const p = model.parameters;

  // Prefer permutation importance when validation rows exist
  if (valRows.length >= 8 && model.targetColumn && model.problemType !== 'clustering') {
    const { X } = applyPipeline(valRows, model.pipeline);
    const scoreFn = (mat: number[][]): number => {
      if (model.problemType === 'classification') {
        let ok = 0;
        for (let i = 0; i < mat.length; i++) {
          const pred = predictFromVector(model, mat[i]).predictedLabel;
          if (String(pred) === String(valRows[i][model.targetColumn!]).trim()) ok++;
        }
        return ok / mat.length;
      }
      let sse = 0;
      for (let i = 0; i < mat.length; i++) {
        const pred = Number(predictFromVector(model, mat[i]).predictedLabel);
        const actual = Number(valRows[i][model.targetColumn!]);
        sse += (actual - pred) ** 2;
      }
      return -Math.sqrt(sse / mat.length); // higher is better
    };

    const baseline = scoreFn(X);
    const rng = createSeededRng(707);
    const raw: GlobalImportanceItem[] = fNames.map((feature, colIdx) => {
      const copy = X.map((row) => [...row]);
      const colVals = copy.map((row) => row[colIdx]);
      for (let i = colVals.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [colVals[i], colVals[j]] = [colVals[j], colVals[i]];
      }
      copy.forEach((row, i) => (row[colIdx] = colVals[i]));
      const drop = Math.max(0, baseline - scoreFn(copy));
      return {
        feature,
        importance: Number(drop.toFixed(4)),
        method: 'permutation',
      };
    });
    const maxVal = Math.max(...raw.map((r) => r.importance), 1e-6);
    if (maxVal > 1e-5) {
      return raw
        .map((r) => ({ ...r, importance: Number((r.importance / maxVal).toFixed(3)) }))
        .sort((a, b) => b.importance - a.importance);
    }
  }

  // Fallback to native model coefficients / tree impurity
  if (Array.isArray(p.featureImportances)) {
    const imps = p.featureImportances as number[];
    return fNames
      .map((feature, i) => ({
        feature,
        importance: Number((imps[i] ?? 0).toFixed(3)),
        method: 'tree-impurity' as const,
      }))
      .sort((a, b) => b.importance - a.importance);
  }

  if (Array.isArray(p.weights)) {
    const w = Array.isArray(p.weights[0])
      ? (p.weights as number[][])[0].map((_, j) =>
          (p.weights as number[][]).reduce((s, row) => s + Math.abs(row[j] ?? 0), 0),
        )
      : (p.weights as number[]).map((v) => Math.abs(v));
    const maxW = Math.max(...w, 1e-6);
    return fNames
      .map((feature, i) => ({
        feature,
        importance: Number(((w[i] ?? 0) / maxW).toFixed(3)),
        method: 'coefficient-magnitude' as const,
      }))
      .sort((a, b) => b.importance - a.importance);
  }

  return fNames.map((feature) => ({
    feature,
    importance: 0,
    method: 'permutation',
  }));
}
