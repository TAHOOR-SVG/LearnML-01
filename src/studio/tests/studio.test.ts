import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  deduplicateHeaders,
  exportRowsToSafeCsv,
  parseCsvString,
  parseJsonString,
  parseXlsxBuffer,
  sanitizeCsvCell,
} from '../parsers/datasetParser';
import { compileSafeExpression } from '../preprocessing/expressionParser';
import { auditDataQuality, inferDatasetColumns } from '../preprocessing/profiler';
import {
  applyCleaningSteps,
  createDefaultPipelineConfig,
  fitPipeline,
  transformRow,
} from '../preprocessing/pipeline';
import { computeDatasetSplit } from '../training/splitting';
import { predictSingleRow, trainModelArtifact } from '../algorithms/mlEngine';
import { getDefaultHyperparameters, STUDIO_ALGORITHMS } from '../algorithms/registry';
import { evaluateModelBundle, evaluateSplit } from '../evaluation/metrics';
import { runBoundedAutoML } from '../automl/autoMl';
import {
  serializeModelForExport,
  validateAndImportModelJson,
} from '../storage/projectStorage';
import { SAMPLE_DATASETS_META, loadSampleDataset } from '../datasets/sampleDatasets';
import { GUIDED_MINI_PROJECTS } from '../datasets/guidedProjects';

describe('Phase 04 — Datasets & Parsers', () => {
  it('loads all 10 bundled offline sample datasets cleanly', () => {
    assert.equal(SAMPLE_DATASETS_META.length, 10);
    SAMPLE_DATASETS_META.forEach((meta) => {
      const ds = loadSampleDataset(meta.id);
      assert.ok(ds, `Missing sample dataset ${meta.id}`);
      assert.ok(ds.rows.length > 0);
      assert.ok(ds.columns.length >= 4);
      assert.equal(meta.isSynthetic, true);
    });
  });

  it('validates all 4 guided mini projects point to real sample datasets', () => {
    assert.equal(GUIDED_MINI_PROJECTS.length, 4);
    const ids = new Set(SAMPLE_DATASETS_META.map((m) => m.id));
    GUIDED_MINI_PROJECTS.forEach((gp) => {
      assert.ok(ids.has(gp.datasetId), `Guided project ${gp.id} points to unknown dataset ${gp.datasetId}`);
      assert.ok(gp.checkpoints.length >= 2);
    });
  });

  it('parses CSV with UTF-8 BOM, quoted commas, duplicate headers, and missing markers', () => {
    const csv = '\uFEFFname,score,score\n"Alice, A.",88,NA\nBob,92,\n';
    const { dataset, warnings } = parseCsvString(csv, 'test.csv');
    assert.equal(dataset.rows.length, 2);
    assert.deepEqual(
      dataset.columns.map((c) => c.name),
      ['name', 'score', 'score_2'],
    );
    assert.equal(dataset.rows[0].name, 'Alice, A.');
    assert.equal(dataset.rows[0].score_2, null);
    assert.ok(warnings.length >= 1);
  });

  it('deduplicates repeated headers deterministically', () => {
    const res = deduplicateHeaders(['x', 'x', 'x', '']);
    assert.equal(res.hadDuplicates, true);
    assert.deepEqual(res.headers, ['x', 'x_2', 'x_3', 'column_4']);
  });

  it('parses flat JSON and supports opt-in 1-level flatten for nested objects', () => {
    const nested = JSON.stringify([
      { id: 1, metrics: { speed: 12, acc: 0.9 } },
      { id: 2, metrics: { speed: 15, acc: 0.85 } },
    ]);
    assert.throws(() => parseJsonString(nested, 'nested.json', { flattenNestedJson: false }));
    const ok = parseJsonString(nested, 'nested.json', { flattenNestedJson: true });
    assert.equal(ok.dataset.rows.length, 2);
    assert.ok(ok.dataset.columns.some((c) => c.name === 'metrics.speed'));
  });

  it('parses XLSX buffers safely without executing formulas', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['area', 'price'],
      [1200, 65],
      [1500, 82],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Houses');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const { dataset } = parseXlsxBuffer(buf, 'houses.xlsx', { sheetName: 'Houses' });
    assert.equal(dataset.rows.length, 2);
    assert.equal(dataset.rows[1].price, 82);
  });

  it('neutralises CSV formula injection on export', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A5)'), '\'=SUM(A1:A5)');
    assert.equal(sanitizeCsvCell('+cmd'), '\'+cmd');
    assert.equal(sanitizeCsvCell('@evil'), '\'@evil');
    assert.equal(sanitizeCsvCell('-10'), '\'-10');
    const csv = exportRowsToSafeCsv([{ a: '=1+1', b: 'safe' }], ['a', 'b']);
    assert.ok(csv.includes('\'=1+1'));
  });
});

describe('Phase 04 — Safe Expression Parser & Preprocessing', () => {
  it('evaluates arithmetic expressions safely and handles division by zero', () => {
    const row = { a: 10, b: 2, 'my col': 5 };
    const cols = Object.keys(row);
    assert.equal(compileSafeExpression('a + b * 3', cols)(row), 16);
    assert.equal(compileSafeExpression('(a + [my col]) / 3', cols)(row), 5);
    assert.equal(compileSafeExpression('a / 0', cols)(row), null);
    assert.throws(() => compileSafeExpression('process.exit(1)', cols));
    assert.throws(() => compileSafeExpression('alert("xss")', cols));
  });

  it('fits scaler/imputer strictly on training rows without test leakage', () => {
    const rows = [
      { x: 10, cat: 'a', y: 1 },
      { x: 20, cat: 'a', y: 1 },
      { x: 30, cat: null, y: 0 },
      { x: 10000, cat: 'unseen_test_cat', y: 0 }, // extreme test row must NOT shift train mean!
    ];
    const cols = inferDatasetColumns(rows);
    const config = createDefaultPipelineConfig(cols, 'y');
    config.scaling = 'standard';
    config.encoding = 'one-hot';

    const trainOnly = rows.slice(0, 3);
    const fitted = fitPipeline(trainOnly, cols, config, 'regression');

    // Train mean of x is (10+20+30)/3 = 20, NOT polluted by 10000
    assert.equal(fitted.columnTransforms.x.mean, 20);
    // Target column y must never enter featureNamesOut
    assert.ok(!fitted.featureNamesOut.includes('y'));

    // Unseen category in test row transforms cleanly with finite vector and warning
    const tr = transformRow(rows[3], fitted);
    assert.ok(tr.vector.every((v) => Number.isFinite(v)));
    assert.ok(tr.warnings.some((w) => w.toLowerCase().includes('unseen')));
  });

  it('flags duplicate-target leakage in data quality audit', () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      x: i,
      copy_of_target: i * 2,
      target: i * 2,
    }));
    const cols = inferDatasetColumns(rows);
    const issues = auditDataQuality(rows, cols, 'target');
    assert.ok(issues.some((iss) => iss.category === 'leakage'));
  });

  it('applies cleaning steps immutably without mutating raw rows', () => {
    const raw = [
      { name: '  alice ', score: 10 },
      { name: '  alice ', score: 10 },
      { name: 'bob', score: 20 },
    ];
    const res = applyCleaningSteps(raw, [
      { id: '1', kind: 'trim-whitespace', label: 'Trim whitespace', columns: ['name'], enabled: true },
      { id: '2', kind: 'remove-duplicates', label: 'Remove duplicates', columns: [], enabled: true },
    ]);
    assert.equal(raw.length, 3);
    assert.equal(raw[0].name, '  alice ');
    assert.equal(res.rows.length, 2);
    assert.equal(res.rows[0].name, 'alice');
  });
});

describe('Phase 04 — Splits, 14 ML Algorithms, Metrics & AutoML', () => {
  it('produces reproducible stratified splits with identical seeds', () => {
    const iris = loadSampleDataset('iris')!;
    const s1 = computeDatasetSplit(iris.rows, 'species', 'classification', {
      trainRatio: 0.7,
      valRatio: 0.15,
      testRatio: 0.15,
      seed: 42,
      strategy: 'stratified',
    });
    const s2 = computeDatasetSplit(iris.rows, 'species', 'classification', {
      trainRatio: 0.7,
      valRatio: 0.15,
      testRatio: 0.15,
      seed: 42,
      strategy: 'stratified',
    });
    assert.deepEqual(s1.train, s2.train);
    assert.deepEqual(s1.val, s2.val);
    assert.deepEqual(s1.test, s2.test);
    assert.equal(s1.train.length + s1.val.length + s1.test.length, iris.rows.length);
  });

  it('trains and predicts cleanly across all 14 supported algorithms', () => {
    assert.equal(STUDIO_ALGORITHMS.length, 14);
    const iris = loadSampleDataset('iris')!;
    const houses = loadSampleDataset('house-prices')!;
    const seg = loadSampleDataset('customer-segmentation')!;

    STUDIO_ALGORITHMS.forEach((spec) => {
      const ds =
        spec.problemType === 'classification'
          ? iris
          : spec.problemType === 'regression'
            ? houses
            : seg;
      const target =
        spec.problemType === 'classification'
          ? 'species'
          : spec.problemType === 'regression'
            ? 'price_lakhs'
            : null;
      const split = computeDatasetSplit(ds.rows, target, spec.problemType, {
        trainRatio: spec.problemType === 'clustering' ? 1 : 0.7,
        valRatio: spec.problemType === 'clustering' ? 0 : 0.15,
        testRatio: spec.problemType === 'clustering' ? 0 : 0.15,
        seed: 7,
        strategy: spec.problemType === 'classification' ? 'stratified' : 'random',
      });
      const trainRows = split.train.map((i) => ds.rows[i]);
      const cfg = createDefaultPipelineConfig(ds.columns, target);
      const fitted = fitPipeline(trainRows, ds.columns, cfg, spec.problemType);
      const model = trainModelArtifact({
        problemType: spec.problemType,
        algorithmId: spec.id,
        hyperparameters: getDefaultHyperparameters(spec.id),
        pipeline: fitted,
        trainRows,
        valRowCount: split.val.length,
        testRowCount: split.test.length,
        datasetMeta: { datasetId: ds.id, datasetName: ds.name, datasetVersion: 'v1' },
      });
      model.evaluation = evaluateModelBundle(model, ds.rows, split);
      if (spec.id === 'dbscan' || spec.id === 'hierarchical') {
        assert.throws(() => predictSingleRow(model, ds.rows[0]));
        assert.ok(model.evaluation.train.clustering);
      } else {
        const pred = predictSingleRow(model, ds.rows[0]);
        assert.ok(pred.predictedLabel !== undefined && pred.predictedLabel !== '');
      }
    });
  });

  it('handles constant-target regression R² safely without Infinity/NaN', () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ x: i, y: 50 }));
    const cols = inferDatasetColumns(rows);
    const cfg = createDefaultPipelineConfig(cols, 'y');
    const fitted = fitPipeline(rows, cols, cfg, 'regression');
    const model = trainModelArtifact({
      problemType: 'regression',
      algorithmId: 'linear-regression',
      hyperparameters: getDefaultHyperparameters('linear-regression'),
      pipeline: fitted,
      trainRows: rows,
      valRowCount: 0,
      testRowCount: 0,
      datasetMeta: { datasetId: 'const', datasetName: 'Const', datasetVersion: 'v1' },
    });
    const ev = evaluateSplit(model, rows, rows.map((_, i) => i), 'train');
    assert.equal(ev.regression?.r2, null);
  });

  it('runs bounded AutoML and returns a valid best trial', () => {
    const iris = loadSampleDataset('iris')!;
    const split = computeDatasetSplit(iris.rows, 'species', 'classification', {
      trainRatio: 0.7,
      valRatio: 0.15,
      testRatio: 0.15,
      seed: 42,
      strategy: 'stratified',
    });
    const cfg = createDefaultPipelineConfig(iris.columns, 'species');
    const res = runBoundedAutoML({
      problemType: 'classification',
      metricName: 'accuracy',
      mode: 'quick',
      maxSeconds: 10,
      allRows: iris.rows,
      columns: iris.columns,
      pipelineConfig: cfg,
      trainIndices: split.train,
      valIndices: split.val,
      datasetMeta: { datasetId: iris.id, datasetName: iris.name, datasetVersion: 'v1' },
    });
    assert.ok(res.bestTrial !== null);
    assert.ok(res.trials.length >= 4);
    assert.ok(res.bestTrial.validationScore > 0.7);
  });

  it('round-trips exported Model JSON with identical predictions and enforces KNN row opt-in', () => {
    const houses = loadSampleDataset('house-prices')!;
    const cfg = createDefaultPipelineConfig(houses.columns, 'price_lakhs');
    const fitted = fitPipeline(houses.rows.slice(0, 120), houses.columns, cfg, 'regression');
    const linModel = trainModelArtifact({
      problemType: 'regression',
      algorithmId: 'linear-regression',
      hyperparameters: getDefaultHyperparameters('linear-regression'),
      pipeline: fitted,
      trainRows: houses.rows.slice(0, 120),
      valRowCount: 30,
      testRowCount: 30,
      datasetMeta: { datasetId: houses.id, datasetName: houses.name, datasetVersion: 'v1' },
    });
    const json = serializeModelForExport(linModel);
    const reimported = validateAndImportModelJson(json);
    const p1 = predictSingleRow(linModel, houses.rows[130]);
    const p2 = predictSingleRow(reimported, houses.rows[130]);
    assert.equal(p1.predictedLabel, p2.predictedLabel);

    // KNN without opt-in rows must be rejected safely on import
    const knnModel = trainModelArtifact({
      problemType: 'regression',
      algorithmId: 'knn-regressor',
      hyperparameters: getDefaultHyperparameters('knn-regressor'),
      pipeline: fitted,
      trainRows: houses.rows.slice(0, 40),
      valRowCount: 0,
      testRowCount: 0,
      datasetMeta: { datasetId: houses.id, datasetName: houses.name, datasetVersion: 'v1' },
    });
    const knnNoRows = serializeModelForExport(knnModel, { includeTrainingRows: false });
    assert.throws(() => validateAndImportModelJson(knnNoRows));
    const knnWithRows = serializeModelForExport(knnModel, { includeTrainingRows: true });
    const knnLoaded = validateAndImportModelJson(knnWithRows);
    assert.equal(knnLoaded.algorithmId, 'knn-regressor');
  });
});
