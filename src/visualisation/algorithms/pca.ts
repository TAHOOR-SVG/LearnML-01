import type { SimulationStep } from '../types/visualiser';

export type PcaPresetId = 'correlated-2d' | 'different-scales' | 'three-d-plane';

export interface PcaPoint {
  id: string;
  coords: number[]; // length 2 or 3
}

export interface PcaPreset {
  id: PcaPresetId;
  name: string;
  dim: 2 | 3;
  axisLabels: string[];
  description: string;
  points: PcaPoint[];
}

export interface PcaResult {
  dim: number;
  means: number[];
  stds: number[];
  standardised: boolean;
  covarianceMatrix: number[][];
  eigenvalues: number[];
  eigenvectors: number[][]; // eigenvectors[k] = unit vector for PC(k+1)
  explainedVarianceRatio: number[];
  totalVariance: number;
  projected1D: number[];
  reconstructedFrom1: number[][];
  reconstructionMseFrom1: number;
  projected2D?: Array<[number, number]>;
  manualAxisVariance?: number;
  manualAxisRatio?: number;
}

export const PCA_PRESETS: Record<PcaPresetId, PcaPreset> = {
  'correlated-2d': {
    id: 'correlated-2d',
    name: 'Tilted 2D Cloud',
    dim: 2,
    axisLabels: ['Feature x₁', 'Feature x₂'],
    description: 'Two correlated measurements tilted at ~35° where PC1 captures most spread.',
    points: [
      { id: 'p1', coords: [-2.8, -1.9] },
      { id: 'p2', coords: [-2.1, -1.2] },
      { id: 'p3', coords: [-1.4, -1.1] },
      { id: 'p4', coords: [-0.8, -0.3] },
      { id: 'p5', coords: [-0.3, -0.5] },
      { id: 'p6', coords: [0.4, 0.2] },
      { id: 'p7', coords: [1.1, 0.9] },
      { id: 'p8', coords: [1.7, 1.0] },
      { id: 'p9', coords: [2.2, 1.8] },
      { id: 'p10', coords: [2.9, 2.0] },
    ],
  },
  'different-scales': {
    id: 'different-scales',
    name: 'Different Feature Scales',
    dim: 2,
    axisLabels: ['Income (k)', 'Age (scaled)'],
    description: 'Horizontal scale is ~10× wider than vertical until Z-score Standardisation is enabled.',
    points: [
      { id: 's1', coords: [-18, 1.2] },
      { id: 's2', coords: [-14, 0.8] },
      { id: 's3', coords: [-9, 0.4] },
      { id: 's4', coords: [-4, 0.2] },
      { id: 's5', coords: [0, 0.0] },
      { id: 's6', coords: [5, -0.2] },
      { id: 's7', coords: [9, -0.5] },
      { id: 's8', coords: [14, -0.8] },
      { id: 's9', coords: [17, -1.1] },
    ],
  },
  'three-d-plane': {
    id: 'three-d-plane',
    name: '3D Pancake -> 2D Projection',
    dim: 3,
    axisLabels: ['x₁', 'x₂', 'x₃'],
    description: '3D points lying near a tilted 2D plane so PC1 + PC2 retain >95% of information.',
    points: [
      { id: 't1', coords: [-2.4, -1.5, -1.1] },
      { id: 't2', coords: [-1.8, 0.9, -0.2] },
      { id: 't3', coords: [-1.0, -1.2, -0.9] },
      { id: 't4', coords: [-0.4, 1.6, 0.7] },
      { id: 't5', coords: [0.3, -0.8, -0.1] },
      { id: 't6', coords: [1.1, 1.2, 0.9] },
      { id: 't7', coords: [1.7, -1.4, 0.2] },
      { id: 't8', coords: [2.2, 0.8, 1.4] },
      { id: 't9', coords: [2.5, 1.5, 1.8] },
    ],
  },
};

/**
 * Symmetric Jacobi eigendecomposition for small d×d covariance matrices (d <= 4).
 */
export function jacobiSymmetricEigen(matrix: number[][], maxSweeps = 40): {
  eigenvalues: number[];
  eigenvectors: number[][];
} {
  const n = matrix.length;
  const A = matrix.map((r) => [...r]);
  const V: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let p = 0;
    let q = n > 1 ? 1 : 0;
    let maxOff = 0;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const absVal = Math.abs(A[i][j]);
        if (absVal > maxOff) {
          maxOff = absVal;
          p = i;
          q = j;
        }
      }
    }

    if (maxOff < 1e-11 || n < 2) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    for (let k = 0; k < n; k++) {
      if (k !== p && k !== q) {
        const akp = A[k][p];
        const akq = A[k][q];
        A[k][p] = c * akp - s * akq;
        A[p][k] = A[k][p];
        A[k][q] = s * akp + c * akq;
        A[q][k] = A[k][q];
      }
    }

    for (let k = 0; k < n; k++) {
      const vkp = V[k][p];
      const vkq = V[k][q];
      V[k][p] = c * vkp - s * vkq;
      V[k][q] = s * vkp + c * vkq;
    }
  }

  // Pair eigenvalues with column vectors and sort descending
  const pairs = Array.from({ length: n }, (_, k) => ({
    val: Math.max(0, A[k][k]),
    vec: Array.from({ length: n }, (_, r) => V[r][k]),
  })).sort((a, b) => b.val - a.val);

  return {
    eigenvalues: pairs.map((p) => p.val),
    eigenvectors: pairs.map((p) => p.vec),
  };
}

export function computePca(
  points: PcaPoint[],
  options: { standardise?: boolean; manualAngleDeg?: number } = {},
): PcaResult {
  const n = points.length;
  const dim = points[0]?.coords.length ?? 2;
  const standardise = Boolean(options.standardise);

  if (n === 0) {
    return {
      dim,
      means: new Array(dim).fill(0),
      stds: new Array(dim).fill(1),
      standardised: standardise,
      covarianceMatrix: Array.from({ length: dim }, () => new Array(dim).fill(0)),
      eigenvalues: new Array(dim).fill(0),
      eigenvectors: Array.from({ length: dim }, (_, i) =>
        Array.from({ length: dim }, (_, j) => (i === j ? 1 : 0)),
      ),
      explainedVarianceRatio: new Array(dim).fill(0),
      totalVariance: 0,
      projected1D: [],
      reconstructedFrom1: [],
      reconstructionMseFrom1: 0,
    };
  }

  const means = new Array(dim).fill(0);
  for (const pt of points) {
    for (let d = 0; d < dim; d++) means[d] += pt.coords[d] / n;
  }

  const stds = new Array(dim).fill(0);
  for (const pt of points) {
    for (let d = 0; d < dim; d++) {
      const diff = pt.coords[d] - means[d];
      stds[d] += (diff * diff) / n;
    }
  }
  for (let d = 0; d < dim; d++) {
    stds[d] = Math.sqrt(stds[d]);
    if (stds[d] < 1e-9) stds[d] = 1;
  }

  const normMatrix = points.map((pt) =>
    pt.coords.map((val, d) => (val - means[d]) / (standardise ? stds[d] : 1)),
  );

  const covarianceMatrix: number[][] = Array.from({ length: dim }, () => new Array(dim).fill(0));
  for (const row of normMatrix) {
    for (let i = 0; i < dim; i++) {
      for (let j = 0; j < dim; j++) {
        covarianceMatrix[i][j] += (row[i] * row[j]) / n;
      }
    }
  }

  const { eigenvalues, eigenvectors } = jacobiSymmetricEigen(covarianceMatrix);
  const totalVariance = eigenvalues.reduce((s, v) => s + v, 0);
  const explainedVarianceRatio =
    totalVariance > 1e-12
      ? eigenvalues.map((v) => v / totalVariance)
      : eigenvalues.map((_, idx) => (idx === 0 ? 1 : 0));

  const pc1 = eigenvectors[0];
  const pc2 = eigenvectors[1];

  const projected1D = normMatrix.map((row) =>
    row.reduce((s, v, idx) => s + v * pc1[idx], 0),
  );
  const reconstructedFrom1 = projected1D.map((z) => pc1.map((c) => z * c));

  let reconErrSum = 0;
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < dim; d++) {
      const diff = normMatrix[i][d] - reconstructedFrom1[i][d];
      reconErrSum += diff * diff;
    }
  }
  const reconstructionMseFrom1 = reconErrSum / n;

  let projected2D: Array<[number, number]> | undefined;
  if (dim >= 2 && pc2) {
    projected2D = normMatrix.map((row) => [
      row.reduce((s, v, idx) => s + v * pc1[idx], 0),
      row.reduce((s, v, idx) => s + v * pc2[idx], 0),
    ]);
  }

  let manualAxisVariance: number | undefined;
  let manualAxisRatio: number | undefined;
  if (dim === 2 && options.manualAngleDeg !== undefined) {
    const rad = (options.manualAngleDeg * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const proj = normMatrix.map((r) => r[0] * ux + r[1] * uy);
    manualAxisVariance = proj.reduce((s, v) => s + v * v, 0) / n;
    manualAxisRatio = totalVariance > 1e-12 ? manualAxisVariance / totalVariance : 0;
  }

  return {
    dim,
    means,
    stds,
    standardised: standardise,
    covarianceMatrix,
    eigenvalues,
    eigenvectors,
    explainedVarianceRatio,
    totalVariance,
    projected1D,
    reconstructedFrom1,
    reconstructionMseFrom1,
    projected2D,
    manualAxisVariance,
    manualAxisRatio,
  };
}

export function buildPcaSteps(result: PcaResult): SimulationStep<{ stage: number }>[] {
  const pc1Pct = (result.explainedVarianceRatio[0] * 100).toFixed(1);
  return [
    {
      stepIndex: 0,
      iteration: 1,
      title: 'Step 1 · Mean-Centre (& Standardise)',
      explanation: `Shifted points around origin (means: ${result.means
        .map((m) => m.toFixed(1))
        .join(', ')})${result.standardised ? ' and divided by feature std dev.' : '.'}`,
      hinglishExplanation: `Data ko origin par centre kiya${
        result.standardised ? ' aur Z-score standardisation apply ki' : ''
      }.`,
      parameters: { standardise: result.standardised, dim: result.dim },
      calculatedValues: { totalVariance: Number(result.totalVariance.toFixed(3)) },
      terminated: false,
      state: { stage: 1 },
    },
    {
      stepIndex: 1,
      iteration: 2,
      title: 'Step 2 · Covariance & Principal Axes',
      explanation: `Solved eigenvectors of the ${result.dim}×${result.dim} covariance matrix. PC1 captures ${pc1Pct}% of total variance.`,
      hinglishExplanation: `Covariance matrix ke eigenvectors nikaale—PC1 akele ${pc1Pct}% variance capture karta hai.`,
      parameters: { standardise: result.standardised, dim: result.dim },
      calculatedValues: { pc1VariancePct: Number(pc1Pct) },
      terminated: false,
      state: { stage: 2 },
    },
    {
      stepIndex: 2,
      iteration: 3,
      title: 'Step 3 · Orthogonal Projection & Reconstruction',
      explanation: `Projected onto PC1 and measured residual reconstruction MSE = ${result.reconstructionMseFrom1.toFixed(
        3,
      )}.`,
      hinglishExplanation: `Points ko PC1 line par project kiya aur reconstruction error ${result.reconstructionMseFrom1.toFixed(
        3,
      )} measure ki.`,
      parameters: { standardise: result.standardised, dim: result.dim },
      calculatedValues: { reconMse: Number(result.reconstructionMseFrom1.toFixed(3)) },
      state: { stage: 3 },
      terminated: true,
      terminationReason: 'completed',
    },
  ];
}
