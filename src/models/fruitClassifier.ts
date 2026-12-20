import type {
  FruitCategory,
  FruitSample,
  FruitTrainingEpoch,
  TrainedFruitModel,
} from '../types';

export const DEFAULT_FRUIT_SAMPLES: FruitSample[] = [
  { id: 'f1', weightGrams: 118, sweetness: 8.2, label: 'Apple' },
  { id: 'f2', weightGrams: 132, sweetness: 7.8, label: 'Apple' },
  { id: 'f3', weightGrams: 145, sweetness: 8.5, label: 'Apple' },
  { id: 'f4', weightGrams: 126, sweetness: 7.1, label: 'Apple' },
  { id: 'f5', weightGrams: 152, sweetness: 8.0, label: 'Apple' },
  { id: 'f6', weightGrams: 138, sweetness: 7.4, label: 'Apple' },
  { id: 'f7', weightGrams: 162, sweetness: 7.9, label: 'Apple' },
  { id: 'f8', weightGrams: 124, sweetness: 8.8, label: 'Apple' },
  { id: 'f9', weightGrams: 185, sweetness: 4.5, label: 'Orange' },
  { id: 'f10', weightGrams: 205, sweetness: 5.2, label: 'Orange' },
  { id: 'f11', weightGrams: 215, sweetness: 4.1, label: 'Orange' },
  { id: 'f12', weightGrams: 194, sweetness: 5.8, label: 'Orange' },
  { id: 'f13', weightGrams: 228, sweetness: 4.9, label: 'Orange' },
  { id: 'f14', weightGrams: 178, sweetness: 5.1, label: 'Orange' },
  { id: 'f15', weightGrams: 240, sweetness: 3.9, label: 'Orange' },
  { id: 'f16', weightGrams: 198, sweetness: 4.6, label: 'Orange' },
];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function splitFruitDataset(
  samples: FruitSample[],
  useSplit: boolean,
  seed: number,
  testRatio = 0.25,
): { train: FruitSample[]; test: FruitSample[] } {
  if (!useSplit || samples.length < 8) {
    return { train: samples, test: [] };
  }
  const apples = samples.filter((s) => s.label === 'Apple');
  const oranges = samples.filter((s) => s.label === 'Orange');
  const rng = mulberry32(seed);

  const shuffle = (arr: FruitSample[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const sa = shuffle(apples);
  const so = shuffle(oranges);

  const testApples = Math.max(1, Math.round(sa.length * testRatio));
  const testOranges = Math.max(1, Math.round(so.length * testRatio));

  if (sa.length < 2 || so.length < 2) {
    return { train: samples, test: [] };
  }

  const test = [...sa.slice(0, testApples), ...so.slice(0, testOranges)];
  const train = [...sa.slice(testApples), ...so.slice(testOranges)];
  return { train, test };
}

function sigmoid(z: number): number {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}

export function trainFruitClassifier(
  samples: FruitSample[],
  options: { useSplit?: boolean; seed?: number; epochs?: number; lr?: number } = {},
): TrainedFruitModel | { error: string } {
  const apples = samples.filter((s) => s.label === 'Apple').length;
  const oranges = samples.filter((s) => s.label === 'Orange').length;
  if (samples.length < 4 || apples === 0 || oranges === 0) {
    return {
      error:
        'Add at least 4 examples with both Apple and Orange labels before training.',
    };
  }

  const seed = options.seed ?? 42;
  const useSplit = options.useSplit ?? true;
  const numEpochs = options.epochs ?? 120;
  const lr = options.lr ?? 0.35;

  const { train, test } = splitFruitDataset(samples, useSplit, seed);

  // Compute standardization statistics strictly on the training split (prevents data leakage)
  const n = train.length;
  const meanWeight = train.reduce((s, d) => s + d.weightGrams, 0) / n;
  const meanSweetness = train.reduce((s, d) => s + d.sweetness, 0) / n;
  const stdWeight =
    Math.sqrt(
      train.reduce((s, d) => s + (d.weightGrams - meanWeight) ** 2, 0) / n,
    ) || 1;
  const stdSweetness =
    Math.sqrt(
      train.reduce((s, d) => s + (d.sweetness - meanSweetness) ** 2, 0) / n,
    ) || 1;

  const normTrain = train.map((d) => ({
    x1: (d.weightGrams - meanWeight) / stdWeight,
    x2: (d.sweetness - meanSweetness) / stdSweetness,
    y: d.label === 'Orange' ? 1 : 0, // 0 = Apple, 1 = Orange
  }));

  let w1 = 0;
  let w2 = 0;
  let b = 0;
  const epochs: FruitTrainingEpoch[] = [];

  for (let ep = 1; ep <= numEpochs; ep++) {
    let dw1 = 0;
    let dw2 = 0;
    let db = 0;
    let loss = 0;
    let correct = 0;

    for (const pt of normTrain) {
      const p = sigmoid(w1 * pt.x1 + w2 * pt.x2 + b);
      const err = p - pt.y;
      dw1 += err * pt.x1;
      dw2 += err * pt.x2;
      db += err;
      const clipped = Math.min(1 - 1e-7, Math.max(1e-7, p));
      loss += -(pt.y * Math.log(clipped) + (1 - pt.y) * Math.log(1 - clipped));
      if ((p >= 0.5 ? 1 : 0) === pt.y) {
        correct += 1;
      }
    }

    // L2 regularization keeps decision boundary finite even on linearly separable sets
    const l2 = 0.01;
    w1 -= lr * (dw1 / n + l2 * w1);
    w2 -= lr * (dw2 / n + l2 * w2);
    b -= lr * (db / n);

    if (ep === 1 || ep % 10 === 0 || ep === numEpochs) {
      epochs.push({
        epoch: ep,
        loss: Number((loss / n).toFixed(4)),
        trainAccuracy: Number((correct / n).toFixed(4)),
      });
    }
  }

  const finalTrainAcc =
    epochs[epochs.length - 1]?.trainAccuracy ?? 0;

  let testAccuracy: number | null = null;
  let testNote = '';

  const testApples = test.filter((t) => t.label === 'Apple').length;
  const testOranges = test.filter((t) => t.label === 'Orange').length;

  if (!useSplit) {
    testNote =
      'Train/test split is turned off, so no independent held-out test accuracy is reported.';
  } else if (test.length < 4 || testApples === 0 || testOranges === 0) {
    testNote = `Not enough independent test examples (${test.length} held-out). Add at least 8 balanced examples to evaluate unseen test accuracy reliably.`;
  } else {
    let testCorrect = 0;
    for (const item of test) {
      const pred = predictFruit(
        { weightGrams: item.weightGrams, sweetness: item.sweetness },
        {
          weights: [w1, w2],
          bias: b,
          meanWeight,
          stdWeight,
          meanSweetness,
          stdSweetness,
          epochs,
          trainCount: n,
          testCount: test.length,
          trainAccuracy: finalTrainAcc,
          testAccuracy: null,
          testNote: '',
          seed,
        },
      );
      if (pred.label === item.label) {
        testCorrect += 1;
      }
    }
    testAccuracy = Number((testCorrect / test.length).toFixed(4));
    testNote = `Evaluated on ${test.length} held-out examples (${testApples} Apple, ${testOranges} Orange) using seed ${seed}.`;
  }

  return {
    weights: [w1, w2],
    bias: b,
    meanWeight,
    stdWeight,
    meanSweetness,
    stdSweetness,
    epochs,
    trainCount: n,
    testCount: test.length,
    trainAccuracy: finalTrainAcc,
    testAccuracy,
    testNote,
    seed,
  };
}

export function predictFruit(
  input: { weightGrams: number; sweetness: number },
  model: TrainedFruitModel,
): {
  label: FruitCategory;
  orangeProbability: number;
  appleProbability: number;
  weightContribution: number;
  sweetnessContribution: number;
} {
  const x1 = (input.weightGrams - model.meanWeight) / model.stdWeight;
  const x2 = (input.sweetness - model.meanSweetness) / model.stdSweetness;
  const weightContribution = model.weights[0] * x1;
  const sweetnessContribution = model.weights[1] * x2;
  const orangeProbability = sigmoid(
    weightContribution + sweetnessContribution + model.bias,
  );
  const appleProbability = 1 - orangeProbability;
  return {
    label: orangeProbability >= 0.5 ? 'Orange' : 'Apple',
    orangeProbability,
    appleProbability,
    weightContribution,
    sweetnessContribution,
  };
}
