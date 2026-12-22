import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const ROOT = process.cwd();
const SRC_PATH = path.join(ROOT, 'public/assets/aistudio/Learnbit_s_playful_pixel_book_logo_ca31bd16.png');

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes the warm-white outer background via flood-fill from edges so
 * internal white highlights (e.g., Bitty's glossy eye glint) stay opaque.
 * Applies soft anti-aliased edge feathering to pixels directly adjacent to bg.
 */
function removeBackgroundFloodFill(src) {
  const { width, height, data } = src;
  const out = new PNG({ width, height });
  data.copy(out.data);

  // Average background color from the four corners
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  for (const [cx, cy] of corners) {
    const i = (cy * width + cx) * 4;
    bgR += data[i];
    bgG += data[i + 1];
    bgB += data[i + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  const BG_HARD = 32;
  const BG_SOFT = 78;

  const visited = new Uint8Array(width * height);
  const bgMask = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    const i = idx * 4;
    const d = colorDist(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB);
    if (d <= BG_SOFT) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    const i = idx * 4;
    const d = colorDist(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB);

    if (d <= BG_HARD) {
      bgMask[idx] = 1;
      out.data[i + 3] = 0;
    } else if (d <= BG_SOFT) {
      const alpha = Math.round(((d - BG_HARD) / (BG_SOFT - BG_HARD)) * 255);
      // Un-premultiply slightly against background color to prevent warm halo
      const aNorm = Math.max(0.05, alpha / 255);
      out.data[i] = Math.max(0, Math.min(255, Math.round((data[i] - bgR * (1 - aNorm)) / aNorm)));
      out.data[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1] - bgG * (1 - aNorm)) / aNorm)));
      out.data[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2] - bgB * (1 - aNorm)) / aNorm)));
      out.data[i + 3] = alpha;
      // Only continue flood-fill through very light pixels
      if (d > 52) continue;
    } else {
      continue;
    }

    if (x > 0 && !visited[idx - 1]) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
    if (x < width - 1 && !visited[idx + 1]) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
    if (y > 0 && !visited[idx - width]) { visited[idx - width] = 1; queue[tail++] = idx - width; }
    if (y < height - 1 && !visited[idx + width]) { visited[idx + width] = 1; queue[tail++] = idx + width; }
  }

  // Also clear enclosed warm-white counters inside wordmark letters (e, a, b)
  // while leaving Bitty's eye glint (left of x=560) untouched.
  for (let y = 0; y < height; y++) {
    for (let x = 560; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;
      const i = idx * 4;
      const d = colorDist(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB);
      if (d <= BG_HARD) {
        out.data[i + 3] = 0;
      } else if (d <= BG_SOFT) {
        const alpha = Math.round(((d - BG_HARD) / (BG_SOFT - BG_HARD)) * 255);
        const aNorm = Math.max(0.05, alpha / 255);
        out.data[i] = Math.max(0, Math.min(255, Math.round((data[i] - bgR * (1 - aNorm)) / aNorm)));
        out.data[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1] - bgG * (1 - aNorm)) / aNorm)));
        out.data[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2] - bgB * (1 - aNorm)) / aNorm)));
        out.data[i + 3] = alpha;
      }
    }
  }

  return out;
}

function cropMasked(src, predicate, pad = 20) {
  const { width, height, data } = src;
  let minX = width, maxX = -1, minY = height, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!predicate(x, y)) continue;
      const a = data[(y * width + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const cw = maxX - minX + 1 + pad * 2;
  const ch = maxY - minY + 1 + pad * 2;
  const out = new PNG({ width: cw, height: ch });
  out.data.fill(0);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!predicate(x, y)) continue;
      const si = (y * width + x) * 4;
      const di = ((y - minY + pad) * cw + (x - minX + pad)) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

/**
 * High-quality area-averaging resampler (premultiplied alpha safe).
 */
function resizePng(src, dstW, dstH) {
  const dst = new PNG({ width: dstW, height: dstH });
  const scaleX = src.width / dstW;
  const scaleY = src.height / dstH;
  for (let dy = 0; dy < dstH; dy++) {
    const sy0 = dy * scaleY;
    const sy1 = (dy + 1) * scaleY;
    const iy0 = Math.floor(sy0);
    const iy1 = Math.min(src.height - 1, Math.floor(sy1));
    for (let dx = 0; dx < dstW; dx++) {
      const sx0 = dx * scaleX;
      const sx1 = (dx + 1) * scaleX;
      const ix0 = Math.floor(sx0);
      const ix1 = Math.min(src.width - 1, Math.floor(sx1));
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0, sumW = 0;
      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (wy <= 0) continue;
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (wx <= 0) continue;
          const w = wx * wy;
          const si = (sy * src.width + sx) * 4;
          const a = src.data[si + 3] / 255;
          sumR += src.data[si] * a * w;
          sumG += src.data[si + 1] * a * w;
          sumB += src.data[si + 2] * a * w;
          sumA += a * w;
          sumW += w;
        }
      }
      const di = (dy * dstW + dx) * 4;
      const avgA = sumW > 0 ? sumA / sumW : 0;
      if (avgA > 0.004) {
        dst.data[di] = Math.min(255, Math.round(sumR / sumA));
        dst.data[di + 1] = Math.min(255, Math.round(sumG / sumA));
        dst.data[di + 2] = Math.min(255, Math.round(sumB / sumA));
        dst.data[di + 3] = Math.min(255, Math.round(avgA * 255));
      } else {
        dst.data[di] = dst.data[di + 1] = dst.data[di + 2] = dst.data[di + 3] = 0;
      }
    }
  }
  return dst;
}

function composite(dst, src, offX, offY) {
  for (let y = 0; y < src.height; y++) {
    const ty = offY + y;
    if (ty < 0 || ty >= dst.height) continue;
    for (let x = 0; x < src.width; x++) {
      const tx = offX + x;
      if (tx < 0 || tx >= dst.width) continue;
      const si = (y * src.width + x) * 4;
      const di = (ty * dst.width + tx) * 4;
      const sa = src.data[si + 3] / 255;
      if (sa <= 0) continue;
      const da = dst.data[di + 3] / 255;
      const outA = sa + da * (1 - sa);
      if (outA <= 0) continue;
      dst.data[di] = Math.round((src.data[si] * sa + dst.data[di] * da * (1 - sa)) / outA);
      dst.data[di + 1] = Math.round((src.data[si + 1] * sa + dst.data[di + 1] * da * (1 - sa)) / outA);
      dst.data[di + 2] = Math.round((src.data[si + 2] * sa + dst.data[di + 2] * da * (1 - sa)) / outA);
      dst.data[di + 3] = Math.round(outA * 255);
    }
  }
}

function fillRect(png, x0, y0, x1, y1, r, g, b, a = 255) {
  for (let y = Math.max(0, y0); y < Math.min(png.height, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(png.width, x1); x++) {
      const i = (y * png.width + x) * 4;
      png.data[i] = r;
      png.data[i + 1] = g;
      png.data[i + 2] = b;
      png.data[i + 3] = a;
    }
  }
}

function renderSquareIcon(mascotPng, size, fillRatio, bgRgba = null) {
  const canvas = new PNG({ width: size, height: size });
  if (bgRgba) {
    fillRect(canvas, 0, 0, size, size, bgRgba[0], bgRgba[1], bgRgba[2], bgRgba[3]);
  } else {
    canvas.data.fill(0);
  }
  const maxDim = Math.round(size * fillRatio);
  const scale = Math.min(maxDim / mascotPng.width, maxDim / mascotPng.height);
  const rw = Math.max(1, Math.round(mascotPng.width * scale));
  const rh = Math.max(1, Math.round(mascotPng.height * scale));
  const resized = resizePng(mascotPng, rw, rh);
  composite(canvas, resized, Math.round((size - rw) / 2), Math.round((size - rh) / 2));
  return canvas;
}

function savePng(png, relPath) {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, PNG.sync.write(png, { deflateLevel: 9 }));
  const kb = (fs.statSync(fullPath).size / 1024).toFixed(1);
  console.log(`✓ Generated ${relPath} (${png.width}x${png.height}, ${kb} KB)`);
}

const REQUIRED_TARGETS = [
  'public/assets/brand/learnbit-logo-full.png',
  'public/assets/brand/learnbit-logo-horizontal.png',
  'public/assets/brand/bitty-mascot.png',
  'public/favicon.png',
  'public/apple-touch-icon.png',
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
  'public/og-image.png',
];

function isValidPngFile(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) return false;
  const buf = fs.readFileSync(fullPath);
  if (buf.length < 24) return false;
  const sig = buf.subarray(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') return false;
  return buf.readUInt32BE(16) > 0 && buf.readUInt32BE(20) > 0;
}

const forceRegen = process.argv.includes('--force');
const missingTargets = REQUIRED_TARGETS.filter((t) => !isValidPngFile(t));

if (!forceRegen && missingTargets.length === 0) {
  console.log('✓ All 9 official Learnbit brand & PWA PNG assets verified (use --force to regenerate).');
  process.exit(0);
}

if (!fs.existsSync(SRC_PATH)) {
  console.error(
    `❌ Missing source artwork (${SRC_PATH}) and invalid/missing target PNG(s): ${missingTargets.join(', ')}`,
  );
  process.exit(1);
}

// Main generation pipeline
const raw = PNG.sync.read(fs.readFileSync(SRC_PATH));
const clean = removeBackgroundFloodFill(raw);

// 1. Full logo with tagline (transparent)
const fullLogoRaw = cropMasked(clean, () => true, 16);
const fullScale = Math.min(1200 / fullLogoRaw.width, 1);
const fullLogo = resizePng(
  fullLogoRaw,
  Math.round(fullLogoRaw.width * fullScale),
  Math.round(fullLogoRaw.height * fullScale)
);
savePng(fullLogo, 'public/assets/brand/learnbit-logo-full.png');

// 2. Horizontal logo WITHOUT tagline (transparent)
// Exclude tagline band (right side x >= 605, y >= 642)
const horizLogoRaw = cropMasked(clean, (x, y) => !(x >= 605 && y >= 642), 16);
const horizScale = Math.min(1200 / horizLogoRaw.width, 1);
const horizLogo = resizePng(
  horizLogoRaw,
  Math.round(horizLogoRaw.width * horizScale),
  Math.round(horizLogoRaw.height * horizScale)
);
savePng(horizLogo, 'public/assets/brand/learnbit-logo-horizontal.png');

// 3. Standalone Bitty mascot + sparkles (transparent, square 512x512)
// Keep sparkles above y=380 up to x=620, and mascot body x<=554 below y=380
const mascotRaw = cropMasked(clean, (x, y) => (y < 380 ? x <= 620 : x <= 554), 10);
const mascot512 = renderSquareIcon(mascotRaw, 512, 0.92, null);
savePng(mascot512, 'public/assets/brand/bitty-mascot.png');

// 4. Favicons & PWA icons derived directly from the official Bitty mascot
const warmWhite = [252, 250, 246, 255]; // #FCFAF6
savePng(renderSquareIcon(mascotRaw, 64, 0.92, null), 'public/favicon.png');
savePng(renderSquareIcon(mascotRaw, 180, 0.80, warmWhite), 'public/apple-touch-icon.png');
savePng(renderSquareIcon(mascotRaw, 192, 0.80, warmWhite), 'public/pwa-192x192.png');
savePng(renderSquareIcon(mascotRaw, 512, 0.82, warmWhite), 'public/pwa-512x512.png');
savePng(renderSquareIcon(mascotRaw, 512, 0.66, warmWhite), 'public/pwa-maskable-512x512.png');

// 5. Social share OG image (1200x630, Warm White #FCFAF6 with Electric Violet & Neon Lime accents)
const og = new PNG({ width: 1200, height: 630 });
fillRect(og, 0, 0, 1200, 630, 252, 250, 246, 255);
// Subtle border frame
fillRect(og, 0, 0, 1200, 16, 104, 66, 250, 255);     // Electric Violet top bar
fillRect(og, 0, 614, 1200, 630, 193, 250, 72, 255);  // Neon Lime bottom bar
fillRect(og, 48, 56, 1152, 58, 228, 224, 240, 255);
fillRect(og, 48, 572, 1152, 574, 228, 224, 240, 255);
fillRect(og, 48, 56, 50, 574, 228, 224, 240, 255);
fillRect(og, 1150, 56, 1152, 574, 228, 224, 240, 255);
// Corner pixel motifs matching Bitty
fillRect(og, 80, 88, 108, 116, 104, 66, 250, 255);
fillRect(og, 116, 88, 134, 106, 193, 250, 72, 255);
fillRect(og, 1092, 514, 1120, 542, 193, 250, 72, 255);
fillRect(og, 1066, 524, 1084, 542, 104, 66, 250, 255);

const ogScale = Math.min(920 / fullLogoRaw.width, 360 / fullLogoRaw.height);
const ogLogo = resizePng(
  fullLogoRaw,
  Math.round(fullLogoRaw.width * ogScale),
  Math.round(fullLogoRaw.height * ogScale)
);
composite(og, ogLogo, Math.round((1200 - ogLogo.width) / 2), Math.round((630 - ogLogo.height) / 2));
savePng(og, 'public/og-image.png');
