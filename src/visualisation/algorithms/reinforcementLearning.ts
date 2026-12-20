import { createSeededRng } from '../services/visualiserStorage';

export type GridCellType = 'empty' | 'wall' | 'hazard' | 'goal' | 'start';
export type GridAction = 0 | 1 | 2 | 3; // 0: Up, 1: Right, 2: Down, 3: Left

export interface GridPos {
  row: number;
  col: number;
}

export interface RlParams {
  episodes: number;
  alpha: number;
  gamma: number;
  epsilon: number;
  stepPenalty: number;
  seed?: number;
}

export interface RlTrainingResult {
  reachable: boolean;
  shortestPathLength: number | null;
  qTable: number[][][]; // [5][5][4]
  episodeRewards: number[];
  greedyPath: GridPos[];
  greedyReachesGoal: boolean;
  greedyTotalReward: number;
}

export const ACTION_LABELS = ['↑', '→', '↓', '←'] as const;
export const ACTION_NAMES = ['Up', 'Right', 'Down', 'Left'] as const;
export const ACTION_DELTAS: Array<[number, number]> = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

export function createDefaultGrid(): GridCellType[][] {
  return [
    ['start', 'empty', 'empty', 'empty', 'empty'],
    ['empty', 'wall', 'wall', 'empty', 'hazard'],
    ['empty', 'empty', 'empty', 'wall', 'empty'],
    ['hazard', 'wall', 'empty', 'empty', 'empty'],
    ['empty', 'empty', 'empty', 'wall', 'goal'],
  ];
}

export function findSpecialPositions(grid: GridCellType[][]): {
  start: GridPos;
  goal: GridPos;
} {
  let start: GridPos = { row: 0, col: 0 };
  let goal: GridPos = { row: 4, col: 4 };
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 'start') start = { row: r, col: c };
      if (grid[r][c] === 'goal') goal = { row: r, col: c };
    }
  }
  return { start, goal };
}

export function checkGoalReachableBFS(grid: GridCellType[][]): {
  reachable: boolean;
  shortestSteps: number | null;
} {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const { start, goal } = findSpecialPositions(grid);
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const queue: Array<{ r: number; c: number; dist: number }> = [
    { r: start.row, c: start.col, dist: 0 },
  ];
  visited[start.row][start.col] = true;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.r === goal.row && cur.c === goal.col) {
      return { reachable: true, shortestSteps: cur.dist };
    }
    for (const [dr, dc] of ACTION_DELTAS) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (
        nr >= 0 &&
        nr < rows &&
        nc >= 0 &&
        nc < cols &&
        !visited[nr][nc] &&
        grid[nr][nc] !== 'wall'
      ) {
        visited[nr][nc] = true;
        queue.push({ r: nr, c: nc, dist: cur.dist + 1 });
      }
    }
  }

  return { reachable: false, shortestSteps: null };
}

export function stepMazeEnvironment(
  grid: GridCellType[][],
  pos: GridPos,
  action: GridAction,
  stepPenalty = -0.2,
): { nextPos: GridPos; reward: number; done: boolean; event: string } {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const [dr, dc] = ACTION_DELTAS[action];
  const nr = pos.row + dr;
  const nc = pos.col + dc;

  if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] === 'wall') {
    return {
      nextPos: pos,
      reward: stepPenalty - 0.5,
      done: false,
      event: 'Bumped into wall (-0.5 extra penalty)',
    };
  }

  const tile = grid[nr][nc];
  if (tile === 'goal') {
    return {
      nextPos: { row: nr, col: nc },
      reward: 10,
      done: true,
      event: 'Reached Goal! (+10 reward)',
    };
  }
  if (tile === 'hazard') {
    return {
      nextPos: { row: nr, col: nc },
      reward: -6,
      done: false,
      event: 'Stepped into hazard (-6 penalty)',
    };
  }

  return {
    nextPos: { row: nr, col: nc },
    reward: stepPenalty,
    done: false,
    event: `Moved (${stepPenalty.toFixed(1)} step cost)`,
  };
}

export function createEmptyQTable(rows = 5, cols = 5): number[][][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => [0, 0, 0, 0]),
  );
}

export function bestActionForCell(qValues: number[]): { action: GridAction; value: number } {
  let bestA: GridAction = 0;
  let bestV = qValues[0];
  for (let a = 1; a < 4; a++) {
    if (qValues[a] > bestV) {
      bestV = qValues[a];
      bestA = a as GridAction;
    }
  }
  return { action: bestA, value: bestV };
}

export function runQLearningTraining(
  grid: GridCellType[][],
  params: RlParams,
): RlTrainingResult {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const reachability = checkGoalReachableBFS(grid);
  const qTable = createEmptyQTable(rows, cols);

  if (!reachability.reachable) {
    return {
      reachable: false,
      shortestPathLength: null,
      qTable,
      episodeRewards: [],
      greedyPath: [],
      greedyReachesGoal: false,
      greedyTotalReward: 0,
    };
  }

  const rng = createSeededRng(params.seed ?? 2026);
  const { start, goal } = findSpecialPositions(grid);
  const episodeRewards: number[] = [];
  const maxStepsPerEp = 45;

  for (let ep = 0; ep < params.episodes; ep++) {
    let pos: GridPos = { ...start };
    let totalR = 0;
    const decayedEps = Math.max(0.05, params.epsilon * (1 - ep / (params.episodes * 1.1)));

    for (let step = 0; step < maxStepsPerEp; step++) {
      let action: GridAction;
      if (rng() < decayedEps) {
        action = Math.floor(rng() * 4) as GridAction;
      } else {
        action = bestActionForCell(qTable[pos.row][pos.col]).action;
      }

      const outcome = stepMazeEnvironment(grid, pos, action, params.stepPenalty);
      const nextMaxQ = outcome.done
        ? 0
        : Math.max(...qTable[outcome.nextPos.row][outcome.nextPos.col]);

      const oldQ = qTable[pos.row][pos.col][action];
      qTable[pos.row][pos.col][action] =
        oldQ + params.alpha * (outcome.reward + params.gamma * nextMaxQ - oldQ);

      totalR += outcome.reward;
      pos = outcome.nextPos;
      if (outcome.done) break;
    }

    episodeRewards.push(totalR);
  }

  // Evaluate greedy rollout from start (loop-guarded)
  const greedyPath: GridPos[] = [{ ...start }];
  let cur: GridPos = { ...start };
  let greedyTotalReward = 0;
  let greedyReachesGoal = false;
  const seenStates = new Set<string>([`${start.row},${start.col}`]);

  for (let s = 0; s < 30; s++) {
    if (cur.row === goal.row && cur.col === goal.col) {
      greedyReachesGoal = true;
      break;
    }
    const { action } = bestActionForCell(qTable[cur.row][cur.col]);
    const out = stepMazeEnvironment(grid, cur, action, params.stepPenalty);
    greedyTotalReward += out.reward;
    cur = out.nextPos;
    greedyPath.push({ ...cur });
    if (out.done) {
      greedyReachesGoal = true;
      break;
    }
    const key = `${cur.row},${cur.col}`;
    if (seenStates.has(key)) break;
    seenStates.add(key);
  }

  return {
    reachable: true,
    shortestPathLength: reachability.shortestSteps,
    qTable,
    episodeRewards,
    greedyPath,
    greedyReachesGoal,
    greedyTotalReward,
  };
}
