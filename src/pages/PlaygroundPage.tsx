import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  GitCompare,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  SkipForward,
  Undo2,
} from 'lucide-react';
import { ExperimentShell } from '../components/ExperimentShell';
import { PLAYGROUND_PRESETS } from '../data/playgroundPresets';
import { mulberry32 } from '../models/fruitClassifier';
import { voteDetailed, type Dot } from '../models/live';
import { saveHistoryRecord } from '../services/historyDb';
import {
  markGuidedStep,
  readPlaygroundDraft,
  writePlaygroundDraft,
} from '../services/storage';
import type { PlaygroundPoint } from '../types';
import {
  clampCoordinate,
  clampKValue,
  countClasses,
  createPlaygroundPoint,
} from '../utilities/knnGeometry';
import {
  PrimaryButton,
  SecondaryButton,
  ToastBanner,
} from '../components/ui/DesignSystem';

type ToolMode = 'Drag' | 'Test' | 'Red' | 'Blue' | 'Remove';

const buildPreset = (idx: number): PlaygroundPoint[] =>
  PLAYGROUND_PRESETS[idx].points.map((p, j) =>
    createPlaygroundPoint(p.x, p.y, p.label, `p${idx}-${j}`),
  );

const WALKTHROUGH_STAGES = [
  {
    step: 1,
    title: 'Plot the Query Point',
    desc: 'Place the white test ring (x, y) anywhere on the 100×100 coordinate space.',
  },
  {
    step: 2,
    title: 'Measure Euclidean Distances',
    desc: 'Compute the straight-line distance from the test ring to every training point.',
  },
  {
    step: 3,
    title: 'Highlight K Nearest Neighbours',
    desc: 'Draw the boundary circle reaching the Kth closest training point.',
  },
  {
    step: 4,
    title: 'Count Neighbour Votes',
    desc: 'Tally how many of those K closest points belong to Red vs Blue.',
  },
  {
    step: 5,
    title: 'Assign Majority Label',
    desc: 'Predict whichever class holds the majority of the K votes.',
  },
];

export function PlaygroundPage() {
  const [points, setPoints] = useState<PlaygroundPoint[]>(
    () => readPlaygroundDraft()?.points || buildPreset(0),
  );
  const [k, setK] = useState<number>(() => readPlaygroundDraft()?.k || 3);
  const [mode, setMode] = useState<ToolMode>('Drag');
  const [query, setQuery] = useState<{ x: number; y: number }>({ x: 40, y: 58 });
  const [undoStack, setUndoStack] = useState<PlaygroundPoint[][]>([]);
  const [redoStack, setRedoStack] = useState<PlaygroundPoint[][]>([]);
  const [activePresetIdx, setActivePresetIdx] = useState<number>(0);
  const [seedCounter, setSeedCounter] = useState<number>(101);
  const [snapshot, setSnapshot] = useState<{
    points: Dot[];
    k: number;
    query: { x: number; y: number };
    label: string;
    red: number;
    blue: number;
  } | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragTargetRef = useRef<'query' | string | null>(null);
  const dragSnapshotTakenRef = useRef<boolean>(false);

  const [animStep, setAnimStep] = useState<number | null>(null);
  const [animPlaying, setAnimPlaying] = useState<boolean>(false);

  const [challengeStatus, setChallengeStatus] = useState<Record<string, boolean>>({});
  const [challengeMsg, setChallengeMsg] = useState<string | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string>('ch1');

  useEffect(() => {
    writePlaygroundDraft({ points, k });
  }, [points, k]);

  useEffect(() => {
    if (points.length > 0 && k > points.length) {
      setK(clampKValue(points.length, points.length));
    }
  }, [points.length, k]);

  useEffect(() => {
    if (!animPlaying) return;
    const timer = window.setInterval(() => {
      setAnimStep((prev) => {
        if (prev === null) return 1;
        if (prev >= 5) {
          setAnimPlaying(false);
          return 5;
        }
        return prev + 1;
      });
    }, 1150);
    return () => window.clearInterval(timer);
  }, [animPlaying]);

  const effectiveK = Math.min(k, points.length);
  const details = useMemo(
    () =>
      points.length >= effectiveK && effectiveK > 0
        ? voteDetailed(points, query.x, query.y, effectiveK)
        : null,
    [points, query.x, query.y, effectiveK],
  );
  const counts = useMemo(() => countClasses(points), [points]);

  // Subtle pastel 100x100 decision boundary backdrop
  const boundaryUrl = useMemo(() => {
    if (points.length < effectiveK || effectiveK < 1) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    for (let x = 0; x < 100; x++) {
      for (let y = 0; y < 100; y++) {
        const res = voteDetailed(points, x + 0.5, 99.5 - y, effectiveK);
        ctx.fillStyle = res.label === 'Red' ? '#FFE9E3' : '#E2EEFF';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return canvas.toDataURL();
  }, [points, effectiveK]);

  const commitPoints = (next: PlaygroundPoint[]) => {
    setUndoStack((prev) => [...prev.slice(-24), points]);
    setRedoStack([]);
    setPoints(next);
    markGuidedStep('classifier');
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, points]);
    setUndoStack((u) => u.slice(0, -1));
    setPoints(previous);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, points]);
    setRedoStack((r) => r.slice(0, -1));
    setPoints(next);
  };

  const handleReset = () => {
    commitPoints(buildPreset(activePresetIdx));
    setQuery({ x: 40, y: 58 });
    setK(3);
    setAnimStep(null);
    setAnimPlaying(false);
  };

  const handleSeededRandom = () => {
    const nextSeed = seedCounter + 17;
    setSeedCounter(nextSeed);
    const rng = mulberry32(nextSeed);
    const generated: PlaygroundPoint[] = [];
    for (let i = 0; i < 8; i++) {
      generated.push(
        createPlaygroundPoint(
          15 + rng() * 40,
          45 + rng() * 45,
          'red',
          `r${nextSeed}-${i}`,
        ),
      );
      generated.push(
        createPlaygroundPoint(
          45 + rng() * 40,
          12 + rng() * 48,
          'blue',
          `b${nextSeed}-${i}`,
        ),
      );
    }
    commitPoints(generated);
  };

  const getGraphCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 50, y: 50 };
    const rect = svg.getBoundingClientRect();
    const x = clampCoordinate(((clientX - rect.left) / rect.width) * 100);
    const y = clampCoordinate(100 - ((clientY - rect.top) / rect.height) * 100);
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const { x, y } = getGraphCoords(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (mode === 'Drag') {
      const distQuery = Math.hypot(query.x - x, query.y - y);
      if (distQuery <= 6.5) {
        dragTargetRef.current = 'query';
        return;
      }
      let closestId: string | null = null;
      let bestDist = 6.5;
      for (const pt of points) {
        const d = Math.hypot(pt.x - x, pt.y - y);
        if (d < bestDist) {
          bestDist = d;
          closestId = pt.id;
        }
      }
      if (closestId) {
        dragTargetRef.current = closestId;
        dragSnapshotTakenRef.current = false;
      } else {
        setQuery({ x, y });
        markGuidedStep('classifier');
      }
      return;
    }

    if (mode === 'Test') {
      dragTargetRef.current = 'query';
      setQuery({ x, y });
      markGuidedStep('classifier');
      return;
    }

    if (mode === 'Remove') {
      let closestIdx = -1;
      let bestDist = 7;
      points.forEach((pt, idx) => {
        const d = Math.hypot(pt.x - x, pt.y - y);
        if (d < bestDist) {
          bestDist = d;
          closestIdx = idx;
        }
      });
      if (closestIdx >= 0) {
        commitPoints(points.filter((_, i) => i !== closestIdx));
      }
      return;
    }

    if (points.length < 120) {
      commitPoints([
        ...points,
        createPlaygroundPoint(
          x,
          y,
          mode === 'Red' ? 'red' : 'blue',
          `${Date.now()}`,
        ),
      ]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = dragTargetRef.current;
    if (!target) return;
    const { x, y } = getGraphCoords(e.clientX, e.clientY);
    if (target === 'query') {
      setQuery({ x, y });
      return;
    }
    if (!dragSnapshotTakenRef.current) {
      setUndoStack((prev) => [...prev.slice(-24), points]);
      setRedoStack([]);
      dragSnapshotTakenRef.current = true;
    }
    setPoints((prev) =>
      prev.map((pt) => (pt.id === target ? { ...pt, x, y } : pt)),
    );
    markGuidedStep('classifier');
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragTargetRef.current) {
      dragTargetRef.current = null;
      dragSnapshotTakenRef.current = false;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const saveBaseline = () => {
    if (!details) return;
    setSnapshot({
      points: points.map((p) => ({ x: p.x, y: p.y, label: p.label })),
      k: effectiveK,
      query: { ...query },
      label: details.label,
      red: details.red,
      blue: details.blue,
    });
  };

  const saveToHistory = async () => {
    if (!details) return;
    await saveHistoryRecord({
      type: 'knn',
      inputSummary: `K=${effectiveK}, ${points.length} points, Test (${query.x}, ${query.y})`,
      prediction: `${details.label} (${details.red} Red / ${details.blue} Blue)`,
      score: Math.max(details.red, details.blue) / effectiveK,
      comparisonSummary: snapshot
        ? `Baseline ${snapshot.label} (K=${snapshot.k}) → Current ${details.label} (K=${effectiveK})`
        : undefined,
    });
    markGuidedStep('classifier');
    setSavedMsg('Saved KNN configuration and prediction to Experiment History.');
    window.setTimeout(() => setSavedMsg(null), 3500);
  };

  const verifyChallenge = (challengeId: string) => {
    if (!details) {
      setChallengeMsg('Place at least K points on the graph first.');
      return;
    }

    if (challengeId === 'ch1') {
      const hasAddedBlue = points.some((p) => p.label === 'blue' && p.x < 55 && p.y > 45);
      if (details.label === 'Blue' && hasAddedBlue) {
        setChallengeStatus((s) => ({ ...s, ch1: true }));
        setChallengeMsg(
          `Passed Challenge 01! The white ring at (${query.x}, ${query.y}) now predicts Blue (${details.blue} Blue vs ${details.red} Red votes).`,
        );
      } else {
        setChallengeMsg(
          `Not yet: currently predicting ${details.label}. Add Blue points near the test ring in the upper-left until the prediction flips to Blue.`,
        );
      }
      return;
    }

    if (challengeId === 'ch2') {
      const overlaps =
        activePresetIdx === 1 ||
        points.some((a) =>
          points.some(
            (b) => a.label !== b.label && Math.hypot(a.x - b.x, a.y - b.y) < 18,
          ),
        );
      if (overlaps && effectiveK >= 5) {
        const k1 = voteDetailed(points, query.x, query.y, 1);
        setChallengeStatus((s) => ({ ...s, ch2: true }));
        setChallengeMsg(
          `Passed Challenge 02! On overlapping points, K=1 predicts ${k1.label} while K=${effectiveK} averages ${details.red} Red / ${details.blue} Blue votes → ${details.label}.`,
        );
      } else {
        setChallengeMsg(
          'Load "Overlapping Groups" (or place mixed Red/Blue points close together) and raise K to 5 or 7 to verify.',
        );
      }
      return;
    }

    if (challengeId === 'ch3') {
      if (points.length >= 3) {
        const k1 = voteDetailed(points, query.x, query.y, 1);
        const k3 = voteDetailed(points, query.x, query.y, 3);
        if (k1.label !== k3.label) {
          setChallengeStatus((s) => ({ ...s, ch3: true }));
          setChallengeMsg(
            `Passed Challenge 03! At (${query.x}, ${query.y}), K=1 follows the nearest single point (${k1.label}) whereas K=3 flips to the surrounding group (${k3.label}).`,
          );
        } else {
          setChallengeMsg(
            'Load the "Outliers" preset and move the test ring close to the single Blue dot at (27, 68) so K=1 predicts Blue while K=3 predicts Red.',
          );
        }
      }
      return;
    }

    if (challengeId === 'ch4') {
      if (points.length >= 5) {
        const labelsAcrossK = [1, 3, 5, 7]
          .filter((kv) => kv <= points.length)
          .map((kv) => voteDetailed(points, query.x, query.y, kv).label);
        const flippedByK = new Set(labelsAcrossK).size > 1;
        if (flippedByK && effectiveK !== 1) {
          setChallengeStatus((s) => ({ ...s, ch4: true }));
          setChallengeMsg(
            `Passed Challenge 04! Changing K at (${query.x}, ${query.y}) flips the winner (${labelsAcrossK.join(' → ')}).`,
          );
        } else {
          setChallengeMsg(
            'Place the test ring near a mixed border where K=1 and K=5 disagree, then select K=3, 5, or 7.',
          );
        }
      }
    }
  };

  const kthRadius =
    details && details.nearest.length > 0
      ? details.nearest[details.nearest.length - 1].euclidean
      : 0;

  const showLines = animStep === null || animStep >= 2;
  const showCircle = animStep === null || animStep >= 3;
  const showNeighbourGlow = animStep === null || animStep >= 3;
  const showResultBadge = animStep === null || animStep >= 5;

  const tryItContent = (
    <div className="space-y-4">
      {/* Mode toolbar */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Interaction mode">
        {(
          [
            ['Drag', 'Drag Points'],
            ['Test', 'Test Ring'],
            ['Red', 'Add Red'],
            ['Blue', 'Add Blue'],
            ['Remove', 'Remove'],
          ] as [ToolMode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`px-3 py-2 rounded-[10px] border text-xs font-semibold transition-colors min-h-[40px] cursor-pointer ${
              mode === m
                ? 'border-[#086B57] bg-[#086B57] text-white'
                : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="text-xs text-[#334155]" aria-live="polite">
        {mode === 'Drag'
          ? 'Drag any Red circle, Blue square, or the white test ring directly.'
          : mode === 'Test'
            ? 'Click or drag anywhere on the graph to place the white test ring.'
            : mode === 'Remove'
              ? 'Click any training point to delete it.'
              : `Click on the graph to place a new ${mode} point (${points.length}/120).`}
      </p>

      {/* Interactive 100x100 SVG Canvas */}
      <div className="dotted-surface rounded-[16px] border border-[#DCE4DF] p-2.5 sm:p-4 flex flex-col items-center gap-3">
        <svg
          ref={svgRef}
          role="img"
          aria-label="Interactive K-Nearest Neighbours graph"
          viewBox="0 0 100 100"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full max-w-[410px] aspect-square rounded-[12px] border border-[#BCD2C7] bg-white touch-none select-none cursor-crosshair"
        >
          {boundaryUrl && animStep === null ? (
            <image href={boundaryUrl} width="100" height="100" opacity="0.9" />
          ) : null}

          {[20, 40, 60, 80].map((v) => (
            <g key={v} stroke="#CBD5E1" strokeWidth="0.25" opacity="0.7">
              <line x1={v} y1="0" x2={v} y2="100" />
              <line x1="0" y1={v} x2="100" y2={v} />
            </g>
          ))}

          {details && showCircle && kthRadius > 0 ? (
            <circle
              cx={query.x}
              cy={100 - query.y}
              r={kthRadius}
              fill="#086B57"
              fillOpacity="0.06"
              stroke="#086B57"
              strokeWidth="0.6"
              strokeDasharray="1.8 1.2"
            />
          ) : null}

          {details && showLines
            ? (animStep === 2 ? details.allSorted.slice(0, Math.min(8, points.length)) : details.nearest).map(
                (p, i) => (
                  <line
                    key={i}
                    x1={query.x}
                    y1={100 - query.y}
                    x2={p.x}
                    y2={100 - p.y}
                    stroke={animStep === 2 ? '#94A3B8' : '#14213D'}
                    strokeWidth={animStep === 2 ? '0.35' : '0.6'}
                    strokeDasharray="1.4 1"
                  />
                ),
              )
            : null}

          {points.map((pt) => {
            const isNearest =
              showNeighbourGlow &&
              details?.nearest.some((n) => n.index === points.indexOf(pt));
            return pt.label === 'red' ? (
              <g key={pt.id}>
                {isNearest ? (
                  <circle
                    cx={pt.x}
                    cy={100 - pt.y}
                    r="3.4"
                    fill="none"
                    stroke="#14213D"
                    strokeWidth="0.65"
                  />
                ) : null}
                <circle
                  cx={pt.x}
                  cy={100 - pt.y}
                  r="2.1"
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth="0.45"
                />
              </g>
            ) : (
              <g key={pt.id}>
                {isNearest ? (
                  <rect
                    x={pt.x - 3.1}
                    y={96.9 - pt.y}
                    width="6.2"
                    height="6.2"
                    rx="0.8"
                    fill="none"
                    stroke="#14213D"
                    strokeWidth="0.65"
                  />
                ) : null}
                <rect
                  x={pt.x - 1.9}
                  y={98.1 - pt.y}
                  width="3.8"
                  height="3.8"
                  rx="0.5"
                  fill="#1D4ED8"
                  stroke="#FFFFFF"
                  strokeWidth="0.45"
                />
              </g>
            );
          })}

          <circle
            cx={query.x}
            cy={100 - query.y}
            r="2.7"
            fill="#FFFFFF"
            stroke="#14213D"
            strokeWidth="1.15"
          />
          {showResultBadge && details ? (
            <circle
              cx={query.x}
              cy={100 - query.y}
              r="1.15"
              fill={details.label === 'Red' ? '#DC2626' : '#1D4ED8'}
            />
          ) : null}
        </svg>

        {/* Clear Graph Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
            Red group
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8]" />
            Blue group
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full border-2 border-[#14213D] bg-white" />
            Test ring
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <SecondaryButton size="sm" disabled={!undoStack.length} onClick={handleUndo}>
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Undo</span>
        </SecondaryButton>
        <SecondaryButton size="sm" disabled={!redoStack.length} onClick={handleRedo}>
          <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Redo</span>
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={handleSeededRandom}>
          <Shuffle className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
          <span>Randomize</span>
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={handleReset}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset</span>
        </SecondaryButton>
      </div>

      {/* 5 Educational Presets */}
      <div>
        <p className="text-xs font-semibold text-[#14213D] mb-1.5">
          Dataset Pattern Presets
        </p>
        <div className="flex flex-wrap gap-1.5">
          {PLAYGROUND_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setActivePresetIdx(idx);
                commitPoints(buildPreset(idx));
              }}
              className={`px-2.5 py-1.5 rounded-[9px] border text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                activePresetIdx === idx
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const observeContent = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D] tabular-nums">
        <span>
          Points: {counts.total}/120 ({counts.red} Red · {counts.blue} Blue)
        </span>
        <span>
          Test Ring: ({query.x}, {query.y})
        </span>
      </div>

      {details ? (
        <>
          <div className="rounded-[14px] bg-white border border-[#BCD2C7] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono font-semibold text-[#086B57]">
                KNN Prediction (K = {effectiveK})
              </p>
              <h2 className="text-3xl font-extrabold text-[#14213D] mt-0.5">
                {details.label}
              </h2>
              <p className="text-xs text-[#334155] mt-1 font-mono tabular-nums">
                {details.red} Red votes · {details.blue} Blue votes (
                {Math.round(
                  (Math.max(details.red, details.blue) / effectiveK) * 100,
                )}
                % vote share)
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-[12px] border flex items-center justify-center shrink-0 ${
                details.label === 'Red'
                  ? 'bg-[#FCEBF2] border-[#EABBC9]'
                  : 'bg-[#EAF2FF] border-[#C5D8F5]'
              }`}
              aria-hidden="true"
            >
              <span
                className={`w-5 h-5 ${
                  details.label === 'Red'
                    ? 'rounded-full bg-[#DC2626]'
                    : 'rounded-sm bg-[#1D4ED8]'
                }`}
              />
            </div>
          </div>

          <div className="h-3 rounded-full bg-white border border-[#DCE4DF] overflow-hidden flex">
            <div
              className="h-full bg-[#DC2626] transition-[width] duration-300 ease-out"
              style={{ width: `${(details.red / effectiveK) * 100}%` }}
            />
            <div
              className="h-full bg-[#1D4ED8] transition-[width] duration-300 ease-out"
              style={{ width: `${(details.blue / effectiveK) * 100}%` }}
            />
          </div>

          {/* K selector */}
          <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5 space-y-2">
            <p className="text-xs font-bold text-[#14213D]">
              Choose K (Number of voting neighbours)
            </p>
            <div className="flex flex-wrap gap-2">
              {[1, 3, 5, 7, 9].map((kv) => {
                const disabled = points.length < kv;
                return (
                  <button
                    key={kv}
                    type="button"
                    disabled={disabled}
                    aria-pressed={k === kv}
                    onClick={() => {
                      setK(kv);
                      markGuidedStep('classifier');
                    }}
                    className={`px-3.5 py-2 rounded-[9px] border text-xs font-mono font-bold transition-colors min-h-[40px] disabled:opacity-40 cursor-pointer ${
                      k === kv
                        ? 'border-[#086B57] bg-[#086B57] text-white'
                        : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
                    }`}
                  >
                    K={kv}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#52615D]">
              {effectiveK === 1
                ? 'K = 1 follows the single closest point — sharp boundaries, sensitive to outliers.'
                : effectiveK >= 7
                  ? `K = ${effectiveK} averages a wider neighbourhood — smoother boundaries, less swayed by stray dots.`
                  : `K = ${effectiveK} balances local detail with majority stability.`}
            </p>
          </div>

          {/* Nearest Neighbour Distances */}
          <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5 space-y-2">
            <p className="text-xs font-bold text-[#14213D]">
              Closest {effectiveK} Neighbour Distances
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-mono tabular-nums">
              {details.nearest.map((n, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-[8px] bg-[#F9FAF7] border border-[#DCE4DF]"
                >
                  <span
                    className={`font-bold ${
                      n.label === 'red' ? 'text-[#DC2626]' : 'text-[#1D4ED8]'
                    }`}
                  >
                    #{idx + 1} {n.label === 'red' ? 'Red' : 'Blue'} ({n.x}, {n.y})
                  </span>
                  <span className="text-[#52615D]">
                    d={n.euclidean.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Baseline + Save to History */}
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton size="sm" onClick={saveBaseline}>
              <GitCompare className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
              <span>Save Before Snapshot</span>
            </SecondaryButton>
            <PrimaryButton size="sm" onClick={saveToHistory}>
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save to History</span>
            </PrimaryButton>
          </div>

          {snapshot ? (
            <div className="rounded-[12px] border border-[#BCD2C7] bg-white p-3 text-xs text-[#14213D]">
              <strong>Before vs After:</strong> Saved baseline ({snapshot.points.length}{' '}
              pts, K={snapshot.k}) predicted{' '}
              <strong className="font-mono">{snapshot.label}</strong> (
              {snapshot.red}R/{snapshot.blue}B) → Current ({points.length} pts,
              K={effectiveK}) predicts{' '}
              <strong className="font-mono text-[#086B57]">
                {details.label}
              </strong>{' '}
              ({details.red}R/{details.blue}B).
            </div>
          ) : null}

          <ToastBanner message={savedMsg} />
        </>
      ) : (
        <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-5 text-center text-sm text-[#52615D]">
          Add at least {k} training points on the left (or load a preset) to
          compute nearest-neighbour votes.
        </div>
      )}
    </div>
  );

  const whyContent = (
    <div className="space-y-6">
      {/* Animated Step-by-Step KNN Walkthrough */}
      <div className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#14213D]">
              Step-by-Step KNN Decision Animation
            </h3>
            <p className="text-xs text-[#52615D]">
              Watch the five steps KNN executes on the graph above every time
              you test a point.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PrimaryButton
              size="sm"
              onClick={() => {
                if (animPlaying) {
                  setAnimPlaying(false);
                } else {
                  setAnimStep((s) => (s === null || s >= 5 ? 1 : s));
                  setAnimPlaying(true);
                }
              }}
            >
              {animPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </PrimaryButton>
            <SecondaryButton
              size="sm"
              onClick={() => {
                setAnimPlaying(false);
                setAnimStep((s) => (s === null ? 1 : s >= 5 ? null : s + 1));
              }}
            >
              <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{animStep === 5 ? 'Show Full Map' : 'Next Step'}</span>
            </SecondaryButton>
            {animStep !== null ? (
              <button
                type="button"
                onClick={() => {
                  setAnimPlaying(false);
                  setAnimStep(null);
                }}
                className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold text-[#52615D] hover:text-[#14213D] cursor-pointer"
              >
                Exit Animation
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {WALKTHROUGH_STAGES.map((stage) => {
            const active = animStep === stage.step;
            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => {
                  setAnimPlaying(false);
                  setAnimStep(stage.step);
                }}
                className={`text-left rounded-[10px] border p-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#086B57] bg-[#E8F6F0]'
                    : 'border-[#DCE4DF] bg-white hover:border-[#086B57]'
                }`}
              >
                <p className="text-[11px] font-mono font-bold text-[#086B57]">
                  Step 0{stage.step}
                </p>
                <p className="text-xs font-bold text-[#14213D] mt-0.5">
                  {stage.title}
                </p>
                <p className="text-[11px] text-[#52615D] mt-1 leading-snug">
                  {stage.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* State-Validated Mini Challenges */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#14213D] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <span>Interactive KNN Challenges (Verified Against Live Graph)</span>
          </h3>
          <span className="text-xs font-mono font-semibold text-[#086B57] tabular-nums">
            {Object.values(challengeStatus).filter(Boolean).length}/4 completed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              id: 'ch1',
              title: 'Challenge 01 · Flip Red → Blue',
              goal: 'Add Blue points near the white test ring in the upper-left until the prediction changes to Blue.',
            },
            {
              id: 'ch2',
              title: 'Challenge 02 · Overlapping Groups',
              goal: 'Load "Overlapping Groups" and increase K to 5 or 7 to smooth noisy boundaries.',
            },
            {
              id: 'ch3',
              title: 'Challenge 03 · Outlier Trap',
              goal: 'Load "Outliers" and place the test ring beside the stray Blue point at (27, 68) so K=1 and K=3 disagree.',
            },
            {
              id: 'ch4',
              title: 'Challenge 04 · Flip Prediction With K Only',
              goal: 'Position the test ring near a mixed border where changing K between 1 and 5/7 flips the winner.',
            },
          ].map((ch) => {
            const passed = Boolean(challengeStatus[ch.id]);
            const selected = activeChallengeId === ch.id;
            return (
              <div
                key={ch.id}
                className={`rounded-[12px] border p-3.5 space-y-2 transition-colors ${
                  passed
                    ? 'border-[#BCD2C7] bg-[#E8F6F0]'
                    : selected
                      ? 'border-[#086B57] bg-white'
                      : 'border-[#DCE4DF] bg-[#F9FAF7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#14213D]">{ch.title}</p>
                  {passed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#086B57]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Passed
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[#334155]">{ch.goal}</p>
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    setActiveChallengeId(ch.id);
                    verifyChallenge(ch.id);
                  }}
                >
                  Check My Graph
                </SecondaryButton>
              </div>
            );
          })}
        </div>

        {challengeMsg ? (
          <p className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0] p-3 text-xs font-semibold text-[#14213D]">
            {challengeMsg}
          </p>
        ) : null}
      </div>
    </div>
  );

  const advancedContent = (
    <div className="space-y-2">
      <p>
        K-Nearest Neighbours (KNN) stores every training point and classifies a
        new location by finding the <strong>K</strong> closest examples using
        Euclidean distance: √((x₁ − x₂)² + (y₁ − y₂)²).
      </p>
      <p>
        KNN requires zero training epochs, making adding and dragging examples
        instantaneous — though measuring distances gets slower as datasets scale
        to millions of points.
      </p>
    </div>
  );

  return (
    <ExperimentShell
      walkthroughKey="knn-v1"
      headerBadge="Lab 04 · K-Nearest Neighbours Playground"
      title="Play with patterns."
      titleAccent="patterns."
      subtitle="Drag training points, move the white test ring, and watch how K and nearby examples reshape decision boundaries live."
      resultTone="blue"
      flowSteps={[
        'Training Examples',
        'Test Ring (x, y)',
        'Measure Distances',
        'K Nearest Vote',
        'Decision Boundary',
      ]}
      understandText="In K-Nearest Neighbours, there are no secret equations hidden inside layers. Each new test point simply asks the K closest training examples to vote on its label."
      tryItContent={tryItContent}
      observeContent={observeContent}
      whyContent={whyContent}
      experimentAgainPrompt="Want to train a parametric boundary with epochs and loss curves next? Try training your own Fruit Classifier."
      experimentAgainActions={
        <SecondaryButton
          size="sm"
          onClick={() => {
            setActivePresetIdx(2);
            commitPoints(buildPreset(2));
            setQuery({ x: 27, y: 66 });
            setK(1);
          }}
        >
          Try Outlier Example (K=1)
        </SecondaryButton>
      }
      nextLabel="Next · Train Your First Model"
      nextTo="/train"
      advancedTitle="KNN Algorithm Notes & Computational Trade-offs"
      advancedContent={advancedContent}
      walkthroughSteps={[
        {
          target: 'Drag Points & Test Ring',
          instruction:
            'In "Drag Points" mode, grab any red circle, blue square, or the white test ring to watch the shaded boundary redraw live.',
        },
        {
          target: 'K Selector & Distance Circle',
          instruction:
            'Switch between K=1, 3, 5, 7, and 9 to see how a wider voting circle smooths away stray outliers.',
        },
        {
          target: 'Step-by-Step Animation & Challenges',
          instruction:
            'Use Play/Next Step in Step 04 to animate the 5 KNN steps, then verify your understanding with the 4 challenges.',
        },
      ]}
    />
  );
}
