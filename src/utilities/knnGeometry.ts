import type { PlaygroundPoint, PointClass } from '../types';

export function clampCoordinate(value: number, min = 2, max = 98): number {
  if (!Number.isFinite(value)) {
    return 50;
  }
  return Number(Math.max(min, Math.min(max, value)).toFixed(1));
}

export function clientOffsetToGraphCoords(
  offsetX: number,
  offsetY: number,
  width: number,
  height: number
): { x: number; y: number } {
  if (width <= 0 || height <= 0) {
    return { x: 50, y: 50 };
  }
  const rawX = (offsetX / width) * 100;
  // Invert Y so bottom is 0 and top is 100 in standard Cartesian orientation
  const rawY = 100 - (offsetY / height) * 100;
  return {
    x: clampCoordinate(rawX),
    y: clampCoordinate(rawY),
  };
}

export function createPlaygroundPoint(
  x: number,
  y: number,
  label: PointClass,
  idSuffix?: string
): PlaygroundPoint {
  const unique =
    idSuffix ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: `pt-${unique}`,
    x: clampCoordinate(x),
    y: clampCoordinate(y),
    label,
  };
}

export function clampKValue(k: number, pointCount: number): number {
  const maxAllowed = Math.max(1, Math.min(15, pointCount || 15));
  const rounded = Math.round(k);
  const oddAdjusted = rounded % 2 === 0 ? rounded + 1 : rounded;
  return Math.max(1, Math.min(maxAllowed, oddAdjusted));
}

export function countClasses(points: PlaygroundPoint[]): {
  red: number;
  blue: number;
  total: number;
} {
  let red = 0;
  let blue = 0;
  for (const pt of points) {
    if (pt.label === 'red') red += 1;
    else blue += 1;
  }
  return { red, blue, total: points.length };
}
