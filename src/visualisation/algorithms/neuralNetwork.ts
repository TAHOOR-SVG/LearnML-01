import { createSeededRng } from '../services/visualiserStorage';

export type MlpActivation = 'relu' | 'sigmoid' | 'tanh';
export type MlpDatasetId = 'xor' | 'linear' | 'circle' | 'clusters';

export interface MlpPoint {
  x1: number;
  x2: number;
  label: 0 | 1;
}

export interface MlpLayer {
  weights: number[][]; // [outDim][inDim]
  biases: number[]; // [outDim]
  activation: MlpActivation;
}

export interface MlpNetwork {
  layerDims: number[]; // e.g. [2, 4, 4, 1]
  hiddenActivation: MlpActivation;
  layers: MlpLayer[];
}

export interface ForwardLayerTrace {
  z: number[];
  a: number[];
  prevA: number[];
}

export interface ForwardPassResult {
  probability: number;
  loss: number;
  traces: ForwardLayerTrace[];
}

export const MLP_DATASETS: Record<MlpDatasetId, { name: string; points: MlpPoint[] }> = {
  xor: {
    name: 'XOR Quadrants (Non-Linear)',
    points: [
      { x1: -0.75, x2: -0.75, label: 0 },
      { x1: -0.55, x2: -0.65, label: 0 },
      { x1: 0.75, x2: 0.75, label: 0 },
      { x1: 0.6, x2: 0.55, label: 0 },
      { x1: -0.75, x2: 0.75, label: 1 },
      { x1: -0.6, x2: 0.55, label: 1 },
      { x1: 0.75, x2: -0.75, label: 1 },
      { x1: 0.6, x2: -0.55, label: 1 },
    ],
  },
  linear: {
    name: 'Linearly Separable',
    points: [
      { x1: -0.85, x2: -0.7, label: 0 },
      { x1: -0.6, x2: -0.3, label: 0 },
      { x1: -0.4, x2: -0.8, label: 0 },
      { x1: -0.25, x2: -0.2, label: 0 },
      { x1: 0.3, x2: 0.4, label: 1 },
      { x1: 0.6, x2: 0.25, label: 1 },
      { x1: 0.8, x2: 0.8, label: 1 },
      { x1: 0.45, x2: 0.85, label: 1 },
    ],
  },
  circle: {
    name: 'Concentric Ring',
    points: [
      { x1: 0.0, x2: 0.0, label: 1 },
      { x1: 0.22, x2: -0.18, label: 1 },
      { x1: -0.2, x2: 0.2, label: 1 },
      { x1: 0.12, x2: 0.26, label: 1 },
      { x1: -0.24, x2: -0.14, label: 1 },
      { x1: 0.88, x2: 0.0, label: 0 },
      { x1: -0.88, x2: 0.0, label: 0 },
      { x1: 0.0, x2: 0.88, label: 0 },
      { x1: 0.0, x2: -0.88, label: 0 },
      { x1: 0.64, x2: 0.64, label: 0 },
      { x1: -0.64, x2: 0.64, label: 0 },
      { x1: 0.64, x2: -0.64, label: 0 },
      { x1: -0.64, x2: -0.64, label: 0 },
    ],
  },
  clusters: {
    name: 'Diagonal Twin Blobs',
    points: [
      { x1: -0.7, x2: 0.65, label: 0 },
      { x1: -0.5, x2: 0.8, label: 0 },
      { x1: -0.85, x2: 0.45, label: 0 },
      { x1: -0.45, x2: 0.5, label: 0 },
      { x1: 0.65, x2: -0.7, label: 1 },
      { x1: 0.8, x2: -0.45, label: 1 },
      { x1: 0.45, x2: -0.8, label: 1 },
      { x1: 0.55, x2: -0.5, label: 1 },
    ],
  },
};

export function stableSigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

export function activate(z: number, fn: MlpActivation): number {
  if (fn === 'relu') return z > 0 ? z : 0;
  if (fn === 'tanh') return Math.tanh(z);
  return stableSigmoid(z);
}

export function activateDerivativeFromZ(z: number, a: number, fn: MlpActivation): number {
  if (fn === 'relu') return z > 0 ? 1 : 0;
  if (fn === 'tanh') return 1 - a * a;
  return a * (1 - a);
}

export function createMlpNetwork(
  hiddenLayerSizes: number[],
  hiddenActivation: MlpActivation,
  seed = 2026,
): MlpNetwork {
  const rng = createSeededRng(seed);
  const clampedHidden = hiddenLayerSizes.slice(0, 3).map((n) => Math.max(2, Math.min(6, Math.round(n))));
  const layerDims = [2, ...clampedHidden, 1];
  const layers: MlpLayer[] = [];

  for (let l = 0; l < layerDims.length - 1; l++) {
    const inDim = layerDims[l];
    const outDim = layerDims[l + 1];
    const isOutput = l === layerDims.length - 2;
    const act: MlpActivation = isOutput ? 'sigmoid' : hiddenActivation;
    // He/Xavier scale for clean symmetry breaking
    const scale =
      act === 'relu' ? Math.sqrt(2 / inDim) : Math.sqrt(2 / (inDim + outDim));

    const weights: number[][] = [];
    const biases: number[] = [];
    for (let o = 0; o < outDim; o++) {
      const row: number[] = [];
      for (let i = 0; i < inDim; i++) {
        // Box-Muller approximate Gaussian
        const u1 = Math.max(1e-6, rng());
        const u2 = rng();
        const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        row.push(g * scale);
      }
      weights.push(row);
      biases.push((rng() - 0.5) * 0.25);
    }
    layers.push({ weights, biases, activation: act });
  }

  return { layerDims, hiddenActivation, layers };
}

export function cloneMlpNetwork(net: MlpNetwork): MlpNetwork {
  return {
    layerDims: [...net.layerDims],
    hiddenActivation: net.hiddenActivation,
    layers: net.layers.map((l) => ({
      activation: l.activation,
      biases: [...l.biases],
      weights: l.weights.map((row) => [...row]),
    })),
  };
}

export function forwardMlp(net: MlpNetwork, x1: number, x2: number, targetY?: 0 | 1): ForwardPassResult {
  let currentA = [x1, x2];
  const traces: ForwardLayerTrace[] = [];

  for (const layer of net.layers) {
    const prevA = currentA;
    const z: number[] = [];
    const a: number[] = [];
    for (let o = 0; o < layer.weights.length; o++) {
      let sum = layer.biases[o];
      for (let i = 0; i < prevA.length; i++) {
        sum += layer.weights[o][i] * prevA[i];
      }
      z.push(sum);
      a.push(activate(sum, layer.activation));
    }
    traces.push({ z, a, prevA });
    currentA = a;
  }

  const probability = currentA[0] ?? 0.5;
  const eps = 1e-12;
  const p = Math.min(1 - eps, Math.max(eps, probability));
  const loss =
    targetY === undefined ? 0 : -(targetY * Math.log(p) + (1 - targetY) * Math.log(1 - p));

  return { probability, loss, traces };
}

export function computeMlpGradients(
  net: MlpNetwork,
  points: MlpPoint[],
): {
  loss: number;
  accuracy: number;
  dWeights: number[][][];
  dBiases: number[][];
} {
  const n = Math.max(1, points.length);
  const dWeights = net.layers.map((l) => l.weights.map((r) => r.map(() => 0)));
  const dBiases = net.layers.map((l) => l.biases.map(() => 0));
  let totalLoss = 0;
  let correct = 0;

  for (const pt of points) {
    const fwd = forwardMlp(net, pt.x1, pt.x2, pt.label);
    totalLoss += fwd.loss;
    if ((fwd.probability >= 0.5 ? 1 : 0) === pt.label) correct += 1;

    // For output sigmoid + BCE loss: dL/dz_out = (p_hat - y)
    let delta: number[] = [fwd.probability - pt.label];

    for (let l = net.layers.length - 1; l >= 0; l--) {
      const layer = net.layers[l];
      const trace = fwd.traces[l];

      for (let o = 0; o < layer.weights.length; o++) {
        dBiases[l][o] += delta[o] / n;
        for (let i = 0; i < trace.prevA.length; i++) {
          dWeights[l][o][i] += (delta[o] * trace.prevA[i]) / n;
        }
      }

      if (l > 0) {
        const prevLayer = net.layers[l - 1];
        const prevTrace = fwd.traces[l - 1];
        const nextDelta: number[] = new Array(prevLayer.weights.length).fill(0);

        for (let i = 0; i < prevLayer.weights.length; i++) {
          let err = 0;
          for (let o = 0; o < layer.weights.length; o++) {
            err += layer.weights[o][i] * delta[o];
          }
          nextDelta[i] =
            err *
            activateDerivativeFromZ(prevTrace.z[i], prevTrace.a[i], prevLayer.activation);
        }
        delta = nextDelta;
      }
    }
  }

  return {
    loss: totalLoss / n,
    accuracy: points.length > 0 ? correct / points.length : 0,
    dWeights,
    dBiases,
  };
}

export function stepMlpEpochs(
  net: MlpNetwork,
  points: MlpPoint[],
  epochs: number,
  learningRate: number,
): { network: MlpNetwork; loss: number; accuracy: number } {
  const next = cloneMlpNetwork(net);
  const safeLr = Math.max(0.01, Math.min(1.5, learningRate));
  let lastLoss = 0;
  let lastAcc = 0;

  for (let ep = 0; ep < epochs; ep++) {
    const grad = computeMlpGradients(next, points);
    lastLoss = grad.loss;
    lastAcc = grad.accuracy;
    for (let l = 0; l < next.layers.length; l++) {
      for (let o = 0; o < next.layers[l].weights.length; o++) {
        next.layers[l].biases[o] -= safeLr * grad.dBiases[l][o];
        for (let i = 0; i < next.layers[l].weights[o].length; i++) {
          next.layers[l].weights[o][i] -= safeLr * grad.dWeights[l][o][i];
        }
      }
    }
  }

  const finalEval = computeMlpMetrics(next, points);
  return {
    network: next,
    loss: Number.isFinite(finalEval.loss) ? finalEval.loss : lastLoss,
    accuracy: Number.isFinite(finalEval.accuracy) ? finalEval.accuracy : lastAcc,
  };
}

export function computeMlpMetrics(
  net: MlpNetwork,
  points: MlpPoint[],
): { loss: number; accuracy: number } {
  if (points.length === 0) return { loss: 0, accuracy: 0 };
  let totalLoss = 0;
  let correct = 0;
  for (const pt of points) {
    const fwd = forwardMlp(net, pt.x1, pt.x2, pt.label);
    totalLoss += fwd.loss;
    if ((fwd.probability >= 0.5 ? 1 : 0) === pt.label) correct += 1;
  }
  return {
    loss: totalLoss / points.length,
    accuracy: correct / points.length,
  };
}

export function computeMlpDecisionGrid(net: MlpNetwork, resolution = 22): number[][] {
  const grid: number[][] = [];
  for (let r = 0; r < resolution; r++) {
    const x2 = 1.15 - (r / (resolution - 1)) * 2.3;
    const row: number[] = [];
    for (let c = 0; c < resolution; c++) {
      const x1 = -1.15 + (c / (resolution - 1)) * 2.3;
      row.push(forwardMlp(net, x1, x2).probability);
    }
    grid.push(row);
  }
  return grid;
}

/**
 * Numerical gradient check helper used in unit verification to validate exact backprop math.
 */
export function numericalGradientMaxDiff(net: MlpNetwork, points: MlpPoint[], eps = 1e-5): number {
  const analytic = computeMlpGradients(net, points);
  let maxDiff = 0;

  for (let l = 0; l < net.layers.length; l++) {
    for (let o = 0; o < net.layers[l].weights.length; o++) {
      for (let i = 0; i < net.layers[l].weights[o].length; i++) {
        const plus = cloneMlpNetwork(net);
        const minus = cloneMlpNetwork(net);
        plus.layers[l].weights[o][i] += eps;
        minus.layers[l].weights[o][i] -= eps;
        const fd =
          (computeMlpMetrics(plus, points).loss - computeMlpMetrics(minus, points).loss) /
          (2 * eps);
        const diff = Math.abs(fd - analytic.dWeights[l][o][i]);
        if (diff > maxDiff) maxDiff = diff;
      }
      const plusB = cloneMlpNetwork(net);
      const minusB = cloneMlpNetwork(net);
      plusB.layers[l].biases[o] += eps;
      minusB.layers[l].biases[o] -= eps;
      const fdB =
        (computeMlpMetrics(plusB, points).loss - computeMlpMetrics(minusB, points).loss) /
        (2 * eps);
      const diffB = Math.abs(fdB - analytic.dBiases[l][o]);
      if (diffB > maxDiff) maxDiff = diffB;
    }
  }
  return maxDiff;
}
