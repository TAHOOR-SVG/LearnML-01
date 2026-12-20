import type {
  ColumnType,
  DataColumn,
  DataRow,
  FittedColumnTransform,
  FittedPipeline,
  PipelineConfig,
  TransformationStep,
} from '../types/studio';
import {
  detectOutlierIndicesIqr,
  findDuplicateRowIndices,
  getEffectiveColumnType,
  inferDatasetColumns,
  isMissingCell,
  quantile,
  toNumberSafe,
} from './profiler';
import { compileSafeExpression } from './expressionParser';

export interface CleaningApplyResult {
  rows: DataRow[];
  columns: DataColumn[];
  appliedLogs: string[];
  warnings: string[];
}

/**
 * Applies row/schema cleaning & stateless feature-engineering steps onto a shallow clone.
 * NEVER mutates the original dataset rows.
 */
export function applyCleaningSteps(
  originalRows: DataRow[],
  steps: TransformationStep[],
  typeOverrides: Record<string, ColumnType> = {},
): CleaningApplyResult {
  let rows = originalRows.map((r) => ({ ...r }));
  const appliedLogs: string[] = [];
  const warnings: string[] = [];

  for (const step of steps) {
    if (!step.enabled) continue;
    try {
      switch (step.kind) {
        case 'drop-columns': {
          const dropSet = new Set(step.columns);
          rows = rows.map((r) => {
            const copy = { ...r };
            dropSet.forEach((c) => delete copy[c]);
            return copy;
          });
          appliedLogs.push(`Dropped column(s): ${step.columns.join(', ')}`);
          break;
        }
        case 'drop-missing-rows': {
          const before = rows.length;
          const colsToCheck = step.columns.length > 0 ? step.columns : Object.keys(rows[0] ?? {});
          rows = rows.filter((r) => colsToCheck.every((c) => !isMissingCell(r[c])));
          appliedLogs.push(`Removed ${before - rows.length} row(s) with missing values.`);
          break;
        }
        case 'remove-duplicates': {
          const dupIdx = new Set(findDuplicateRowIndices(rows, step.columns));
          if (dupIdx.size > 0) {
            rows = rows.filter((_, i) => !dupIdx.has(i));
          }
          appliedLogs.push(`Removed ${dupIdx.size} duplicate row(s).`);
          break;
        }
        case 'trim-whitespace': {
          const cols = step.columns.length > 0 ? step.columns : Object.keys(rows[0] ?? {});
          rows = rows.map((r) => {
            const copy = { ...r };
            for (const c of cols) {
              if (typeof copy[c] === 'string') copy[c] = (copy[c] as string).trim();
            }
            return copy;
          });
          appliedLogs.push(`Trimmed whitespace in ${cols.join(', ')}.`);
          break;
        }
        case 'normalize-casing': {
          const mode = (step.params?.caseMode as string) ?? 'title';
          rows = rows.map((r) => {
            const copy = { ...r };
            for (const c of step.columns) {
              if (typeof copy[c] === 'string') {
                const s = (copy[c] as string).trim();
                copy[c] =
                  mode === 'lower'
                    ? s.toLowerCase()
                    : mode === 'upper'
                      ? s.toUpperCase()
                      : s.replace(/\w\S*/g, (t) => t[0].toUpperCase() + t.slice(1).toLowerCase());
              }
            }
            return copy;
          });
          appliedLogs.push(`Standardised letter casing (${mode}) in ${step.columns.join(', ')}.`);
          break;
        }
        case 'replace-value': {
          const fromVal = String(step.params?.fromValue ?? '');
          const toVal = String(step.params?.toValue ?? '');
          rows = rows.map((r) => {
            const copy = { ...r };
            for (const c of step.columns) {
              if (String(copy[c] ?? '') === fromVal) copy[c] = toVal === '' ? null : toVal;
            }
            return copy;
          });
          appliedLogs.push(`Replaced "${fromVal}" → "${toVal || 'missing'}" in ${step.columns.join(', ')}.`);
          break;
        }
        case 'cast-numeric': {
          rows = rows.map((r) => {
            const copy = { ...r };
            for (const c of step.columns) {
              const n = toNumberSafe(copy[c]);
              copy[c] = n;
            }
            return copy;
          });
          appliedLogs.push(`Converted ${step.columns.join(', ')} to numeric.`);
          break;
        }
        case 'cap-outliers-iqr': {
          const factor = Number(step.params?.factor ?? 1.5);
          for (const c of step.columns) {
            const { lower, upper } = detectOutlierIndicesIqr(rows.map((r) => r[c]), factor);
            if (upper > lower) {
              rows = rows.map((r) => {
                const n = toNumberSafe(r[c]);
                if (n === null) return r;
                if (n < lower) return { ...r, [c]: Math.round(lower * 1000) / 1000 };
                if (n > upper) return { ...r, [c]: Math.round(upper * 1000) / 1000 };
                return r;
              });
            }
          }
          appliedLogs.push(`Capped IQR outliers (${factor}×IQR) in ${step.columns.join(', ')}.`);
          break;
        }
        case 'remove-outliers-iqr': {
          const factor = Number(step.params?.factor ?? 1.5);
          const toDrop = new Set<number>();
          for (const c of step.columns) {
            const res = detectOutlierIndicesIqr(rows.map((r) => r[c]), factor);
            res.indices.forEach((i) => toDrop.add(i));
          }
          rows = rows.filter((_, i) => !toDrop.has(i));
          appliedLogs.push(`Removed ${toDrop.size} outlier row(s) using ${factor}×IQR.`);
          break;
        }
        case 'create-expression': {
          const newName = String(step.params?.newColumn ?? 'derived_feature').trim();
          const expr = String(step.params?.expression ?? '').trim();
          const available = Object.keys(rows[0] ?? {});
          const evalFn = compileSafeExpression(expr, available);
          rows = rows.map((r) => ({ ...r, [newName]: evalFn(r) }));
          appliedLogs.push(`Created "${newName}" = ${expr}`);
          break;
        }
        case 'extract-date-parts': {
          for (const c of step.columns) {
            rows = rows.map((r) => {
              const raw = r[c];
              const ts = typeof raw === 'string' ? Date.parse(raw) : NaN;
              const copy = { ...r };
              if (Number.isFinite(ts)) {
                const d = new Date(ts);
                copy[`${c}_year`] = d.getUTCFullYear();
                copy[`${c}_month`] = d.getUTCMonth() + 1;
                copy[`${c}_day`] = d.getUTCDate();
              } else {
                copy[`${c}_year`] = null;
                copy[`${c}_month`] = null;
                copy[`${c}_day`] = null;
              }
              return copy;
            });
          }
          appliedLogs.push(`Extracted year/month/day from ${step.columns.join(', ')}.`);
          break;
        }
        case 'log1p-column': {
          for (const c of step.columns) {
            const newName = `${c}_log1p`;
            let skippedNeg = 0;
            rows = rows.map((r) => {
              const n = toNumberSafe(r[c]);
              if (n === null || n <= -1) {
                if (n !== null && n <= -1) skippedNeg++;
                return { ...r, [newName]: null };
              }
              return { ...r, [newName]: Math.round(Math.log1p(n) * 10000) / 10000 };
            });
            if (skippedNeg > 0) {
              warnings.push(`${skippedNeg} row(s) in "${c}" were <= -1 and set to missing in ${newName}.`);
            }
          }
          appliedLogs.push(`Created log1p transform for ${step.columns.join(', ')}.`);
          break;
        }
      }
    } catch (err) {
      warnings.push(
        `Skipped step "${step.label}": ${err instanceof Error ? err.message : 'invalid configuration'}`,
      );
    }
  }

  return {
    rows,
    columns: inferDatasetColumns(rows, typeOverrides),
    appliedLogs,
    warnings,
  };
}

/**
 * STRICT LEAKAGE PREVENTION:
 * Call fitPipeline ONLY on the training split rows!
 */
export function fitPipeline(
  trainRows: DataRow[],
  columns: DataColumn[],
  config: PipelineConfig,
  problemType: 'classification' | 'regression' | 'clustering',
): FittedPipeline {
  const warnings: string[] = [];
  const colMap = new Map(columns.map((c) => [c.name, c]));

  // Never allow the target column inside input features
  const safeFeatures = config.selectedFeatures.filter((f) => {
    if (config.targetColumn && f === config.targetColumn) {
      warnings.push(`Target column "${f}" was automatically excluded from input features.`);
      return false;
    }
    return colMap.has(f);
  });

  const columnTransforms: Record<string, FittedColumnTransform> = {};
  const inputFeatureTypes: Record<string, ColumnType> = {};
  const featureNamesOut: string[] = [];

  for (const name of safeFeatures) {
    const col = colMap.get(name)!;
    const effType = getEffectiveColumnType(col);
    inputFeatureTypes[name] = effType;
    const vals = trainRows.map((r) => r[name]);

    if (effType === 'integer' || effType === 'decimal') {
      const nums = vals
        .map(toNumberSafe)
        .filter((v): v is number => v !== null)
        .sort((a, b) => a - b);

      const mean = nums.length > 0 ? nums.reduce((s, v) => s + v, 0) / nums.length : 0;
      const median = nums.length > 0 ? quantile(nums, 0.5) : 0;
      const variance =
        nums.length > 1 ? nums.reduce((s, v) => s + (v - mean) ** 2, 0) / nums.length : 0;
      const std = Math.sqrt(variance);
      const min = nums.length > 0 ? nums[0] : 0;
      const max = nums.length > 0 ? nums[nums.length - 1] : 0;
      const iqr = nums.length >= 4 ? quantile(nums, 0.75) - quantile(nums, 0.25) : std || 1;

      const numericFill =
        config.numericImputation === 'mean'
          ? mean
          : config.numericImputation === 'median'
            ? median
            : config.numericImputation === 'most-frequent'
              ? computeNumericMode(nums, median)
              : config.constantNumericFill;

      columnTransforms[name] = {
        name,
        effectiveType: effType,
        numericFill,
        mean,
        std: std > 1e-12 ? std : 1,
        min,
        max,
        median,
        iqr: iqr > 1e-12 ? iqr : 1,
      };
      featureNamesOut.push(name);
    } else if (effType === 'boolean') {
      columnTransforms[name] = {
        name,
        effectiveType: 'boolean',
        numericFill: 0,
        mean: 0.5,
        std: 0.5,
        min: 0,
        max: 1,
        median: 0,
        iqr: 1,
      };
      featureNamesOut.push(name);
    } else {
      // Categorical / text treated as encoded categories learned on train only
      const present = vals.filter((v) => !isMissingCell(v)).map((v) => String(v).trim());
      const freq = new Map<string, number>();
      for (const s of present) freq.set(s, (freq.get(s) ?? 0) + 1);
      const sortedCats = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([k]) => k);

      const categoryFill =
        config.categoricalImputation === 'missing-category'
          ? '__MISSING__'
          : config.categoricalImputation === 'constant'
            ? config.constantCategoryFill || '__MISSING__'
            : sortedCats[0] ?? '__MISSING__';

      const explicitOrder = config.ordinalOrders?.[name];
      const categories =
        explicitOrder && explicitOrder.length > 0
          ? explicitOrder
          : sortedCats.slice(0, 25); // cap extreme cardinality expansion

      if (sortedCats.length > 25) {
        warnings.push(`Column "${name}" had ${sortedCats.length} categories; capped to top 25 from training set.`);
      }

      if (config.categoricalImputation === 'missing-category' && !categories.includes('__MISSING__')) {
        categories.push('__MISSING__');
      }

      const encoding = config.encoding === 'none' ? 'ordinal' : config.encoding;
      columnTransforms[name] = {
        name,
        effectiveType: effType,
        categoryFill,
        categories,
        encoding,
      };

      if (encoding === 'one-hot') {
        categories.forEach((cat) => featureNamesOut.push(`${name}=${cat}`));
      } else {
        featureNamesOut.push(name);
      }
    }
  }

  let labelMapping: FittedPipeline['labelMapping'];
  if (problemType === 'classification' && config.targetColumn) {
    const classesSet = new Set<string>();
    trainRows.forEach((r) => {
      if (!isMissingCell(r[config.targetColumn!])) {
        classesSet.add(String(r[config.targetColumn!]).trim());
      }
    });
    const classes = Array.from(classesSet).sort((a, b) => a.localeCompare(b));
    const classToIndex: Record<string, number> = {};
    classes.forEach((c, idx) => {
      classToIndex[c] = idx;
    });
    labelMapping = { classes, classToIndex };
  }

  return {
    version: 1,
    config: { ...config, selectedFeatures: safeFeatures },
    featureNamesOut,
    columnTransforms,
    labelMapping,
    inputFeatureTypes,
    warnings,
  };
}

function computeNumericMode(nums: number[], fallback: number): number {
  if (nums.length === 0) return fallback;
  const freq = new Map<number, number>();
  let best = fallback;
  let bestCount = 0;
  for (const n of nums) {
    const c = (freq.get(n) ?? 0) + 1;
    freq.set(n, c);
    if (c > bestCount) {
      bestCount = c;
      best = n;
    }
  }
  return best;
}

export function transformRow(
  row: DataRow,
  fitted: FittedPipeline,
): { vector: number[]; warnings: string[] } {
  const vector: number[] = [];
  const warnings: string[] = [];
  const scaling = fitted.config.scaling;

  for (const name of fitted.config.selectedFeatures) {
    const tr = fitted.columnTransforms[name];
    if (!tr) continue;
    const raw = row[name];

    if (tr.effectiveType === 'integer' || tr.effectiveType === 'decimal') {
      const n = toNumberSafe(raw);
      const val = n === null ? (tr.numericFill ?? 0) : n;
      if (n === null) {
        // Missing value handled by fitted imputation
      } else if (tr.min !== undefined && tr.max !== undefined && (val < tr.min - (tr.std ?? 1) * 3 || val > tr.max + (tr.std ?? 1) * 3)) {
        warnings.push(`"${name}" value (${val}) is far outside training range [${tr.min}, ${tr.max}].`);
      }

      let scaled = val;
      if (scaling === 'standard') {
        scaled = (val - (tr.mean ?? 0)) / (tr.std ?? 1);
      } else if (scaling === 'minmax') {
        const range = (tr.max ?? 1) - (tr.min ?? 0);
        scaled = range > 1e-12 ? (val - (tr.min ?? 0)) / range : 0;
      } else if (scaling === 'robust') {
        scaled = (val - (tr.median ?? 0)) / (tr.iqr ?? 1);
      }
      vector.push(Number.isFinite(scaled) ? scaled : 0);
    } else if (tr.effectiveType === 'boolean') {
      const boolVal =
        raw === true || (typeof raw === 'string' && raw.trim().toLowerCase() === 'true')
          ? 1
          : 0;
      vector.push(boolVal);
    } else {
      const str = isMissingCell(raw) ? (tr.categoryFill ?? '__MISSING__') : String(raw).trim();
      const cats = tr.categories ?? [];
      const foundIdx = cats.indexOf(str);
      if (foundIdx === -1 && !isMissingCell(raw)) {
        warnings.push(`Unseen category "${str}" in column "${name}" — safely encoded as neutral.`);
      }
      if (tr.encoding === 'one-hot') {
        for (let i = 0; i < cats.length; i++) {
          vector.push(cats[i] === str ? 1 : 0);
        }
      } else {
        vector.push(foundIdx >= 0 ? foundIdx : -1);
      }
    }
  }

  return { vector, warnings };
}

export function applyPipeline(
  rows: DataRow[],
  fitted: FittedPipeline,
): { X: number[][]; warnings: string[] } {
  const X: number[][] = [];
  const warningSet = new Set<string>();
  for (const row of rows) {
    const res = transformRow(row, fitted);
    X.push(res.vector);
    res.warnings.forEach((w) => warningSet.add(w));
  }
  return { X, warnings: Array.from(warningSet).slice(0, 12) };
}

export function createDefaultPipelineConfig(
  columns: DataColumn[],
  targetColumn: string | null,
): PipelineConfig {
  const selectedFeatures = columns
    .filter((c) => {
      if (targetColumn && c.name === targetColumn) return false;
      const t = getEffectiveColumnType(c);
      return t !== 'identifier' && t !== 'empty' && t !== 'text' && t !== 'date' && c.uniqueCount > 1;
    })
    .map((c) => c.name);

  return {
    selectedFeatures,
    targetColumn,
    numericImputation: 'median',
    categoricalImputation: 'most-frequent',
    constantNumericFill: 0,
    constantCategoryFill: 'Unknown',
    encoding: 'one-hot',
    scaling: 'standard',
    cleaningSteps: [],
  };
}
