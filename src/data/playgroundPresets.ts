import type { PlaygroundPreset } from '../types';

export const PLAYGROUND_PRESETS: PlaygroundPreset[] = [
  {
    id: 'linear-clusters',
    name: 'Two Clear Clusters',
    description:
      'Well-separated Red and Blue groups ideal for observing simple boundaries.',
    points: [
      { x: 18, y: 74, label: 'red' },
      { x: 24, y: 82, label: 'red' },
      { x: 30, y: 68, label: 'red' },
      { x: 15, y: 62, label: 'red' },
      { x: 28, y: 76, label: 'red' },
      { x: 22, y: 65, label: 'red' },
      { x: 72, y: 24, label: 'blue' },
      { x: 78, y: 34, label: 'blue' },
      { x: 84, y: 22, label: 'blue' },
      { x: 66, y: 30, label: 'blue' },
      { x: 75, y: 18, label: 'blue' },
      { x: 81, y: 38, label: 'blue' },
    ],
  },
  {
    id: 'diagonal-overlap',
    name: 'Overlapping Boundary',
    description:
      'Closer clusters with a few borderline examples to test how K smooths noise.',
    points: [
      { x: 22, y: 28, label: 'red' },
      { x: 32, y: 36, label: 'red' },
      { x: 28, y: 48, label: 'red' },
      { x: 44, y: 42, label: 'red' },
      { x: 52, y: 58, label: 'red' },
      { x: 38, y: 24, label: 'red' },
      { x: 58, y: 52, label: 'blue' },
      { x: 66, y: 68, label: 'blue' },
      { x: 74, y: 62, label: 'blue' },
      { x: 48, y: 49, label: 'blue' },
      { x: 62, y: 78, label: 'blue' },
      { x: 78, y: 74, label: 'blue' },
    ],
  },
  {
    id: 'checker-islands',
    name: 'Four Quadrant Groups',
    description:
      'Alternating diagonal quadrants showing why non-linear classifiers matter.',
    points: [
      { x: 22, y: 78, label: 'red' },
      { x: 28, y: 72, label: 'red' },
      { x: 18, y: 70, label: 'red' },
      { x: 76, y: 24, label: 'red' },
      { x: 82, y: 30, label: 'red' },
      { x: 72, y: 18, label: 'red' },
      { x: 74, y: 76, label: 'blue' },
      { x: 80, y: 70, label: 'blue' },
      { x: 68, y: 82, label: 'blue' },
      { x: 24, y: 24, label: 'blue' },
      { x: 18, y: 30, label: 'blue' },
      { x: 30, y: 18, label: 'blue' },
    ],
  },
];
