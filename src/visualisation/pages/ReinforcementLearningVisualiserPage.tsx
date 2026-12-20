import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Flag } from 'lucide-react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  ACTION_LABELS,
  bestActionForCell,
  checkGoalReachableBFS,
  createDefaultGrid,
  createEmptyQTable,
  findSpecialPositions,
  runQLearningTraining,
  stepMazeEnvironment,
  type GridAction,
  type GridCellType,
  type GridPos,
} from '../algorithms/reinforcementLearning';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

export const ReinforcementLearningVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('reinforcement-learning')!;

  const [grid, setGrid] = useState<GridCellType[][]>(() => createDefaultGrid());
  const [playMode, setPlayMode] = useState<'human' | 'agent'>('agent');
  const [episodes, setEpisodes] = useState<number>(60);
  const [alpha, setAlpha] = useState<number>(0.35);
  const [gamma, setGamma] = useState<number>(0.9);
  const [epsilon, setEpsilon] = useState<number>(0.3);
  const [stepPenalty, setStepPenalty] = useState<number>(-0.2);

  // Manual play state
  const [humanPos, setHumanPos] = useState<GridPos>({ row: 0, col: 0 });
  const [humanReward, setHumanReward] = useState<number>(0);
  const [humanSteps, setHumanSteps] = useState<number>(0);
  const [humanStatus, setHumanStatus] = useState<string>('Use arrow buttons to guide the explorer!');

  // Trained Q-Learning state
  const [trainedQ, setTrainedQ] = useState<number[][][]>(() => createEmptyQTable());
  const [episodeRewards, setEpisodeRewards] = useState<number[]>([]);
  const [trainedEpisodesCount, setTrainedEpisodesCount] = useState<number>(0);
  const [greedyPath, setGreedyPath] = useState<GridPos[]>([]);
  const [greedySuccess, setGreedySuccess] = useState<boolean>(false);
  const [selectedCell, setSelectedCell] = useState<GridPos>({ row: 0, col: 0 });

  const reachability = useMemo(() => checkGoalReachableBFS(grid), [grid]);
  const { start, goal } = useMemo(() => findSpecialPositions(grid), [grid]);

  const handleTrainAgent = (overrideEpisodes?: number) => {
    const epCount = overrideEpisodes ?? episodes;
    const result = runQLearningTraining(grid, {
      episodes: epCount,
      alpha,
      gamma,
      epsilon,
      stepPenalty,
      seed: 2026,
    });
    setTrainedQ(result.qTable);
    setEpisodeRewards(result.episodeRewards);
    setTrainedEpisodesCount(result.reachable ? epCount : 0);
    setGreedyPath(result.greedyPath);
    setGreedySuccess(result.greedyReachesGoal);
  };

  const handleHumanMove = (action: GridAction) => {
    const res = stepMazeEnvironment(grid, humanPos, action, stepPenalty);
    setHumanPos(res.nextPos);
    setHumanReward((r) => Number((r + res.reward).toFixed(2)));
    setHumanSteps((s) => s + 1);
    setHumanStatus(res.event);
    setSelectedCell(res.nextPos);
  };

  const handleResetHuman = () => {
    setHumanPos({ ...start });
    setHumanReward(0);
    setHumanSteps(0);
    setHumanStatus('Reset to Start tile.');
  };

  const handleCellClick = (r: number, c: number) => {
    setSelectedCell({ row: r, col: c });
    const cell = grid[r][c];
    if (cell === 'start' || cell === 'goal') return;
    // Cycle empty -> wall -> hazard -> empty
    const nextType: GridCellType =
      cell === 'empty' ? 'wall' : cell === 'wall' ? 'hazard' : 'empty';
    setGrid((prev) =>
      prev.map((row, ri) => row.map((val, ci) => (ri === r && ci === c ? nextType : val))),
    );
    // Clear stale Q-table when maze structure changes
    setTrainedQ(createEmptyQTable());
    setEpisodeRewards([]);
    setTrainedEpisodesCount(0);
    setGreedyPath([]);
    setGreedySuccess(false);
  };

  const handleResetAll = () => {
    setGrid(createDefaultGrid());
    setTrainedQ(createEmptyQTable());
    setEpisodeRewards([]);
    setTrainedEpisodesCount(0);
    setGreedyPath([]);
    setGreedySuccess(false);
    handleResetHuman();
  };

  const isDefaultWalls = useMemo(() => {
    const def = createDefaultGrid();
    return grid.every((row, r) => row.every((cell, c) => cell === def[r][c]));
  }, [grid]);

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'rl-solve-maze') {
      const ok = trainedEpisodesCount >= 30 && greedySuccess;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Policy solved the maze in ${greedyPath.length - 1} steps after ${trainedEpisodesCount} episodes!`
          : `Trained episodes: ${trainedEpisodesCount}, Goal reached: ${
              greedySuccess ? 'Yes' : 'No'
            }. Click Train Q-Learning Agent (episodes ≥ 30)!`,
      };
    }
    if (challengeId === 'rl-block-detour') {
      const ok = !isDefaultWalls && reachability.reachable && greedySuccess;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Custom obstacle grid adapted—learned policy reaches Goal cleanly in ${greedyPath.length - 1} steps!`
          : 'Click any white tile on the grid to place a new wall/hazard, ensure Goal remains reachable, and retrain Q-Learning!',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'rl-zero-discount',
      title: 'What happens if Discount Factor γ drops from 0.90 to 0.00?',
      question: 'Setting γ = 0 means the agent ignores all future rewards beyond the immediate next tile:',
      options: [
        'The agent still finds the Goal cleanly from anywhere',
        'Rewards from the distant Goal cannot propagate backward, so the agent becomes completely short-sighted',
        'Walls disappear from the maze',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setGamma(0);
        const result = runQLearningTraining(grid, {
          episodes,
          alpha,
          gamma: 0,
          epsilon,
          stepPenalty,
          seed: 2026,
        });
        setTrainedQ(result.qTable);
        setEpisodeRewards(result.episodeRewards);
        setTrainedEpisodesCount(episodes);
        setGreedyPath(result.greedyPath);
        setGreedySuccess(result.greedyReachesGoal);
      },
      restoreBaseline: () => {
        setGamma(0.9);
        handleTrainAgent();
      },
      explainResult: () =>
        `With γ = 0, Bellman updates look only 1 tile ahead (Q ← r). Without future discounting, goal rewards never flow back to the Start tile!`,
    },
  ];

  const greedyPathSet = new Set(greedyPath.map((p) => `${p.row},${p.col}`));
  const inspectedQ = trainedQ[selectedCell.row]?.[selectedCell.col] ?? [0, 0, 0, 0];

  const canvasContent = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[10px] border border-[#DCE4DF] bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setPlayMode('agent')}
            className={`px-3 py-1 rounded-[8px] font-bold cursor-pointer ${
              playMode === 'agent' ? 'bg-[#086B57] text-white' : 'text-[#334155]'
            }`}
          >
            Mode B · Q-Learning Agent
          </button>
          <button
            type="button"
            onClick={() => setPlayMode('human')}
            className={`px-3 py-1 rounded-[8px] font-bold cursor-pointer ${
              playMode === 'human' ? 'bg-[#086B57] text-white' : 'text-[#334155]'
            }`}
          >
            Mode A · Human Play
          </button>
        </div>

        <span
          className={`px-2.5 py-1 rounded-[8px] border text-[11px] font-mono font-bold ${
            reachability.reachable
              ? 'border-[#BCD2C7] bg-[#E8F6F0] text-[#086B57]'
              : 'border-[#E8C5AB] bg-[#FFF0E3] text-[#9A3412]'
          }`}
        >
          {reachability.reachable
            ? `BFS Reachable · Shortest: ${reachability.shortestSteps} steps`
            : 'Unreachable Goal!'}
        </span>
      </div>

      {!reachability.reachable ? (
        <div className="rounded-[10px] border border-[#E8C5AB] bg-[#FFF0E3] p-3 flex items-center gap-2 text-xs text-[#9A3412]">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Walls completely block the Goal from Start. Click a wall tile to clear a path before training.
          </span>
        </div>
      ) : null}

      {/* 5x5 Grid */}
      <div className="grid grid-cols-5 gap-1.5 max-w-[420px] mx-auto">
        {grid.map((row, r) =>
          row.map((cell, c) => {
            const isHuman = playMode === 'human' && humanPos.row === r && humanPos.col === c;
            const onGreedy = greedyPathSet.has(`${r},${c}`);
            const isSelected = selectedCell.row === r && selectedCell.col === c;
            const best = bestActionForCell(trainedQ[r][c]);
            const hasLearned = trainedQ[r][c].some((v) => Math.abs(v) > 1e-4);

            let bg = 'bg-white border-[#DCE4DF] text-[#14213D]';
            if (cell === 'wall') bg = 'bg-[#334155] border-[#14213D] text-white';
            else if (cell === 'hazard') bg = 'bg-[#FFF0E3] border-[#E8C5AB] text-[#9A3412]';
            else if (cell === 'goal') bg = 'bg-[#C4EF91] border-[#086B57] text-[#143A25]';
            else if (cell === 'start') bg = 'bg-[#EAF2FF] border-[#C5D8F5] text-[#1E3A8A]';
            else if (onGreedy) bg = 'bg-[#E8F6F0] border-[#086B57] text-[#086B57]';

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleCellClick(r, c)}
                title={`Tile (${r},${c}): ${cell}. Click to cycle Empty/Wall/Hazard.`}
                className={`aspect-square rounded-[10px] border-2 flex flex-col items-center justify-center p-1 relative cursor-pointer transition-transform ${bg} ${
                  isSelected ? 'ring-2 ring-[#14213D]' : ''
                }`}
              >
                <span className="text-[10px] font-mono font-bold uppercase">
                  {cell === 'start'
                    ? 'START'
                    : cell === 'goal'
                      ? 'GOAL'
                      : cell === 'wall'
                        ? 'WALL'
                        : cell === 'hazard'
                          ? '-6'
                          : ''}
                </span>
                {isHuman ? (
                  <span className="text-base font-extrabold text-[#086B57]">●</span>
                ) : cell !== 'wall' && cell !== 'goal' && hasLearned ? (
                  <span className="text-base font-extrabold leading-none">
                    {ACTION_LABELS[best.action]}
                  </span>
                ) : null}
                {cell === 'goal' ? <Flag className="w-3.5 h-3.5" aria-hidden="true" /> : null}
              </button>
            );
          }),
        )}
      </div>

      {/* Mode A Human Controls OR Mode B Reward Curve */}
      {playMode === 'human' ? (
        <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-[#14213D]">{humanStatus}</p>
            <p className="font-mono text-[#086B57]">
              Steps: {humanSteps} · Cumulative Score: {humanReward.toFixed(1)}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <SecondaryButton size="sm" onClick={() => handleHumanMove(3)} aria-label="Move Left">
              <ArrowLeft className="w-4 h-4" />
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => handleHumanMove(0)} aria-label="Move Up">
              <ArrowUp className="w-4 h-4" />
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => handleHumanMove(2)} aria-label="Move Down">
              <ArrowDown className="w-4 h-4" />
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => handleHumanMove(1)} aria-label="Move Right">
              <ArrowRight className="w-4 h-4" />
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={handleResetHuman}>
              Restart
            </SecondaryButton>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-[#52615D]">
            <span>Episode Total Reward Curve ({episodeRewards.length} episodes)</span>
            <span>
              {greedySuccess
                ? `Greedy policy solved maze in ${greedyPath.length - 1} steps`
                : 'Click Train Q-Learning Agent'}
            </span>
          </div>
          <svg viewBox="0 0 380 72" className="w-full h-16">
            <line x1="0" y1="36" x2="380" y2="36" stroke="#E2E8F0" strokeDasharray="3 3" />
            {episodeRewards.length > 1 ? (
              <polyline
                fill="none"
                stroke="#086B57"
                strokeWidth="2"
                points={episodeRewards
                  .map((r, idx) => {
                    const x = (idx / Math.max(1, episodeRewards.length - 1)) * 372 + 4;
                    const clamped = Math.max(-25, Math.min(12, r));
                    const y = 66 - ((clamped + 25) / 37) * 58;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
            ) : null}
          </svg>
        </div>
      )}
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <PrimaryButton
        size="sm"
        onClick={() => handleTrainAgent()}
        disabled={!reachability.reachable}
        className="w-full"
      >
        Train Q-Learning Agent ({episodes} Episodes)
      </PrimaryButton>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Training Episodes</span>
          <span className="font-mono text-[#086B57]">{episodes}</span>
        </div>
        <input
          type="range"
          min={10}
          max={150}
          step={10}
          value={episodes}
          onChange={(e) => setEpisodes(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Learning Rate (α)</span>
          <span className="font-mono text-[#086B57]">{alpha.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.05}
          max={0.9}
          step={0.05}
          value={alpha}
          onChange={(e) => setAlpha(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Discount Factor (γ)</span>
          <span className="font-mono text-[#086B57]">{gamma.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={0.99}
          step={0.05}
          value={gamma}
          onChange={(e) => setGamma(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Exploration (ε)</span>
          <span className="font-mono text-[#086B57]">{epsilon.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.05}
          max={0.8}
          step={0.05}
          value={epsilon}
          onChange={(e) => setEpsilon(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <SecondaryButton size="sm" onClick={handleResetAll} className="w-full">
        Reset Default Maze &amp; Q-Table
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3 font-mono text-xs">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1">
        <p className="text-[10px] text-[#52615D]">
          Selected Tile ({selectedCell.row}, {selectedCell.col}) Q-Values:
        </p>
        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
          <span>↑ Up: {inspectedQ[0].toFixed(2)}</span>
          <span>→ Right: {inspectedQ[1].toFixed(2)}</span>
          <span>↓ Down: {inspectedQ[2].toFixed(2)}</span>
          <span>← Left: {inspectedQ[3].toFixed(2)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Start -&gt; Goal</p>
          <p className="font-extrabold text-[#14213D]">
            ({start.row},{start.col}) -&gt; ({goal.row},{goal.col})
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Policy Status</p>
          <p className={`font-extrabold ${greedySuccess ? 'text-[#086B57]' : 'text-[#9A3412]'}`}>
            {greedySuccess ? 'Goal Reached' : 'Not Solved Yet'}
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
          <span>Click white/dark/amber tiles to cycle Empty -&gt; Wall -&gt; Hazard</span>
          <span>Arrows show argmax Q(s, a) learned action</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      onResetCustom={handleResetAll}
      evaluateChallenge={evaluateChallenge}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
