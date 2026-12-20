import React, { useMemo, useRef, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildLinearGdSteps,
  evaluateRegressionLine,
  generateSyntheticLinearDataset,
  LINEAR_PRESETS,
  solveLeastSquares,
  type ScatterPoint,
} from '../algorithms/linearRegression';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

const SVG_W = 560;
const SVG_H = 340;
const PAD_L = 52;
const PAD_R = 24;
const PAD_T = 22;
const PAD_B = 42;

export const LinearRegressionVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('linear-regression')!;

  const [presetIdx, setPresetIdx] = useState(0);
  const preset = LINEAR_PRESETS[presetIdx];
  const [points, setPoints] = useState<ScatterPoint[]>(() => preset.points);
  const [slope, setSlope] = useState<number>(4.5);
  const [intercept, setIntercept] = useState<number>(36);
  const [learningRate, setLearningRate] = useState<number>(0.015);
  const [gdMode, setGdMode] = useState<boolean>(false);
  const [showSquares, setShowSquares] = useState<boolean>(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [predictX, setPredictX] = useState<number>(6);
  const [seedCounter, setSeedCounter] = useState<number>(101);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const gdSteps = useMemo(
    () => (gdMode ? buildLinearGdSteps(points, slope, intercept, learningRate, 35) : []),
    [gdMode, points, slope, intercept, learningRate],
  );

  const engine = useSimulationEngine({
    steps: gdSteps,
    baseIntervalMs: 320,
  });

  const activeSlope =
    gdMode && engine.currentStep ? engine.currentStep.state.slope : slope;
  const activeIntercept =
    gdMode && engine.currentStep ? engine.currentStep.state.intercept : intercept;

  const ols = useMemo(() => solveLeastSquares(points), [points]);
  const metrics = useMemo(
    () => evaluateRegressionLine(points, activeSlope, activeIntercept),
    [points, activeSlope, activeIntercept],
  );

  const [xMin, xMax] = preset.xRange;
  const [yMin, yMax] = preset.yRange;

  const toPxX = (x: number) => PAD_L + ((x - xMin) / (xMax - xMin)) * (SVG_W - PAD_L - PAD_R);
  const toPxY = (y: number) => SVG_H - PAD_B - ((y - yMin) / (yMax - yMin)) * (SVG_H - PAD_T - PAD_B);
  const fromClientCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((clientY - rect.top) / rect.height) * SVG_H;
    const rawX = xMin + ((sx - PAD_L) / (SVG_W - PAD_L - PAD_R)) * (xMax - xMin);
    const rawY = yMin + ((SVG_H - PAD_B - sy) / (SVG_H - PAD_T - PAD_B)) * (yMax - yMin);
    return {
      x: Number(Math.max(xMin, Math.min(xMax, rawX)).toFixed(2)),
      y: Number(Math.max(yMin, Math.min(yMax, rawY)).toFixed(2)),
    };
  };

  const handleSelectPreset = (idx: number) => {
    const nextP = LINEAR_PRESETS[idx];
    setPresetIdx(idx);
    setPoints(nextP.points);
    setGdMode(false);
    setSlope(Number((((nextP.yRange[1] - nextP.yRange[0]) * 0.5) / (nextP.xRange[1] - nextP.xRange[0])).toFixed(2)));
    setIntercept(Number((nextP.yRange[0] + 10).toFixed(1)));
    setPredictX(Number(((nextP.xRange[0] + nextP.xRange[1]) / 2).toFixed(1)));
  };

  const handleFitBestLine = () => {
    if (!ols.valid) return;
    setGdMode(false);
    setSlope(Number(ols.slope.toFixed(2)));
    setIntercept(Number(ols.intercept.toFixed(2)));
  };

  const handleStartGd = () => {
    setSlope(2.0);
    setIntercept(yMin + 15);
    setGdMode(true);
    engine.replay();
  };

  const handleAddOutlier = () => {
    setGdMode(false);
    setPoints((prev) => [
      ...prev.slice(0, 24),
      {
        id: `out_${Date.now()}`,
        x: Number((xMax - (xMax - xMin) * 0.12).toFixed(2)),
        y: Number((yMin + (yMax - yMin) * 0.14).toFixed(2)),
      },
    ]);
  };

  const handleReset = () => {
    setGdMode(false);
    setPoints(preset.points);
    setSlope(4.5);
    setIntercept(36);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).dataset.pointId) return;
    const pt = fromClientCoords(e.clientX, e.clientY);
    if (!pt || points.length >= 25) return;
    setGdMode(false);
    setPoints((prev) => [...prev, { id: `pt_${Date.now()}`, x: pt.x, y: pt.y }]);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragId) return;
    const pt = fromClientCoords(e.clientX, e.clientY);
    if (!pt) return;
    setPoints((prev) => prev.map((p) => (p.id === dragId ? { ...p, x: pt.x, y: pt.y } : p)));
  };

  const predictedY = activeSlope * predictX + activeIntercept;

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'lr-beat-error') {
      if (preset.id !== 'study-marks') {
        return { challengeId, passed: false, feedback: 'Switch preset to Study Hours vs Exam Marks first.' };
      }
      if (metrics.mse !== null && metrics.mse < 18) {
        return { challengeId, passed: true, feedback: `Clean fit! Active MSE is ${metrics.mse.toFixed(2)} (< 18.0).` };
      }
      return { challengeId, passed: false, feedback: `Current MSE is ${metrics.mse?.toFixed(2) ?? 'N/A'}. Adjust slope and intercept below 18.0.` };
    }
    if (challengeId === 'lr-fit-with-gd') {
      if (gdMode && metrics.r2 !== null && metrics.r2 >= 0.88) {
        return { challengeId, passed: true, feedback: `Gradient Descent achieved R² = ${metrics.r2.toFixed(3)}!` };
      }
      return { challengeId, passed: false, feedback: 'Enable Gradient Descent Training and advance playback until R² ≥ 0.88.' };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'lr-whatif-outlier',
      title: 'What happens when a single extreme outlier is added?',
      question: 'Suppose one student studied 10.5 hours but accidentally scored 25. Which way does OLS tilt?',
      options: [
        'OLS ignores single points and stays untouched',
        'Squaring residuals pulls the best-fit line noticeably downward toward the outlier',
        'The slope turns completely negative',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setGdMode(false);
        const withOut = [
          ...preset.points,
          { id: 'whatif_outlier', x: Number((xMax * 0.88).toFixed(1)), y: Number((yMin + 5).toFixed(1)) },
        ];
        setPoints(withOut);
        const sol = solveLeastSquares(withOut);
        if (sol.valid) {
          setSlope(Number(sol.slope.toFixed(2)));
          setIntercept(Number(sol.intercept.toFixed(2)));
        }
      },
      restoreBaseline: handleReset,
      explainResult: () =>
        `Adding the outlier raised error drastically because MSE squares distances—pulling the OLS line downward from baseline.`,
    },
    {
      id: 'lr-whatif-constant-x',
      title: 'What happens if all X values are identical?',
      question: 'If every student studied exactly 5 hours with different marks, can OLS solve a unique slope?',
      options: [
        'Yes, slope defaults to 1.0',
        'No — zero X variance makes the OLS denominator Σ(x - x̄)² equal zero',
        'R² becomes 1.00 automatically',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setGdMode(false);
        const midX = Number(((xMin + xMax) / 2).toFixed(1));
        setPoints([
          { id: 'cx1', x: midX, y: yMin + 15 },
          { id: 'cx2', x: midX, y: yMin + 35 },
          { id: 'cx3', x: midX, y: yMin + 55 },
        ]);
      },
      restoreBaseline: handleReset,
      explainResult: () =>
        `All points form a vertical line at X=${((xMin + xMax) / 2).toFixed(1)}: OLS catches zero variance in X cleanly without dividing by zero.`,
    },
  ];

  const lossHistory = gdMode && engine.currentStep ? engine.currentStep.state.lossHistory : [];

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D]">
        <span>{preset.label} · Click empty plot to add points, drag dots to move</span>
        <span>{points.length}/25 points</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="w-full h-auto rounded-[12px] border border-[#DCE4DF] bg-white touch-none select-none cursor-crosshair"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={() => setDragId(null)}
        onPointerLeave={() => setDragId(null)}
        role="img"
        aria-label="Interactive Linear Regression scatter plot"
      >
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const gy = PAD_T + t * (SVG_H - PAD_T - PAD_B);
          const gx = PAD_L + t * (SVG_W - PAD_L - PAD_R);
          const labelY = Math.round(yMax - t * (yMax - yMin));
          const labelX = Number((xMin + t * (xMax - xMin)).toFixed(1));
          return (
            <g key={t}>
              <line x1={PAD_L} y1={gy} x2={SVG_W - PAD_R} y2={gy} stroke="#F1F5F9" strokeWidth="1" />
              <line x1={gx} y1={PAD_T} x2={gx} y2={SVG_H - PAD_B} stroke="#F1F5F9" strokeWidth="1" />
              <text x={PAD_L - 6} y={gy + 4} textAnchor="end" fontSize="10" fill="#52615D">
                {labelY}
              </text>
              <text x={gx} y={SVG_H - PAD_B + 15} textAnchor="middle" fontSize="10" fill="#52615D">
                {labelX}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={PAD_L} y1={SVG_H - PAD_B} x2={SVG_W - PAD_R} y2={SVG_H - PAD_B} stroke="#CBD5E1" strokeWidth="1.5" />
        <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={SVG_H - PAD_B} stroke="#CBD5E1" strokeWidth="1.5" />
        <text x={(PAD_L + SVG_W - PAD_R) / 2} y={SVG_H - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="#14213D">
          {preset.xLabel}
        </text>
        <text
          x={14}
          y={(PAD_T + SVG_H - PAD_B) / 2}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#14213D"
          transform={`rotate(-90 14 ${(PAD_T + SVG_H - PAD_B) / 2})`}
        >
          {preset.yLabel}
        </text>

        {/* Optional Squared Error visual boxes + Residual dashed lines */}
        {points.map((p) => {
          const px = toPxX(p.x);
          const py = toPxY(p.y);
          const predY = activeSlope * p.x + activeIntercept;
          const predPxY = toPxY(predY);
          const diffPx = Math.abs(py - predPxY);
          const boxTop = Math.min(py, predPxY);
          return (
            <g key={`res_${p.id}`}>
              {showSquares ? (
                <rect
                  x={px}
                  y={boxTop}
                  width={Math.min(diffPx, 70)}
                  height={diffPx}
                  fill="#FFF0E3"
                  fillOpacity="0.65"
                  stroke="#E8C5AB"
                  strokeWidth="1"
                />
              ) : null}
              <line
                x1={px}
                y1={py}
                x2={px}
                y2={predPxY}
                stroke="#B45309"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
            </g>
          );
        })}

        {/* Active Prediction Line */}
        <line
          x1={toPxX(xMin)}
          y1={toPxY(activeSlope * xMin + activeIntercept)}
          x2={toPxX(xMax)}
          y2={toPxY(activeSlope * xMax + activeIntercept)}
          stroke="#086B57"
          strokeWidth="3"
          className="transition-all duration-150"
        />

        {/* Optimal OLS Ghost Reference if manual differs */}
        {ols.valid && !gdMode ? (
          <line
            x1={toPxX(xMin)}
            y1={toPxY(ols.slope * xMin + ols.intercept)}
            x2={toPxX(xMax)}
            y2={toPxY(ols.slope * xMax + ols.intercept)}
            stroke="#94A3B8"
            strokeWidth="1.4"
            strokeDasharray="5 5"
          />
        ) : null}

        {/* Data Points */}
        {points.map((p) => (
          <circle
            key={p.id}
            data-point-id={p.id}
            cx={toPxX(p.x)}
            cy={toPxY(p.y)}
            r="6.5"
            fill="#14213D"
            stroke="#FFFFFF"
            strokeWidth="2"
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              setGdMode(false);
              setDragId(p.id);
            }}
          />
        ))}
      </svg>

      {lossHistory.length > 1 ? (
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-[#52615D]">
            <span>Gradient Descent Loss Curve (MSE)</span>
            <span>Latest: {lossHistory[lossHistory.length - 1]}</span>
          </div>
          <svg viewBox="0 0 320 68" className="w-full h-16" aria-label="MSE training loss curve">
            {(() => {
              const maxL = Math.max(...lossHistory, 1);
              const minL = Math.min(...lossHistory, 0);
              const span = Math.max(0.1, maxL - minL);
              const d = lossHistory
                .map((v, i) => {
                  const x = 8 + (i / Math.max(1, lossHistory.length - 1)) * 304;
                  const y = 60 - ((v - minL) / span) * 50;
                  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                })
                .join(' ');
              return <path d={d} fill="none" stroke="#086B57" strokeWidth="2.5" />;
            })()}
          </svg>
        </div>
      ) : null}
    </div>
  );

  const legendContent = (
    <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono">
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3 h-3 rounded-full bg-[#14213D] inline-block" /> Observed point
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-4 h-0.5 bg-[#086B57] inline-block" /> Active line
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-4 h-0.5 border-t-2 border-dashed border-[#B45309] inline-block" /> Residual error
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-4 h-0.5 border-t-2 border-dashed border-[#94A3B8] inline-block" /> True OLS optimum
      </span>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3.5 text-xs">
      <label className="block space-y-1">
        <span className="font-bold text-[#14213D]">Dataset Preset</span>
        <select
          value={presetIdx}
          onChange={(e) => handleSelectPreset(Number(e.target.value))}
          className="w-full rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 text-xs font-semibold text-[#14213D] min-h-[38px]"
        >
          {LINEAR_PRESETS.map((p, idx) => (
            <option key={p.id} value={idx}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Slope (m)</span>
          <span className="font-mono text-[#086B57]">{activeSlope.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={-5}
          max={16}
          step={0.1}
          value={Math.max(-5, Math.min(16, activeSlope))}
          onChange={(e) => {
            setGdMode(false);
            setSlope(Number(e.target.value));
          }}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Intercept (b)</span>
          <span className="font-mono text-[#086B57]">{activeIntercept.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min={-20}
          max={90}
          step={0.5}
          value={Math.max(-20, Math.min(90, activeIntercept))}
          onChange={(e) => {
            setGdMode(false);
            setIntercept(Number(e.target.value));
          }}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="flex items-center gap-2 font-semibold text-[#14213D] cursor-pointer">
        <input
          type="checkbox"
          checked={showSquares}
          onChange={(e) => setShowSquares(e.target.checked)}
          className="accent-[#086B57]"
        />
        <span>Visualise Squared Error Regions</span>
      </label>

      <div className="flex flex-wrap gap-2 pt-1">
        <PrimaryButton size="sm" onClick={handleFitBestLine} disabled={!ols.valid}>
          Fit Best Line (OLS)
        </PrimaryButton>
        <SecondaryButton size="sm" onClick={handleStartGd}>
          Train via Gradient Descent
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={handleAddOutlier}>
          + Add Outlier
        </SecondaryButton>
        <SecondaryButton
          size="sm"
          onClick={() => {
            const nextSeed = seedCounter + 17;
            setSeedCounter(nextSeed);
            setGdMode(false);
            setPoints(generateSyntheticLinearDataset(preset, nextSeed));
          }}
        >
          New Synthetic Data
        </SecondaryButton>
        <SecondaryButton
          size="sm"
          onClick={() => {
            setGdMode(false);
            setPoints((prev) => prev.slice(0, -1));
          }}
          disabled={points.length === 0}
        >
          Remove Last Point
        </SecondaryButton>
      </div>

      {gdMode ? (
        <label className="block space-y-1 pt-2 border-t border-[#DCE4DF]">
          <div className="flex justify-between font-bold text-[#14213D]">
            <span>GD Learning Rate (α)</span>
            <span className="font-mono text-[#086B57]">{learningRate.toFixed(3)}</span>
          </div>
          <input
            type="range"
            min={0.002}
            max={0.045}
            step={0.002}
            value={learningRate}
            onChange={(e) => setLearningRate(Number(e.target.value))}
            className="w-full accent-[#086B57]"
          />
        </label>
      ) : null}

      <div className="pt-2 border-t border-[#DCE4DF] space-y-1.5">
        <p className="font-bold text-[#14213D]">Predict Y from Custom X</p>
        <div className="flex items-center gap-2">
          <input
            type="number"
            step={0.5}
            value={predictX}
            onChange={(e) => setPredictX(Number(e.target.value))}
            aria-label="Input X for prediction"
            className="w-24 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 font-mono text-xs text-[#14213D]"
          />
          <span className="font-mono text-xs text-[#086B57] font-bold">
            -&gt; Predicted Y = {Number.isFinite(predictedY) ? predictedY.toFixed(2) : 'N/A'}
          </span>
        </div>
      </div>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-2.5">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 font-mono text-xs sm:text-sm font-bold text-[#14213D]">
        ŷ = {activeSlope.toFixed(2)}·x {activeIntercept >= 0 ? '+' : '-'} {Math.abs(activeIntercept).toFixed(2)}
      </div>

      {!ols.valid ? (
        <div className="rounded-[10px] border border-[#E8C5AB] bg-[#FFF0E3] p-2.5 text-xs text-[#9A3412] font-semibold">
          {ols.reason}
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">MSE</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {metrics.mse !== null ? metrics.mse.toFixed(2) : '—'}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">MAE</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {metrics.mae !== null ? metrics.mae.toFixed(2) : '—'}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">R² Score</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {metrics.r2 !== null ? metrics.r2.toFixed(3) : 'Undefined'}
          </p>
        </div>
      </div>

      {ols.valid ? (
        <p className="text-[11px] font-mono text-[#52615D]">
          Optimal OLS reference: m={ols.slope.toFixed(2)}, b={ols.intercept.toFixed(2)}
        </p>
      ) : null}
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={legendContent}
      controlsContent={controlsContent}
      understandControlsContent={
        <div className="space-y-3 text-xs">
          <p className="text-[#334155]">
            Slide Slope &amp; Intercept slowly, or click <strong>Fit Best Line (OLS)</strong> to see the mathematical optimum immediately.
          </p>
          <PrimaryButton size="sm" onClick={handleFitBestLine} disabled={!ols.valid}>
            Fit Best Line (OLS)
          </PrimaryButton>
          <SecondaryButton size="sm" onClick={handleStartGd}>
            Watch Gradient Descent Fit
          </SecondaryButton>
        </div>
      }
      liveCalculationContent={liveCalculationContent}
      engine={gdMode ? engine : undefined}
      currentStep={gdMode ? engine.currentStep : null}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{
        preset: preset.id,
        slope: Number(activeSlope.toFixed(2)),
        intercept: Number(activeIntercept.toFixed(2)),
        points: points.length,
      }}
      currentSnapshotMetrics={{
        MSE: metrics.mse !== null ? metrics.mse.toFixed(2) : 'N/A',
        MAE: metrics.mae !== null ? metrics.mae.toFixed(2) : 'N/A',
        R2: metrics.r2 !== null ? metrics.r2.toFixed(3) : 'N/A',
      }}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
