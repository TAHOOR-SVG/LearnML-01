import type {
  DataColumn,
  DataRow,
  DatasetSplitIndices,
  ProblemType,
  SplitConfig,
} from '../types/studio';
import { getEffectiveColumnType, isMissingCell } from '../preprocessing/profiler';

export function createSeededRng(seed: number): () => number {
  let a = (Math.round(seed) || 42) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seed: number): T[] {
  const rng = createSeededRng(seed);
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function suggestProblemType(
  columns: DataColumn[],
  targetColumn: string | null,
): { problemType: ProblemType; reason: string } {
  if (!targetColumn) {
    return {
      problemType: 'clustering',
      reason: 'No target column is selected — use Clustering to discover similar groups automatically.',
    };
  }
  const col = columns.find((c) => c.name === targetColumn);
  if (!col) {
    return {
      problemType: 'classification',
      reason: 'Target column not matched; defaulting to Classification.',
    };
  }
  const type = getEffectiveColumnType(col);
  if (type === 'boolean' || type === 'categorical' || type === 'text') {
    return {
      problemType: 'classification',
      reason: `"${targetColumn}" holds ${col.uniqueCount} discrete categories — ideal for Classification.`,
    };
  }
  if (type === 'integer' && col.uniqueCount <= 10) {
    return {
      problemType: 'classification',
      reason: `"${targetColumn}" is an integer with only ${col.uniqueCount} distinct values — verify whether it represents categories (Classification) or a quantity (Regression).`,
    };
  }
  return {
    problemType: 'regression',
    reason: `"${targetColumn}" holds continuous numerical values (${col.uniqueCount} unique) — ideal for Regression.`,
  };
}

export function computeDatasetSplit(
  rows: DataRow[],
  targetColumn: string | null,
  problemType: ProblemType,
  config: SplitConfig,
): DatasetSplitIndices {
  const warnings: string[] = [];
  const validIndices: number[] = [];

  rows.forEach((row, idx) => {
    if (problemType !== 'clustering' && targetColumn && isMissingCell(row[targetColumn])) {
      return;
    }
    validIndices.push(idx);
  });

  if (validIndices.length < rows.length) {
    warnings.push(
      `Skipped ${rows.length - validIndices.length} row(s) with missing target values before splitting.`,
    );
  }

  if (problemType === 'clustering') {
    return { train: validIndices, val: [], test: [], warnings };
  }

  const totalRatio = config.trainRatio + config.valRatio + config.testRatio;
  const rTrain = totalRatio > 0 ? config.trainRatio / totalRatio : 0.7;
  const rVal = totalRatio > 0 ? config.valRatio / totalRatio : 0.15;

  if (validIndices.length < 6) {
    warnings.push('Dataset is very small (< 6 valid rows). Split metrics may be noisy.');
  }

  // Chronological split preserves original order (no shuffling)
  if (config.strategy === 'chronological') {
    const trainEnd = Math.max(1, Math.round(validIndices.length * rTrain));
    const valEnd = Math.max(trainEnd, Math.round(validIndices.length * (rTrain + rVal)));
    return {
      train: validIndices.slice(0, trainEnd),
      val: validIndices.slice(trainEnd, valEnd),
      test: validIndices.slice(valEnd),
      warnings,
    };
  }

  // Group-aware split keeps identical group values in the same split
  if (config.strategy === 'group' && config.groupColumn) {
    const groups = new Map<string, number[]>();
    for (const idx of validIndices) {
      const key = String(rows[idx][config.groupColumn] ?? '__MISSING__');
      const arr = groups.get(key) ?? [];
      arr.push(idx);
      groups.set(key, arr);
    }
    const groupKeys = seededShuffle(Array.from(groups.keys()), config.seed);
    const train: number[] = [];
    const val: number[] = [];
    const test: number[] = [];
    const targetTrain = validIndices.length * rTrain;
    const targetVal = validIndices.length * (rTrain + rVal);
    for (const g of groupKeys) {
      const idxs = groups.get(g)!;
      if (train.length < targetTrain || train.length === 0) train.push(...idxs);
      else if (train.length + val.length < targetVal && rVal > 0) val.push(...idxs);
      else test.push(...idxs);
    }
    return { train, val, test, warnings };
  }

  // Stratified split for classification
  if (config.strategy === 'stratified' && problemType === 'classification' && targetColumn) {
    const buckets = new Map<string, number[]>();
    for (const idx of validIndices) {
      const key = String(rows[idx][targetColumn]).trim();
      const list = buckets.get(key) ?? [];
      list.push(idx);
      buckets.set(key, list);
    }

    const train: number[] = [];
    const val: number[] = [];
    const test: number[] = [];
    let rareWarning = false;

    const sortedLabels = Array.from(buckets.keys()).sort();
    sortedLabels.forEach((lbl, bIdx) => {
      const shuffled = seededShuffle(buckets.get(lbl)!, config.seed + bIdx * 17);
      if (shuffled.length < 3) rareWarning = true;

      if (shuffled.length === 1) {
        train.push(shuffled[0]);
      } else if (shuffled.length === 2) {
        train.push(shuffled[0]);
        if (rVal > 0) val.push(shuffled[1]);
        else test.push(shuffled[1]);
      } else {
        let nTrain = Math.max(1, Math.round(shuffled.length * rTrain));
        let nVal = rVal > 0 ? Math.round(shuffled.length * rVal) : 0;
        if (nTrain + nVal > shuffled.length) {
          nVal = Math.max(0, shuffled.length - nTrain);
        }
        train.push(...shuffled.slice(0, nTrain));
        val.push(...shuffled.slice(nTrain, nTrain + nVal));
        test.push(...shuffled.slice(nTrain + nVal));
      }
    });

    if (rareWarning) {
      warnings.push(
        'One or more classes have fewer than 3 records. Stratified splits kept them in training to avoid disappearing classes.',
      );
    }
    return {
      train: seededShuffle(train, config.seed + 1),
      val: seededShuffle(val, config.seed + 2),
      test: seededShuffle(test, config.seed + 3),
      warnings,
    };
  }

  // Standard random split
  const shuffled = seededShuffle(validIndices, config.seed);
  const trainEnd = Math.max(1, Math.round(shuffled.length * rTrain));
  const valEnd =
    rVal > 0
      ? Math.min(shuffled.length, Math.max(trainEnd, Math.round(shuffled.length * (rTrain + rVal))))
      : trainEnd;
  return {
    train: shuffled.slice(0, trainEnd),
    val: shuffled.slice(trainEnd, valEnd),
    test: shuffled.slice(valEnd),
    warnings,
  };
}

export function createKFoldIndices(
  indices: number[],
  folds: number,
  seed: number,
): { train: number[]; val: number[] }[] {
  const k = Math.max(2, Math.min(folds, indices.length));
  const shuffled = seededShuffle(indices, seed);
  const buckets: number[][] = Array.from({ length: k }, () => []);
  shuffled.forEach((idx, i) => buckets[i % k].push(idx));

  return buckets.map((valFold, fIdx) => ({
    val: valFold,
    train: buckets.flatMap((b, j) => (j === fIdx ? [] : b)),
  }));
}
