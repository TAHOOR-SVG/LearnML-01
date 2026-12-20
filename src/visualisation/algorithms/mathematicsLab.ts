import { createSeededRng } from '../services/visualiserStorage';

/* -------------------------------------------------------------------------- */
/*  MODULE A — DESCRIPTIVE STATISTICS                                         */
/* -------------------------------------------------------------------------- */
export interface DescriptiveStatsResult {
  count: number;
  mean: number | null;
  median: number | null;
  modes: number[];
  range: number | null;
  popVariance: number | null;
  sampleVariance: number | null;
  popStd: number | null;
  sampleStd: number | null;
  q1: number | null;
  q3: number | null;
  iqr: number | null;
  sorted: number[];
}

function medianSorted(arr: number[]): number | null {
  if (arr.length === 0) return null;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 === 0 ? (arr[mid - 1] + arr[mid]) / 2 : arr[mid];
}

export function computeDescriptiveStats(rawValues: number[]): DescriptiveStatsResult {
  const clean = rawValues.filter((n) => Number.isFinite(n));
  const n = clean.length;
  if (n === 0) {
    return {
      count: 0,
      mean: null,
      median: null,
      modes: [],
      range: null,
      popVariance: null,
      sampleVariance: null,
      popStd: null,
      sampleStd: null,
      q1: null,
      q3: null,
      iqr: null,
      sorted: [],
    };
  }

  const sorted = [...clean].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = medianSorted(sorted)!;
  const range = sorted[n - 1] - sorted[0];

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const f = (freq.get(v) ?? 0) + 1;
    freq.set(v, f);
    if (f > maxFreq) maxFreq = f;
  }
  const modes = maxFreq > 1
    ? Array.from(freq.entries()).filter(([, c]) => c === maxFreq).map(([v]) => v)
    : [];

  const sqDiffSum = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  const popVariance = sqDiffSum / n;
  const sampleVariance = n > 1 ? sqDiffSum / (n - 1) : null;
  const popStd = Math.sqrt(popVariance);
  const sampleStd = sampleVariance !== null ? Math.sqrt(sampleVariance) : null;

  const lowerHalf = sorted.slice(0, Math.floor(n / 2));
  const upperHalf = sorted.slice(n % 2 === 0 ? n / 2 : Math.floor(n / 2) + 1);
  const q1 = n >= 2 ? medianSorted(lowerHalf) : sorted[0];
  const q3 = n >= 2 ? medianSorted(upperHalf) : sorted[0];
  const iqr = q1 !== null && q3 !== null ? q3 - q1 : null;

  return {
    count: n,
    mean,
    median,
    modes,
    range,
    popVariance,
    sampleVariance,
    popStd,
    sampleStd,
    q1,
    q3,
    iqr,
    sorted,
  };
}

/* -------------------------------------------------------------------------- */
/*  MODULE B — PROBABILITY & BAYES THEOREM                                    */
/* -------------------------------------------------------------------------- */
export function simulateCoinTosses(trials: number, biasHeads = 0.5, seed = 42) {
  const n = Math.max(1, Math.min(2000, Math.round(trials)));
  const p = Math.max(0, Math.min(1, biasHeads));
  const rng = createSeededRng(seed);
  let heads = 0;
  for (let i = 0; i < n; i++) {
    if (rng() < p) heads++;
  }
  return {
    trials: n,
    heads,
    tails: n - heads,
    theoreticalHeads: p,
    empiricalHeads: heads / n,
  };
}

export function simulateDiceRolls(trials: number, seed = 77) {
  const n = Math.max(1, Math.min(2400, Math.round(trials)));
  const rng = createSeededRng(seed);
  const counts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    counts[Math.min(5, Math.floor(rng() * 6))]++;
  }
  return {
    trials: n,
    counts,
    theoreticalProb: 1 / 6,
    empiricalProbs: counts.map((c) => c / n),
  };
}

export function computeBayesPosterior(
  priorH: number,
  sensitivity: number, // P(E|H)
  falsePositiveRate: number, // P(E|~H)
): {
  evidenceProb: number;
  posterior: number | null;
} {
  const pH = Math.max(0, Math.min(1, priorH));
  const pEH = Math.max(0, Math.min(1, sensitivity));
  const pENotH = Math.max(0, Math.min(1, falsePositiveRate));
  const pE = pEH * pH + pENotH * (1 - pH);
  const posterior = pE > 1e-12 ? (pEH * pH) / pE : null;
  return { evidenceProb: pE, posterior };
}

/* -------------------------------------------------------------------------- */
/*  MODULE C — LINEAR ALGEBRA                                                 */
/* -------------------------------------------------------------------------- */
export interface Vector2D {
  x: number;
  y: number;
}

export function analyzeTwoVectors(a: Vector2D, b: Vector2D) {
  const sum = { x: a.x + b.x, y: a.y + b.y };
  const diff = { x: a.x - b.x, y: a.y - b.y };
  const dot = a.x * b.x + a.y * b.y;
  const magA = Math.hypot(a.x, a.y);
  const magB = Math.hypot(b.x, b.y);
  const cosineSimilarity =
    magA > 1e-10 && magB > 1e-10 ? Math.max(-1, Math.min(1, dot / (magA * magB))) : null;
  return { sum, diff, dot, magA, magB, cosineSimilarity };
}

export function multiplyMatrices(
  a: number[][],
  b: number[][],
): { valid: boolean; error?: string; result: number[][] } {
  if (a.length === 0 || b.length === 0 || a[0].length === 0 || b[0].length === 0) {
    return { valid: false, error: 'Matrices cannot be empty.', result: [] };
  }
  const colsA = a[0].length;
  const rowsB = b.length;
  if (colsA !== rowsB) {
    return {
      valid: false,
      error: `Invalid dimensions: (${a.length}×${colsA}) cannot multiply (${rowsB}×${b[0].length}). Inner dimensions must match.`,
      result: [],
    };
  }
  const out: number[][] = [];
  for (let r = 0; r < a.length; r++) {
    const row: number[] = [];
    for (let c = 0; c < b[0].length; c++) {
      let s = 0;
      for (let k = 0; k < colsA; k++) {
        s += a[r][k] * b[k][c];
      }
      row.push(Number(s.toFixed(4)));
    }
    out.push(row);
  }
  return { valid: true, result: out };
}

/* -------------------------------------------------------------------------- */
/*  MODULE D — CALCULUS                                                       */
/* -------------------------------------------------------------------------- */
export type CalcFunctionId = 'square' | 'cubic' | 'sine' | 'exp';

export function evaluateCalcFunction(
  fnId: CalcFunctionId,
  x: number,
): { y: number; derivative: number; formula: string } {
  switch (fnId) {
    case 'square':
      return { y: x * x, derivative: 2 * x, formula: 'f(x) = x²   |   f′(x) = 2x' };
    case 'cubic':
      return {
        y: 0.25 * x * x * x - x,
        derivative: 0.75 * x * x - 1,
        formula: 'f(x) = 0.25x³ - x   |   f′(x) = 0.75x² - 1',
      };
    case 'sine':
      return {
        y: Math.sin(x),
        derivative: Math.cos(x),
        formula: 'f(x) = sin(x)   |   f′(x) = cos(x)',
      };
    case 'exp': {
      const val = Math.exp(0.45 * x);
      return {
        y: val,
        derivative: 0.45 * val,
        formula: 'f(x) = e^(0.45x)   |   f′(x) = 0.45·e^(0.45x)',
      };
    }
  }
}

export function evaluateChainRule(x: number, weight: number, bias: number) {
  // Composition: z = g(x) = w*x + b, L = f(z) = (z - 2)^2
  const z = weight * x + bias;
  const loss = (z - 2) ** 2;
  const dL_dz = 2 * (z - 2);
  const dz_dw = x;
  const dL_dw = dL_dz * dz_dw;
  return { z, loss, dL_dz, dz_dw, dL_dw };
}

/* -------------------------------------------------------------------------- */
/*  MODULE E — CORRELATION                                                    */
/* -------------------------------------------------------------------------- */
export function computePearsonCorrelation(
  points: { x: number; y: number }[],
): { valid: boolean; r: number | null; reason?: string } {
  if (points.length < 2) {
    return { valid: false, r: null, reason: 'Need at least 2 points to measure correlation.' };
  }
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let dxSq = 0;
  let dySq = 0;
  for (const p of points) {
    const dx = p.x - mx;
    const dy = p.y - my;
    num += dx * dy;
    dxSq += dx * dx;
    dySq += dy * dy;
  }
  const den = Math.sqrt(dxSq * dySq);
  if (den <= 1e-10) {
    return { valid: false, r: null, reason: 'Constant X or Y variance makes Pearson r undefined.' };
  }
  return { valid: true, r: Math.max(-1, Math.min(1, num / den)) };
}

/* -------------------------------------------------------------------------- */
/*  MODULE F — ACTIVATION FUNCTIONS & SOFTMAX                                 */
/* -------------------------------------------------------------------------- */
export type ActivationId = 'sigmoid' | 'relu' | 'tanh' | 'leaky-relu';

export function evaluateActivation(
  id: ActivationId,
  x: number,
): { value: number; derivative: number; note: string } {
  switch (id) {
    case 'sigmoid': {
      const s = x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x));
      return { value: s, derivative: s * (1 - s), note: 'Smooth probability gate in (0, 1).' };
    }
    case 'relu':
      return {
        value: Math.max(0, x),
        derivative: x > 0 ? 1 : 0, // left-subgradient 0 convention at exact x=0
        note: x === 0 ? 'At x=0, formal derivative is non-differentiable; subgradient 0 convention shown.' : 'Linear above 0, clamped below.',
      };
    case 'tanh': {
      const t = Math.tanh(x);
      return { value: t, derivative: 1 - t * t, note: 'Zero-centred curve in (-1, 1).' };
    }
    case 'leaky-relu':
      return {
        value: x >= 0 ? x : 0.1 * x,
        derivative: x > 0 ? 1 : 0.1,
        note: 'Keeps small negative slope (0.1) so dead neurons recover.',
      };
  }
}

export function evaluateSoftmax(logits: number[]): number[] {
  if (logits.length === 0) return [];
  const clean = logits.map((v) => (Number.isFinite(v) ? v : 0));
  const maxL = Math.max(...clean);
  const exps = clean.map((v) => Math.exp(v - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}
