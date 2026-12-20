import { mark, Step, Next } from "../components/Journey";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Undo2, Shuffle, PencilLine } from "lucide-react";
import {
  preprocessRgbaTo28x28,
  type PreprocessedDigitPreview,
} from "../utilities/canvasPreprocessing";

interface DigitCanvasProps {
  onPreviewChange: (preview: PreprocessedDigitPreview) => void;
}

const CANVAS_SIZE = 280;
const WIDTH = 360;

export const DigitCanvas: React.FC<DigitCanvasProps> = ({
  onPreviewChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const [brushWidth, setBrushWidth] = useState<number>(20);
  const [blank, setBlank] = useState(true);
  const [history, setHistory] = useState<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const resetWhiteCanvas = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, WIDTH, CANVAS_SIZE);
  }, []);

  const updatePreview = useCallback(() => {
    const canvas = canvasRef.current;
    const previewCanvas = previewCanvasRef.current;
    if (!canvas || !previewCanvas) return;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const pCtx = previewCanvas.getContext("2d");
    if (!ctx || !pCtx) return;

    const imageData = ctx.getImageData(0, 0, WIDTH, CANVAS_SIZE);
    const preview = preprocessRgbaTo28x28(imageData.data, WIDTH, CANVAS_SIZE, {
      inkOnDark: false,
    });

    // Draw 28x28 normalized grayscale visualization onto previewCanvas (140x140 scaled crisp)
    pCtx.fillStyle = "#ffffff";
    pCtx.fillRect(0, 0, 140, 140);
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 28; x++) {
        const val = preview.pixels28x28[y * 28 + x];
        if (val > 0) {
          const shade = Math.round(255 - val * 232);
          pCtx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
          pCtx.fillRect(x * 5, y * 5, 5, 5);
        }
      }
    }

    setBlank(!preview.hasInk);
    onPreviewChange(preview);
  }, [onPreviewChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    resetWhiteCanvas(ctx);
    updatePreview();
  }, [resetWhiteCanvas, updatePreview]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    mark(0);
    if (sample.current) {
      resetWhiteCanvas(ctx);
      sample.current = false;
      setHistory([]);
    }
    // Save snapshot before stroke for Undo
    const snapshot = ctx.getImageData(0, 0, WIDTH, CANVAS_SIZE);
    setHistory((prev) => [...prev.slice(-19), snapshot]);

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;

    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    updatePreview();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = brushWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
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
    } catch {
      // Ignore if pointer capture already released
    }
    updatePreview();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || history.length === 0) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const previous = history[history.length - 1];
    ctx.putImageData(previous, 0, 0);
    setHistory((prev) => prev.slice(0, -1));
    updatePreview();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    sample.current = false;
    setHistory([]);
    resetWhiteCanvas(ctx);
    updatePreview();
  };

  const sample = useRef(false),
    idx = useRef(-1);
  function example(i: number) {
    const ctx = canvasRef.current!.getContext("2d")!;
    resetWhiteCanvas(ctx);
    sample.current = true;
    idx.current = i;
    setHistory([]);
    const d = [
      "M60 65 Q136 53 219 59 Q154 132 116 226",
      "M78 97 C77 18 229 27 202 116 Q194 143 70 219 Q179 209 213 219",
      "M153 56 C37 45 50 245 151 224 C236 200 233 41 149 56",
      "M130 60 L137 226",
      "M68 73 Q209 17 180 102 L123 137 C279 101 184 277 74 211",
    ];
    ctx.strokeStyle = "#172550";
    ctx.lineWidth = 22;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.save();
    ctx.translate(40, 0);
    ctx.stroke(new Path2D(d[i]));
    ctx.restore();
    updatePreview();
  }
  return (
    <div className="paper pad">
      <div className="row">
        <strong>
          <PencilLine size={18} /> Drawing pad
        </strong>
        <div className="actions">
          <button
            disabled={!history.length}
            onClick={handleUndo}
            aria-label="Undo stroke"
          >
            <Undo2 size={17} />
          </button>
          <button onClick={handleClear}>
            <Eraser size={16} />
            Clear
          </button>
        </div>
      </div>
      <div className="sheet">
        {blank && (
          <div className="drawHere">
            <PencilLine size={26} />
            Draw here
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={280}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="Write one digit"
        />
        <div className="pixel" hidden={blank}>
          <canvas ref={previewCanvasRef} width={140} height={140} />
          28 × 28
        </div>
      </div>
      <div className="row brush">
        <label>
          Brush{" "}
          <input
            type="range"
            min="12"
            max="32"
            value={brushWidth}
            onChange={(e) => setBrushWidth(+e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            mark(0);
            example((idx.current + 1) % 5);
          }}
        >
          <Shuffle size={16} />
          Try a sample
        </button>
      </div>
    </div>
  );
};
