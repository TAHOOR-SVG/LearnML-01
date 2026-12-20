import React, { useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildLogisticTrainingSteps,
  decisionBoundaryX,
  DEFAULT_LOGISTIC_POINTS,
  evaluateLogisticModel,
  predictLogisticProbability,
  type LogisticPoint,
} from '../algorithms/logisticRegression';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

const SVG_W = 560;
const SVG_H = 310;
const PAD_L = 50;
const PAD_R = 24;
const PAD_T = 22;
const PAD_B = 40;

export const LogisticRegressionVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('logistic-regression')!;

  const [points, setPoints] = useState<LogisticPoint[]>(DEFAULT_LOGISTIC_POINTS);
  const [weight, setWeight] = useState<number>(0.85);
  const [bias, setBias] = useState<number>(-3.4);
  const [threshold, setThreshold] = useState<number>(0.5);
  const [learningRate, setLearningRate] = useState<number>(0.45);
  const [iterations, setIterations] = useState<number>(40);
  const [trainedMode, setTrainedMode] = useState<boolean>(false);
  const [probeHours, setProbeHours] = useState<number>(4.2);

  const steps = useMemo(
    () =>
      trainedMode
        ? buildLogisticTrainingSteps(points, weight, bias, learningRate, iterations, threshold)
        : [],
    [trainedMode, points, weight, bias, learningRate, iterations, threshold],
  );

  const engine = useSimulationEngine({ steps, baseIntervalMs: 220 });

  const activeWeight =
    trainedMode && engine.currentStep ? engine.currentStep.state.weight : weight;
  const activeBias =
    trainedMode && engine.currentStep ? engine.currentStep.state.bias : bias;

  const metrics = useMemo(
    () => evaluateLogisticModel(points, activeWeight, activeBias, threshold),
    [points, activeWeight, activeBias, threshold],
  );

  const boundaryX = decisionBoundaryX(activeWeight, activeBias, threshold);
  const probeProb = predictLogisticProbability(probeHours, activeWeight, activeBias);
  const probeClass = probeProb >= threshold ? 'Pass (1)' : 'Fail (0)';

  const xMin = 0;
  const xMax = 9;
  const toPxX = (x: number) => PAD_L + ((x - xMin) / (xMax - xMin)) * (SVG_W - PAD_L - PAD_R);
  const toPxY = (p: number) => SVG_H - PAD_B - p * (SVG_H - PAD_T - PAD_B);

  const sigmoidPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const x = xMin + (i / 80) * (xMax - xMin);
      const y = predictLogisticProbability(x, activeWeight, activeBias);
      pts.push(`${i === 0 ? 'M' : 'L'} ${toPxX(x).toFixed(1)} ${toPxY(y).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeWeight, activeBias]);

  const handleReset = () => {
    setTrainedMode(false);
    setPoints(DEFAULT_LOGISTIC_POINTS);
    setWeight(0.85);
    setBias(-3.4);
    setThreshold(0.5);
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'log-high-precision') {
      if (metrics.precision !== null && metrics.precision >= 0.999 && metrics.confusion.tp >= 4) {
        return {
          challengeId,
          passed: true,
          feedback: `Precision = 1.00 with ${metrics.confusion.tp} True Positives and 0 False Positives!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: `Current Precision: ${metrics.precision !== null ? metrics.precision.toFixed(2) : 'N/A'}, TP=${metrics.confusion.tp}, FP=${metrics.confusion.fp}.`,
      };
    }
    if (challengeId === 'log-catch-all-pass') {
      if (metrics.recall !== null && metrics.recall >= 0.999 && metrics.accuracy >= 0.8) {
        return {
          challengeId,
          passed: true,
          feedback: `Recall = 1.00 and Accuracy = ${Math.round(metrics.accuracy * 100)}%!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: `Current Recall: ${metrics.recall !== null ? metrics.recall.toFixed(2) : 'N/A'}, Accuracy: ${Math.round(metrics.accuracy * 100)}%.`,
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'log-high-threshold',
      title: 'What happens if Classification Threshold jumps from 0.50 to 0.85?',
      question: 'Raising the bar to declare a student "Pass" leaves probabilities identical—what happens to errors?',
      options: [
        'Probabilities p̂ drop across the curve',
        'Probabilities stay unchanged, False Positives drop, but False Negatives increase',
        'Both Precision and Recall jump to 1.00',
      ],
      correctAnswerIndex: 1,
      applyModification: () => setThreshold(0.85),
      restoreBaseline: () => setThreshold(0.5),
      explainResult: () =>
        `Threshold τ only alters the final cut-off line—not σ(wx + b). Stricter thresholds cut False Positives (${metrics.confusion.fp}) while creating more False Negatives (${metrics.confusion.fn}).`,
    },
  ];

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D]">
        <span>Study Hours (x) -&gt; Pass Probability P(y=1 | x)</span>
        <span>Decision Threshold τ = {threshold.toFixed(2)}</span>
      </div>

      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="w-full h-auto rounded-[12px] border border-[#DCE4DF] bg-white"
        role="img"
        aria-label="Sigmoid probability curve with classification threshold and labelled study hour points"
      >
        {/* Grid ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((p) => {
          const py = toPxY(p);
          return (
            <g key={p}>
              <line x1={PAD_L} y1={py} x2={SVG_W - PAD_R} y2={py} stroke="#F1F5F9" strokeWidth="1" />
              <text x={PAD_L - 6} y={py + 4} textAnchor="end" fontSize="10" fill="#52615D">
                {p.toFixed(2)}
              </text>
            </g>
          );
        })}
        {[0, 2, 4, 6, 8].map((hr) => {
          const px = toPxX(hr);
          return (
            <g key={hr}>
              <line x1={px} y1={PAD_T} x2={px} y2={SVG_H - PAD_B} stroke="#F1F5F9" strokeWidth="1" />
              <text x={px} y={SVG_H - PAD_B + 15} textAnchor="middle" fontSize="10" fill="#52615D">
                {hr}h
              </text>
            </g>
          );
        })}

        {/* Classification decision boundary region & line */}
        {boundaryX !== null && boundaryX >= xMin && boundaryX <= xMax ? (
          <line
            x1={toPxX(boundaryX)}
            y1={PAD_T}
            x2={toPxX(boundaryX)}
            y2={SVG_H - PAD_B}
            stroke="#086B57"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        ) : null}

        {/* Probability Threshold horizontal line */}
        <line
          x1={PAD_L}
          y1={toPxY(threshold)}
          x2={SVG_W - PAD_R}
          y2={toPxY(threshold)}
          stroke="#B45309"
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />

        {/* Sigmoid Curve */}
        <path d={sigmoidPath} fill="none" stroke="#14213D" strokeWidth="3" />

        {/* Data points */}
        {points.map((pt) => {
          const px = toPxX(pt.x);
          const py = toPxY(pt.label);
          const prob = predictLogisticProbability(pt.x, activeWeight, activeBias);
          const pred = prob >= threshold ? 1 : 0;
          const misclassified = pred !== pt.label;
          return (
            <g key={pt.id}>
              {misclassified ? (
                <circle cx={px} cy={py} r="10" fill="none" stroke="#DC2626" strokeWidth="2" />
              ) : null}
              <circle
                cx={px}
                cy={py}
                r="5.5"
                fill={pt.label === 1 ? '#086B57' : '#B45309'}
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
            </g>
          );
        })}

        {/* Probe student dot on curve */}
        <circle
          cx={toPxX(Math.max(xMin, Math.min(xMax, probeHours)))}
          cy={toPxY(probeProb)}
          r="6"
          fill="#C4EF91"
          stroke="#14213D"
          strokeWidth="2"
        />

        <text x={(PAD_L + SVG_W - PAD_R) / 2} y={SVG_H - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="#14213D">
          Weekly Study Hours (x)
        </text>
      </svg>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Classification Threshold (τ)</span>
          <span className="font-mono text-[#086B57]">{threshold.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={0.9}
          step={0.05}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Weight (w)</span>
          <span className="font-mono text-[#086B57]">{activeWeight.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={-2}
          max={4}
          step={0.05}
          value={Math.max(-2, Math.min(4, activeWeight))}
          onChange={(e) => {
            setTrainedMode(false);
            setWeight(Number(e.target.value));
          }}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Bias (b)</span>
          <span className="font-mono text-[#086B57]">{activeBias.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={-12}
          max={4}
          step={0.2}
          value={Math.max(-12, Math.min(4, activeBias))}
          onChange={(e) => {
            setTrainedMode(false);
            setBias(Number(e.target.value));
          }}
          className="w-full accent-[#086B57]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Learning Rate</span>
          <input
            type="number"
            min={0.05}
            max={1.5}
            step={0.05}
            value={learningRate}
            onChange={(e) => setLearningRate(Number(e.target.value))}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Iterations</span>
          <input
            type="number"
            min={5}
            max={100}
            step={5}
            value={iterations}
            onChange={(e) => setIterations(Number(e.target.value))}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <PrimaryButton
          size="sm"
          onClick={() => {
            setTrainedMode(true);
            engine.replay();
          }}
        >
          Train via BCE Loss
        </PrimaryButton>
        <SecondaryButton size="sm" onClick={handleReset}>
          Reset Weights
        </SecondaryButton>
      </div>

      <label className="block space-y-1 pt-2 border-t border-[#DCE4DF]">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Probe Student Study Hours</span>
          <span className="font-mono text-[#086B57]">{probeHours.toFixed(1)}h</span>
        </div>
        <input
          type="range"
          min={0}
          max={9}
          step={0.1}
          value={probeHours}
          onChange={(e) => setProbeHours(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1 font-mono text-xs">
        <p className="text-[#52615D]">Probe ({probeHours.toFixed(1)} hrs):</p>
        <p className="text-sm font-extrabold text-[#14213D]">
          Probability p̂ = {(probeProb * 100).toFixed(1)}% -&gt; <span className="text-[#086B57]">{probeClass}</span>
        </p>
        <p className="text-[11px] text-[#52615D]">
          Boundary cut-off: {boundaryX !== null ? `${boundaryX.toFixed(2)} hrs` : 'Undefined (w ≈ 0)'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">BCE Loss</p>
          <p className="text-sm font-extrabold text-[#14213D]">{metrics.bceLoss.toFixed(3)}</p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Accuracy</p>
          <p className="text-sm font-extrabold text-[#086B57]">{Math.round(metrics.accuracy * 100)}%</p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Precision</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {metrics.precision !== null ? metrics.precision.toFixed(2) : 'Undefined (0 pos)'}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Recall</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {metrics.recall !== null ? metrics.recall.toFixed(2) : 'Undefined'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-center font-mono text-[11px]">
        <div className="rounded-[8px] border border-[#BCD2C7] bg-[#E8F6F0] p-2">
          TP: <strong>{metrics.confusion.tp}</strong>
        </div>
        <div className="rounded-[8px] border border-[#E8C5AB] bg-[#FFF0E3] p-2">
          FP: <strong>{metrics.confusion.fp}</strong>
        </div>
        <div className="rounded-[8px] border border-[#E8C5AB] bg-[#FFF0E3] p-2">
          FN: <strong>{metrics.confusion.fn}</strong>
        </div>
        <div className="rounded-[8px] border border-[#BCD2C7] bg-[#E8F6F0] p-2">
          TN: <strong>{metrics.confusion.tn}</strong>
        </div>
      </div>
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={
        <div className="flex flex-wrap gap-4 text-[11px] font-mono">
          <span>Green dot = Pass (1)</span>
          <span>Amber dot = Fail (0)</span>
          <span>Red ring = Misclassified</span>
          <span>Dashed amber = Threshold τ</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={trainedMode ? engine : undefined}
      currentStep={trainedMode ? engine.currentStep : null}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{
        w: Number(activeWeight.toFixed(2)),
        b: Number(activeBias.toFixed(2)),
        threshold,
      }}
      currentSnapshotMetrics={{
        Loss: metrics.bceLoss.toFixed(3),
        Accuracy: `${Math.round(metrics.accuracy * 100)}%`,
        Precision: metrics.precision?.toFixed(2) ?? 'N/A',
        Recall: metrics.recall?.toFixed(2) ?? 'N/A',
      }}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
