import React, { useMemo, useRef, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildSvmSteps,
  solveLinearSvm,
  SVM_PRESETS,
  type SvmPoint,
  type SvmPresetId,
} from '../algorithms/svmVisualiser';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

const SVG_W = 540;
const SVG_H = 380;
const PAD = 38;

function lineEndpointsForLevel(w1: number, w2: number, b: number, level: number) {
  // Solve w1*x + w2*y + b = level across [0, 10]
  if (Math.abs(w2) > 1e-4) {
    const x1 = 0;
    const y1 = (level - b - w1 * x1) / w2;
    const x2 = 10;
    const y2 = (level - b - w1 * x2) / w2;
    return { x1, y1, x2, y2 };
  }
  if (Math.abs(w1) > 1e-4) {
    const x = (level - b) / w1;
    return { x1: x, y1: 0, x2: x, y2: 10 };
  }
  return null;
}

export const SvmVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('svm')!;
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [preset, setPreset] = useState<SvmPresetId>('overlapping');
  const [points, setPoints] = useState<SvmPoint[]>(SVM_PRESETS.overlapping.points);
  const [cParam, setCParam] = useState<number>(1.0);
  const [tool, setTool] = useState<'add-pos' | 'add-neg' | 'remove'>('add-pos');

  const steps = useMemo(() => buildSvmSteps(points, cParam, 24), [points, cParam]);
  const engine = useSimulationEngine({ steps, baseIntervalMs: 180 });
  const activeState = engine.currentStep?.state ?? steps[steps.length - 1].state;

  // Low vs High C side-by-side comparison
  const lowCState = useMemo(() => solveLinearSvm(points, 0.2), [points]);
  const highCState = useMemo(() => solveLinearSvm(points, 10.0), [points]);

  const toPxX = (x: number) => PAD + (x / 10) * (SVG_W - 2 * PAD);
  const toPxY = (y: number) => SVG_H - PAD - (y / 10) * (SVG_H - 2 * PAD);

  const handleLoadPreset = (id: SvmPresetId) => {
    setPreset(id);
    setPoints(SVM_PRESETS[id].points.map((p) => ({ ...p })));
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((e.clientY - rect.top) / rect.height) * SVG_H;
    const x = Number((((sx - PAD) / (SVG_W - 2 * PAD)) * 10).toFixed(2));
    const y = Number((((SVG_H - PAD - sy) / (SVG_H - 2 * PAD)) * 10).toFixed(2));
    if (x < 0 || x > 10 || y < 0 || y > 10) return;

    if (tool === 'remove') {
      let nearestIdx = -1;
      let bestDist = 0.75;
      points.forEach((p, idx) => {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = idx;
        }
      });
      if (nearestIdx >= 0 && points.length > 4) {
        setPoints((prev) => prev.filter((_, i) => i !== nearestIdx));
      }
      return;
    }

    const label: 1 | -1 = tool === 'add-pos' ? 1 : -1;
    setPoints((prev) => [...prev, { id: `u-${Date.now()}`, x, y, label }]);
  };

  const handleReset = () => {
    setPreset('overlapping');
    setPoints(SVM_PRESETS.overlapping.points.map((p) => ({ ...p })));
    setCParam(1.0);
    engine.replay();
  };

  const centerLine = lineEndpointsForLevel(activeState.w1, activeState.w2, activeState.b, 0);
  const plusMargin = lineEndpointsForLevel(activeState.w1, activeState.w2, activeState.b, 1);
  const minusMargin = lineEndpointsForLevel(activeState.w1, activeState.w2, activeState.b, -1);

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'svm-widen-margin') {
      const ok =
        (preset === 'overlapping' || preset === 'outlier') &&
        cParam <= 0.5 &&
        activeState.marginWidth >= 1.2 &&
        activeState.accuracy >= 0.85;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Widened margin to ${activeState.marginWidth.toFixed(2)} units with ${Math.round(
              activeState.accuracy * 100,
            )}% accuracy!`
          : `Current C=${cParam.toFixed(2)}, margin=${activeState.marginWidth.toFixed(
              2,
            )}, acc=${Math.round(activeState.accuracy * 100)}%. Lower C ≤ 0.5 on Overlapping or Outlier preset.`,
      };
    }
    if (challengeId === 'svm-strict-c') {
      const ok = cParam >= 5.0;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `High penalty C=${cParam.toFixed(1)} tightened margin width to ${activeState.marginWidth.toFixed(2)} with ${activeState.violationIds.length} violations.`
          : `Current C=${cParam.toFixed(2)}. Slide C up to ≥ 5.0 to tighten margin penalties.`,
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'svm-c-extreme',
      title: 'What happens if C increases from 0.3 to 12.0 on noisy data?',
      question: 'Raising regularisation parameter C makes hinge-loss violations 40× more expensive:',
      options: [
        'Margin widens and ignores outliers completely',
        'Margin narrows tightly to reduce slack violations near the boundary',
        'Support vectors disappear completely',
      ],
      correctAnswerIndex: 1,
      applyModification: () => setCParam(12.0),
      restoreBaseline: () => setCParam(0.3),
      explainResult: () =>
        `At C=${cParam.toFixed(1)}, the solver shrinks margin width (${activeState.marginWidth.toFixed(
          2,
        )}) to fight violations (${activeState.violationIds.length}). Lower C tolerates occasional boundary slack for a safer street.`,
    },
  ];

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ['add-pos', 'Add Class +1 (Green)'],
              ['add-neg', 'Add Class -1 (Amber)'],
              ['remove', 'Remove Dot'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={`px-2.5 py-1 rounded-[8px] border font-semibold cursor-pointer ${
                tool === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-[#52615D]">Click canvas to edit points</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        onClick={handleSvgClick}
        className="w-full h-auto rounded-[12px] border border-[#DCE4DF] bg-white cursor-crosshair"
        role="img"
        aria-label="Linear Support Vector Machine margin and support vectors plot"
      >
        <defs>
          <clipPath id="svm-plot-clip">
            <rect x={PAD} y={PAD} width={SVG_W - 2 * PAD} height={SVG_H - 2 * PAD} />
          </clipPath>
        </defs>

        {/* Grid */}
        {[0, 2, 4, 6, 8, 10].map((v) => (
          <g key={v}>
            <line x1={toPxX(v)} y1={PAD} x2={toPxX(v)} y2={SVG_H - PAD} stroke="#F1F5F9" />
            <line x1={PAD} y1={toPxY(v)} x2={SVG_W - PAD} y2={toPxY(v)} stroke="#F1F5F9" />
          </g>
        ))}

        {/* Clipped Margin Street + Hyperplane */}
        <g clipPath="url(#svm-plot-clip)">
          {plusMargin && minusMargin ? (
            <polygon
              points={`${toPxX(plusMargin.x1)},${toPxY(plusMargin.y1)} ${toPxX(plusMargin.x2)},${toPxY(
                plusMargin.y2,
              )} ${toPxX(minusMargin.x2)},${toPxY(minusMargin.y2)} ${toPxX(minusMargin.x1)},${toPxY(
                minusMargin.y1,
              )}`}
              fill="#C4EF91"
              opacity="0.28"
            />
          ) : null}

          {plusMargin ? (
            <line
              x1={toPxX(plusMargin.x1)}
              y1={toPxY(plusMargin.y1)}
              x2={toPxX(plusMargin.x2)}
              y2={toPxY(plusMargin.y2)}
              stroke="#086B57"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
          ) : null}

          {minusMargin ? (
            <line
              x1={toPxX(minusMargin.x1)}
              y1={toPxY(minusMargin.y1)}
              x2={toPxX(minusMargin.x2)}
              y2={toPxY(minusMargin.y2)}
              stroke="#B45309"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
          ) : null}

          {centerLine ? (
            <line
              x1={toPxX(centerLine.x1)}
              y1={toPxY(centerLine.y1)}
              x2={toPxX(centerLine.x2)}
              y2={toPxY(centerLine.y2)}
              stroke="#14213D"
              strokeWidth="2.8"
            />
          ) : null}
        </g>

        {/* Training Examples + Support Vector Rings */}
        {points.map((pt) => {
          const cx = toPxX(pt.x);
          const cy = toPxY(pt.y);
          const isSv = activeState.supportVectorIds.includes(pt.id);
          const isMis = activeState.misclassifiedIds.includes(pt.id);
          return (
            <g key={pt.id}>
              {isSv ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r="10.5"
                  fill="none"
                  stroke={isMis ? '#DC2626' : '#14213D'}
                  strokeWidth="2.2"
                  strokeDasharray={isMis ? undefined : '3 2'}
                />
              ) : null}
              <circle
                cx={cx}
                cy={cy}
                r="6"
                fill={pt.label === 1 ? '#086B57' : '#B45309'}
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
            </g>
          );
        })}

        <rect
          x={PAD}
          y={PAD}
          width={SVG_W - 2 * PAD}
          height={SVG_H - 2 * PAD}
          fill="none"
          stroke="#DCE4DF"
        />
      </svg>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Dataset Preset</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SVM_PRESETS) as SvmPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleLoadPreset(id)}
              className={`px-2.5 py-1 rounded-[8px] border font-semibold cursor-pointer ${
                preset === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {SVM_PRESETS[id].name}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Regularisation Parameter C</span>
          <span className="font-mono text-[#086B57]">{cParam.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={12}
          step={0.1}
          value={cParam}
          onChange={(e) => setCParam(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
        <p className="text-[11px] text-[#52615D]">
          Low C = wider soft street · High C = strict error penalty
        </p>
      </label>

      <SecondaryButton size="sm" onClick={handleReset} className="w-full">
        Reset SVM &amp; Replay Solver
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 font-mono text-xs space-y-1">
        <p className="text-[#52615D]">Decision Hyperplane:</p>
        <p className="font-extrabold text-[#14213D]">
          {activeState.w1.toFixed(2)}·x₁ + {activeState.w2.toFixed(2)}·x₂ + {activeState.b.toFixed(2)} = 0
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Margin Width (2/||w||)</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {activeState.marginWidth.toFixed(2)}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Accuracy</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {Math.round(activeState.accuracy * 100)}%
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Support Vectors</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {activeState.supportVectorIds.length}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#E8C5AB] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Margin Violations</p>
          <p className="text-sm font-extrabold text-[#9A3412]">
            {activeState.violationIds.length}
          </p>
        </div>
      </div>
    </div>
  );

  const extraComparisonSection = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3.5 space-y-1">
        <p className="font-bold text-[#086B57]">Soft Margin (C = 0.2)</p>
        <p className="text-[#14213D]">
          Margin Width: <strong>{lowCState.marginWidth.toFixed(2)}</strong> · Violations:{' '}
          <strong>{lowCState.violationIds.length}</strong> · Acc:{' '}
          <strong>{Math.round(lowCState.accuracy * 100)}%</strong>
        </p>
      </div>
      <div className="rounded-[12px] border border-[#E8C5AB] bg-[#FFF0E3]/60 p-3.5 space-y-1">
        <p className="font-bold text-[#9A3412]">Strict Margin (C = 10.0)</p>
        <p className="text-[#14213D]">
          Margin Width: <strong>{highCState.marginWidth.toFixed(2)}</strong> · Violations:{' '}
          <strong>{highCState.violationIds.length}</strong> · Acc:{' '}
          <strong>{Math.round(highCState.accuracy * 100)}%</strong>
        </p>
      </div>
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={
        <div className="flex flex-wrap gap-4 text-[11px] font-mono">
          <span>Solid black = Hyperplane</span>
          <span>Green band = Margin street (±1)</span>
          <span>Dashed ring = Support Vector</span>
          <span>Red ring = Misclassified</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{ preset, C: Number(cParam.toFixed(2)), points: points.length }}
      currentSnapshotMetrics={{
        Margin: activeState.marginWidth.toFixed(2),
        SupportVectors: activeState.supportVectorIds.length,
        Accuracy: `${Math.round(activeState.accuracy * 100)}%`,
      }}
      whatIfScenarios={whatIfScenarios}
      extraComparisonSection={extraComparisonSection}
    />
  );
};
