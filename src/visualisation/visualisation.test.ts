import assert from 'node:assert/strict';
import test from 'node:test';

import { CURRICULUM_MODULES_META } from '../learning/curriculum';
import { VISUALISER_CATALOG, getVisualisersForLesson } from './registry/catalog';
import {
  buildLinearGdSteps,
  evaluateRegressionLine,
  solveLeastSquares,
} from './algorithms/linearRegression';
import {
  buildLogisticTrainingSteps,
  decisionBoundaryX,
  DEFAULT_LOGISTIC_POINTS,
  evaluateLogisticModel,
  stableSigmoid,
} from './algorithms/logisticRegression';
import { evaluateKnn, KNN_PRESETS } from './algorithms/knnVisualiser';
import {
  computeEntropy,
  computeGini,
  DECISION_DATASETS,
  routeSampleThroughTree,
  trainDecisionTree,
} from './algorithms/decisionTree';
import { predictRandomForest, trainRandomForest } from './algorithms/randomForest';
import { buildKMeansSteps, computeElbowCurve, KMEANS_PRESETS } from './algorithms/kMeans';
import { solveLinearSvm, SVM_PRESETS } from './algorithms/svmVisualiser';
import {
  classifyWithNaiveBayes,
  DEFAULT_NB_CORPUS,
  trainMultinomialNaiveBayes,
} from './algorithms/naiveBayesText';
import { runGradientDescentTrajectory } from './algorithms/gradientDescent';
import {
  createMlpNetwork,
  MLP_DATASETS,
  numericalGradientMaxDiff,
  stepMlpEpochs,
} from './algorithms/neuralNetwork';
import {
  CONVOLUTION_SAMPLES,
  KERNEL_PRESETS,
  runConvolution2d,
} from './algorithms/convolution';
import { computePca, PCA_PRESETS } from './algorithms/pca';
import {
  checkGoalReachableBFS,
  createDefaultGrid,
  runQLearningTraining,
} from './algorithms/reinforcementLearning';
import {
  ATTENTION_PRESETS,
  computeScaledDotProductAttention,
} from './algorithms/transformerAttention';
import {
  analyzeTwoVectors,
  computeBayesPosterior,
  computeDescriptiveStats,
  computePearsonCorrelation,
  evaluateActivation,
  evaluateChainRule,
  evaluateSoftmax,
  multiplyMatrices,
} from './algorithms/mathematicsLab';

test('Visualiser catalog integrity: 15 entries and valid Phase 02 curriculum links', () => {
  assert.equal(VISUALISER_CATALOG.length, 15);
  const slugs = new Set(VISUALISER_CATALOG.map((v) => v.slug));
  assert.equal(slugs.size, 15);

  for (const entry of VISUALISER_CATALOG) {
    assert.ok(entry.route.startsWith('/visualise/'));
    assert.ok(entry.challenges.length >= 2);
    for (const rel of entry.relatedLessons) {
      const mod = CURRICULUM_MODULES_META.find((m) => m.id === rel.moduleId);
      assert.ok(mod, `Missing Phase 02 module ${rel.moduleId}`);
      const lesson = mod.lessonSummaries.find((l) => l.id === rel.lessonId);
      assert.ok(lesson, `Missing Phase 02 lesson ${rel.moduleId}/${rel.lessonId}`);
    }
  }

  const matched = getVisualisersForLesson('m03-math-ml', 'intro-gradient-descent');
  assert.equal(matched[0]?.slug, 'gradient-descent');
});

test('Linear Regression OLS solves exact lines and guards constant X variance', () => {
  const exactPoints = [
    { id: '1', x: 1, y: 5 },
    { id: '2', x: 2, y: 8 },
    { id: '3', x: 3, y: 11 },
  ];
  const ols = solveLeastSquares(exactPoints);
  assert.equal(ols.valid, true);
  assert.ok(Math.abs(ols.slope - 3) < 1e-6);
  assert.ok(Math.abs(ols.intercept - 2) < 1e-6);

  const metrics = evaluateRegressionLine(exactPoints, ols.slope, ols.intercept);
  assert.ok((metrics.mse ?? 1) < 1e-10);
  assert.ok((metrics.r2 ?? 0) > 0.99999);

  const constX = solveLeastSquares([
    { id: 'a', x: 4, y: 10 },
    { id: 'b', x: 4, y: 20 },
  ]);
  assert.equal(constX.valid, false);

  const gdSteps = buildLinearGdSteps(exactPoints, 0, 0, 0.05, 50);
  assert.ok((gdSteps[gdSteps.length - 1].state.mse ?? 99) < 0.25);
});

test('Logistic Regression handles extreme logits, BCE training, and zero-div precision', () => {
  assert.ok(Math.abs(stableSigmoid(0) - 0.5) < 1e-9);
  assert.ok(stableSigmoid(1000) === 1);
  assert.ok(stableSigmoid(-1000) === 0);

  const steps = buildLogisticTrainingSteps(DEFAULT_LOGISTIC_POINTS, 0.1, -0.5, 0.5, 60, 0.5);
  const firstLoss = steps[0].state.metrics.bceLoss;
  const lastLoss = steps[steps.length - 1].state.metrics.bceLoss;
  assert.ok(lastLoss < firstLoss);
  assert.ok(steps[steps.length - 1].state.metrics.accuracy >= 0.85);

  const highThresh = evaluateLogisticModel(DEFAULT_LOGISTIC_POINTS, 0.5, -2, 0.9999);
  assert.equal(highThresh.confusion.tp + highThresh.confusion.fp, 0);
  assert.equal(highThresh.precision, null);
  assert.ok(decisionBoundaryX(0, 1, 0.5) === null);
});

test('KNN supports Euclidean, Manhattan, distance-weighting, and deterministic tie-breaking', () => {
  const tiePts = [
    { x: 40, y: 50, label: 'red' as const },
    { x: 60, y: 50, label: 'blue' as const },
  ];
  const res = evaluateKnn(tiePts, 50, 50, 2, 'euclidean', 'uniform');
  assert.equal(res.tieBrokenByNearest, true);
  assert.equal(res.predicted, 'Red');

  const manhattan = evaluateKnn(KNN_PRESETS[0].points, 20, 70, 3, 'manhattan', 'distance-weighted');
  assert.equal(manhattan.predicted, 'Red');
  assert.equal(manhattan.kUsed, 3);
});

test('Decision Tree & Random Forest compute valid Gini/Entropy splits and aggregate ensemble votes', () => {
  assert.ok(Math.abs(computeGini([5, 5]) - 0.5) < 1e-9);
  assert.equal(computeGini([6, 0]), 0);
  assert.ok(Math.abs(computeEntropy([4, 4]) - 1.0) < 1e-9);

  const fruitTree = trainDecisionTree(DECISION_DATASETS.fruit, undefined, {
    metric: 'gini',
    maxDepth: 3,
  });
  assert.ok(fruitTree.accuracy >= 0.95);
  const routed = routeSampleThroughTree(fruitTree.root, { Weight: 145, Sweetness: 7, Crunch: 9 });
  assert.equal(routed.prediction, 'Apple');

  const forest = trainRandomForest(DECISION_DATASETS.study, { nTrees: 9, maxDepth: 3, seed: 2026 });
  assert.equal(forest.trees.length, 9);
  assert.ok(forest.ensembleAccuracy >= 0.75);
  const vote = predictRandomForest(forest, DECISION_DATASETS.study.defaultQuery, DECISION_DATASETS.study.classes);
  assert.equal(vote.totalTrees, 9);
});

test('K-Means decreases WCSS monotonically to convergence and computes Elbow curve', () => {
  const steps = buildKMeansSteps(KMEANS_PRESETS[0].points, 3, 'kmeans++', 42, 12);
  assert.ok(steps[steps.length - 1].state.wcss <= steps[0].state.wcss);
  assert.equal(steps[steps.length - 1].state.converged, true);

  const elbow = computeElbowCurve(KMEANS_PRESETS[0].points, 42, 5);
  assert.equal(elbow.length, 5);
  assert.ok(elbow[2].wcss < elbow[0].wcss);
});

test('SVM solves cleanly separable margin with support vectors and responds to C', () => {
  const sep = solveLinearSvm(SVM_PRESETS.separable.points, 2.0);
  assert.equal(sep.accuracy, 1.0);
  assert.ok(sep.marginWidth > 0.5);
  assert.ok(sep.supportVectorIds.length >= 2);

  const lowC = solveLinearSvm(SVM_PRESETS.overlapping.points, 0.2);
  const highC = solveLinearSvm(SVM_PRESETS.overlapping.points, 10.0);
  assert.ok(lowC.marginWidth >= highC.marginWidth * 0.9);
});

test('Naive Bayes computes smoothed log probabilities and catches zero-prob collapse at alpha=0', () => {
  const unsmoothed = trainMultinomialNaiveBayes(DEFAULT_NB_CORPUS, 0);
  const collapsed = classifyWithNaiveBayes(unsmoothed, 'quantum teleport offer');
  assert.equal(collapsed.zeroCollapsedSpam, true);
  assert.equal(collapsed.zeroCollapsedHam, true);
  assert.equal(collapsed.probSpam, null);

  const smoothed = trainMultinomialNaiveBayes(DEFAULT_NB_CORPUS, 1.0);
  const pred = classifyWithNaiveBayes(smoothed, 'Win free cash prize now');
  assert.equal(pred.predictedClass, 'spam');
  assert.ok((pred.probSpam ?? 0) > 0.75);
});

test('Gradient Descent converges on quadratic bowl and safely halts diverging trajectories', () => {
  const good = runGradientDescentTrajectory('quadratic', -2.2, 1.8, 0.2, 0.3, 40);
  const lastGood = good[good.length - 1].state;
  assert.equal(lastGood.status, 'converged');
  assert.ok(lastGood.loss < 0.05);

  const bad = runGradientDescentTrajectory('quadratic', -2.2, 1.8, 1.4, 0, 25);
  assert.equal(bad[bad.length - 1].state.status, 'diverged');
});

test('Neural Network analytic backpropagation matches numerical finite differences and learns XOR', () => {
  const checkNet = createMlpNetwork([3], 'tanh', 77);
  const maxDiff = numericalGradientMaxDiff(checkNet, MLP_DATASETS.xor.points);
  assert.ok(maxDiff < 1e-4, `Backprop vs finite diff exceeded 1e-4: ${maxDiff}`);

  let net = createMlpNetwork([4, 4], 'tanh', 2026);
  const initMetrics = stepMlpEpochs(net, MLP_DATASETS.xor.points, 0, 0.35);
  const trained = stepMlpEpochs(net, MLP_DATASETS.xor.points, 220, 0.35);
  assert.ok(trained.loss < initMetrics.loss);
  assert.equal(trained.accuracy, 1.0);
});

test('2D Convolution respects padding, stride, ReLU, and 2x2 Max Pooling shapes', () => {
  const input = CONVOLUTION_SAMPLES['vertical-bar'].grid; // 8x8
  const out = runConvolution2d(input, KERNEL_PRESETS['vertical-edge'].kernel, {
    stride: 1,
    padding: 1,
    applyRelu: true,
    pooling: 'max',
  });
  assert.equal(out.activatedMap.length, 8);
  assert.equal(out.activatedMap[0].length, 8);
  assert.equal(out.pooledMap.length, 4);
  assert.equal(out.pooledMap[0].length, 4);
  assert.ok(out.activatedMap.flat().every((v) => v >= 0));
});

test('PCA covariance eigendecomposition sums explained variance to 1.0 across 2D and 3D', () => {
  const res2D = computePca(PCA_PRESETS['correlated-2d'].points, { standardise: false });
  const sum2D = res2D.explainedVarianceRatio.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum2D - 1.0) < 1e-6);
  assert.ok(res2D.explainedVarianceRatio[0] > 0.9);

  const res3D = computePca(PCA_PRESETS['three-d-plane'].points, { standardise: false });
  assert.equal(res3D.dim, 3);
  const sum3D = res3D.explainedVarianceRatio.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum3D - 1.0) < 1e-6);
  assert.ok(res3D.explainedVarianceRatio[0] + res3D.explainedVarianceRatio[1] > 0.9);
});

test('RL Q-Learning detects blocked goals via BFS and solves reachable default maze', () => {
  const grid = createDefaultGrid();
  const bfs = checkGoalReachableBFS(grid);
  assert.equal(bfs.reachable, true);

  const trained = runQLearningTraining(grid, {
    episodes: 70,
    alpha: 0.35,
    gamma: 0.9,
    epsilon: 0.3,
    stepPenalty: -0.2,
    seed: 2026,
  });
  assert.equal(trained.greedyReachesGoal, true);

  // Wall off goal completely
  grid[3][4] = 'wall';
  const blocked = runQLearningTraining(grid, {
    episodes: 30,
    alpha: 0.3,
    gamma: 0.9,
    epsilon: 0.2,
    stepPenalty: -0.2,
  });
  assert.equal(blocked.reachable, false);
});

test('Scaled Dot-Product Attention rows sum to 1.0 and switch pronoun weight by context', () => {
  const big = computeScaledDotProductAttention(ATTENTION_PRESETS['winograd-big'].tokens);
  for (const row of big.weights) {
    const sum = row.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1.0) < 1e-6);
  }
  // In "...it was big", token "it" (4) attends stronger to "Trophy" (0) than "box" (2)
  assert.ok(big.weights[4][0] > big.weights[4][2]);

  const small = computeScaledDotProductAttention(ATTENTION_PRESETS['winograd-small'].tokens);
  // In "...it was small", token "it" (4) attends stronger to "box" (2) than "Trophy" (0)
  assert.ok(small.weights[4][2] > small.weights[4][0]);
});

test('Mathematics Lab modules validate stats, Bayes, matrices, chain rule, Pearson r, and Softmax', () => {
  const stats = computeDescriptiveStats([2, 4, 4, 6]);
  assert.equal(stats.mean, 4);
  assert.equal(stats.median, 4);
  assert.deepEqual(stats.modes, [4]);
  assert.equal(computeDescriptiveStats([]).mean, null);

  const bayes = computeBayesPosterior(0.02, 0.95, 0.05);
  assert.ok((bayes.posterior ?? 0) > 0.25 && (bayes.posterior ?? 1) < 0.35);

  const vec = analyzeTwoVectors({ x: 3, y: 0 }, { x: 0, y: 4 });
  assert.equal(vec.cosineSimilarity, 0);

  const badMat = multiplyMatrices([[1, 2]], [[3, 4]]);
  assert.equal(badMat.valid, false);
  const okMat = multiplyMatrices([[1, 2]], [[3], [4]]);
  assert.equal(okMat.valid, true);
  assert.equal(okMat.result[0][0], 11);

  const chain = evaluateChainRule(2, 1.5, 0);
  assert.equal(chain.z, 3);
  assert.equal(chain.dL_dw, 4);

  const corr = computePearsonCorrelation([
    { x: 1, y: 2 },
    { x: 2, y: 4 },
    { x: 3, y: 6 },
  ]);
  assert.equal(corr.valid, true);
  assert.ok(Math.abs((corr.r ?? 0) - 1) < 1e-9);

  assert.equal(evaluateActivation('relu', 0).derivative, 0);
  const sm = evaluateSoftmax([2, 1, 0]);
  assert.ok(Math.abs(sm.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});
