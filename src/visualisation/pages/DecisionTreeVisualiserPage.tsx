import React, { useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildTreePlaybackSteps,
  DECISION_DATASETS,
  routeSampleThroughTree,
  trainDecisionTree,
  type DecisionDatasetId,
  type DecisionNode,
  type ImpurityMetric,
} from '../algorithms/decisionTree';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

interface PositionedNode {
  node: DecisionNode;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  branchTag?: string;
}

function layoutTreeNodes(root: DecisionNode, topY = 42, levelH = 92): { nodes: PositionedNode[]; width: number } {
  // Count leaves in each subtree so every leaf receives a guaranteed non-overlapping slot
  const leafCounts = new Map<string, number>();
  function countLeaves(node: DecisionNode): number {
    if (node.isLeaf || !node.left || !node.right) {
      leafCounts.set(node.id, 1);
      return 1;
    }
    const total = countLeaves(node.left) + countLeaves(node.right);
    leafCounts.set(node.id, total);
    return total;
  }
  const totalLeaves = countLeaves(root);
  const slotW = 132;
  const padX = 24;
  const width = Math.max(680, totalLeaves * slotW + padX * 2);
  const innerW = width - padX * 2;

  const result: PositionedNode[] = [];
  function walk(
    node: DecisionNode,
    leafOffset: number,
    parentX?: number,
    parentY?: number,
    branchTag?: string,
  ): number {
    const y = topY + node.depth * levelH;
    if (node.isLeaf || !node.left || !node.right) {
      const x = padX + ((leafOffset + 0.5) / totalLeaves) * innerW;
      result.push({ node, x, y, parentX, parentY, branchTag });
      return x;
    }
    const leftCount = leafCounts.get(node.left.id) ?? 1;
    const nodeWidth = leafCounts.get(node.id) ?? 1;
    const approxX = padX + ((leafOffset + nodeWidth / 2) / totalLeaves) * innerW;
    const leftX = walk(node.left, leafOffset, approxX, y, node.split?.leftLabel ?? 'Yes');
    const rightX = walk(node.right, leafOffset + leftCount, approxX, y, node.split?.rightLabel ?? 'No');
    const exactX = (leftX + rightX) / 2;
    // Update child edges to anchor cleanly at exact parent midpoint
    for (const item of result) {
      if (item.node.id === node.left.id || item.node.id === node.right.id) {
        item.parentX = exactX;
      }
    }
    result.push({ node, x: exactX, y, parentX, parentY, branchTag });
    return exactX;
  }
  walk(root, 0);
  return { nodes: result, width };
}

export const DecisionTreeVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('decision-tree')!;

  const [datasetId, setDatasetId] = useState<DecisionDatasetId>('cricket');
  const [metric, setMetric] = useState<ImpurityMetric>('gini');
  const [maxDepth, setMaxDepth] = useState<number>(3);
  const [minSamplesLeaf, setMinSamplesLeaf] = useState<number>(1);
  const [queryValues, setQueryValues] = useState<Record<string, number | string>>(
    () => ({ ...DECISION_DATASETS.cricket.defaultQuery }),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>('n-1');

  const dataset = DECISION_DATASETS[datasetId];

  const handleSelectDataset = (nextId: DecisionDatasetId) => {
    setDatasetId(nextId);
    setQueryValues({ ...DECISION_DATASETS[nextId].defaultQuery });
    setSelectedNodeId('n-1');
  };

  const treeResult = useMemo(
    () => trainDecisionTree(dataset, dataset.rows, { metric, maxDepth, minSamplesLeaf }),
    [dataset, metric, maxDepth, minSamplesLeaf],
  );

  const steps = useMemo(() => buildTreePlaybackSteps(treeResult), [treeResult]);
  const engine = useSimulationEngine({ steps, baseIntervalMs: 550, startAtEnd: true });

  const visibleLimit = engine.currentStep?.state.visibleStepCount ?? steps.length;
  const visibleNodeIds = useMemo(() => {
    const set = new Set<string>();
    treeResult.trace.slice(0, visibleLimit).forEach((t) => set.add(t.nodeId));
    return set;
  }, [treeResult.trace, visibleLimit]);

  const routed = useMemo(
    () => routeSampleThroughTree(treeResult.root, queryValues),
    [treeResult.root, queryValues],
  );

  // Overfitting comparison: Shallow (depth 2) vs Deep (depth 5)
  const shallowComp = useMemo(
    () => trainDecisionTree(dataset, dataset.rows, { metric, maxDepth: 2, minSamplesLeaf: 1 }),
    [dataset, metric],
  );
  const deepComp = useMemo(
    () => trainDecisionTree(dataset, dataset.rows, { metric, maxDepth: 5, minSamplesLeaf: 1 }),
    [dataset, metric],
  );

  const treeLayout = useMemo(() => layoutTreeNodes(treeResult.root), [treeResult.root]);
  const positioned = treeLayout.nodes;
  const svgWidth = treeLayout.width;
  const svgHeight = Math.max(260, (treeResult.maxActualDepth + 1) * 95 + 24);

  const inspectedNode = useMemo(
    () => positioned.find((p) => p.node.id === selectedNodeId)?.node ?? treeResult.root,
    [positioned, selectedNodeId, treeResult.root],
  );

  const handleReset = () => {
    setMetric('gini');
    setMaxDepth(3);
    setMinSamplesLeaf(1);
    setQueryValues({ ...dataset.defaultQuery });
    engine.reset();
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'dt-shallow-fit') {
      const ok = (datasetId === 'fruit' || datasetId === 'cricket') && maxDepth === 2 && treeResult.accuracy >= 0.85;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Achieved ${Math.round(treeResult.accuracy * 100)}% accuracy with Max Depth = 2!`
          : `Current: Dataset=${datasetId}, Max Depth=${maxDepth}, Accuracy=${Math.round(treeResult.accuracy * 100)}%. Use Fruit or Cricket with Depth=2.`,
      };
    }
    if (challengeId === 'dt-impurity-zero') {
      const allPure = treeResult.pureLeafCount === treeResult.leafCount || treeResult.accuracy >= 0.999;
      return {
        challengeId,
        passed: allPure,
        feedback: allPure
          ? `${treeResult.pureLeafCount}/${treeResult.leafCount} leaves are pure (0.00 impurity) at ${Math.round(treeResult.accuracy * 100)}% accuracy!`
          : `Current accuracy ${Math.round(treeResult.accuracy * 100)}% (${treeResult.pureLeafCount}/${treeResult.leafCount} pure leaves). Raise Max Depth!`,
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'dt-depth-limit',
      title: 'What happens if Max Depth is cut from 4 down to 1 (a Decision Stump)?',
      question: 'Restricting a tree to only one root split leaves all nuanced edge cases unsplit—what changes?',
      options: [
        'Accuracy stays 100% because the root question always handles every example',
        'The tree asks only 1 question, reducing leaf count to 2 and potentially underfitting',
        'Impurity becomes negative inside leaves',
      ],
      correctAnswerIndex: 1,
      applyModification: () => setMaxDepth(1),
      restoreBaseline: () => setMaxDepth(3),
      explainResult: () =>
        `At Max Depth = 1 (a decision stump), the model makes just 1 split (${treeResult.leafCount} leaves) and reaches ${Math.round(
          treeResult.accuracy * 100,
        )}% training accuracy—high bias / underfitting on subtle datasets.`,
    },
  ];

  const canvasContent = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D]">
        <span>Click any node to inspect its class counts &amp; impurity</span>
        <span>Green bold edges = Active Query Route ({routed.prediction})</span>
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-auto rounded-[12px] border border-[#DCE4DF] bg-white"
        role="img"
        aria-label="Interactive Decision Tree diagram"
      >
        {positioned.map(({ node, x, y, parentX, parentY, branchTag }) => {
          if (parentX === undefined || parentY === undefined) return null;
          if (!visibleNodeIds.has(node.id)) return null;
          const onRoute = routed.pathNodeIds.includes(node.id);
          const midX = (parentX + x) / 2;
          const midY = (parentY + y) / 2;
          return (
            <g key={`edge-${node.id}`}>
              <line
                x1={parentX}
                y1={parentY + 22}
                x2={x}
                y2={y - 22}
                stroke={onRoute ? '#086B57' : '#CBD5E1'}
                strokeWidth={onRoute ? 3 : 1.6}
              />
              <rect x={midX - 30} y={midY - 9} width="60" height="17" rx="4" fill="#F9FAF7" stroke="#DCE4DF" />
              <text x={midX} y={midY + 3} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={onRoute ? '#086B57' : '#475569'}>
                {branchTag}
              </text>
            </g>
          );
        })}

        {positioned.map(({ node, x, y }) => {
          if (!visibleNodeIds.has(node.id)) return null;
          const onRoute = routed.pathNodeIds.includes(node.id);
          const isSelected = node.id === selectedNodeId;
          const isActiveStep = engine.currentStep?.state.activeNodeId === node.id;
          const boxW = node.isLeaf ? 114 : 136;
          const boxH = 44;

          return (
            <g
              key={node.id}
              onClick={() => setSelectedNodeId(node.id)}
              className="cursor-pointer"
            >
              <rect
                x={x - boxW / 2}
                y={y - boxH / 2}
                width={boxW}
                height={boxH}
                rx="10"
                fill={node.isLeaf ? (onRoute ? '#C4EF91' : '#E8F6F0') : onRoute ? '#EAF2FF' : '#FFFFFF'}
                stroke={isSelected || isActiveStep ? '#14213D' : onRoute ? '#086B57' : '#94A3B8'}
                strokeWidth={isSelected || onRoute ? 2.2 : 1.4}
              />
              <text x={x} y={y - 4} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#14213D">
                {node.isLeaf ? `Predict: ${node.majorityClass}` : `${node.split?.featureName}?`}
              </text>
              <text x={x} y={y + 11} textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#475569">
                n={node.total} · {metric}={node.impurity.toFixed(2)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Query Path Trace */}
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3 space-y-1.5">
        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
          Test Input Decision Path -&gt; Prediction: {routed.prediction}
        </p>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          {routed.steps.map((st, idx) => (
            <span
              key={st.nodeId}
              className="px-2.5 py-1 rounded-[8px] border border-[#BCD2C7] bg-white text-[#14213D]"
            >
              {idx + 1}. {st.question} <strong>{st.answer}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Dataset Table</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(DECISION_DATASETS) as DecisionDatasetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectDataset(id)}
              className={`px-2.5 py-1 rounded-[8px] border font-semibold cursor-pointer ${
                datasetId === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {id === 'cricket' ? 'Cricket' : id === 'fruit' ? 'Fruit' : 'Exam Noise'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Split Criterion</span>
        <div className="grid grid-cols-2 gap-1.5">
          {(['gini', 'entropy'] as ImpurityMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`px-2.5 py-1.5 rounded-[8px] border font-bold capitalize cursor-pointer ${
                metric === m
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {m === 'gini' ? 'Gini Impurity' : 'Shannon Entropy'}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Max Depth</span>
          <span className="font-mono text-[#086B57]">{maxDepth}</span>
        </div>
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={maxDepth}
          onChange={(e) => setMaxDepth(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Min Samples per Leaf</span>
          <span className="font-mono text-[#086B57]">{minSamplesLeaf}</span>
        </div>
        <input
          type="range"
          min={1}
          max={4}
          step={1}
          value={minSamplesLeaf}
          onChange={(e) => setMinSamplesLeaf(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <div className="pt-2 border-t border-[#DCE4DF] space-y-2">
        <p className="font-bold text-[#14213D]">Test Sample Input</p>
        {dataset.features.map((feat) => (
          <label key={feat.name} className="block space-y-1">
            <div className="flex justify-between text-[#334155]">
              <span>{feat.name}</span>
              <span className="font-mono font-bold text-[#086B57]">
                {String(queryValues[feat.name] ?? '')}
                {feat.unit ?? ''}
              </span>
            </div>
            {feat.kind === 'categorical' ? (
              <select
                value={String(queryValues[feat.name] ?? feat.categories?.[0] ?? '')}
                onChange={(e) =>
                  setQueryValues((prev) => ({ ...prev, [feat.name]: e.target.value }))
                }
                className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
              >
                {(feat.categories ?? []).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="range"
                min={feat.min ?? 0}
                max={feat.max ?? 100}
                step={feat.step ?? 1}
                value={Number(queryValues[feat.name] ?? feat.min ?? 0)}
                onChange={(e) =>
                  setQueryValues((prev) => ({ ...prev, [feat.name]: Number(e.target.value) }))
                }
                className="w-full accent-[#086B57]"
              />
            )}
          </label>
        ))}
      </div>

      <SecondaryButton size="sm" onClick={handleReset} className="w-full">
        Reset Tree &amp; Sample
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Train Accuracy</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {Math.round(treeResult.accuracy * 100)}%
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Nodes / Leaves</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {treeResult.nodeCount} / {treeResult.leafCount}
          </p>
        </div>
      </div>

      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-3 space-y-1 text-xs">
        <p className="font-mono font-bold text-[#086B57]">
          Inspected Node ({inspectedNode.id}, Depth {inspectedNode.depth})
        </p>
        <p className="text-[#14213D] font-semibold">
          {inspectedNode.isLeaf
            ? `Leaf predicting ${inspectedNode.majorityClass}`
            : `Rule: ${inspectedNode.split?.featureName} (${inspectedNode.split?.leftLabel})`}
        </p>
        <p className="font-mono text-[#52615D]">
          Counts: {Object.entries(inspectedNode.counts).map(([k, v]) => `${k}=${v}`).join(' · ')}
        </p>
        <p className="font-mono text-[#14213D]">
          {metric === 'gini' ? 'Gini Impurity' : 'Entropy'}: {inspectedNode.impurity.toFixed(3)}
          {inspectedNode.split ? ` · Gain: ${inspectedNode.split.gain.toFixed(3)}` : ''}
        </p>
      </div>
    </div>
  );

  const extraComparisonSection = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3.5 space-y-1">
        <p className="font-mono font-bold text-[#086B57]">Shallow Tree (Max Depth = 2)</p>
        <p className="text-[#14213D] font-semibold">
          Nodes: {shallowComp.nodeCount} · Leaves: {shallowComp.leafCount} · Train Accuracy:{' '}
          {Math.round(shallowComp.accuracy * 100)}%
        </p>
        <p className="text-[#334155]">
          Captures broad dominant rules cleanly—less prone to memorising single noisy rows.
        </p>
      </div>
      <div className="rounded-[12px] border border-[#E8C5AB] bg-[#FFF0E3]/60 p-3.5 space-y-1">
        <p className="font-mono font-bold text-[#9A3412]">Deep Tree (Max Depth = 5)</p>
        <p className="text-[#14213D] font-semibold">
          Nodes: {deepComp.nodeCount} · Leaves: {deepComp.leafCount} · Train Accuracy:{' '}
          {Math.round(deepComp.accuracy * 100)}%
        </p>
        <p className="text-[#334155]">
          Splits down to tiny 1–2 sample leaves to chase 100% training fit (overfitting risk on noisy data).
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
          <span>White/Blue box = Decision Split</span>
          <span>Mint box = Leaf Prediction</span>
          <span>Bold Green line = Active Query Route</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{
        dataset: datasetId,
        metric,
        maxDepth,
        minSamplesLeaf,
      }}
      currentSnapshotMetrics={{
        Accuracy: `${Math.round(treeResult.accuracy * 100)}%`,
        Nodes: treeResult.nodeCount,
        Leaves: treeResult.leafCount,
      }}
      whatIfScenarios={whatIfScenarios}
      extraComparisonSection={extraComparisonSection}
    />
  );
};
