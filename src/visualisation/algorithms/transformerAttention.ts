import type { SimulationStep } from '../types/visualiser';

export type AttentionPresetId = 'winograd-big' | 'winograd-small' | 'cat-mat';

export interface AttentionTokenVec {
  token: string;
  q: [number, number, number, number];
  k: [number, number, number, number];
  v: [number, number, number, number];
}

export interface AttentionPreset {
  id: AttentionPresetId;
  name: string;
  sentence: string;
  defaultFocusIndex: number;
  tokens: AttentionTokenVec[];
}

export interface AttentionResult {
  tokens: AttentionTokenVec[];
  dk: number;
  rawDotProducts: number[][];
  scaledScores: number[][];
  weights: number[][]; // rows sum strictly to 1.0
  outputs: number[][];
}

export const ATTENTION_PRESETS: Record<AttentionPresetId, AttentionPreset> = {
  'winograd-big': {
    id: 'winograd-big',
    name: 'Pronoun Context: "...because it was big"',
    sentence: 'Trophy missed box because it was big',
    defaultFocusIndex: 4, // "it"
    tokens: [
      { token: 'Trophy', q: [1.2, 0.4, 0.8, 0.2], k: [1.9, 1.5, 0.2, 0.1], v: [1.0, 0.0, 0.8, 0.2] },
      { token: 'missed', q: [0.4, 0.2, 1.1, 0.3], k: [0.3, 0.1, 1.2, 0.2], v: [0.2, 0.9, 0.3, 0.1] },
      { token: 'box', q: [0.9, -0.5, 0.6, 0.4], k: [1.4, -1.6, 0.3, 0.2], v: [0.3, 0.2, 0.1, 0.9] },
      { token: 'because', q: [0.2, 0.0, 0.5, 0.9], k: [0.1, 0.0, 0.6, 1.1], v: [0.1, 0.4, 0.4, 0.4] },
      { token: 'it', q: [1.8, 1.6, 0.2, 0.1], k: [0.8, 0.3, 0.4, 0.2], v: [0.5, 0.5, 0.5, 0.5] },
      { token: 'was', q: [0.3, 0.1, 0.4, 0.6], k: [0.2, 0.1, 0.5, 0.8], v: [0.2, 0.3, 0.5, 0.5] },
      { token: 'big', q: [1.1, 1.4, 0.3, 0.0], k: [1.0, 1.3, 0.4, 0.1], v: [0.9, 0.1, 0.7, 0.1] },
    ],
  },
  'winograd-small': {
    id: 'winograd-small',
    name: 'Pronoun Context: "...because it was small"',
    sentence: 'Trophy missed box because it was small',
    defaultFocusIndex: 4, // "it"
    tokens: [
      { token: 'Trophy', q: [1.2, 0.4, 0.8, 0.2], k: [1.9, 1.5, 0.2, 0.1], v: [1.0, 0.0, 0.8, 0.2] },
      { token: 'missed', q: [0.4, 0.2, 1.1, 0.3], k: [0.3, 0.1, 1.2, 0.2], v: [0.2, 0.9, 0.3, 0.1] },
      { token: 'box', q: [0.9, -0.5, 0.6, 0.4], k: [1.4, -1.6, 0.3, 0.2], v: [0.3, 0.2, 0.1, 0.9] },
      { token: 'because', q: [0.2, 0.0, 0.5, 0.9], k: [0.1, 0.0, 0.6, 1.1], v: [0.1, 0.4, 0.4, 0.4] },
      { token: 'it', q: [1.7, -1.7, 0.3, 0.1], k: [0.8, -0.3, 0.4, 0.2], v: [0.5, 0.5, 0.5, 0.5] },
      { token: 'was', q: [0.3, 0.1, 0.4, 0.6], k: [0.2, 0.1, 0.5, 0.8], v: [0.2, 0.3, 0.5, 0.5] },
      { token: 'small', q: [1.0, -1.4, 0.3, 0.1], k: [0.9, -1.3, 0.4, 0.1], v: [0.2, 0.2, 0.1, 0.9] },
    ],
  },
  'cat-mat': {
    id: 'cat-mat',
    name: 'Modifier Linking: "The black cat sat on mat"',
    sentence: 'The black cat sat on mat',
    defaultFocusIndex: 2, // "cat"
    tokens: [
      { token: 'The', q: [0.3, 0.1, 0.1, 0.8], k: [0.2, 0.1, 0.1, 0.9], v: [0.1, 0.1, 0.1, 0.9] },
      { token: 'black', q: [1.3, 1.2, 0.2, 0.1], k: [1.6, 1.5, 0.2, 0.0], v: [0.8, 0.7, 0.1, 0.1] },
      { token: 'cat', q: [1.6, 1.4, 0.4, 0.1], k: [1.4, 1.3, 0.5, 0.1], v: [0.9, 0.6, 0.4, 0.1] },
      { token: 'sat', q: [0.5, 0.3, 1.4, 0.2], k: [0.4, 0.2, 1.5, 0.2], v: [0.3, 0.2, 0.9, 0.2] },
      { token: 'on', q: [0.2, 0.1, 0.8, 1.1], k: [0.1, 0.1, 0.7, 1.2], v: [0.2, 0.1, 0.5, 0.8] },
      { token: 'mat', q: [0.4, 0.2, 1.0, 0.6], k: [0.3, 0.1, 1.1, 0.7], v: [0.2, 0.2, 0.6, 0.7] },
    ],
  },
};

function dotProduct(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function stableSoftmaxRow(scores: number[]): number[] {
  if (scores.length === 0) return [];
  const maxVal = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - maxVal));
  const sum = exps.reduce((acc, e) => acc + e, 0);
  return sum > 0 ? exps.map((e) => e / sum) : scores.map(() => 1 / scores.length);
}

export function computeScaledDotProductAttention(tokens: AttentionTokenVec[]): AttentionResult {
  const n = tokens.length;
  const dk = tokens[0]?.q.length ?? 4;
  const scale = Math.sqrt(dk);

  const rawDotProducts: number[][] = [];
  const scaledScores: number[][] = [];
  const weights: number[][] = [];
  const outputs: number[][] = [];

  for (let i = 0; i < n; i++) {
    const rawRow: number[] = [];
    const scaledRow: number[] = [];
    for (let j = 0; j < n; j++) {
      const dot = dotProduct(tokens[i].q, tokens[j].k);
      rawRow.push(dot);
      scaledRow.push(dot / scale);
    }
    const wRow = stableSoftmaxRow(scaledRow);
    rawDotProducts.push(rawRow);
    scaledScores.push(scaledRow);
    weights.push(wRow);

    const outVec = new Array(dk).fill(0);
    for (let j = 0; j < n; j++) {
      for (let d = 0; d < dk; d++) {
        outVec[d] += wRow[j] * tokens[j].v[d];
      }
    }
    outputs.push(outVec);
  }

  return {
    tokens,
    dk,
    rawDotProducts,
    scaledScores,
    weights,
    outputs,
  };
}

export function buildAttentionSteps(
  result: AttentionResult,
  focusIndex: number,
): SimulationStep<{ stage: 'dot' | 'scale' | 'softmax' | 'aggregate' }>[] {
  const tok = result.tokens[focusIndex]?.token ?? 'token';
  const rowW = result.weights[focusIndex] ?? [];
  let topJ = 0;
  rowW.forEach((w, j) => {
    if (w > (rowW[topJ] ?? 0)) topJ = j;
  });
  const topTarget = result.tokens[topJ]?.token ?? tok;
  const topPct = ((rowW[topJ] ?? 0) * 100).toFixed(1);

  return [
    {
      stepIndex: 0,
      iteration: 1,
      title: `Step 1 · Raw Query · Key Dot Products for "${tok}"`,
      explanation: `Multiplied "${tok}"'s Query vector against every token's Key vector to measure alignment.`,
      hinglishExplanation: `"${tok}" ke Query vector ko har token ke Key vector se dot-product karke raw score nikaala.`,
      parameters: { token: tok, dk: result.dk },
      calculatedValues: { focusIndex },
      terminated: false,
      state: { stage: 'dot' },
    },
    {
      stepIndex: 1,
      iteration: 2,
      title: `Step 2 · Scale by 1 / √${result.dk} = ${(1 / Math.sqrt(result.dk)).toFixed(2)}`,
      explanation: `Divided raw scores by √${result.dk} = ${Math.sqrt(result.dk).toFixed(
        1,
      )} so large vector sums do not saturate softmax.`,
      hinglishExplanation: `Scores ko √${result.dk} se divide kiya taaki softmax smooth rahe.`,
      parameters: { token: tok, dk: result.dk },
      calculatedValues: { scale: Number(Math.sqrt(result.dk).toFixed(3)) },
      terminated: false,
      state: { stage: 'scale' },
    },
    {
      stepIndex: 2,
      iteration: 3,
      title: 'Step 3 · Softmax Normalisation (Row Sum = 1.00)',
      explanation: `Turned scaled scores into attention weights. "${tok}" attends strongest to "${topTarget}" (${topPct}%).`,
      hinglishExplanation: `Softmax se percentages bane—"${tok}" sabse zyada "${topTarget}" (${topPct}%) par focus karta hai.`,
      parameters: { token: tok, topTarget },
      calculatedValues: { topWeightPct: Number(topPct) },
      terminated: false,
      state: { stage: 'softmax' },
    },
    {
      stepIndex: 3,
      iteration: 4,
      title: 'Step 4 · Weighted Blend of Value Vectors',
      explanation: `Multiplied each attention weight by Value vector V_j to form "${tok}"'s new context-aware output vector.`,
      hinglishExplanation: `Attention weights × Value vectors ko jod kar "${tok}" ka naya context vector bana.`,
      parameters: { token: tok, dk: result.dk },
      calculatedValues: { rowSum: 1 },
      state: { stage: 'aggregate' },
      terminated: true,
      terminationReason: 'completed',
    },
  ];
}
