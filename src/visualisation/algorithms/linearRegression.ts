import { createSeededRng } from '../services/visualiserStorage';
import type { SimulationStep } from '../types/visualiser';

export interface ScatterPoint {
  id: string;
  x: number;
  y: number;
}

export interface LinearPreset {
  id: string;
  label: string;
  xLabel: string;
  yLabel: string;
  xRange: [number, number];
  yRange: [number, number];
  isSynthetic: boolean;
  points: ScatterPoint[];
}

export interface RegressionMetrics {
  count: number;
  mse: number | null;
  mae: number | null;
  r2: number | null;
  sse: number | null;
}

export interface OlsSolution {
  valid: boolean;
  reason?: string;
  slope: number;
  intercept: number;
}

export interface LinearGdStepState {
  slope: number;
  intercept: number;
  mse: number;
  mae: number;
  r2: number | null;
  gradSlope: number;
  gradIntercept: number;
  lossHistory: number[];
}

export const LINEAR_PRESETS: LinearPreset[] = [
  {
    id: 'study-marks',
    label: 'Study Hours vs Exam Marks (Synthetic)',
    xLabel: 'Weekly Study Hours',
    yLabel: 'Exam Marks (0–100)',
    xRange: [0, 12],
    yRange: [20, 105],
    isSynthetic: true,
    points: [
      { id: 'p1', x: 1.5, y: 39 },
      { id: 'p2', x: 2.5, y: 46 },
      { id: 'p3', x: 3.5, y: 52 },
      { id: 'p4', x: 4.5, y: 63 },
      { id: 'p5', x: 5.5, y: 66 },
      { id: 'p6', x: 7.0, y: 76 },
      { id: 'p7', x: 8.5, y: 86 },
      { id: 'p8', x: 10.0, y: 94 },
    ],
  },
  {
    id: 'house-price',
    label: 'House Area (sqft) vs Price (Synthetic)',
    xLabel: 'Area (×100 sq ft)',
    yLabel: 'Price (₹ Lakhs)',
    xRange: [2, 22],
    yRange: [20, 150],
    isSynthetic: true,
    points: [
      { id: 'h1', x: 5, y: 42 },
      { id: 'h2', x: 7, y: 58 },
      { id: 'h3', x: 9, y: 66 },
      { id: 'h4', x: 12, y: 89 },
      { id: 'h5', x: 15, y: 108 },
      { id: 'h6', x: 18, y: 124 },
      { id: 'h7', x: 20, y: 138 },
    ],
  },
  {
    id: 'ad-sales',
    label: 'Ad Spend vs Weekly Sales (Synthetic)',
    xLabel: 'Ad Budget (₹ thousands)',
    yLabel: 'Units Sold',
    xRange: [0, 14],
    yRange: [15, 110],
    isSynthetic: true,
    points: [
      { id: 'a1', x: 1, y: 24 },
      { id: 'a2', x: 3, y: 39 },
      { id: 'a3', x: 5, y: 54 },
      { id: 'a4', x: 7, y: 63 },
      { id: 'a5', x: 9, y: 80 },
      { id: 'a6', x: 11, y: 92 },
      { id: 'a7', x: 12.5, y: 99 },
    ],
  },
  {
    id: 'temp-electric',
    label: 'Temperature vs Electricity Usage (Synthetic)',
    xLabel: 'Afternoon Temp (°C)',
    yLabel: 'Usage (kWh)',
    xRange: [16, 42],
    yRange: [10, 65],
    isSynthetic: true,
    points: [
      { id: 't1', x: 18, y: 16 },
      { id: 't2', x: 22, y: 22 },
      { id: 't3', x: 26, y: 28 },
      { id: 't4', x: 30, y: 37 },
      { id: 't5', x: 34, y: 46 },
      { id: 't6', x: 38, y: 54 },
      { id: 't7', x: 40, y: 59 },
    ],
  },
];

export function generateSyntheticLinearDataset(
  preset: LinearPreset,
  seed: number,
): ScatterPoint[] {
  const rng = createSeededRng(seed);
  const [xMin, xMax] = preset.xRange;
  const [yMin, yMax] = preset.yRange;
  const spanX = xMax - xMin;
  const spanY = yMax - yMin;
  const trueSlope = (0.55 + rng() * 0.35) * (spanY / spanX);
  const trueIntercept = yMin + spanY * 0.14;
  const points: ScatterPoint[] = [];

  for (let i = 0; i < 8; i++) {
    const x = Number((xMin + spanX * (0.1 + (i / 7.5) * 0.8 + (rng() - 0.5) * 0.05)).toFixed(2));
    const noise = (rng() - 0.5) * spanY * 0.12;
    const rawY = trueSlope * (x - xMin) + trueIntercept + noise;
    const y = Number(Math.max(yMin + 2, Math.min(yMax - 2, rawY)).toFixed(2));
    points.push({ id: `gen_${seed}_${i}`, x, y });
  }
  return points;
}

export function solveLeastSquares(points: ScatterPoint[]): OlsSolution {
  if (points.length < 2) {
    return {
      valid: false,
      reason: 'Need at least 2 points to fit a unique regression line.',
      slope: 0,
      intercept: points[0]?.y ?? 0,
    };
  }

  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      return { valid: false, reason: 'Dataset contains non-finite coordinates.', slope: 0, intercept: 0 };
    }
  }

  const n = points.length;
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;

  let num = 0;
  let den = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    num += dx * (p.y - meanY);
    den += dx * dx;
  }

  if (den <= 1e-10) {
    return {
      valid: false,
      reason: 'All X values are identical (zero X variance); slope is undefined.',
      slope: 0,
      intercept: Number(meanY.toFixed(4)),
    };
  }

  const slope = num / den;
  const intercept = meanY - slope * meanX;
  return { valid: true, slope, intercept };
}

export function evaluateRegressionLine(
  points: ScatterPoint[],
  slope: number,
  intercept: number,
): RegressionMetrics {
  const n = points.length;
  if (n === 0 || !Number.isFinite(slope) || !Number.isFinite(intercept)) {
    return { count: n, mse: null, mae: null, r2: null, sse: null };
  }

  let sse = 0;
  let sae = 0;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;
  let sst = 0;

  for (const p of points) {
    const pred = slope * p.x + intercept;
    const err = p.y - pred;
    sse += err * err;
    sae += Math.abs(err);
    sst += (p.y - meanY) ** 2;
  }

  const mse = sse / n;
  const mae = sae / n;
  const r2 = sst > 1e-10 ? 1 - sse / sst : null;

  return { count: n, mse, mae, r2, sse };
}

export function buildLinearGdSteps(
  points: ScatterPoint[],
  startSlope: number,
  startIntercept: number,
  learningRate: number,
  iterations: number,
): SimulationStep<LinearGdStepState>[] {
  if (points.length === 0) {
    return [
      {
        stepIndex: 0,
        iteration: 0,
        title: 'No Data Points',
        explanation: 'Add at least two data points on the chart before running gradient descent.',
        parameters: { learningRate },
        calculatedValues: {},
        terminated: true,
        terminationReason: 'completed',
        state: {
          slope: startSlope,
          intercept: startIntercept,
          mse: 0,
          mae: 0,
          r2: null,
          gradSlope: 0,
          gradIntercept: 0,
          lossHistory: [],
        },
      },
    ];
  }

  const n = points.length;
  const lr = Math.max(0.0001, Math.min(0.5, Number.isFinite(learningRate) ? learningRate : 0.01));
  const maxIter = Math.max(1, Math.min(80, Math.round(iterations)));

  let m = Number.isFinite(startSlope) ? startSlope : 0;
  let b = Number.isFinite(startIntercept) ? startIntercept : 0;
  const steps: SimulationStep<LinearGdStepState>[] = [];
  const lossHistory: number[] = [];

  for (let iter = 0; iter <= maxIter; iter++) {
    let gradM = 0;
    let gradB = 0;
    for (const p of points) {
      const pred = m * p.x + b;
      const diff = pred - p.y;
      gradM += (2 / n) * diff * p.x;
      gradB += (2 / n) * diff;
    }

    const metrics = evaluateRegressionLine(points, m, b);
    const mse = metrics.mse ?? 0;
    lossHistory.push(Number(mse.toFixed(3)));

    const diverged = !Number.isFinite(mse) || mse > 1e7;
    const gradNorm = Math.hypot(gradM, gradB);
    const converged = !diverged && gradNorm < 1e-3 && iter > 0;

    steps.push({
      stepIndex: steps.length,
      iteration: iter,
      title: diverged
        ? 'Gradient Descent Diverged'
        : converged
          ? 'Converged Near Minimum'
          : iter === 0
            ? 'Initial Line Guess'
            : 'Gradient Step Update',
      explanation: diverged
        ? 'Learning rate was too large for the X scale, causing updates to overshoot and explode.'
        : `Slope m=${m.toFixed(2)}, Intercept b=${b.toFixed(2)} -> MSE=${mse.toFixed(2)} (∂MSE/∂m=${gradM.toFixed(2)}, ∂MSE/∂b=${gradB.toFixed(2)}).`,
      hinglishExplanation: diverged
        ? 'Learning rate bahut bada hone ki wajah se steps overshoot kar gaye aur MSE diverge ho gaya.'
        : `Iteration ${iter}: Slope m=${m.toFixed(2)}, Intercept b=${b.toFixed(2)} par MSE=${mse.toFixed(2)} mila.`,
      parameters: { learningRate: lr },
      calculatedValues: {
        slope: Number(m.toFixed(3)),
        intercept: Number(b.toFixed(3)),
        mse: Number(mse.toFixed(3)),
      },
      terminated: diverged || converged || iter === maxIter,
      terminationReason: diverged
        ? 'diverged'
        : converged
          ? 'converged'
          : iter === maxIter
            ? 'max-iterations'
            : undefined,
      state: {
        slope: m,
        intercept: b,
        mse,
        mae: metrics.mae ?? 0,
        r2: metrics.r2,
        gradSlope: gradM,
        gradIntercept: gradB,
        lossHistory: [...lossHistory],
      },
    });

    if (diverged || converged || iter === maxIter) break;

    m = m - lr * gradM;
    b = b - lr * gradB;
  }

  return steps;
}
