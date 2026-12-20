import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCoordinate,
  clampKValue,
  clientOffsetToGraphCoords,
  countClasses,
  createPlaygroundPoint,
} from './knnGeometry';

test('clientOffsetToGraphCoords converts top-left SVG coords to Cartesian bottom-left origin', () => {
  const topLeft = clientOffsetToGraphCoords(0, 0, 400, 300);
  assert.equal(topLeft.x, 2); // clamped from 0 to 2
  assert.equal(topLeft.y, 98); // inverted & clamped from 100 to 98

  const center = clientOffsetToGraphCoords(200, 150, 400, 300);
  assert.equal(center.x, 50);
  assert.equal(center.y, 50);
});

test('clampKValue keeps K odd and bounded', () => {
  assert.equal(clampKValue(4, 12), 5);
  assert.equal(clampKValue(0, 12), 1);
  assert.equal(clampKValue(25, 12), 12);
});

test('clampCoordinate guards NaN and out-of-range inputs', () => {
  assert.equal(clampCoordinate(Number.NaN), 50);
  assert.equal(clampCoordinate(-20), 2);
  assert.equal(clampCoordinate(120), 98);
});

test('countClasses tallies red and blue points accurately', () => {
  const pts = [
    createPlaygroundPoint(10, 20, 'red', '1'),
    createPlaygroundPoint(30, 40, 'blue', '2'),
    createPlaygroundPoint(50, 60, 'red', '3'),
  ];
  assert.deepEqual(countClasses(pts), { red: 2, blue: 1, total: 3 });
});
