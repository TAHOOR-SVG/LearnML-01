import React, { useMemo, useRef, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildKnnTraceSteps,
  evaluateKnn,
  KNN_PRESETS,
  type DistanceMetric,
  type VotingMode,
} from '../algorithms/knnVisualiser';
import type { Dot } from '../../models/live';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

const SVG_SIZE = 380;

export const KnnVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('knn')!;

  const [presetIdx, setPresetIdx] = useState(0);
  const [points, setPoints] = useState<Dot[]>(() => KNN_PRESETS[0].points);
  const [query, setQuery] = useState<{ x: number; y: number }>(
    () => KNN_PRESETS[0].defaultQuery,
  );
  const [k, setK] = useState<number>(3);
  const [compareK, setCompareK] = useState<number>(7);
  const [metric, setMetric] = useState<DistanceMetric>('euclidean');
  const [voting, setVoting] = useState<VotingMode>('uniform');
  const [tool, setTool] = useState<'move-query' | 'add-red' | 'add-blue'>('move-query');
  const [draggingQuery, setDraggingQuery] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const steps = useMemo(
    () => buildKnnTraceSteps(points, query.x, query.y, k, metric, voting),
    [points, query, k, metric, voting],
  );
  const engine = useSimulationEngine({ steps, baseIntervalMs: 800 });

  const currentStage = engine.currentStep?.state.stage ?? 'predict';
  const result = engine.currentStep?.state.result ?? evaluateKnn(points, query.x, query.y, k, metric, voting);
  const compareResult = useMemo(
    () => evaluateKnn(points, query.x, query.y, compareK, metric, voting),
    [points, query, compareK, metric, voting],
  );

  // Compute decision boundary grid cells cleanly (20x20 grid -> 400 light cells)
  const boundaryCells = useMemo(() => {
    const cells: { x: number; y: number; color: string }[] = [];
    if (points.length === 0) return cells;
    const step = 5;
    for (let gx = 2.5; gx < 100; gx += step) {
      for (let gy = 2.5; gy < 100; gy += step) {
        const r = evaluateKnn(points, gx, gy, k, metric, voting);
        cells.push({
          x: gx - step / 2,
          y: gy - step / 2,
          color: r.predicted === 'Red' ? '#FFF0E3' : '#EAF2FF',
        });
      }
    }
    return cells;
  }, [points, k, metric, voting]);

  const toPxX = (x: number) => (x / 100) * SVG_SIZE;
  const toPxY = (y: number) => SVG_SIZE - (y / 100) * SVG_SIZE;
  const fromClient = (cx: number, cy: number) => {
    const el = svgRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = Math.max(2, Math.min(98, ((cx - r.left) / r.width) * 100));
    const y = Math.max(2, Math.min(98, 100 - ((cy - r.top) / r.height) * 100));
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  const handleSvgDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const c = fromClient(e.clientX, e.clientY);
    if (!c) return;
    if (tool === 'move-query') {
      setDraggingQuery(true);
      setQuery(c);
    } else if (points.length < 40) {
      setPoints((prev) => [...prev, { x: c.x, y: c.y, label: tool === 'add-red' ? 'red' : 'blue' }]);
    }
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingQuery || tool !== 'move-query') return;
    const c = fromClient(e.clientX, e.clientY);
    if (c) setQuery(c);
  };

  const loadPreset = (idx: number) => {
    setPresetIdx(idx);
    const p = KNN_PRESETS[idx];
    setPoints(p.points);
    setQuery(p.defaultQuery);
  };

  const radiusK =
    result.neighbours.length > 0 && result.kUsed > 0
      ? result.neighbours[result.kUsed - 1].distance
      : 0;

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'knn-flip-prediction') {
      const orig = evaluateKnn(KNN_PRESETS[presetIdx].points, query.x, query.y, k, metric, voting);
      if (points.length > KNN_PRESETS[presetIdx].points.length && orig.predicted !== result.predicted) {
        return {
          challengeId,
          passed: true,
          feedback: `You added points near the query and flipped prediction from ${orig.predicted} to ${result.predicted}!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: 'Add examples of the opposite class near the query ring until the prediction flips.',
      };
    }
    if (challengeId === 'knn-compare-k') {
      if (result.predicted !== compareResult.predicted) {
        return {
          challengeId,
          passed: true,
          feedback: `Found disagreement: K=${k} predicts ${result.predicted} whereas K=${compareK} predicts ${compareResult.predicted}!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: `Currently both K=${k} and K=${compareK} predict ${result.predicted}. Move query near a boundary or outlier!`,
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'knn-whatif-large-k',
      title: 'What happens when K becomes equal to dataset size?',
      question: 'On the Imbalanced preset (8 Blue vs 3 Red), what happens if you set K = 9 near the Red cluster?',
      options: [
        'Red always wins near Red points',
        'Blue wins even near Red points because global majority swamps local votes',
        'Distances stop matters at all K values',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        loadPreset(3);
        setQuery({ x: 40, y: 54 });
        setK(9);
      },
      restoreBaseline: () => {
        loadPreset(0);
        setK(3);
      },
      explainResult: () =>
        `Even sitting right on top of the Red cluster (40, 54), polling K=9 pulls in 6 Blue points vs 3 Red points—overriding local structure.`,
    },
  ];

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Canvas pointer mode">
          {(
            [
              ['move-query', 'Move Test Point'],
              ['add-red', '+ Add Red'],
              ['add-blue', '+ Add Blue'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={`px-3 py-1 rounded-[8px] border text-xs font-bold cursor-pointer ${
                tool === id
                  ? 'bg-[#086B57] border-[#075447] text-white'
                  : 'bg-white border-[#DCE4DF] text-[#14213D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono text-[#52615D]">
          Query ({query.x}, {query.y}) · {points.length} examples
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        className="w-full max-w-[440px] mx-auto h-auto rounded-[12px] border border-[#DCE4DF] bg-white touch-none select-none cursor-crosshair"
        onPointerDown={handleSvgDown}
        onPointerMove={handleSvgMove}
        onPointerUp={() => setDraggingQuery(false)}
        onPointerLeave={() => setDraggingQuery(false)}
        role="img"
        aria-label="Interactive K-Nearest Neighbours decision surface and distance diagram"
      >
        {/* Decision surface shading */}
        {boundaryCells.map((c, idx) => (
          <rect
            key={idx}
            x={toPxX(c.x)}
            y={toPxY(c.y + 5)}
            width={toPxX(5) + 0.5}
            height={toPxX(5) + 0.5}
            fill={c.color}
            fillOpacity="0.65"
          />
        ))}

        {/* Highlight circle around K nearest */}
        {radiusK > 0 && metric === 'euclidean' && currentStage !== 'query' ? (
          <circle
            cx={toPxX(query.x)}
            cy={toPxY(query.y)}
            r={(radiusK / 100) * SVG_SIZE}
            fill="none"
            stroke="#086B57"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
        ) : null}

        {/* Neighbour distance spokes */}
        {currentStage !== 'query'
          ? result.neighbours
              .filter((n) => (currentStage === 'distances' ? true : n.isSelectedK))
              .map((n) => (
                <line
                  key={`line_${n.index}`}
                  x1={toPxX(query.x)}
                  y1={toPxY(query.y)}
                  x2={toPxX(n.x)}
                  y2={toPxY(n.y)}
                  stroke={n.isSelectedK ? '#14213D' : '#94A3B8'}
                  strokeWidth={n.isSelectedK ? '1.8' : '0.8'}
                  strokeOpacity={n.isSelectedK ? 0.9 : 0.35}
                  strokeDasharray={n.isSelectedK ? '3 2' : undefined}
                />
              ))
          : null}

        {/* Training examples */}
        {points.map((p, i) => {
          const isK = result.neighbours.some((n) => n.index === i && n.isSelectedK);
          return (
            <circle
              key={`pt_${i}`}
              cx={toPxX(p.x)}
              cy={toPxY(p.y)}
              r={isK && currentStage !== 'query' ? 7 : 5.5}
              fill={p.label === 'red' ? '#DC2626' : '#2563EB'}
              stroke={isK && currentStage !== 'query' ? '#14213D' : '#FFFFFF'}
              strokeWidth={isK ? 2.4 : 1.5}
            />
          );
        })}

        {/* Query ring */}
        <circle
          cx={toPxX(query.x)}
          cy={toPxY(query.y)}
          r="7.5"
          fill="#C4EF91"
          stroke="#14213D"
          strokeWidth="2.5"
        />
      </svg>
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
          {KNN_PRESETS.map((p, i) => (
            <option key={p.id} value={i}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Primary K Neighbours</span>
          <span className="font-mono text-[#086B57]">K = {k}</span>
        </div>
        <input
          type="range"
          min={1}
          max={Math.max(1, Math.min(11, points.length))}
          step={1}
          value={k}
          onChange={(e) => setK(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Distance Metric</span>
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as DistanceMetric)}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1.5 font-semibold"
          >
            <option value="euclidean">Euclidean (L2)</option>
            <option value="manhattan">Manhattan (L1)</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-bold text-[#14213D]">Vote Weighting</span>
          <select
            value={voting}
            onChange={(e) => setVoting(e.target.value as VotingMode)}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1.5 font-semibold"
          >
            <option value="uniform">Uniform (1 per point)</option>
            <option value="distance-weighted">Distance-Weighted (1/d)</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <SecondaryButton size="sm" onClick={() => loadPreset(presetIdx)}>
          Reset Preset
        </SecondaryButton>
        <SecondaryButton
          size="sm"
          onClick={() => setPoints((p) => p.slice(0, -1))}
          disabled={points.length <= 1}
        >
          Undo Added Point
        </SecondaryButton>
      </div>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1 font-mono text-xs">
        <p className="text-[#52615D]">Predicted Class (K={result.kUsed}):</p>
        <p className="text-lg font-extrabold text-[#14213D]">{result.predicted}</p>
        <p className="text-[11px] text-[#086B57]">
          Red: {result.redScore.toFixed(2)} · Blue: {result.blueScore.toFixed(2)}
        </p>
      </div>

      <div className="space-y-1">
        <p className="text-[11px] font-mono font-bold text-[#52615D] uppercase">
          Nearest Neighbours Table
        </p>
        <div className="max-h-44 overflow-y-auto rounded-[10px] border border-[#DCE4DF] bg-white divide-y divide-[#F1F5F9] text-[11px] font-mono">
          {result.neighbours.slice(0, 7).map((n, idx) => (
            <div
              key={n.index}
              className={`flex items-center justify-between px-2.5 py-1.5 ${
                n.isSelectedK ? 'bg-[#E8F6F0]/70 font-bold' : 'text-[#52615D]'
              }`}
            >
              <span>
                #{idx + 1} · {n.label.toUpperCase()} ({n.x},{n.y})
              </span>
              <span>d={n.distance.toFixed(1)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const extraComparisonSection = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/50 p-3.5 space-y-1.5">
        <p className="font-mono font-bold text-[#086B57]">PRIMARY (K = {k})</p>
        <p className="text-base font-extrabold text-[#14213D]">Predicts: {result.predicted}</p>
        <p className="font-mono text-[#334155]">
          Votes -&gt; Red {result.redScore.toFixed(2)} vs Blue {result.blueScore.toFixed(2)}
        </p>
      </div>
      <div className="rounded-[12px] border border-[#C5D8F5] bg-[#EAF2FF]/60 p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono font-bold text-[#1E3A8A]">COMPARE (K = {compareK})</span>
          <input
            type="range"
            min={1}
            max={Math.max(1, Math.min(11, points.length))}
            step={1}
            value={compareK}
            onChange={(e) => setCompareK(Number(e.target.value))}
            aria-label="Comparison K value"
            className="w-24 accent-[#1E3A8A]"
          />
        </div>
        <p className="text-base font-extrabold text-[#14213D]">Predicts: {compareResult.predicted}</p>
        <p className="font-mono text-[#334155]">
          Votes -&gt; Red {compareResult.redScore.toFixed(2)} vs Blue {compareResult.blueScore.toFixed(2)}
        </p>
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
      currentSnapshotParams={{ K: k, metric, voting, query: `${query.x},${query.y}` }}
      currentSnapshotMetrics={{
        Predicted: result.predicted,
        RedScore: result.redScore.toFixed(2),
        BlueScore: result.blueScore.toFixed(2),
      }}
      extraComparisonSection={extraComparisonSection}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
