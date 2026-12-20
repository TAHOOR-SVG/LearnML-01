import type { SimulationStep } from '../types/visualiser';

export type SvmPresetId = 'separable' | 'overlapping' | 'outlier';

export interface SvmPoint {
  id: string;
  x: number;
  y: number;
  label: 1 | -1; // +1 Teal/Green, -1 Amber/Red
}

export interface SvmState {
  w1: number;
  w2: number;
  b: number;
  marginWidth: number;
  primalObjective: number;
  accuracy: number;
  supportVectorIds: string[];
  violationIds: string[];
  misclassifiedIds: string[];
}

export const SVM_PRESETS: Record<SvmPresetId, { name: string; points: SvmPoint[] }> = {
  separable: {
    name: 'Cleanly Separable',
    points: [
      { id: 's1', x: 1.8, y: 2.2, label: -1 },
      { id: 's2', x: 2.5, y: 3.1, label: -1 },
      { id: 's3', x: 3.2, y: 2.0, label: -1 },
      { id: 's4', x: 3.7, y: 3.8, label: -1 },
      { id: 's5', x: 2.1, y: 4.1, label: -1 },
      { id: 's6', x: 6.4, y: 6.3, label: 1 },
      { id: 's7', x: 7.2, y: 7.8, label: 1 },
      { id: 's8', x: 7.9, y: 6.5, label: 1 },
      { id: 's9', x: 6.8, y: 8.2, label: 1 },
      { id: 's10', x: 8.4, y: 7.3, label: 1 },
    ],
  },
  overlapping: {
    name: 'Overlapping Margin',
    points: [
      { id: 'o1', x: 1.8, y: 2.5, label: -1 },
      { id: 'o2', x: 2.7, y: 3.5, label: -1 },
      { id: 'o3', x: 3.4, y: 4.2, label: -1 },
      { id: 'o4', x: 4.8, y: 5.3, label: -1 }, // crosses middle gently
      { id: 'o5', x: 4.1, y: 3.1, label: -1 },
      { id: 'o6', x: 5.2, y: 4.5, label: 1 }, // overlaps near street
      { id: 'o7', x: 6.1, y: 5.8, label: 1 },
      { id: 'o8', x: 7.0, y: 6.7, label: 1 },
      { id: 'o9', x: 7.8, y: 5.6, label: 1 },
      { id: 'o10', x: 6.6, y: 7.8, label: 1 },
    ],
  },
  outlier: {
    name: 'Single Noisy Outlier',
    points: [
      { id: 'n1', x: 1.7, y: 2.1, label: -1 },
      { id: 'n2', x: 2.4, y: 3.4, label: -1 },
      { id: 'n3', x: 3.1, y: 2.6, label: -1 },
      { id: 'n4', x: 3.5, y: 4.0, label: -1 },
      { id: 'n5', x: 5.9, y: 5.7, label: -1 }, // outlier near positive cluster
      { id: 'n6', x: 6.6, y: 6.5, label: 1 },
      { id: 'n7', x: 7.4, y: 7.6, label: 1 },
      { id: 'n8', x: 8.1, y: 6.2, label: 1 },
      { id: 'n9', x: 7.1, y: 8.4, label: 1 },
      { id: 'n10', x: 8.5, y: 7.8, label: 1 },
    ],
  },
};

export function evaluateSvmState(
  points: SvmPoint[],
  w1: number,
  w2: number,
  b: number,
  cParam: number,
): SvmState {
  const norm = Math.hypot(w1, w2);
  const marginWidth = norm > 1e-6 ? 2 / norm : 0;

  let hingeSum = 0;
  let correct = 0;
  const supportVectorIds: string[] = [];
  const violationIds: string[] = [];
  const misclassifiedIds: string[] = [];

  for (const p of points) {
    const score = w1 * p.x + w2 * p.y + b;
    const functionalMargin = p.label * score;
    const hinge = Math.max(0, 1 - functionalMargin);
    hingeSum += hinge;

    if (functionalMargin >= 0) {
      correct += 1;
    } else {
      misclassifiedIds.push(p.id);
    }

    if (functionalMargin < 1 - 1e-3) {
      violationIds.push(p.id);
    }

    if (functionalMargin <= 1.12) {
      supportVectorIds.push(p.id);
    }
  }

  return {
    w1,
    w2,
    b,
    marginWidth,
    primalObjective: 0.5 * (w1 * w1 + w2 * w2) + cParam * hingeSum,
    accuracy: points.length > 0 ? correct / points.length : 0,
    supportVectorIds,
    violationIds,
    misclassifiedIds,
  };
}

/**
 * Genuine Soft-Margin Linear SVM primal subgradient solver.
 * Centers data around (cx, cy) internally so bias scales cleanly,
 * then maps exact weights back into raw (x, y) coordinates.
 */
export function buildSvmSteps(
  points: SvmPoint[],
  cParam: number,
  totalSnapshots = 24,
): SimulationStep<SvmState>[] {
  if (points.length === 0) {
    const emptyState = evaluateSvmState([], 0.5, 0.5, -5, cParam);
    return [
      {
        stepIndex: 0,
        iteration: 0,
        title: 'No Points Available',
        explanation: 'Add red and green points to optimise a separating margin.',
        parameters: { C: cParam },
        calculatedValues: { points: 0 },
        state: emptyState,
        terminated: true,
        terminationReason: 'completed',
      },
    ];
  }

  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  const centered = points.map((p) => ({
    x: p.x - cx,
    y: p.y - cy,
    label: p.label,
  }));

  let w1 = 0.15;
  let w2 = 0.15;
  let bc = 0;

  const epochs = 360;
  const recordEvery = Math.max(1, Math.floor(epochs / totalSnapshots));
  const steps: SimulationStep<SvmState>[] = [];

  for (let epoch = 0; epoch <= epochs; epoch++) {
    if (epoch % recordEvery === 0 || epoch === epochs) {
      const bRaw = bc - w1 * cx - w2 * cy;
      const state = evaluateSvmState(points, w1, w2, bRaw, cParam);
      const isLast = epoch === epochs;
      steps.push({
        stepIndex: steps.length,
        iteration: steps.length + 1,
        title: isLast ? 'Converged Soft-Margin Hyperplane' : `Subgradient Step ${epoch}`,
        explanation: `C = ${cParam.toFixed(2)} -> margin width = ${state.marginWidth.toFixed(
          2,
        )}, support vectors = ${state.supportVectorIds.length}, accuracy = ${Math.round(
          state.accuracy * 100,
        )}%.`,
        hinglishExplanation: `C = ${cParam.toFixed(
          2,
        )} par margin chaudai ${state.marginWidth.toFixed(2)} aur ${
          state.supportVectorIds.length
        } support vectors mile.`,
        parameters: { C: cParam, epoch },
        calculatedValues: {
          marginWidth: Number(state.marginWidth.toFixed(3)),
          supportVectors: state.supportVectorIds.length,
          accuracyPct: Math.round(state.accuracy * 100),
        },
        state,
        terminated: isLast,
        terminationReason: isLast ? 'converged' : undefined,
      });
    }

    const lr = 0.12 / (1 + 0.045 * epoch);
    let gw1 = w1;
    let gw2 = w2;
    let gb = 0;

    for (const pt of centered) {
      const margin = pt.label * (w1 * pt.x + w2 * pt.y + bc);
      if (margin < 1) {
        gw1 -= cParam * pt.label * pt.x;
        gw2 -= cParam * pt.label * pt.y;
        gb -= cParam * pt.label;
      }
    }

    const n = centered.length;
    w1 -= lr * (gw1 / n);
    w2 -= lr * (gw2 / n);
    bc -= lr * (gb / n) * 1.6;
  }

  return steps;
}

export function solveLinearSvm(points: SvmPoint[], cParam: number): SvmState {
  const steps = buildSvmSteps(points, cParam, 10);
  return steps[steps.length - 1].state;
}
