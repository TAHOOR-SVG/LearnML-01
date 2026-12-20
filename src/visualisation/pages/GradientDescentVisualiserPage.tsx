import React, { lazy, Suspense, useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  GD_PRESETS,
  LOSS_SURFACES,
  runGradientDescentTrajectory,
  type LossSurfaceId,
} from '../algorithms/gradientDescent';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

const LazyGradientSurface3D = lazy(() =>
  import('../components/GradientSurface3D').then((m) => ({ default: m.GradientSurface3D })),
);

export const GradientDescentVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('gradient-descent')!;

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [surfaceId, setSurfaceId] = useState<LossSurfaceId>('quadratic');
  const [learningRate, setLearningRate] = useState<number>(0.18);
  const [compareLr, setCompareLr] = useState<number>(0.72);
  const [momentum, setMomentum] = useState<number>(0.3);
  const [startX, setStartX] = useState<number>(-2.2);
  const [startY, setStartY] = useState<number>(1.8);
  const [iterations, setIterations] = useState<number>(28);

  const surface = LOSS_SURFACES[surfaceId];
  const steps = useMemo(
    () => runGradientDescentTrajectory(surfaceId, startX, startY, learningRate, momentum, iterations),
    [surfaceId, startX, startY, learningRate, momentum, iterations],
  );
  const compareSteps = useMemo(
    () => runGradientDescentTrajectory(surfaceId, startX, startY, compareLr, 0, iterations),
    [surfaceId, startX, startY, compareLr, iterations],
  );

  const engine = useSimulationEngine({ steps, baseIntervalMs: 360 });
  const active = engine.currentStep?.state ?? steps[steps.length - 1].state;
  const compareTrail = compareSteps[Math.min(engine.currentIndex, compareSteps.length - 1)]?.state.trail ?? [];
  const compareEnd = compareSteps[compareSteps.length - 1]?.state;

  const applyPreset = (presetId: string) => {
    const p = GD_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setSurfaceId(p.surfaceId);
    setLearningRate(p.learningRate);
    setMomentum(p.momentum);
    setStartX(p.startX);
    setStartY(p.startY);
    setIterations(p.iterations);
  };

  const handleReset = () => {
    applyPreset('appropriate');
    engine.reset();
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'gd-smooth-converge') {
      const endState = steps[steps.length - 1].state;
      if (surfaceId === 'quadratic' && endState.status !== 'diverged' && active.loss < 0.05) {
        return {
          challengeId,
          passed: true,
          feedback: `Reached Loss = ${active.loss.toFixed(4)} (< 0.05) cleanly!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: `Current active Loss is ${active.loss.toFixed(3)}. Step toward the bottom or adjust η!`,
      };
    }
    if (challengeId === 'gd-compare-lr') {
      const primaryEnd = steps[steps.length - 1].state;
      if (
        primaryEnd.loss < 0.1 &&
        primaryEnd.status !== 'diverged' &&
        (compareEnd.status === 'diverged' || compareEnd.loss > 1.0)
      ) {
        return {
          challengeId,
          passed: true,
          feedback: `Clear contrast! η=${learningRate} converged cleanly while η=${compareLr} ${compareEnd.status === 'diverged' ? 'diverged' : 'stayed unstable'}.`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: 'Keep primary η converging (< 0.1 loss) while setting Comparison LR high enough (> 0.65) to oscillate or diverge.',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'gd-whatif-lr-huge',
      title: 'What happens when Learning Rate η exceeds curvature limits?',
      question: 'Setting η = 0.92 on the Quadratic Bowl takes giant steps across the valley walls. What happens?',
      options: [
        'It reaches the bottom faster with zero error',
        'Each step overshoots further up the opposite wall until safety cutoff triggers',
        'Gradients turn to zero immediately',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        applyPreset('too-large');
        engine.replay();
      },
      restoreBaseline: handleReset,
      explainResult: () =>
        `Step status: "${steps[steps.length - 1].state.status}". Oversized learning rates amplify position errors exponentially until stopped safely.`,
    },
  ];

  // 2D Accessible Contour & Curve View
  const render2DContour = () => {
    const W = 480;
    const H = 300;
    const toPxX = (x: number) => 44 + ((x + 3) / 6) * (W - 72);
    const toPxY = (y: number) => H - 34 - ((y + 3) / 6) * (H - 58);

    const trailPath = active.trail
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toPxX(Math.max(-3, Math.min(3, p.x))).toFixed(1)} ${toPxY(Math.max(-3, Math.min(3, p.y))).toFixed(1)}`)
      .join(' ');
    const compPath = compareTrail
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toPxX(Math.max(-3, Math.min(3, p.x))).toFixed(1)} ${toPxY(Math.max(-3, Math.min(3, p.y))).toFixed(1)}`)
      .join(' ');

    return (
      <div className="space-y-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto rounded-[12px] border border-[#DCE4DF] bg-white"
          role="img"
          aria-label="2D contour level sets with gradient descent path"
        >
          {[0.6, 1.2, 1.8, 2.4].map((r) => (
            <ellipse
              key={r}
              cx={toPxX(0)}
              cy={toPxY(0)}
              rx={(r / 6) * (W - 72)}
              ry={(r / 6) * (H - 58) * (surfaceId === 'quadratic' ? 0.65 : 0.9)}
              fill="none"
              stroke="#DCE4DF"
              strokeDasharray="3 3"
            />
          ))}
          <text x={toPxX(0)} y={toPxY(0) + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#086B57">
            MIN
          </text>
          {compPath ? <path d={compPath} fill="none" stroke="#B45309" strokeWidth="1.8" strokeDasharray="4 3" /> : null}
          {trailPath ? <path d={trailPath} fill="none" stroke="#086B57" strokeWidth="2.5" /> : null}
          <circle
            cx={toPxX(Math.max(-3, Math.min(3, active.x)))}
            cy={toPxY(Math.max(-3, Math.min(3, active.y)))}
            r="7"
            fill="#C4EF91"
            stroke="#14213D"
            strokeWidth="2.2"
          />
          <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="#14213D">
            {surface.xLabel} vs {surface.yLabel} (Accessible 2D Contour View)
          </text>
        </svg>
      </div>
    );
  };

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[10px] border border-[#DCE4DF] bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`px-3 py-1 rounded-[8px] font-bold cursor-pointer ${
              viewMode === '3d' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
            }`}
          >
            3D Loss Surface (WebGL)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`px-3 py-1 rounded-[8px] font-bold cursor-pointer ${
              viewMode === '2d' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
            }`}
          >
            2D Contour View
          </button>
        </div>
        <span className="font-mono text-[11px] font-bold text-[#086B57]">{surface.formulaText}</span>
      </div>

      {viewMode === '3d' ? (
        <Suspense
          fallback={
            <div className="h-[300px] flex items-center justify-center text-xs font-mono text-[#52615D]">
              Loading Three.js 3D Surface…
            </div>
          }
        >
          <LazyGradientSurface3D
            surface={surface}
            trail={active.trail}
            currentX={active.x}
            currentY={active.y}
            currentLoss={active.loss}
            compareTrail={compareTrail}
            onFallbackTo2D={() => setViewMode('2d')}
          />
        </Suspense>
      ) : (
        render2DContour()
      )}
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <label className="block space-y-1">
        <span className="font-bold text-[#14213D]">Objective Surface</span>
        <select
          value={surfaceId}
          onChange={(e) => {
            const id = e.target.value as LossSurfaceId;
            setSurfaceId(id);
            setStartX(LOSS_SURFACES[id].defaultStart[0]);
            setStartY(LOSS_SURFACES[id].defaultStart[1]);
          }}
          className="w-full rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 font-semibold"
        >
          {Object.values(LOSS_SURFACES).map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap gap-1.5">
        {GD_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className="px-2.5 py-1 rounded-[7px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] text-[11px] font-semibold cursor-pointer"
          >
            {p.label.split('(')[0].trim()}
          </button>
        ))}
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Learning Rate (η)</span>
          <span className="font-mono text-[#086B57]">{learningRate.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.02}
          max={0.95}
          step={0.02}
          value={learningRate}
          onChange={(e) => setLearningRate(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Momentum (β)</span>
          <span className="font-mono text-[#086B57]">{momentum.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={0.85}
          step={0.05}
          value={momentum}
          onChange={(e) => setMomentum(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Start X</span>
          <input
            type="number"
            step={0.2}
            min={-2.8}
            max={2.8}
            value={startX}
            onChange={(e) => setStartX(Number(e.target.value))}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Start Y</span>
          <input
            type="number"
            step={0.2}
            min={-2.8}
            max={2.8}
            value={startY}
            onChange={(e) => setStartY(Number(e.target.value))}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
          />
        </label>
      </div>

      <SecondaryButton size="sm" onClick={handleReset}>
        Reset Parameters
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-2.5 font-mono text-xs tabular-nums">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1">
        <p className="text-[10px] text-[#52615D]">LIVE UPDATE STEP</p>
        <p className="font-bold text-[#14213D]">
          θ_next = ({active.x.toFixed(2)}, {active.y.toFixed(2)}) - {learningRate.toFixed(2)}·({active.gx.toFixed(2)}, {active.gy.toFixed(2)})
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Current Loss</p>
          <p className="text-base font-extrabold text-[#14213D]">
            {Number.isFinite(active.loss) ? active.loss.toFixed(4) : 'Diverged'}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">|∇L| Slope</p>
          <p className="text-base font-extrabold text-[#086B57]">
            {Math.hypot(active.gx, active.gy).toFixed(3)}
          </p>
        </div>
      </div>

      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5 flex justify-between">
        <span>Status:</span>
        <strong className={active.status === 'diverged' ? 'text-[#9F1239]' : 'text-[#086B57]'}>
          {active.status.toUpperCase()}
        </strong>
      </div>
    </div>
  );

  const extraComparisonSection = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/50 p-3.5 space-y-1">
        <p className="font-bold text-[#086B57]">PRIMARY PATH (η = {learningRate.toFixed(2)}, β = {momentum})</p>
        <p className="text-sm font-extrabold text-[#14213D]">
          Final Loss: {steps[steps.length - 1].state.loss.toFixed(4)}
        </p>
        <p className="text-[#52615D]">Outcome: {steps[steps.length - 1].state.status}</p>
      </div>
      <div className="rounded-[12px] border border-[#E8C5AB] bg-[#FFF0E3]/60 p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[#9A3412]">COMPARISON PATH (η = {compareLr.toFixed(2)})</span>
          <input
            type="range"
            min={0.02}
            max={0.95}
            step={0.02}
            value={compareLr}
            onChange={(e) => setCompareLr(Number(e.target.value))}
            aria-label="Comparison learning rate"
            className="w-24 accent-[#B45309]"
          />
        </div>
        <p className="text-sm font-extrabold text-[#14213D]">
          Final Loss: {Number.isFinite(compareEnd.loss) ? compareEnd.loss.toFixed(4) : 'Diverged'}
        </p>
        <p className="text-[#9A3412]">Outcome: {compareEnd.status}</p>
      </div>
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{ surface: surfaceId, lr: learningRate, momentum }}
      currentSnapshotMetrics={{
        Loss: active.loss.toFixed(4),
        Status: active.status,
      }}
      extraComparisonSection={extraComparisonSection}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
