export interface PreprocessedDigitPreview {
  pixels28x28: number[]; // 784 values normalized in [0, 1] where 1 = full ink
  hasInk: boolean;
  activePixels: number;
  coveragePercent: number;
  boundingBox: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } | null;
}

/**
 * Downsamples and centers a drawing buffer into an MNIST-compatible 28x28 grid.
 * Ink is detected via alpha channel OR dark luminance against a light background,
 * or bright luminance on a dark canvas via `inkOnDark`.
 */
export function preprocessRgbaTo28x28(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
  options: { inkThreshold?: number; inkOnDark?: boolean } = {},
): PreprocessedDigitPreview {
  const empty = new Array<number>(784).fill(0);
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return {
      pixels28x28: empty,
      hasInk: false,
      activePixels: 0,
      coveragePercent: 0,
      boundingBox: null,
    };
  }

  const threshold = options.inkThreshold ?? 0.08;
  const inkOnDark = options.inkOnDark ?? false;

  const intensityAt = (x: number, y: number): number => {
    const idx = (y * width + x) * 4;
    const r = rgba[idx] / 255;
    const g = rgba[idx + 1] / 255;
    const b = rgba[idx + 2] / 255;
    const a = rgba[idx + 3] / 255;
    if (a <= 0.02) {
      return 0;
    }
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    const rawInk = inkOnDark ? luminance * a : (1 - luminance) * a;
    return Math.max(0, Math.min(1, rawInk));
  };

  let sxTotal = 0,
    syTotal = 0,
    mass = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ink = intensityAt(x, y);
      if (ink > threshold) {
        sxTotal += ink * (x + 0.5);
        syTotal += ink * (y + 0.5);
        mass += ink;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      pixels28x28: empty,
      hasInk: false,
      activePixels: 0,
      coveragePercent: 0,
      boundingBox: null,
    };
  }

  const boxWidth = maxX - minX + 1;
  const boxHeight = maxY - minY + 1;
  const maxDim = Math.max(boxWidth, boxHeight);

  // MNIST convention: fit largest side to 20px inside 28x28 frame (4px padding).
  const targetInnerSize = 20;
  const scale = targetInnerSize / maxDim;
  const scaledW = boxWidth * scale;
  const scaledH = boxHeight * scale;
  const offsetX = Math.min(
    28 - scaledW,
    Math.max(0, 14 - (sxTotal / mass - minX) * scale),
  );
  const offsetY = Math.min(
    28 - scaledH,
    Math.max(0, 14 - (syTotal / mass - minY) * scale),
  );

  const pixels28x28 = new Array<number>(784).fill(0);
  let activePixels = 0;

  for (let ty = 0; ty < 28; ty++) {
    for (let tx = 0; tx < 28; tx++) {
      // Sample 2x2 sub-grid inside each target pixel for anti-aliased downsampling
      let sum = 0;
      let samples = 0;
      for (let sy = 0; sy < 2; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          const sampleX = tx + (sx + 0.5) * 0.5;
          const sampleY = ty + (sy + 0.5) * 0.5;
          const srcX = Math.floor(minX + (sampleX - offsetX) / scale);
          const srcY = Math.floor(minY + (sampleY - offsetY) / scale);
          if (srcX >= minX && srcX <= maxX && srcY >= minY && srcY <= maxY) {
            sum += intensityAt(srcX, srcY);
          }
          samples += 1;
        }
      }
      const val = Number((sum / samples).toFixed(3));
      pixels28x28[ty * 28 + tx] = val;
      if (val > 0.05) {
        activePixels += 1;
      }
    }
  }

  return {
    pixels28x28,
    hasInk: activePixels > 0,
    activePixels,
    coveragePercent: Number(((activePixels / 784) * 100).toFixed(1)),
    boundingBox: { minX, minY, maxX, maxY },
  };
}
