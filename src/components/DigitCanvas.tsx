import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PencilLine, Redo2, Undo2 } from 'lucide-react';
import {
  preprocessRgbaTo28x28,
  type PreprocessedDigitPreview,
} from '../utilities/canvasPreprocessing';
import { IconButton, SecondaryButton, Slider } from './ui/DesignSystem';

export interface DigitPipelineSnapshots {
  preview: PreprocessedDigitPreview;
  originalDataUrl: string;
  grayscaleDataUrl: string;
  centeredDataUrl: string;
  grid28DataUrl: string;
}

interface DigitCanvasProps {
  onSnapshotChange: (snapshot: DigitPipelineSnapshots) => void;
  onUserInteract?: () => void;
}

const CANVAS_HEIGHT = 280;
const CANVAS_WIDTH = 360;

const DIGIT_PATHS: Record<number, string> = {
  0: 'M150 56 C70 52 70 226 150 226 C230 226 230 52 150 56',
  1: 'M112 82 L148 56 L148 224 M110 224 L188 224',
  2: 'M82 95 C84 36 220 40 202 114 Q190 148 76 220 L214 220',
  3: 'M88 72 Q195 45 190 108 Q185 136 122 138 Q198 142 195 194 Q192 234 86 214',
  4: 'M176 224 L176 56 L78 166 L216 166',
  5: 'M198 60 L102 60 L96 132 Q198 118 202 178 Q204 232 94 216',
  6: 'M186 64 C116 58 84 146 96 196 C108 238 206 232 204 172 C202 126 112 128 96 172',
  7: 'M76 64 L214 64 Q154 134 122 224',
  8: 'M148 136 C96 126 96 58 148 58 C200 58 200 126 148 136 C86 146 86 224 148 224 C210 224 210 146 148 136',
  9: 'M196 116 C188 162 94 160 94 104 C94 52 196 52 198 106 L192 178 Q186 228 106 220',
};

function renderPreviewToDataUrl(pixels: number[]): string {
  const c = document.createElement('canvas');
  c.width = 140;
  c.height = 140;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 140, 140);
  for (let y = 0; y < 28; y++) {
    for (let x = 0; x < 28; x++) {
      const val = pixels[y * 28 + x];
      if (val > 0) {
        const shade = Math.round(255 - val * 235);
        ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
        ctx.fillRect(x * 5, y * 5, 5, 5);
      }
    }
  }
  return c.toDataURL('image/png');
}

function renderGrayscaleDataUrl(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): string {
  const c = document.createElement('canvas');
  c.width = 112;
  c.height = 88;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const tmp = document.createElement('canvas');
  tmp.width = width;
  tmp.height = height;
  const tCtx = tmp.getContext('2d');
  if (!tCtx) return '';
  const gray = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const lum = Math.round(
      0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2],
    );
    gray[i] = lum;
    gray[i + 1] = lum;
    gray[i + 2] = lum;
    gray[i + 3] = rgba[i + 3];
  }
  tCtx.putImageData(new ImageData(gray, width, height), 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 112, 88);
  ctx.drawImage(tmp, 0, 0, 112, 88);
  return c.toDataURL('image/png');
}

function renderCenteredCropDataUrl(
  sourceCanvas: HTMLCanvasElement,
  box: PreprocessedDigitPreview['boundingBox'],
): string {
  const c = document.createElement('canvas');
  c.width = 112;
  c.height = 112;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 112, 112);
  if (!box) return c.toDataURL('image/png');

  const bw = Math.max(1, box.maxX - box.minX + 1);
  const bh = Math.max(1, box.maxY - box.minY + 1);
  const maxDim = Math.max(bw, bh);
  const target = 80;
  const scale = target / maxDim;
  const dw = bw * scale;
  const dh = bh * scale;
  const dx = (112 - dw) / 2;
  const dy = (112 - dh) / 2;
  ctx.drawImage(sourceCanvas, box.minX, box.minY, bw, bh, dx, dy, dw, dh);
  return c.toDataURL('image/png');
}

export const DigitCanvas: React.FC<DigitCanvasProps> = ({
  onSnapshotChange,
  onUserInteract,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const [brushWidth, setBrushWidth] = useState<number>(20);
  const [blank, setBlank] = useState(true);
  const [undoStack, setUndoStack] = useState<ImageData[]>([]);
  const [redoStack, setRedoStack] = useState<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const sampleModeRef = useRef(false);
  const onSnapshotChangeRef = useRef(onSnapshotChange);
  onSnapshotChangeRef.current = onSnapshotChange;

  const resetWhiteCanvas = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }, []);

  const updatePreview = useCallback(() => {
    const canvas = canvasRef.current;
    const previewCanvas = previewCanvasRef.current;
    if (!canvas || !previewCanvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const pCtx = previewCanvas.getContext('2d');
    if (!ctx || !pCtx) return;

    const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const preview = preprocessRgbaTo28x28(
      imageData.data,
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
      { inkOnDark: false },
    );

    pCtx.fillStyle = '#ffffff';
    pCtx.fillRect(0, 0, 140, 140);
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 28; x++) {
        const val = preview.pixels28x28[y * 28 + x];
        if (val > 0) {
          const shade = Math.round(255 - val * 235);
          pCtx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
          pCtx.fillRect(x * 5, y * 5, 5, 5);
        }
      }
    }

    setBlank(!preview.hasInk);
    onSnapshotChangeRef.current({
      preview,
      originalDataUrl: preview.hasInk ? canvas.toDataURL('image/png') : '',
      grayscaleDataUrl: preview.hasInk
        ? renderGrayscaleDataUrl(imageData.data, CANVAS_WIDTH, CANVAS_HEIGHT)
        : '',
      centeredDataUrl: preview.hasInk
        ? renderCenteredCropDataUrl(canvas, preview.boundingBox)
        : '',
      grid28DataUrl: preview.hasInk
        ? renderPreviewToDataUrl(preview.pixels28x28)
        : '',
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    resetWhiteCanvas(ctx);
    updatePreview();
  }, [resetWhiteCanvas, updatePreview]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * CANVAS_WIDTH) / rect.width,
      y: ((e.clientY - rect.top) * CANVAS_HEIGHT) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    onUserInteract?.();
    if (sampleModeRef.current) {
      resetWhiteCanvas(ctx);
      sampleModeRef.current = false;
      setUndoStack([]);
      setRedoStack([]);
    }

    const snapshot = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    setUndoStack((prev) => [...prev.slice(-19), snapshot]);
    setRedoStack([]);

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;

    ctx.fillStyle = '#14213D';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    updatePreview();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    ctx.strokeStyle = '#14213D';
    ctx.lineWidth = brushWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
    updatePreview();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {}
    updatePreview();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || undoStack.length === 0) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const previous = undoStack[undoStack.length - 1];
    ctx.putImageData(previous, 0, 0);
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-19), current]);
    updatePreview();
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    if (!canvas || redoStack.length === 0) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const next = redoStack[redoStack.length - 1];
    ctx.putImageData(next, 0, 0);
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-19), current]);
    updatePreview();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (!blank) {
      setUndoStack((prev) => [...prev.slice(-19), current]);
    }
    setRedoStack([]);
    sampleModeRef.current = false;
    resetWhiteCanvas(ctx);
    updatePreview();
  };

  const drawExampleDigit = (digit: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    onUserInteract?.();
    const current = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    setUndoStack((prev) => [...prev.slice(-19), current]);
    setRedoStack([]);

    resetWhiteCanvas(ctx);
    sampleModeRef.current = true;
    ctx.strokeStyle = '#14213D';
    ctx.lineWidth = Math.max(18, brushWidth);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(32, 0);
    ctx.stroke(new Path2D(DIGIT_PATHS[digit]));
    ctx.restore();
    updatePreview();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[#14213D]">
          <PencilLine className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
          <span>Drawing Pad</span>
        </span>
        <div className="flex items-center gap-1.5">
          <IconButton
            label="Undo stroke"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
          >
            <Undo2 className="w-4 h-4" aria-hidden="true" />
          </IconButton>
          <IconButton
            label="Redo stroke"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
          >
            <Redo2 className="w-4 h-4" aria-hidden="true" />
          </IconButton>
          <SecondaryButton size="sm" onClick={handleClear}>
            <Eraser className="w-4 h-4" aria-hidden="true" />
            <span>Clear</span>
          </SecondaryButton>
        </div>
      </div>

      {/* Dotted Mint Canvas Frame */}
      <div className="dotted-mint rounded-[16px] border border-[#BCD2C7] p-3 flex justify-center">
        <div className="relative w-full max-w-[360px] rounded-[12px] border border-[#14213D]/20 bg-white overflow-hidden shadow-xs">
          {blank ? (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center gap-2 text-[#52615D]">
              <PencilLine className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              <span className="text-sm font-semibold">
                Draw a single digit (0–9) here
              </span>
            </div>
          ) : null}
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label="Write one handwritten digit"
            className="w-full h-auto block touch-none cursor-crosshair bg-white"
          />
          <div
            hidden={blank}
            className="absolute bottom-2 right-2 bg-white border border-[#DCE4DF] rounded-[8px] p-1 text-center pointer-events-none shadow-xs"
          >
            <canvas
              ref={previewCanvasRef}
              width={140}
              height={140}
              className="w-12 h-12 rounded"
            />
            <span className="block text-[10px] font-mono text-[#52615D]">
              28×28
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <Slider
          label="Brush size"
          value={brushWidth}
          min={12}
          max={32}
          unit="px"
          onChange={setBrushWidth}
        />
        <p className="text-xs text-[#52615D] sm:text-right">
          Mouse, touch &amp; stylus supported
        </p>
      </div>

      <div className="space-y-2 pt-2 border-t border-[#DCE4DF]">
        <p className="text-xs font-semibold text-[#52615D]">
          Or try an example digit (0–9):
        </p>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <button
              key={d}
              type="button"
              aria-label={`Load example digit ${d}`}
              onClick={() => drawExampleDigit(d)}
              className="py-2 rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] hover:bg-[#E8F6F0] hover:border-[#086B57] text-xs font-mono font-bold text-[#14213D] min-h-[40px] transition-colors cursor-pointer"
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
