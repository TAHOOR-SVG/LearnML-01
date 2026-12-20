import test from 'node:test';
import assert from 'node:assert/strict';
import { preprocessRgbaTo28x28 } from './canvasPreprocessing';

test('returns empty 784-length preview on blank white canvas', () => {
  const width = 40;
  const height = 40;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);

  const result = preprocessRgbaTo28x28(rgba, width, height);
  assert.equal(result.pixels28x28.length, 784);
  assert.equal(result.hasInk, false);
  assert.equal(result.activePixels, 0);
  assert.equal(result.coveragePercent, 0);
  assert.equal(result.boundingBox, null);
});

test('detects dark ink strokes and centers them inside 28x28 output', () => {
  const width = 56;
  const height = 56;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);

  // Draw a vertical black bar in top-left quadrant (x: 8..12, y: 6..26)
  for (let y = 6; y <= 26; y++) {
    for (let x = 8; x <= 12; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 10;
      rgba[idx + 1] = 10;
      rgba[idx + 2] = 10;
      rgba[idx + 3] = 255;
    }
  }

  const result = preprocessRgbaTo28x28(rgba, width, height);
  assert.equal(result.hasInk, true);
  assert.ok(result.activePixels > 0);
  assert.deepEqual(result.boundingBox, {
    minX: 8,
    minY: 6,
    maxX: 12,
    maxY: 26,
  });

  // Ensure centered around column 14 even though original stroke was near x=10
  const centerRowSum = result.pixels28x28
    .slice(14 * 28 + 11, 14 * 28 + 17)
    .reduce((acc, v) => acc + v, 0);
  assert.ok(centerRowSum > 0.5);
});
