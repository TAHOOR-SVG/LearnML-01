import type { SimulationStep } from '../types/visualiser';

export interface LogisticPoint {
  id: string;
  x: number;
  label: 0 | 1;
}

export interface ConfusionCounts {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface LogisticMetrics {
  bceLoss: number;
  accuracy: number;
  precision: number | null;
  recall: number | null;
  confusion: ConfusionCounts;
}

export interface LogisticStepState {
  weight: number;
  bias: number;
  metrics: LogisticMetrics;
  lossHistory: number[];
}

export const DEFAULT_LOGISTIC_POINTS: LogisticPoint[] = [
  { id: 'l1', x: 0.8, label: 0 },
  { id: 'l2', x: 1.4, label: 0 },
  { id: 'l3', x: 2.0, label: 0 },
  { id: 'l4', x: 2.8, label: 0 },
  { id: 'l5', x: 3.6, label: 1 },
  { id: 'l6', x: 4.1, label: 0 },
  { id: 'l7', x: 4.8, label: 1 },
  { id: 'l8', x: 5.5, label: 1 },
  { id: 'l9', x: 6.4, label: 1 },
  { id: 'l10', x: 7.4, label: 1 },
  { id: 'l11', x: 8.3, label: 1 },
];

export function stableSigmoid(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

export function predictLogisticProbability(
  x: number,
  weight: number,
  bias: number,
): number {
  return stableSigmoid(weight * x + bias);
}

export function evaluateLogisticModel(
  points: LogisticPoint[],
  weight: number,
  bias: number,
  threshold: number,
): LogisticMetrics {
  if (points.length === 0) {
    return {
      bceLoss: 0,
      accuracy: 0,
      precision: null,
      recall: null,
      confusion: { tp: 0, fp: 0, tn: 0, fn: 0 },
    };
  }

  const eps = 1e-12;
  let lossSum = 0;
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const p of points) {
    const prob = Math.max(eps, Math.min(1 - eps, predictLogisticProbability(p.x, weight, bias)));
    lossSum += -(p.label * Math.log(prob) + (1 - p.label) * Math.log(1 - prob));
    const pred: 0 | 1 = prob >= threshold ? 1 : 0;
    if (pred === 1 && p.label === 1) tp++;
    else if (pred === 1 && p.label === 0) fp++;
    else if (pred === 0 && p.label === 0) tn++;
    else fn++;
  }

  const n = points.length;
  const accuracy = (tp + tn) / n;
  const precision = tp + fp > 0 ? tp / (tp + fp) : null;
  const recall = tp + fn > 0 ? tp / (tp + fn) : null;

  return {
    bceLoss: lossSum / n,
    accuracy,
    precision,
    recall,
    confusion: { tp, fp, tn, fn },
  };
}

export function decisionBoundaryX(weight: number, bias: number, threshold: number): number | null {
  if (Math.abs(weight) < 1e-8) return null;
  const clippedT = Math.max(1e-6, Math.min(1 - 1e-6, threshold));
  const logit = Math.log(clippedT / (1 - clippedT));
  return (logit - bias) / weight;
}

export function buildLogisticTrainingSteps(
  points: LogisticPoint[],
  initWeight: number,
  initBias: number,
  learningRate: number,
  iterations: number,
  threshold: number,
): SimulationStep<LogisticStepState>[] {
  if (points.length === 0) {
    return [
      {
        stepIndex: 0,
        iteration: 0,
        title: 'No Labelled Points',
        explanation: 'Add pass (1) and fail (0) student examples to train logistic regression.',
        parameters: { learningRate, threshold },
        calculatedValues: {},
        terminated: true,
        terminationReason: 'completed',
        state: {
          weight: initWeight,
          bias: initBias,
          metrics: evaluateLogisticModel([], initWeight, initBias, threshold),
          lossHistory: [],
        },
      },
    ];
  }

  const lr = Math.max(0.005, Math.min(2.0, Number.isFinite(learningRate) ? learningRate : 0.25));
  const maxIter = Math.max(1, Math.min(120, Math.round(iterations)));
  const n = points.length;

  let w = Number.isFinite(initWeight) ? initWeight : 0.2;
  let b = Number.isFinite(initBias) ? initBias : -1.0;
  const steps: SimulationStep<LogisticStepState>[] = [];
  const lossHistory: number[] = [];

  for (let iter = 0; iter <= maxIter; iter++) {
    const metrics = evaluateLogisticModel(points, w, b, threshold);
    lossHistory.push(Number(metrics.bceLoss.toFixed(4)));

    let gw = 0;
    let gb = 0;
    for (const p of points) {
      const prob = predictLogisticProbability(p.x, w, b);
      const err = prob - p.label;
      gw += err * p.x;
      gb += err;
    }
    gw /= n;
    gb /= n;

    const gradNorm = Math.hypot(gw, gb);
    const converged = gradNorm < 1e-3 && iter > 0;

    steps.push({
      stepIndex: steps.length,
      iteration: iter,
      title: iter === 0 ? 'Initial Sigmoid Curve' : converged ? 'BCE Optimised' : 'Cross-Entropy Update',
      explanation: `Weight w=${w.toFixed(2)}, Bias b=${b.toFixed(2)} -> BCE Loss=${metrics.bceLoss.toFixed(3)}, Accuracy=${Math.round(metrics.accuracy * 100)}% at threshold ${threshold.toFixed(2)}.`,
      hinglishExplanation: `Step ${iter}: Weight w=${w.toFixed(2)}, Bias b=${b.toFixed(2)} par Binary Cross-Entropy Loss=${metrics.bceLoss.toFixed(3)} aur Accuracy=${Math.round(metrics.accuracy * 100)}% hai.`,
      parameters: { weight: Number(w.toFixed(2)), bias: Number(b.toFixed(2)), threshold },
      calculatedValues: {
        bceLoss: Number(metrics.bceLoss.toFixed(4)),
        accuracyPct: Math.round(metrics.accuracy * 100),
      },
      terminated: converged || iter === maxIter,
      terminationReason: converged ? 'converged' : iter === maxIter ? 'max-iterations' : undefined,
      state: {
        weight: w,
        bias: b,
        metrics,
        lossHistory: [...lossHistory],
      },
    });

    if (converged || iter === maxIter) break;
    w = Math.max(-12, Math.min(12, w - lr * gw));
    b = Math.max(-30, Math.min(30, b - lr * gb));
  }

  return steps;
}
