import type { SimulationStep } from '../types/visualiser';

export type ConvolutionSampleId = 'vertical-bar' | 'digit-seven' | 'checker' | 'diagonal';
export type KernelPresetId =
  | 'vertical-edge'
  | 'horizontal-edge'
  | 'sobel-x'
  | 'sobel-y'
  | 'sharpen'
  | 'blur'
  | 'identity';

export type PoolingMode = 'none' | 'max' | 'avg';

export interface KernelPreset {
  id: KernelPresetId;
  name: string;
  kernel: number[][];
}

export const KERNEL_PRESETS: Record<KernelPresetId, KernelPreset> = {
  'vertical-edge': {
    id: 'vertical-edge',
    name: 'Vertical Edge',
    kernel: [
      [-1, 0, 1],
      [-1, 0, 1],
      [-1, 0, 1],
    ],
  },
  'horizontal-edge': {
    id: 'horizontal-edge',
    name: 'Horizontal Edge',
    kernel: [
      [-1, -1, -1],
      [0, 0, 0],
      [1, 1, 1],
    ],
  },
  'sobel-x': {
    id: 'sobel-x',
    name: 'Sobel X',
    kernel: [
      [-1, 0, 1],
      [-2, 0, 2],
      [-1, 0, 1],
    ],
  },
  'sobel-y': {
    id: 'sobel-y',
    name: 'Sobel Y',
    kernel: [
      [-1, -2, -1],
      [0, 0, 0],
      [1, 2, 1],
    ],
  },
  sharpen: {
    id: 'sharpen',
    name: 'Sharpen',
    kernel: [
      [0, -1, 0],
      [-1, 5, -1],
      [0, -1, 0],
    ],
  },
  blur: {
    id: 'blur',
    name: 'Box Blur (×1/9)',
    kernel: [
      [0.11, 0.11, 0.11],
      [0.11, 0.11, 0.11],
      [0.11, 0.11, 0.11],
    ],
  },
  identity: {
    id: 'identity',
    name: 'Identity',
    kernel: [
      [0, 0, 0],
      [0, 1, 0],
      [0, 0, 0],
    ],
  },
};

export const CONVOLUTION_SAMPLES: Record<ConvolutionSampleId, { name: string; grid: number[][] }> = {
  'vertical-bar': {
    name: 'Bright Vertical Pillar',
    grid: [
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 0, 0],
    ],
  },
  'digit-seven': {
    name: 'Digit "7" Stroke',
    grid: [
      [0.0, 0.1, 0.1, 0.1, 0.1, 0.1, 0.0, 0.0],
      [0.0, 0.9, 1.0, 1.0, 1.0, 1.0, 0.9, 0.0],
      [0.0, 0.0, 0.0, 0.0, 0.2, 1.0, 0.7, 0.0],
      [0.0, 0.0, 0.0, 0.2, 0.9, 0.8, 0.0, 0.0],
      [0.0, 0.0, 0.1, 0.9, 0.7, 0.0, 0.0, 0.0],
      [0.0, 0.0, 0.8, 0.9, 0.1, 0.0, 0.0, 0.0],
      [0.0, 0.4, 1.0, 0.4, 0.0, 0.0, 0.0, 0.0],
      [0.0, 0.1, 0.3, 0.0, 0.0, 0.0, 0.0, 0.0],
    ],
  },
  checker: {
    name: 'Blocky Checker',
    grid: [
      [1, 1, 1, 1, 0, 0, 0, 0],
      [1, 1, 1, 1, 0, 0, 0, 0],
      [1, 1, 1, 1, 0, 0, 0, 0],
      [1, 1, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 1, 1, 1],
    ],
  },
  diagonal: {
    name: 'Diagonal Edge',
    grid: [
      [1.0, 0.9, 0.2, 0.0, 0.0, 0.0, 0.0, 0.0],
      [0.9, 1.0, 0.9, 0.2, 0.0, 0.0, 0.0, 0.0],
      [0.2, 0.9, 1.0, 0.9, 0.2, 0.0, 0.0, 0.0],
      [0.0, 0.2, 0.9, 1.0, 0.9, 0.2, 0.0, 0.0],
      [0.0, 0.0, 0.2, 0.9, 1.0, 0.9, 0.2, 0.0],
      [0.0, 0.0, 0.0, 0.2, 0.9, 1.0, 0.9, 0.2],
      [0.0, 0.0, 0.0, 0.0, 0.2, 0.9, 1.0, 0.9],
      [0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.9, 1.0],
    ],
  },
};

export interface ConvolutionWindowTrace {
  outRow: number;
  outCol: number;
  startRow: number;
  startCol: number;
  patch: number[][];
  products: number[][];
  rawSum: number;
  activatedValue: number;
}

export interface ConvolutionOutput {
  paddedGrid: number[][];
  rawFeatureMap: number[][];
  activatedMap: number[][];
  pooledMap: number[][];
  windowTraces: ConvolutionWindowTrace[];
}

export function padMatrix(grid: number[][], padding: number): number[][] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (padding <= 0) return grid.map((r) => [...r]);
  const outRows = rows + 2 * padding;
  const outCols = cols + 2 * padding;
  const padded: number[][] = [];
  for (let r = 0; r < outRows; r++) {
    const row: number[] = [];
    for (let c = 0; c < outCols; c++) {
      const sr = r - padding;
      const sc = c - padding;
      row.push(sr >= 0 && sr < rows && sc >= 0 && sc < cols ? grid[sr][sc] : 0);
    }
    padded.push(row);
  }
  return padded;
}

export function applyPooling2x2(grid: number[][], mode: PoolingMode): number[][] {
  if (mode === 'none') return grid.map((r) => [...r]);
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const outR = Math.floor(rows / 2);
  const outC = Math.floor(cols / 2);
  if (outR <= 0 || outC <= 0) return grid.map((r) => [...r]);

  const pooled: number[][] = [];
  for (let r = 0; r < outR; r++) {
    const row: number[] = [];
    for (let c = 0; c < outC; c++) {
      const vals = [
        grid[r * 2][c * 2],
        grid[r * 2][c * 2 + 1],
        grid[r * 2 + 1][c * 2],
        grid[r * 2 + 1][c * 2 + 1],
      ];
      row.push(
        mode === 'max'
          ? Math.max(...vals)
          : vals.reduce((acc, v) => acc + v, 0) / vals.length,
      );
    }
    pooled.push(row);
  }
  return pooled;
}

export function runConvolution2d(
  inputGrid: number[][],
  kernel: number[][],
  options: {
    stride: 1 | 2;
    padding: 0 | 1;
    applyRelu: boolean;
    pooling: PoolingMode;
  },
): ConvolutionOutput {
  const paddedGrid = padMatrix(inputGrid, options.padding);
  const rows = paddedGrid.length;
  const cols = paddedGrid[0]?.length ?? 0;
  const kSize = 3;

  const rawFeatureMap: number[][] = [];
  const activatedMap: number[][] = [];
  const windowTraces: ConvolutionWindowTrace[] = [];

  for (let r = 0, outRow = 0; r + kSize <= rows; r += options.stride, outRow += 1) {
    const rawRow: number[] = [];
    const actRow: number[] = [];
    for (let c = 0, outCol = 0; c + kSize <= cols; c += options.stride, outCol += 1) {
      const patch: number[][] = [];
      const products: number[][] = [];
      let rawSum = 0;

      for (let kr = 0; kr < kSize; kr++) {
        const pRow: number[] = [];
        const prodRow: number[] = [];
        for (let kc = 0; kc < kSize; kc++) {
          const px = paddedGrid[r + kr][c + kc];
          const kv = kernel[kr][kc];
          const prod = px * kv;
          pRow.push(px);
          prodRow.push(prod);
          rawSum += prod;
        }
        patch.push(pRow);
        products.push(prodRow);
      }

      const activatedValue = options.applyRelu ? Math.max(0, rawSum) : rawSum;
      rawRow.push(rawSum);
      actRow.push(activatedValue);
      windowTraces.push({
        outRow,
        outCol,
        startRow: r,
        startCol: c,
        patch,
        products,
        rawSum,
        activatedValue,
      });
    }
    rawFeatureMap.push(rawRow);
    activatedMap.push(actRow);
  }

  const pooledMap = applyPooling2x2(activatedMap, options.pooling);

  return {
    paddedGrid,
    rawFeatureMap,
    activatedMap,
    pooledMap,
    windowTraces,
  };
}

export function buildConvolutionSteps(
  output: ConvolutionOutput,
): SimulationStep<ConvolutionWindowTrace>[] {
  return output.windowTraces.map((tr, idx) => {
    const isLast = idx === output.windowTraces.length - 1;
    return {
      stepIndex: idx,
      iteration: idx + 1,
      title: `Window (${tr.outRow}, ${tr.outCol})`,
      explanation: `Patch × Kernel summed to ${tr.rawSum.toFixed(2)} -> Output pixel [${tr.outRow},${tr.outCol}] = ${tr.activatedValue.toFixed(
        2,
      )}.`,
      hinglishExplanation: `3×3 window ne pixel [${tr.outRow},${tr.outCol}] par multiply-add karke value ${tr.activatedValue.toFixed(
        2,
      )} nikaali.`,
      parameters: { row: tr.outRow, col: tr.outCol },
      calculatedValues: {
        rawSum: Number(tr.rawSum.toFixed(3)),
        output: Number(tr.activatedValue.toFixed(3)),
      },
      state: tr,
      terminated: isLast,
      terminationReason: isLast ? 'completed' : undefined,
    };
  });
}
