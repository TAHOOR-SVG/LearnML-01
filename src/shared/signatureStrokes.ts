/**
 * Shared normalized calligraphy strokes for Tahoor Mulla's signature.
 * Coordinate space: 240 × 64. Rendered consistently across React SVG, PDF vector drawing,
 * and HTML5 Canvas PNG exports.
 */
export const SIGNATURE_VIEWBOX_WIDTH = 240;
export const SIGNATURE_VIEWBOX_HEIGHT = 64;

export interface SignaturePolyline {
  points: ReadonlyArray<readonly [number, number]>;
  strokeWidth: number;
}

export const CREATOR_SIGNATURE_STROKES: readonly SignaturePolyline[] = [
  // "T" vertical stem & crossbar -> "Tahoor"
  {
    strokeWidth: 2.1,
    points: [
      [29, 18],
      [24, 43],
      [33, 34],
      [41, 38],
      [49, 26],
      [54, 39],
      [62, 33],
      [69, 38],
      [76, 32],
      [83, 37],
      [90, 33],
    ],
  },
  {
    strokeWidth: 1.9,
    points: [
      [17, 21],
      [32, 17],
      [48, 16],
    ],
  },
  // "M" flourish + Mulla loop
  {
    strokeWidth: 2.1,
    points: [
      [105, 44],
      [113, 17],
      [120, 36],
      [129, 15],
      [137, 41],
      [144, 34],
      [151, 39],
      [158, 27],
      [164, 39],
      [170, 29],
      [176, 38],
      [185, 35],
    ],
  },
  // Calm baseline underscore stroke
  {
    strokeWidth: 1.35,
    points: [
      [18, 51],
      [96, 48],
      [176, 47],
      [228, 45],
    ],
  },
];

export function signatureStrokeToSvgPath(stroke: SignaturePolyline): string {
  const pts = stroke.points;
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i][0] + pts[i + 1][0]) / 2;
    const midY = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0]} ${pts[i][1]} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}
