import React, { useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  DECISION_DATASETS,
  routeSampleThroughTree,
  type DecisionDatasetId,
  type ImpurityMetric,
} from '../algorithms/decisionTree';
import {
  buildRandomForestSteps,
  predictRandomForest,
  trainRandomForest,
} from '../algorithms/randomForest';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

export const RandomForestVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('random-forest')!;

  const [datasetId, setDatasetId] = useState<DecisionDatasetId>('study');
  const [nTrees, setNTrees] = useState<number>(7);
  const [maxDepth, setMaxDepth] = useState<number>(3);
  const [metric, setMetric] = useState<ImpurityMetric>('gini');
  const [seed, setSeed] = useState<number>(2026);
  const [inspectedTreeIndex, setInspectedTreeIndex] = useState<number>(1);
  const [queryValues, setQueryValues] = useState<Record<string, number | string>>(
    () => ({ ...DECISION_DATASETS.study.defaultQuery }),
  );

  const dataset = DECISION_DATASETS[datasetId];

  const handleDatasetChange = (id: DecisionDatasetId) => {
    setDatasetId(id);
    setQueryValues({ ...DECISION_DATASETS[id].defaultQuery });
  };

  const forest = useMemo(
    () => trainRandomForest(dataset, { nTrees, maxDepth, metric, seed }),
    [dataset, nTrees, maxDepth, metric, seed],
  );

  const steps = useMemo(
    () => buildRandomForestSteps(forest, queryValues, dataset.classes),
    [forest, queryValues, dataset.classes],
  );

  const engine = useSimulationEngine({ steps, baseIntervalMs: 420 });

  const fullVote = useMemo(
    () => predictRandomForest(forest, queryValues, dataset.classes),
    [forest, queryValues, dataset.classes],
  );

  const activeVote = engine.currentStep?.state ?? fullVote;
  const inspectedEntry =
    forest.trees.find((t) => t.treeIndex === inspectedTreeIndex) ?? forest.trees[0];
  const inspectedRoute = useMemo(
    () => routeSampleThroughTree(inspectedEntry.root, queryValues),
    [inspectedEntry.root, queryValues],
  );

  const handleReset = () => {
    setNTrees(7);
    setMaxDepth(3);
    setMetric('gini');
    setSeed(2026);
    setQueryValues({ ...dataset.defaultQuery });
    engine.reset();
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'rf-unanimous-or-majority') {
      const ok = nTrees >= 9 && forest.ensembleAccuracy >= 0.85;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Forest of ${nTrees} trees achieved ${Math.round(forest.ensembleAccuracy * 100)}% accuracy!`
          : `Current: ${nTrees} trees, accuracy ${Math.round(forest.ensembleAccuracy * 100)}%. Need ≥ 9 trees and ≥ 85% accuracy.`,
      };
    }
    if (challengeId === 'rf-beat-single-tree') {
      const counts = Object.values(fullVote.voteCounts).filter((c) => c > 0);
      const splitVote = counts.length >= 2;
      return {
        challengeId,
        passed: splitVote,
        feedback: splitVote
          ? `Observed split ensemble vote (${Object.entries(fullVote.voteCounts)
              .map(([k, v]) => `${k}: ${v}`)
              .join(', ')}).`
          : `All ${nTrees} trees agreed unanimously on "${fullVote.prediction}". Adjust query features near a boundary to trigger disagreement!`,
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'rf-single-vs-11',
      title: 'What happens if you drop from an 11-Tree Forest down to just 1 Tree?',
      question: 'Without bagging across diverse bootstrap samples, how reliable is a single random subset tree?',
      options: [
        'One tree always beats 11 trees because it never averages out',
        'A single bootstrapped tree only sees ~63% of rows and relies on lucky feature draws, increasing variance',
        'Vote fraction becomes higher than 100%',
      ],
      correctAnswerIndex: 1,
      applyModification: () => setNTrees(1),
      restoreBaseline: () => setNTrees(7),
      explainResult: () =>
        `With ${nTrees} tree(s), ensemble accuracy is ${Math.round(
          forest.ensembleAccuracy * 100,
        )}%. Averaging many trees reduces variance caused by noisy rows or unlucky bootstrap draws.`,
    },
  ];

  const canvasContent = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D]">
        <span>Bootstrapped Ensemble ({activeVote.totalTrees} / {forest.trees.length} trees voted)</span>
        <span>Click any tree card to inspect its bootstrap stats &amp; path</span>
      </div>

      {/* Tree Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {forest.trees.map((entry) => {
          const vote = activeVote.perTreePredictions.find((p) => p.treeIndex === entry.treeIndex);
          const selected = entry.treeIndex === inspectedEntry.treeIndex;
          const voted = Boolean(vote);
          return (
            <button
              key={entry.treeIndex}
              type="button"
              onClick={() => setInspectedTreeIndex(entry.treeIndex)}
              className={`text-left rounded-[12px] border p-3 transition-colors cursor-pointer ${
                selected
                  ? 'border-[#14213D] bg-[#EAF2FF]/70 ring-1 ring-[#14213D]'
                  : voted
                    ? 'border-[#BCD2C7] bg-white hover:border-[#086B57]'
                    : 'border-[#DCE4DF] bg-[#F9FAF7] opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-bold text-[#52615D]">
                  Tree #{entry.treeIndex}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#E8F6F0] text-[10px] font-mono font-bold text-[#086B57]">
                  {Math.round(entry.treeAccuracyOnDataset * 100)}% acc
                </span>
              </div>
              <p className="mt-1.5 text-sm font-extrabold text-[#14213D]">
                {vote ? `Vote: ${vote.prediction}` : 'Waiting…'}
              </p>
              <p className="text-[10px] font-mono text-[#52615D] mt-0.5">
                {entry.nodeCount} nodes · {entry.oobCount} OOB rows
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Individual Tree Decision Path */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            Tree #{inspectedEntry.treeIndex} Path Inspection ({inspectedEntry.bootstrapIndices.length} bootstrap draws, {inspectedEntry.oobCount} out-of-bag skipped)
          </p>
          <span className="font-mono text-xs font-extrabold text-[#14213D]">
            Vote: {inspectedRoute.prediction}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs font-mono">
          {inspectedRoute.steps.map((st, idx) => (
            <span
              key={`${st.nodeId}-${idx}`}
              className="px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D]"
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
        <span className="font-bold text-[#14213D] block">Dataset</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(DECISION_DATASETS) as DecisionDatasetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleDatasetChange(id)}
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

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Number of Trees (T)</span>
          <span className="font-mono text-[#086B57]">{nTrees}</span>
        </div>
        <input
          type="range"
          min={1}
          max={15}
          step={2}
          value={nTrees}
          onChange={(e) => setNTrees(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Max Tree Depth</span>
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

      <div className="flex gap-2">
        <SecondaryButton size="sm" onClick={() => setSeed((s) => s + 17)} className="flex-1">
          Resample Seed ({seed})
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={handleReset} className="flex-1">
          Reset
        </SecondaryButton>
      </div>

      <div className="pt-2 border-t border-[#DCE4DF] space-y-2">
        <p className="font-bold text-[#14213D]">Query Sample Features</p>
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
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1">
        <p className="text-[11px] font-mono text-[#52615D]">Ensemble Majority Decision</p>
        <p className="text-lg font-extrabold text-[#086B57]">
          {activeVote.prediction}{' '}
          <span className="text-xs font-mono text-[#14213D]">
            ({Math.round(activeVote.voteFraction * 100)}% tree votes)
          </span>
        </p>
        <p className="text-[11px] text-[#52615D]">
          Vote fraction reflects tree agreement, <strong>not</strong> calibrated statistical probability.
        </p>
      </div>

      <div className="space-y-1.5 text-xs font-mono">
        {Object.entries(activeVote.voteCounts).map(([cls, count]) => {
          const pct = activeVote.totalTrees > 0 ? (count / activeVote.totalTrees) * 100 : 0;
          return (
            <div key={cls} className="space-y-0.5">
              <div className="flex justify-between">
                <span className="font-bold text-[#14213D]">{cls}</span>
                <span>
                  {count}/{activeVote.totalTrees} trees
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#DCE4DF] overflow-hidden">
                <div className="h-full bg-[#086B57]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Single Tree Acc</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {Math.round(forest.singleTreeAccuracy * 100)}%
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Forest Acc</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {Math.round(forest.ensembleAccuracy * 100)}%
          </p>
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
          <span>Each tree trains on bootstrap sample + random {forest.maxFeatures}-feature subsets</span>
          <span>OOB = rows omitted from that tree’s bootstrap draw</span>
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
        nTrees,
        maxDepth,
        seed,
      }}
      currentSnapshotMetrics={{
        EnsembleAcc: `${Math.round(forest.ensembleAccuracy * 100)}%`,
        SingleTreeAcc: `${Math.round(forest.singleTreeAccuracy * 100)}%`,
        TopVoteShare: `${Math.round(fullVote.voteFraction * 100)}%`,
      }}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
