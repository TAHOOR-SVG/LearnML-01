import React, { useMemo, useRef, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildKMeansSteps,
  computeElbowCurve,
  KMEANS_PRESETS,
  type ClusterPoint,
} from '../algorithms/kMeans';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

const SVG_SIZE = 380;
const CLUSTER_COLORS = ['#086B57', '#1E3A8A', '#B45309', '#7C3AED', '#BE123C', '#0F766E'];

export const KMeansVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('k-means')!;

  const [presetIdx, setPresetIdx] = useState(0);
  const [points, setPoints] = useState<ClusterPoint[]>(() => KMEANS_PRESETS[0].points);
  const [k, setK] = useState<number>(3);
  const [initMethod, setInitMethod] = useState<'kmeans++' | 'random'>('kmeans++');
  const [seed, setSeed] = useState<number>(42);
  const [showElbow, setShowElbow] = useState<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const steps = useMemo(
    () => buildKMeansSteps(points, k, initMethod, seed),
    [points, k, initMethod, seed],
  );
  const engine = useSimulationEngine({ steps, baseIntervalMs: 700 });
  const activeState = engine.currentStep?.state ?? steps[steps.length - 1].state;

  const elbowData = useMemo(
    () => (showElbow ? computeElbowCurve(points, seed, 6) : []),
    [showElbow, points, seed],
  );

  const toPxX = (x: number) => (x / 100) * SVG_SIZE;
  const toPxY = (y: number) => SVG_SIZE - (y / 100) * SVG_SIZE;

  const handleCanvasClick = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || points.length >= 60) return;
    const rect = svg.getBoundingClientRect();
    const x = Number(Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1));
    const y = Number(Math.max(4, Math.min(96, 100 - ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1));
    setPoints((prev) => [...prev, { id: `user_${Date.now()}`, x, y }]);
  };

  const loadPreset = (idx: number) => {
    setPresetIdx(idx);
    setPoints(KMEANS_PRESETS[idx].points);
    setShowElbow(false);
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'km-three-clusters') {
      const nonZeroClusters = activeState.clusterSizes.filter((s) => s > 0).length;
      if (presetIdx === 0 && k === 3 && activeState.converged && nonZeroClusters === 3) {
        return {
          challengeId,
          passed: true,
          feedback: `3 distinct clusters converged cleanly at WCSS = ${activeState.wcss.toFixed(1)}!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: 'Ensure preset is 3 Distinct Clusters, K = 3, and step to convergence.',
      };
    }
    if (challengeId === 'km-elbow-spot') {
      if (showElbow && elbowData.length >= 4) {
        return {
          challengeId,
          passed: true,
          feedback: `Elbow computed! WCSS drops sharply until K=3 (${elbowData[2].wcss}) then flattens.`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: 'Click Show Elbow Chart to compute WCSS across K = 1..6.',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'km-whatif-rings',
      title: 'What happens if K-Means runs on concentric rings?',
      question: 'An inner ring sits inside an outer ring (2 natural shapes). Can K=2 K-Means separate the two rings?',
      options: [
        'Yes, K-Means traces curves around the rings',
        'No — straight centroid distance cuts both rings in half instead of inner vs outer',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setPresetIdx(1);
        setPoints(KMEANS_PRESETS[1].points);
        setK(2);
      },
      restoreBaseline: () => {
        loadPreset(0);
        setK(3);
      },
      explainResult: () =>
        `K-Means assigns each point to the nearest centre using Euclidean distance—creating a straight perpendicular cut through both rings.`,
    },
  ];

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D]">
        <span>{KMEANS_PRESETS[presetIdx].label} · Click canvas to add unlabelled points</span>
        <span>{points.length} points</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        className="w-full max-w-[420px] mx-auto h-auto rounded-[12px] border border-[#DCE4DF] bg-white touch-none cursor-crosshair"
        onPointerDown={handleCanvasClick}
        role="img"
        aria-label="K-Means interactive cluster plot with animated centroids and trails"
      >
        {/* Centroid movement trails */}
        {activeState.centroids.map((c, ci) => {
          const color = CLUSTER_COLORS[ci % CLUSTER_COLORS.length];
          if (c.trail.length < 2) return null;
          const d = c.trail
            .map((t, i) => `${i === 0 ? 'M' : 'L'} ${toPxX(t.x).toFixed(1)} ${toPxY(t.y).toFixed(1)}`)
            .join(' ');
          return <path key={`trail_${ci}`} d={d} fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3" />;
        })}

        {/* Cluster Points */}
        {points.map((p, idx) => {
          const cid = activeState.assignments[idx] ?? 0;
          const color = CLUSTER_COLORS[cid % CLUSTER_COLORS.length];
          const cent = activeState.centroids[cid];
          return (
            <g key={p.id}>
              {cent ? (
                <line
                  x1={toPxX(p.x)}
                  y1={toPxY(p.y)}
                  x2={toPxX(cent.x)}
                  y2={toPxY(cent.y)}
                  stroke={color}
                  strokeOpacity="0.22"
                  strokeWidth="1.2"
                />
              ) : null}
              <circle cx={toPxX(p.x)} cy={toPxY(p.y)} r="5.5" fill={color} stroke="#FFFFFF" strokeWidth="1.5" />
            </g>
          );
        })}

        {/* Centroids as Crisp Cross Markers */}
        {activeState.centroids.map((c, ci) => {
          const cx = toPxX(c.x);
          const cy = toPxY(c.y);
          const color = CLUSTER_COLORS[ci % CLUSTER_COLORS.length];
          return (
            <g key={`cent_${ci}`}>
              <circle cx={cx} cy={cy} r="10" fill="#FFFFFF" stroke={color} strokeWidth="2.5" />
              <path
                d={`M ${cx - 4} ${cy - 4} L ${cx + 4} ${cy + 4} M ${cx + 4} ${cy - 4} L ${cx - 4} ${cy + 4}`}
                stroke="#14213D"
                strokeWidth="2.2"
              />
            </g>
          );
        })}
      </svg>

      {showElbow && elbowData.length > 0 ? (
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-2">
          <p className="text-[11px] font-mono font-bold text-[#086B57]">
            ACTUAL ELBOW CURVE (WCSS ACROSS K = 1..{elbowData.length})
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center font-mono text-[11px]">
            {elbowData.map((row) => (
              <div
                key={row.k}
                className={`rounded-[8px] border p-1.5 ${
                  row.k === k ? 'bg-[#C4EF91] border-[#94C66A] font-bold text-[#143A25]' : 'bg-[#F9FAF7] border-[#DCE4DF]'
                }`}
              >
                <p>K={row.k}</p>
                <p className="text-[#14213D]">{row.wcss}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <label className="block space-y-1">
        <span className="font-bold text-[#14213D]">Dataset Preset</span>
        <select
          value={presetIdx}
          onChange={(e) => loadPreset(Number(e.target.value))}
          className="w-full rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 font-semibold text-[#14213D]"
        >
          {KMEANS_PRESETS.map((p, i) => (
            <option key={p.id} value={i}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Cluster Count (K)</span>
          <span className="font-mono text-[#086B57]">K = {k}</span>
        </div>
        <input
          type="range"
          min={1}
          max={Math.min(6, Math.max(1, points.length))}
          step={1}
          value={k}
          onChange={(e) => setK(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Initialisation</span>
          <select
            value={initMethod}
            onChange={(e) => setInitMethod(e.target.value as 'kmeans++' | 'random')}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1.5 font-semibold"
          >
            <option value="kmeans++">K-Means++</option>
            <option value="random">Random Seed</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Random Seed</span>
          <input
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value) || 1)}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1.5 font-mono"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <SecondaryButton size="sm" onClick={() => setSeed((s) => s + 13)}>
          Re-Seed Starts
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={() => setShowElbow((v) => !v)}>
          {showElbow ? 'Hide Elbow Chart' : 'Show Elbow Chart'}
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={() => loadPreset(presetIdx)}>
          Reset Points
        </SecondaryButton>
      </div>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3 font-mono text-xs tabular-nums">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Within-Cluster SS (WCSS)</p>
          <p className="text-base font-extrabold text-[#14213D]">{activeState.wcss.toFixed(1)}</p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Status</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {activeState.converged ? 'Converged' : 'Updating…'}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-bold text-[#52615D] uppercase">Centroid Positions &amp; Sizes</p>
        {activeState.centroids.map((c, idx) => (
          <div key={c.id} className="flex items-center justify-between rounded-[8px] border border-[#DCE4DF] bg-white px-2.5 py-1.5">
            <span className="font-bold" style={{ color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length] }}>
              Cluster {idx + 1}
            </span>
            <span>
              ({c.x.toFixed(1)}, {c.y.toFixed(1)}) · {activeState.clusterSizes[idx] ?? 0} pts
            </span>
          </div>
        ))}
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
      onResetCustom={() => loadPreset(0)}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{ K: k, init: initMethod, seed }}
      currentSnapshotMetrics={{
        WCSS: activeState.wcss.toFixed(1),
        Converged: activeState.converged ? 'Yes' : 'No',
        Sizes: activeState.clusterSizes.join('/'),
      }}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
