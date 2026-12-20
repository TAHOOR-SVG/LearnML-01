import { voteDetailed, type Dot } from '../../models/live';
import { createSeededRng } from '../services/visualiserStorage';
import type { SimulationStep } from '../types/visualiser';

export type DistanceMetric = 'euclidean' | 'manhattan';
export type VotingMode = 'uniform' | 'distance-weighted';

export interface KnnPresetSpec {
  id: string;
  label: string;
  points: Dot[];
  defaultQuery: { x: number; y: number };
}

export interface KnnNeighbourEntry {
  index: number;
  x: number;
  y: number;
  label: 'red' | 'blue';
  distance: number;
  voteWeight: number;
  isSelectedK: boolean;
}

export interface KnnPredictionResult {
  kUsed: number;
  metric: DistanceMetric;
  voting: VotingMode;
  predicted: 'Red' | 'Blue' | 'None';
  redScore: number;
  blueScore: number;
  neighbours: KnnNeighbourEntry[];
  tieBrokenByNearest: boolean;
}

export interface KnnTraceState {
  stage: 'query' | 'distances' | 'sorted' | 'highlight-k' | 'tally' | 'predict';
  result: KnnPredictionResult;
}

export const KNN_PRESETS: KnnPresetSpec[] = [
  {
    id: 'separated',
    label: 'Well-Separated Classes',
    defaultQuery: { x: 48, y: 50 },
    points: [
      { x: 18, y: 74, label: 'red' },
      { x: 24, y: 66, label: 'red' },
      { x: 30, y: 78, label: 'red' },
      { x: 34, y: 60, label: 'red' },
      { x: 22, y: 52, label: 'red' },
      { x: 70, y: 26, label: 'blue' },
      { x: 78, y: 34, label: 'blue' },
      { x: 82, y: 22, label: 'blue' },
      { x: 66, y: 38, label: 'blue' },
      { x: 74, y: 18, label: 'blue' },
    ],
  },
  {
    id: 'overlapping',
    label: 'Overlapping Classes',
    defaultQuery: { x: 50, y: 52 },
    points: [
      { x: 28, y: 64, label: 'red' },
      { x: 42, y: 58, label: 'red' },
      { x: 54, y: 48, label: 'red' },
      { x: 36, y: 44, label: 'red' },
      { x: 48, y: 68, label: 'red' },
      { x: 52, y: 56, label: 'blue' },
      { x: 46, y: 42, label: 'blue' },
      { x: 62, y: 52, label: 'blue' },
      { x: 68, y: 38, label: 'blue' },
      { x: 58, y: 30, label: 'blue' },
    ],
  },
  {
    id: 'outlier',
    label: 'Single Outlier Trap',
    defaultQuery: { x: 72, y: 70 },
    points: [
      { x: 20, y: 24, label: 'red' },
      { x: 26, y: 34, label: 'red' },
      { x: 34, y: 28, label: 'red' },
      { x: 28, y: 18, label: 'red' },
      { x: 70, y: 72, label: 'red' }, // lone red outlier inside blue corner
      { x: 66, y: 66, label: 'blue' },
      { x: 78, y: 76, label: 'blue' },
      { x: 82, y: 64, label: 'blue' },
      { x: 74, y: 58, label: 'blue' },
      { x: 62, y: 78, label: 'blue' },
    ],
  },
  {
    id: 'imbalanced',
    label: 'Imbalanced Classes (8 Blue vs 3 Red)',
    defaultQuery: { x: 50, y: 50 },
    points: [
      { x: 38, y: 54, label: 'red' },
      { x: 44, y: 46, label: 'red' },
      { x: 41, y: 60, label: 'red' },
      { x: 58, y: 50, label: 'blue' },
      { x: 62, y: 58, label: 'blue' },
      { x: 64, y: 42, label: 'blue' },
      { x: 70, y: 54, label: 'blue' },
      { x: 74, y: 46, label: 'blue' },
      { x: 68, y: 66, label: 'blue' },
      { x: 76, y: 60, label: 'blue' },
      { x: 60, y: 34, label: 'blue' },
    ],
  },
  {
    id: 'circular',
    label: 'Circular Ring Pattern',
    defaultQuery: { x: 50, y: 50 },
    points: (() => {
      const rng = createSeededRng(42);
      const pts: Dot[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 10 + rng() * 4;
        pts.push({ x: Number((50 + Math.cos(a) * r).toFixed(1)), y: Number((50 + Math.sin(a) * r).toFixed(1)), label: 'red' });
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = 30 + rng() * 5;
        pts.push({ x: Number((50 + Math.cos(a) * r).toFixed(1)), y: Number((50 + Math.sin(a) * r).toFixed(1)), label: 'blue' });
      }
      return pts;
    })(),
  },
];

export function evaluateKnn(
  points: Dot[],
  qx: number,
  qy: number,
  k: number,
  metric: DistanceMetric = 'euclidean',
  voting: VotingMode = 'uniform',
): KnnPredictionResult {
  if (points.length === 0) {
    return {
      kUsed: 0,
      metric,
      voting,
      predicted: 'None',
      redScore: 0,
      blueScore: 0,
      neighbours: [],
      tieBrokenByNearest: false,
    };
  }

  const safeK = Math.max(1, Math.min(points.length, Math.round(Number.isFinite(k) ? k : 3)));

  // Reuse live.ts voteDetailed when Euclidean + Uniform applies directly, or enrich consistently
  const baseEuclidean = metric === 'euclidean' && voting === 'uniform'
    ? voteDetailed(points, qx, qy, safeK)
    : null;

  const ranked = points
    .map((p, index) => {
      const dx = Math.abs(p.x - qx);
      const dy = Math.abs(p.y - qy);
      const dist = metric === 'euclidean' ? Math.hypot(dx, dy) : dx + dy;
      return { index, x: p.x, y: p.y, label: p.label, distance: dist };
    })
    .sort((a, b) => {
      if (Math.abs(a.distance - b.distance) > 1e-9) return a.distance - b.distance;
      return a.index - b.index; // deterministic tie ordering
    });

  let redScore = 0;
  let blueScore = 0;

  const neighbours: KnnNeighbourEntry[] = ranked.map((entry, rankIdx) => {
    const isSelectedK = rankIdx < safeK;
    const voteWeight = !isSelectedK
      ? 0
      : voting === 'uniform'
        ? 1
        : 1 / (entry.distance + 0.5);
    if (isSelectedK) {
      if (entry.label === 'red') redScore += voteWeight;
      else blueScore += voteWeight;
    }
    return { ...entry, voteWeight, isSelectedK };
  });

  let predicted: 'Red' | 'Blue' = 'Red';
  let tieBrokenByNearest = false;
  if (baseEuclidean && Math.abs(redScore - blueScore) > 1e-9) {
    predicted = baseEuclidean.label;
  } else if (Math.abs(redScore - blueScore) <= 1e-9) {
    tieBrokenByNearest = true;
    predicted = ranked[0].label === 'red' ? 'Red' : 'Blue';
  } else {
    predicted = redScore > blueScore ? 'Red' : 'Blue';
  }

  return {
    kUsed: safeK,
    metric,
    voting,
    predicted,
    redScore,
    blueScore,
    neighbours,
    tieBrokenByNearest,
  };
}

export function buildKnnTraceSteps(
  points: Dot[],
  qx: number,
  qy: number,
  k: number,
  metric: DistanceMetric,
  voting: VotingMode,
): SimulationStep<KnnTraceState>[] {
  const result = evaluateKnn(points, qx, qy, k, metric, voting);
  if (points.length === 0) {
    return [
      {
        stepIndex: 0,
        iteration: 0,
        title: 'Empty Training Set',
        explanation: 'Add red or blue training points before classifying the test point.',
        parameters: { k, metric, voting },
        calculatedValues: {},
        terminated: true,
        terminationReason: 'completed',
        state: { stage: 'query', result },
      },
    ];
  }

  const stages: {
    stage: KnnTraceState['stage'];
    title: string;
    explanation: string;
    hinglish: string;
  }[] = [
    {
      stage: 'query',
      title: '1. Place Unknown Test Point',
      explanation: `Query placed at (${qx.toFixed(1)}, ${qy.toFixed(1)}). Wait—no model training happened beforehand because KNN stores examples lazily!`,
      hinglish: `Test point (${qx.toFixed(1)}, ${qy.toFixed(1)}) par rakha gaya. KNN training par koi formula nahi banata, seedhe query time par neighbours dekhta hai.`,
    },
    {
      stage: 'distances',
      title: '2. Measure Distance to Every Example',
      explanation: `Calculated ${metric === 'euclidean' ? 'straight-line Euclidean' : 'grid Manhattan'} distances from query to all ${points.length} training dots.`,
      hinglish: `Query point se sabhi ${points.length} examples tak ${metric === 'euclidean' ? 'Euclidean' : 'Manhattan'} distance calculate ki gayi.`,
    },
    {
      stage: 'sorted',
      title: '3. Sort Neighbours Closest-First',
      explanation: `Nearest example is at distance ${result.neighbours[0].distance.toFixed(2)} (${result.neighbours[0].label}).`,
      hinglish: `Sabse paas wala example sirf ${result.neighbours[0].distance.toFixed(2)} doori par hai (${result.neighbours[0].label}).`,
    },
    {
      stage: 'highlight-k',
      title: `4. Pick Top K = ${result.kUsed} Neighbours`,
      explanation: `Drawn boundary circle reaching the ${result.kUsed}-th closest neighbour (radius ${result.neighbours[result.kUsed - 1].distance.toFixed(2)}).`,
      hinglish: `Sabse kareeb ${result.kUsed} neighbours ke aas-paas circle kheench kar unhein select kiya gaya.`,
    },
    {
      stage: 'tally',
      title: `5. Count ${voting === 'uniform' ? 'Uniform' : 'Distance-Weighted'} Votes`,
      explanation: `Red vote total = ${result.redScore.toFixed(2)} vs Blue vote total = ${result.blueScore.toFixed(2)}${result.tieBrokenByNearest ? ' (exact tie broken by closest neighbour)' : ''}.`,
      hinglish: `Red votes = ${result.redScore.toFixed(2)} aur Blue votes = ${result.blueScore.toFixed(2)} mile.`,
    },
    {
      stage: 'predict',
      title: `6. Final Prediction: ${result.predicted}`,
      explanation: `Majority class among the ${result.kUsed} neighbours is ${result.predicted}. Try changing K or switching to Manhattan distance!`,
      hinglish: `K = ${result.kUsed} neighbours ki majority ke mutabik final prediction ${result.predicted} hai!`,
    },
  ];

  return stages.map((st, idx) => ({
    stepIndex: idx,
    iteration: idx + 1,
    title: st.title,
    explanation: st.explanation,
    hinglishExplanation: st.hinglish,
    parameters: { k: result.kUsed, metric, voting },
    calculatedValues: {
      redVotes: Number(result.redScore.toFixed(2)),
      blueVotes: Number(result.blueScore.toFixed(2)),
      predicted: result.predicted,
    },
    terminated: idx === stages.length - 1,
    terminationReason: idx === stages.length - 1 ? 'completed' : undefined,
    state: { stage: st.stage, result },
  }));
}
