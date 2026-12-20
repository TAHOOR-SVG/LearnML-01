import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_FRUIT_SAMPLES,
  predictFruit,
  trainFruitClassifier,
} from './fruitClassifier';
import {
  classifyDetailed,
  inferWithDetails,
  voteDetailed,
  type Digits,
  type Spam,
} from './live';
import {
  readGuidedJourney,
  STORAGE_KEYS,
  type StorageBackend,
} from '../services/storage';

const loadModel = <T,>(name: string): T =>
  JSON.parse(readFileSync(`public/models/${name}.json`, 'utf8')) as T;

function createMem(): StorageBackend {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, v);
    },
    removeItem: (k) => {
      m.delete(k);
    },
  };
}

test('fruitClassifier trains cleanly with train/test split and predicts accurately', () => {
  const model = trainFruitClassifier(DEFAULT_FRUIT_SAMPLES, {
    useSplit: true,
    seed: 42,
  });
  assert.ok(!('error' in model));
  assert.ok(model.trainAccuracy >= 0.85);
  assert.ok(model.testAccuracy !== null && model.testAccuracy >= 0.75);

  const sweetLight = predictFruit({ weightGrams: 125, sweetness: 8.4 }, model);
  assert.equal(sweetLight.label, 'Apple');

  const heavyTart = predictFruit({ weightGrams: 225, sweetness: 4.3 }, model);
  assert.equal(heavyTart.label, 'Orange');
});

test('fruitClassifier refuses fake test accuracy when split is disabled or tiny', () => {
  const noSplit = trainFruitClassifier(DEFAULT_FRUIT_SAMPLES, {
    useSplit: false,
  });
  assert.ok(!('error' in noSplit));
  assert.equal(noSplit.testAccuracy, null);

  const tiny = trainFruitClassifier(DEFAULT_FRUIT_SAMPLES.slice(0, 3));
  assert.ok('error' in tiny);
});

test('inferWithDetails returns hidden layer activations alongside 10 predictions', () => {
  const digits = loadModel<Digits>('digits');
  const out = inferWithDetails(Array(784).fill(0.25), digits);
  assert.equal(out.predictions.length, 10);
  assert.equal(out.hidden1.length, 96);
  assert.equal(out.hidden2.length, 48);
});

test('classifyDetailed highlights spam and legitimate words accurately', () => {
  const sms = loadModel<Spam>('sms');
  const res = classifyDetailed('URGENT claim your free cash prize', sms);
  assert.ok(res.score > 0.5);
  assert.ok(Math.abs(res.score + res.legitimateScore - 1) < 1e-9);
  assert.ok(res.highlights.some((h) => h.direction === 'spam'));
});

test('voteDetailed computes Euclidean distances and neighbour tallies', () => {
  const pts = [
    { x: 10, y: 10, label: 'red' as const },
    { x: 12, y: 12, label: 'red' as const },
    { x: 80, y: 80, label: 'blue' as const },
  ];
  const res = voteDetailed(pts, 11, 11, 3);
  assert.equal(res.label, 'Red');
  assert.equal(res.red, 2);
  assert.equal(res.blue, 1);
  assert.equal(res.nearest.length, 3);
});

test('readGuidedJourney safely migrates legacy lm.visits.2 progress', () => {
  const mem = createMem();
  mem.setItem(STORAGE_KEYS.legacyVisits, JSON.stringify([0, 2, 4]));
  const journey = readGuidedJourney(mem);
  assert.deepEqual(journey.completedStepIds, ['digits', 'movies', 'quiz']);
});
