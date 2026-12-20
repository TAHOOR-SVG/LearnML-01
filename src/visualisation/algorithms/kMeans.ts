import { createSeededRng } from '../services/visualiserStorage';
import type { SimulationStep } from '../types/visualiser';

export interface ClusterPoint {
  id: string;
  x: number;
  y: number;
}

export interface KMeansPreset {
  id: string;
  label: string;
  points: ClusterPoint[];
  note: string;
}

export interface CentroidPoint {
  id: number;
  x: number;
  y: number;
  trail: { x: number; y: number }[];
}

export interface KMeansStepState {
  phase: 'init' | 'assign' | 'update' | 'converged';
  centroids: CentroidPoint[];
  assignments: number[];
  wcss: number;
  clusterSizes: number[];
  converged: boolean;
}

export const KMEANS_PRESETS: KMeansPreset[] = [
  {
    id: 'three-blobs',
    label: '3 Distinct Clusters (Seeded)',
    note: 'Clean spherical groups where K=3 separates effortlessly.',
    points: (() => {
      const rng = createSeededRng(101);
      const centers = [
        [24, 72],
        [75, 70],
        [50, 26],
      ];
      const pts: ClusterPoint[] = [];
      centers.forEach(([cx, cy], ci) => {
        for (let i = 0; i < 8; i++) {
          pts.push({
            id: `b_${ci}_${i}`,
            x: Number((cx + (rng() - 0.5) * 18).toFixed(1)),
            y: Number((cy + (rng() - 0.5) * 18).toFixed(1)),
          });
        }
      });
      return pts;
    })(),
  },
  {
    id: 'two-rings',
    label: 'Concentric Rings (Non-Spherical Limit)',
    note: 'Demonstrates K-Means limitation: straight Voronoi boundaries split rings incorrectly.',
    points: (() => {
      const pts: ClusterPoint[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        pts.push({ id: `ri_${i}`, x: Number((50 + Math.cos(a) * 12).toFixed(1)), y: Number((50 + Math.sin(a) * 12).toFixed(1)) });
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        pts.push({ id: `ro_${i}`, x: Number((50 + Math.cos(a) * 34).toFixed(1)), y: Number((50 + Math.sin(a) * 34).toFixed(1)) });
      }
      return pts;
    })(),
  },
  {
    id: 'with-outlier',
    label: 'Skewed Cluster + Far Outlier',
    note: 'Observe how one distant outlier pulls a cluster mean away from the dense group.',
    points: [
      { id: 'o1', x: 22, y: 30 }, { id: 'o2', x: 28, y: 34 }, { id: 'o3', x: 25, y: 24 },
      { id: 'o4', x: 32, y: 28 }, { id: 'o5', x: 20, y: 26 },
      { id: 'o6', x: 64, y: 66 }, { id: 'o7', x: 70, y: 62 }, { id: 'o8', x: 68, y: 72 },
      { id: 'o9', x: 74, y: 68 }, { id: 'o10', x: 60, y: 68 },
      { id: 'outlier', x: 94, y: 14 },
    ],
  },
];

function sqDist(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) ** 2 + (ay - by) ** 2;
}

export function initialiseCentroids(
  points: ClusterPoint[],
  k: number,
  method: 'random' | 'kmeans++',
  seed: number,
): CentroidPoint[] {
  const safeK = Math.max(1, Math.min(points.length, Math.round(k)));
  const rng = createSeededRng(seed);
  const chosen: ClusterPoint[] = [];

  if (method === 'random') {
    const pool = [...points];
    for (let i = 0; i < safeK && pool.length > 0; i++) {
      const idx = Math.floor(rng() * pool.length);
      chosen.push(pool.splice(idx, 1)[0]);
    }
  } else {
    // Genuine K-Means++ D²-weighted seeding
    const first = points[Math.floor(rng() * points.length)];
    chosen.push(first);
    while (chosen.length < safeK) {
      const dSq = points.map((p) => {
        let best = Infinity;
        for (const c of chosen) {
          const d = sqDist(p.x, p.y, c.x, c.y);
          if (d < best) best = d;
        }
        return best;
      });
      const total = dSq.reduce((a, b) => a + b, 0);
      if (total <= 1e-12) {
        chosen.push(points[chosen.length % points.length]);
      } else {
        let r = rng() * total;
        let picked = points[points.length - 1];
        for (let i = 0; i < points.length; i++) {
          r -= dSq[i];
          if (r <= 0) {
            picked = points[i];
            break;
          }
        }
        chosen.push(picked);
      }
    }
  }

  return chosen.map((c, id) => ({
    id,
    x: c.x,
    y: c.y,
    trail: [{ x: c.x, y: c.y }],
  }));
}

export function buildKMeansSteps(
  points: ClusterPoint[],
  kInput: number,
  method: 'random' | 'kmeans++',
  seed: number,
  maxIterations = 12,
): SimulationStep<KMeansStepState>[] {
  if (points.length === 0) {
    return [
      {
        stepIndex: 0,
        iteration: 0,
        title: 'No Points',
        explanation: 'Add unlabelled points on the canvas to run K-Means clustering.',
        parameters: { k: kInput, method, seed },
        calculatedValues: {},
        terminated: true,
        terminationReason: 'completed',
        state: {
          phase: 'converged',
          centroids: [],
          assignments: [],
          wcss: 0,
          clusterSizes: [],
          converged: true,
        },
      },
    ];
  }

  const k = Math.max(1, Math.min(Math.min(6, points.length), Math.round(Number.isFinite(kInput) ? kInput : 3)));
  let centroids = initialiseCentroids(points, k, method, seed);
  let assignments = new Array<number>(points.length).fill(0);

  const computeAssignments = (cents: CentroidPoint[]) => {
    let wcss = 0;
    const nextAssign = points.map((p) => {
      let bestId = 0;
      let bestD = Infinity;
      cents.forEach((c, idx) => {
        const d = sqDist(p.x, p.y, c.x, c.y);
        if (d < bestD) {
          bestD = d;
          bestId = idx;
        }
      });
      wcss += bestD;
      return bestId;
    });
    const sizes = new Array<number>(k).fill(0);
    nextAssign.forEach((a) => { sizes[a]++; });
    return { nextAssign, wcss, sizes };
  };

  const steps: SimulationStep<KMeansStepState>[] = [];

  const initEval = computeAssignments(centroids);
  assignments = initEval.nextAssign;

  steps.push({
    stepIndex: 0,
    iteration: 0,
    title: `Initialise ${k} Centroids (${method === 'kmeans++' ? 'K-Means++' : 'Random'})`,
    explanation: `Placed ${k} starting cluster centres using ${method === 'kmeans++' ? 'D² distance-spread K-Means++' : 'seeded random points'}. Initial WCSS = ${initEval.wcss.toFixed(1)}.`,
    hinglishExplanation: `${method === 'kmeans++' ? 'K-Means++' : 'Random'} tareeke se ${k} starting centroids set kiye gaye. Initial WCSS = ${initEval.wcss.toFixed(1)}.`,
    parameters: { k, method, seed },
    calculatedValues: { wcss: Number(initEval.wcss.toFixed(1)) },
    terminated: false,
    state: {
      phase: 'init',
      centroids: centroids.map((c) => ({ ...c, trail: [...c.trail] })),
      assignments: [...assignments],
      wcss: initEval.wcss,
      clusterSizes: initEval.sizes,
      converged: false,
    },
  });

  for (let iter = 1; iter <= maxIterations; iter++) {
    const evalAssign = computeAssignments(centroids);
    assignments = evalAssign.nextAssign;

    steps.push({
      stepIndex: steps.length,
      iteration: iter,
      title: `Iteration ${iter}a · Assign Points to Nearest Centroid`,
      explanation: `Every point joined its closest centroid. Cluster sizes: [${evalAssign.sizes.join(', ')}]. WCSS = ${evalAssign.wcss.toFixed(1)}.`,
      hinglishExplanation: `Har point apne sabse nazdeeki centroid se jud gaya. Cluster sizes: [${evalAssign.sizes.join(', ')}].`,
      parameters: { k, method, seed },
      calculatedValues: { wcss: Number(evalAssign.wcss.toFixed(1)) },
      terminated: false,
      state: {
        phase: 'assign',
        centroids: centroids.map((c) => ({ ...c, trail: [...c.trail] })),
        assignments: [...assignments],
        wcss: evalAssign.wcss,
        clusterSizes: evalAssign.sizes,
        converged: false,
      },
    });

    // Compute updated centroids cleanly with empty cluster fallback
    let maxShift = 0;
    const nextCentroids: CentroidPoint[] = centroids.map((c, ci) => {
      const members = points.filter((_, idx) => assignments[idx] === ci);
      let nx = c.x;
      let ny = c.y;
      if (members.length > 0) {
        nx = members.reduce((s, p) => s + p.x, 0) / members.length;
        ny = members.reduce((s, p) => s + p.y, 0) / members.length;
      } else {
        // Recover empty cluster by relocating to the point with highest distance from its assigned centroid
        let worstIdx = 0;
        let worstDist = -1;
        points.forEach((p, idx) => {
          const ac = centroids[assignments[idx]];
          const d = sqDist(p.x, p.y, ac.x, ac.y);
          if (d > worstDist) {
            worstDist = d;
            worstIdx = idx;
          }
        });
        nx = points[worstIdx].x;
        ny = points[worstIdx].y;
      }
      maxShift = Math.max(maxShift, Math.hypot(nx - c.x, ny - c.y));
      return {
        id: c.id,
        x: nx,
        y: ny,
        trail: [...c.trail, { x: nx, y: ny }],
      };
    });

    const evalUpdated = computeAssignments(nextCentroids);
    centroids = nextCentroids;
    const converged = maxShift < 0.15;

    steps.push({
      stepIndex: steps.length,
      iteration: iter,
      title: converged
        ? `Converged at Iteration ${iter}`
        : `Iteration ${iter}b · Move Centroids to Means`,
      explanation: converged
        ? `Centroids moved < 0.15 units—cluster assignments stabilised cleanly at WCSS = ${evalUpdated.wcss.toFixed(1)}.`
        : `Shifted centroids to the mean of their assigned points (max shift ${maxShift.toFixed(2)} units). Updated WCSS = ${evalUpdated.wcss.toFixed(1)}.`,
      hinglishExplanation: converged
        ? `Centroids ab stationary hain! Final WCSS = ${evalUpdated.wcss.toFixed(1)} par clustering converge ho gayi.`
        : `Har centroid apne group ke mean par move hua (max shift ${maxShift.toFixed(2)}). WCSS = ${evalUpdated.wcss.toFixed(1)}.`,
      parameters: { k, method, seed },
      calculatedValues: { wcss: Number(evalUpdated.wcss.toFixed(1)) },
      terminated: converged || iter === maxIterations,
      terminationReason: converged ? 'converged' : iter === maxIterations ? 'max-iterations' : undefined,
      state: {
        phase: converged ? 'converged' : 'update',
        centroids: centroids.map((c) => ({ ...c, trail: [...c.trail] })),
        assignments: [...evalUpdated.nextAssign],
        wcss: evalUpdated.wcss,
        clusterSizes: evalUpdated.sizes,
        converged,
      },
    });

    if (converged) break;
  }

  return steps;
}

export function computeElbowCurve(
  points: ClusterPoint[],
  seed: number,
  maxK = 6,
): { k: number; wcss: number }[] {
  if (points.length === 0) return [];
  const capK = Math.min(maxK, points.length);
  const out: { k: number; wcss: number }[] = [];
  for (let k = 1; k <= capK; k++) {
    const steps = buildKMeansSteps(points, k, 'kmeans++', seed, 12);
    const last = steps[steps.length - 1];
    out.push({ k, wcss: Number(last.state.wcss.toFixed(1)) });
  }
  return out;
}
