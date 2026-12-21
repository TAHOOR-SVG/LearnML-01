/**
 * Shared normalized calligraphy strokes for Mulla Tahoor Irfan's signature.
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
  // "M" flourish + Mulla loop
  {
    strokeWidth: 2.1,
    points: [
      [10, 44],
      [18, 17],
      [25, 36],
      [34, 15],
      [42, 41],
      [49, 34],
      [56, 39],
      [63, 27],
      [69, 39],
      [75, 29],
      [81, 38],
      [90, 35],
    ],
  },
  // "T" vertical stem & crossbar -> "Tahoor"
  {
    strokeWidth: 2.1,
    points: [
      [103, 18],
      [98, 43],
      [107, 34],
      [115, 38],
      [123, 26],
      [128, 39],
      [136, 33],
      [143, 38],
      [150, 32],
      [157, 37],
      [164, 33],
    ],
  },
  {
    strokeWidth: 1.9,
    points: [
      [91, 21],
      [106, 17],
      [122, 16],
    ],
  },
  // "Irfan" ascender & trailing underline flourish
  {
    strokeWidth: 2.0,
    points: [
      [174, 21],
      [170, 42],
      [178, 31],
      [187, 38],
      [196, 22],
      [191, 46],
      [201, 33],
      [209, 38],
      [218, 33],
      [229, 35],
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
