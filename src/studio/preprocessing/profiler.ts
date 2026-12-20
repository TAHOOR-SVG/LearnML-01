import type {
  CategoricalStats,
  ColumnProfile,
  ColumnType,
  DataColumn,
  DataQualityIssue,
  DataRow,
  NumericStats,
  RawCell,
} from '../types/studio';

export function isMissingCell(val: RawCell): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return !Number.isFinite(val);
  if (typeof val === 'string') return val.trim() === '';
  return false;
}

export function isNumericValue(val: RawCell): boolean {
  if (typeof val === 'number') return Number.isFinite(val);
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n);
  }
  return false;
}

export function toNumberSafe(val: RawCell): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isBooleanString(val: RawCell): boolean {
  if (typeof val === 'boolean') return true;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === 'false';
  }
  return false;
}

function isDateString(val: RawCell): boolean {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (!/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s) && !/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(s)) {
    return false;
  }
  const ts = Date.parse(s);
  return Number.isFinite(ts);
}

export function inferColumnType(values: RawCell[], colName: string): ColumnType {
  const present = values.filter((v) => !isMissingCell(v));
  if (present.length === 0) return 'empty';

  const uniqueSet = new Set(present.map((v) => String(v).trim()));
  const lowerName = colName.toLowerCase();

  // Obvious identifier column heuristic
  if (
    (/(^id$|_id$|uuid|code|roll_no|student_id|customer_id)$/.test(lowerName) &&
      uniqueSet.size >= Math.max(10, Math.floor(present.length * 0.9)))
  ) {
    return 'identifier';
  }

  let boolCount = 0;
  let intCount = 0;
  let decCount = 0;
  let dateCount = 0;
  let stringCount = 0;

  for (const v of present) {
    if (isBooleanString(v)) {
      boolCount++;
    } else if (isNumericValue(v)) {
      const n = toNumberSafe(v)!;
      if (Number.isInteger(n)) intCount++;
      else decCount++;
    } else if (isDateString(v)) {
      dateCount++;
    } else {
      stringCount++;
    }
  }

  const total = present.length;
  const numCount = intCount + decCount;

  if (boolCount === total) return 'boolean';
  if (dateCount >= total * 0.85) return 'date';
  if (numCount >= total * 0.95) {
    // Low-cardinality IDs vs integer/decimal
    if (decCount === 0) return 'integer';
    return 'decimal';
  }
  if (numCount > 0 && stringCount > 0) return 'mixed';

  // Distinguish categorical vs free-form text
  const avgLen =
    present.reduce<number>((sum, v) => sum + String(v).trim().length, 0) / total;
  if (uniqueSet.size === total && total >= 20 && avgLen <= 18 && !/\s/.test(String(present[0]))) {
    return 'identifier';
  }
  if (uniqueSet.size <= Math.max(20, Math.floor(total * 0.3)) && avgLen <= 40) {
    return 'categorical';
  }
  return 'text';
}

export function inferDatasetColumns(
  rows: DataRow[],
  overrides: Record<string, ColumnType> = {},
): DataColumn[] {
  if (rows.length === 0) return [];
  const names = Object.keys(rows[0]);
  return names.map((name) => {
    const colVals = rows.map((r) => r[name]);
    const missingCount = colVals.filter(isMissingCell).length;
    const uniqueSet = new Set(colVals.filter((v) => !isMissingCell(v)).map((v) => String(v)));
    const inferredType = inferColumnType(colVals, name);
    return {
      name,
      originalName: name,
      inferredType,
      overrideType: overrides[name],
      missingCount,
      missingRatio: rows.length > 0 ? missingCount / rows.length : 0,
      uniqueCount: uniqueSet.size,
      sampleValues: colVals.slice(0, 5),
    };
  });
}

export function getEffectiveColumnType(col: DataColumn): ColumnType {
  return col.overrideType ?? col.inferredType;
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeNumericStats(values: RawCell[]): NumericStats {
  const nums = values
    .map(toNumberSafe)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const total = values.length;
  const missingCount = total - nums.length;
  const missingPct = total > 0 ? (missingCount / total) * 100 : 0;

  if (nums.length === 0) {
    return {
      count: 0,
      missingCount,
      missingPct,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      mode: null,
      std: 0,
      variance: 0,
      q1: 0,
      q3: 0,
      iqr: 0,
      histogram: [],
    };
  }

  const min = nums[0];
  const max = nums[nums.length - 1];
  const sum = nums.reduce((acc, v) => acc + v, 0);
  const mean = sum / nums.length;
  const median = quantile(nums, 0.5);
  const q1 = quantile(nums, 0.25);
  const q3 = quantile(nums, 0.75);
  const iqr = q3 - q1;
  const variance =
    nums.length > 1
      ? nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / nums.length
      : 0;
  const std = Math.sqrt(variance);

  // Mode
  const freq = new Map<number, number>();
  let modeVal: number | null = nums[0];
  let modeCount = 0;
  for (const n of nums) {
    const c = (freq.get(n) ?? 0) + 1;
    freq.set(n, c);
    if (c > modeCount) {
      modeCount = c;
      modeVal = n;
    }
  }
  if (modeCount === 1 && nums.length > 1) modeVal = null;

  // Histogram bins
  const binCount = max === min ? 1 : Math.min(12, Math.max(5, Math.ceil(Math.sqrt(nums.length))));
  const histogram: NumericStats['histogram'] = [];
  if (max === min) {
    histogram.push({ label: String(roundNum(min)), start: min, end: max, count: nums.length });
  } else {
    const width = (max - min) / binCount;
    for (let i = 0; i < binCount; i++) {
      const start = min + i * width;
      const end = i === binCount - 1 ? max : min + (i + 1) * width;
      histogram.push({
        label: `${roundNum(start)}`,
        start,
        end,
        count: 0,
      });
    }
    for (const n of nums) {
      const idx = Math.min(binCount - 1, Math.floor((n - min) / width));
      histogram[idx].count++;
    }
  }

  return {
    count: nums.length,
    missingCount,
    missingPct,
    min,
    max,
    mean,
    median,
    mode: modeVal,
    std,
    variance,
    q1,
    q3,
    iqr,
    histogram,
  };
}

export function computeCategoricalStats(values: RawCell[]): CategoricalStats {
  const present = values.filter((v) => !isMissingCell(v)).map((v) => String(v));
  const total = values.length;
  const missingCount = total - present.length;
  const freq = new Map<string, number>();
  for (const s of present) {
    freq.set(s, (freq.get(s) ?? 0) + 1);
  }
  const frequencies = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([value, count]) => ({
      value,
      count,
      pct: present.length > 0 ? (count / present.length) * 100 : 0,
    }));

  return {
    count: present.length,
    missingCount,
    missingPct: total > 0 ? (missingCount / total) * 100 : 0,
    uniqueCount: freq.size,
    frequencies,
  };
}

export function profileColumn(rows: DataRow[], col: DataColumn): ColumnProfile {
  const values = rows.map((r) => r[col.name]);
  const effectiveType = getEffectiveColumnType(col);
  const missingCount = values.filter(isMissingCell).length;
  const missingPct = rows.length > 0 ? (missingCount / rows.length) * 100 : 0;
  const uniqueSet = new Set(values.filter((v) => !isMissingCell(v)).map((v) => String(v)));

  const profile: ColumnProfile = {
    name: col.name,
    effectiveType,
    uniqueCount: uniqueSet.size,
    missingCount,
    missingPct,
  };

  if (effectiveType === 'integer' || effectiveType === 'decimal') {
    profile.numeric = computeNumericStats(values);
  } else {
    profile.categorical = computeCategoricalStats(values);
  }
  return profile;
}

export function findDuplicateRowIndices(rows: DataRow[], subsetColumns?: string[]): number[] {
  const seen = new Set<string>();
  const duplicates: number[] = [];
  const cols = subsetColumns && subsetColumns.length > 0
    ? subsetColumns
    : rows[0]
      ? Object.keys(rows[0])
      : [];
  rows.forEach((row, idx) => {
    const key = cols.map((c) => String(row[c] ?? '__NULL__')).join('\x00');
    if (seen.has(key)) duplicates.push(idx);
    else seen.add(key);
  });
  return duplicates;
}

export function computePearsonCorrelation(xs: RawCell[], ys: RawCell[]): number | null {
  const pairs: [number, number][] = [];
  const n = Math.min(xs.length, ys.length);
  for (let i = 0; i < n; i++) {
    const a = toNumberSafe(xs[i]);
    const b = toNumberSafe(ys[i]);
    if (a !== null && b !== null) pairs.push([a, b]);
  }
  if (pairs.length < 3) return null;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
  const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (const [x, y] of pairs) {
    const a = x - mx;
    const b = y - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom < 1e-12) return null;
  return Math.max(-1, Math.min(1, num / denom));
}

export function computeCorrelationMatrix(
  rows: DataRow[],
  numericCols: string[],
): { cols: string[]; matrix: (number | null)[][] } {
  const vectors = numericCols.map((c) => rows.map((r) => r[c]));
  const matrix: (number | null)[][] = numericCols.map((_, i) =>
    numericCols.map((__, j) => {
      if (i === j) return 1;
      return computePearsonCorrelation(vectors[i], vectors[j]);
    }),
  );
  return { cols: numericCols, matrix };
}

export function detectOutlierIndicesIqr(values: RawCell[], factor = 1.5): {
  indices: number[];
  lower: number;
  upper: number;
} {
  const nums = values
    .map(toNumberSafe)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  if (nums.length < 4) return { indices: [], lower: 0, upper: 0 };
  const q1 = quantile(nums, 0.25);
  const q3 = quantile(nums, 0.75);
  const iqr = q3 - q1;
  const lower = q1 - factor * iqr;
  const upper = q3 + factor * iqr;
  const indices: number[] = [];
  values.forEach((v, idx) => {
    const n = toNumberSafe(v);
    if (n !== null && (n < lower || n > upper)) indices.push(idx);
  });
  return { indices, lower, upper };
}

export function auditDataQuality(
  rows: DataRow[],
  columns: DataColumn[],
  targetColumn: string | null,
): DataQualityIssue[] {
  const issues: DataQualityIssue[] = [];
  if (rows.length === 0) return issues;

  // Duplicate rows
  const dupes = findDuplicateRowIndices(rows);
  if (dupes.length > 0) {
    issues.push({
      id: 'dup-exact',
      severity: dupes.length > rows.length * 0.05 ? 'high' : 'warning',
      category: 'duplicate',
      title: `${dupes.length} duplicate record(s) found`,
      whyItMatters: 'Duplicates can appear in both train and test splits, artificially inflating reported scores.',
      suggestedAction: 'Review and remove exact duplicates before splitting.',
      affectedRowCount: dupes.length,
      affectedRowIndices: dupes,
    });
  }

  for (const col of columns) {
    const type = getEffectiveColumnType(col);
    const values = rows.map((r) => r[col.name]);
    const missingIdx: number[] = [];
    const wsIdx: number[] = [];
    const rawCats = new Set<string>();
    const lowerCats = new Set<string>();

    values.forEach((v, idx) => {
      if (isMissingCell(v)) {
        missingIdx.push(idx);
      } else if (typeof v === 'string') {
        if (v !== v.trim()) wsIdx.push(idx);
        rawCats.add(v.trim());
        lowerCats.add(v.trim().toLowerCase());
      }
    });

    if (missingIdx.length > 0) {
      const pct = (missingIdx.length / rows.length) * 100;
      issues.push({
        id: `missing-${col.name}`,
        severity: pct >= 15 ? 'high' : 'warning',
        category: 'missing',
        column: col.name,
        title: `${missingIdx.length} missing value(s) in "${col.name}" (${pct.toFixed(1)}%)`,
        whyItMatters: 'Most algorithms cannot process missing cells directly and require imputation or removal.',
        suggestedAction:
          type === 'integer' || type === 'decimal'
            ? 'Use median or mean imputation (fit on training data only).'
            : 'Fill with most-frequent category or an explicit "Missing" category.',
        affectedRowCount: missingIdx.length,
        affectedRowIndices: missingIdx,
      });
    }

    if (col.uniqueCount <= 1 && missingIdx.length < rows.length) {
      issues.push({
        id: `const-${col.name}`,
        severity: 'warning',
        category: 'constant',
        column: col.name,
        title: `Constant feature "${col.name}"`,
        whyItMatters: 'A column with only one unique value carries zero predictive signal.',
        suggestedAction: 'Exclude this column during feature selection.',
        affectedRowCount: rows.length,
        affectedRowIndices: [],
      });
    }

    if (wsIdx.length > 0) {
      issues.push({
        id: `ws-${col.name}`,
        severity: 'info',
        category: 'whitespace',
        column: col.name,
        title: `Leading/trailing spaces in "${col.name}"`,
        whyItMatters: '"Yes" and "Yes " look like two separate categories to an encoder.',
        suggestedAction: 'Trim whitespace across text and categorical columns.',
        affectedRowCount: wsIdx.length,
        affectedRowIndices: wsIdx,
      });
    }

    if (type === 'categorical' && rawCats.size > lowerCats.size) {
      issues.push({
        id: `case-${col.name}`,
        severity: 'warning',
        category: 'casing',
        column: col.name,
        title: `Inconsistent capitalisation in "${col.name}"`,
        whyItMatters: 'Values differing only by letter case split counts unevenly.',
        suggestedAction: 'Standardise category casing before encoding.',
        affectedRowCount: rawCats.size - lowerCats.size,
        affectedRowIndices: [],
      });
    }

    if (type === 'identifier' && col.name !== targetColumn) {
      issues.push({
        id: `id-${col.name}`,
        severity: 'warning',
        category: 'identifier',
        column: col.name,
        title: `Potential identifier column "${col.name}"`,
        whyItMatters: 'Unique IDs encourage memorisation rather than generalisation.',
        suggestedAction: 'Exclude identifier columns from model input features.',
        affectedRowCount: rows.length,
        affectedRowIndices: [],
      });
    }

    if (type === 'categorical' && col.uniqueCount > 20 && col.name !== targetColumn) {
      issues.push({
        id: `highcard-${col.name}`,
        severity: 'info',
        category: 'high-cardinality',
        column: col.name,
        title: `High cardinality in "${col.name}" (${col.uniqueCount} categories)`,
        whyItMatters: 'One-hot encoding many rare categories rapidly expands feature space.',
        suggestedAction: 'Review whether this column should be excluded or grouped.',
        affectedRowCount: col.uniqueCount,
        affectedRowIndices: [],
      });
    }

    if (type === 'mixed') {
      issues.push({
        id: `mixed-${col.name}`,
        severity: 'high',
        category: 'mixed-type',
        column: col.name,
        title: `Mixed text and numbers in "${col.name}"`,
        whyItMatters: 'Mixed types interfere with scaling and numerical algorithms.',
        suggestedAction: 'Override the column type or convert values cleanly.',
        affectedRowCount: rows.length,
        affectedRowIndices: [],
      });
    }

    if ((type === 'integer' || type === 'decimal') && col.name !== targetColumn) {
      const out = detectOutlierIndicesIqr(values);
      if (out.indices.length > 0) {
        issues.push({
          id: `outlier-${col.name}`,
          severity: 'info',
          category: 'outlier',
          column: col.name,
          title: `${out.indices.length} potential outlier(s) in "${col.name}" (IQR)`,
          whyItMatters: 'Extreme values can pull linear regression lines and distort standard scaling — yet may also carry genuine real-world signal.',
          suggestedAction: 'Inspect outliers visually first; keep them or cap gently if erroneous.',
          affectedRowCount: out.indices.length,
          affectedRowIndices: out.indices,
        });
      }
    }
  }

  // Target checks: class imbalance + duplicate target leakage
  if (targetColumn) {
    const targetCol = columns.find((c) => c.name === targetColumn);
    if (targetCol) {
      const tVals = rows.map((r) => r[targetColumn]);
      const tType = getEffectiveColumnType(targetCol);
      if (tType === 'categorical' || tType === 'boolean' || (tType === 'integer' && targetCol.uniqueCount <= 10)) {
        const stats = computeCategoricalStats(tVals);
        if (stats.frequencies.length >= 2 && stats.frequencies[0].pct >= 70) {
          issues.push({
            id: `imbalance-${targetColumn}`,
            severity: 'warning',
            category: 'imbalance',
            column: targetColumn,
            title: `Class imbalance in target "${targetColumn}" (${stats.frequencies[0].value}: ${stats.frequencies[0].pct.toFixed(1)}%)`,
            whyItMatters: 'High raw accuracy can mask poor minority-class detection.',
            suggestedAction: 'Use stratified splitting and monitor Precision, Recall, F1, and ROC-AUC.',
            affectedRowCount: stats.frequencies[0].count,
            affectedRowIndices: [],
          });
        }
      }

      // Check suspicious duplicate/near-identical columns to target
      for (const col of columns) {
        if (col.name === targetColumn) continue;
        const cVals = rows.map((r) => r[col.name]);
        let exactMatches = 0;
        let compared = 0;
        for (let i = 0; i < rows.length; i++) {
          if (!isMissingCell(cVals[i]) && !isMissingCell(tVals[i])) {
            compared++;
            if (String(cVals[i]) === String(tVals[i])) exactMatches++;
          }
        }
        const corr =
          (tType === 'integer' || tType === 'decimal') &&
          (getEffectiveColumnType(col) === 'integer' || getEffectiveColumnType(col) === 'decimal')
            ? computePearsonCorrelation(cVals, tVals)
            : null;
        if ((compared >= 10 && exactMatches / compared >= 0.99) || (corr !== null && Math.abs(corr) >= 0.99)) {
          issues.push({
            id: `leak-${col.name}`,
            severity: 'high',
            category: 'leakage',
            column: col.name,
            title: `Possible target leakage in "${col.name}"`,
            whyItMatters: 'This column almost perfectly duplicates the target, which creates unrealistically high scores that fail in real use.',
            suggestedAction: 'Remove this column before training unless genuinely available at prediction time.',
            affectedRowCount: compared,
            affectedRowIndices: [],
          });
        }
      }
    }
  }

  return issues;
}

export function generateEdaObservations(
  rows: DataRow[],
  columns: DataColumn[],
  targetColumn: string | null,
): { id: string; text: string; evidence: string }[] {
  const obs: { id: string; text: string; evidence: string }[] = [];
  if (rows.length === 0) return obs;

  const missingTotal = columns.reduce((s, c) => s + c.missingCount, 0);
  if (missingTotal > 0) {
    const worst = [...columns].sort((a, b) => b.missingRatio - a.missingRatio)[0];
    obs.push({
      id: 'obs-missing',
      text: `${(worst.missingRatio * 100).toFixed(1)}% of records are missing values in "${worst.name}".`,
      evidence: `${worst.missingCount} / ${rows.length} rows missing in ${worst.name}; ${missingTotal} total missing cells.`,
    });
  } else {
    obs.push({
      id: 'obs-complete',
      text: 'All cells across every column are populated with zero missing values.',
      evidence: `${rows.length} rows × ${columns.length} columns checked.`,
    });
  }

  if (targetColumn) {
    const tCol = columns.find((c) => c.name === targetColumn);
    if (tCol) {
      const type = getEffectiveColumnType(tCol);
      if (type === 'categorical' || type === 'boolean' || tCol.uniqueCount <= 10) {
        const stats = computeCategoricalStats(rows.map((r) => r[targetColumn]));
        obs.push({
          id: 'obs-target-classes',
          text: `The target "${targetColumn}" contains ${stats.uniqueCount} distinct class(es).`,
          evidence: stats.frequencies.map((f) => `${f.value}: ${f.count} (${f.pct.toFixed(1)}%)`).join(', '),
        });
        if (stats.frequencies[0] && stats.frequencies[0].pct >= 65) {
          obs.push({
            id: 'obs-target-dom',
            text: `One category ("${stats.frequencies[0].value}") represents ${stats.frequencies[0].pct.toFixed(1)}% of the dataset.`,
            evidence: `${stats.frequencies[0].count} of ${stats.count} labelled records.`,
          });
        }
      }
    }
  }

  const numCols = columns
    .filter((c) => ['integer', 'decimal'].includes(getEffectiveColumnType(c)))
    .map((c) => c.name);
  let bestPair: { a: string; b: string; r: number } | null = null;
  for (let i = 0; i < numCols.length; i++) {
    for (let j = i + 1; j < numCols.length; j++) {
      const r = computePearsonCorrelation(
        rows.map((row) => row[numCols[i]]),
        rows.map((row) => row[numCols[j]]),
      );
      if (r !== null && (!bestPair || Math.abs(r) > Math.abs(bestPair.r))) {
        bestPair = { a: numCols[i], b: numCols[j], r };
      }
    }
  }
  if (bestPair && Math.abs(bestPair.r) >= 0.35) {
    obs.push({
      id: 'obs-corr',
      text: `"${bestPair.a}" and "${bestPair.b}" show a ${bestPair.r > 0 ? 'positive' : 'negative'} linear correlation (r = ${bestPair.r.toFixed(2)}). Correlation does not establish causation.`,
      evidence: `Pearson r computed across paired non-missing observations.`,
    });
  }

  return obs;
}

export function estimateDatasetMemoryBytes(rows: DataRow[]): number {
  if (rows.length === 0) return 0;
  const sample = rows.slice(0, Math.min(50, rows.length));
  const avgJson = sample.reduce((s, r) => s + JSON.stringify(r).length * 2, 0) / sample.length;
  return Math.round(avgJson * rows.length);
}

function roundNum(v: number): number {
  return Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
}
