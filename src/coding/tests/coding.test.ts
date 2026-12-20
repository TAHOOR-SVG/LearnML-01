import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectReferencedDatasets,
  detectRequiredPackages,
} from '../runtime/packageDetector';
import { explainPythonError } from '../explanations/errorExplainer';
import { explainPythonCode } from '../explanations/codeExplainer';
import { exportNotebookToIpynb, parseIpynbSafely } from '../notebooks/ipynb';
import { generateStudioPythonCode } from '../generators/studioCodeGenerator';
import { CODING_EXERCISES, CODING_TRACKS } from '../exercises/catalog';
import { GUIDED_PYTHON_PROJECTS, getPythonProjectForStudioId } from '../projects/catalog';
import type { NotebookCell } from '../types/coding';
import type { StudioProject } from '../../studio/types/studio';

describe('packageDetector', () => {
  it('returns empty packages for plain Python', () => {
    const pkgs = detectRequiredPackages('name = "LearnML"\nprint("Welcome to", name)');
    assert.deepEqual(pkgs, []);
  });

  it('ignores imports inside comments and strings', () => {
    const pkgs = detectRequiredPackages(
      '# import pandas as pd\nprint("import numpy")\nx = "from sklearn import svm"',
    );
    assert.deepEqual(pkgs, []);
  });

  it('detects scientific packages with dependencies in load order', () => {
    const pkgs = detectRequiredPackages(
      'import pandas as pd\nimport matplotlib.pyplot as plt\nfrom sklearn.linear_model import LogisticRegression',
    );
    assert.ok(pkgs.includes('numpy'));
    assert.ok(pkgs.includes('pandas'));
    assert.ok(pkgs.includes('matplotlib'));
    assert.ok(pkgs.includes('scipy'));
    assert.ok(pkgs.includes('scikit-learn'));
  });

  it('allows only allowlisted /data/*.csv dataset references', () => {
    const ds = detectReferencedDatasets(
      'pd.read_csv("/data/iris.csv")\npd.read_csv("/data/evil_secret.csv")\npd.read_csv("/data/sms_spam.csv")',
    );
    assert.deepEqual(ds.sort(), ['iris.csv', 'sms_spam.csv']);
  });
});

describe('errorExplainer', () => {
  const requiredTypes = [
    'SyntaxError',
    'IndentationError',
    'NameError',
    'TypeError',
    'ValueError',
    'IndexError',
    'KeyError',
    'ZeroDivisionError',
    'AttributeError',
    'ModuleNotFoundError',
    'FileNotFoundError',
  ];

  for (const errType of requiredTypes) {
    it(`provides friendly EN + Hinglish explanation for ${errType}`, () => {
      const res = explainPythonError({
        type: errType,
        message: "sample error message name 'foo'",
        line: 3,
        traceback: 'Traceback...',
      });
      assert.equal(res.errorType, errType);
      assert.equal(res.line, 3);
      assert.ok(res.titleEn.length > 5);
      assert.ok(res.summaryEn.length > 10);
      assert.ok(res.fixEn.length > 10);
      assert.ok(res.titleHinglish.length > 5);
      assert.ok(res.summaryHinglish.length > 10);
      assert.ok(res.fixHinglish.length > 10);
    });
  }

  it('handles TimeoutError and Interrupted cleanly', () => {
    assert.equal(
      explainPythonError({ type: 'TimeoutError', message: 'timeout', line: null, traceback: '' })
        .errorType,
      'TimeoutError',
    );
    assert.equal(
      explainPythonError({ type: 'Interrupted', message: 'stopped', line: null, traceback: '' })
        .errorType,
      'Interrupted',
    );
  });
});

describe('codeExplainer', () => {
  it('marks starter exercise explanation as curated and custom code as heuristic', () => {
    const ex = CODING_EXERCISES[0];
    const curated = explainPythonCode(ex.starterCode, ex);
    assert.equal(curated.source, 'curated');
    assert.ok(curated.variables.includes('name'));

    const heuristic = explainPythonCode('x = 10\ny = x * 2\nprint(y)', ex);
    assert.equal(heuristic.source, 'heuristic');
    assert.ok(heuristic.variables.includes('x'));
    assert.ok(heuristic.variables.includes('y'));
  });
});

describe('ipynb export & safe import', () => {
  it('exports valid nbformat v4.5 JSON and clears stored outputs on import', () => {
    const cells: NotebookCell[] = [
      {
        id: 'c1',
        type: 'markdown',
        source: '# Hello',
        executionCount: null,
        lastRunSource: null,
        output: null,
        collapsed: false,
      },
      {
        id: 'c2',
        type: 'code',
        source: 'x = 1\nprint(x)',
        executionCount: 1,
        lastRunSource: 'x = 1\nprint(x)',
        output: {
          ok: true,
          stdout: '1\n',
          stderr: '',
          lastValue: null,
          dataframes: [],
          figures: [],
          error: null,
          durationMs: 12,
          loadedPackages: [],
          truncatedStdout: false,
          truncatedStderr: false,
        },
        collapsed: false,
      },
    ];

    const exported = exportNotebookToIpynb(cells, 'Demo');
    const raw = JSON.parse(exported);
    assert.equal(raw.nbformat, 4);
    assert.equal(raw.cells.length, 2);
    assert.equal(raw.cells[1].outputs[0].output_type, 'stream');

    const imported = parseIpynbSafely(exported);
    assert.equal(imported.cells.length, 2);
    assert.equal(imported.cells[1].output, null);
    assert.equal(imported.cells[1].executionCount, null);
    assert.ok(imported.warnings.some((w) => w.includes('cleared on import')));
  });

  it('rejects malformed or older nbformat files', () => {
    assert.throws(() => parseIpynbSafely('{not json'));
    assert.throws(() =>
      parseIpynbSafely(JSON.stringify({ nbformat: 3, cells: [] })),
    );
    assert.throws(() =>
      parseIpynbSafely(JSON.stringify({ nbformat: 4, cells: [] })),
    );
  });
});

describe('studioCodeGenerator', () => {
  it('generates scikit-learn code without embedding private uploaded rows', () => {
    const fakePrivateProject = {
      schemaVersion: 1,
      id: 'proj-1',
      name: 'Private Test',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      currentStage: 'evaluate',
      workspaceMode: 'guided',
      datasetMeta: {
        id: 'ds-1',
        name: 'MyPrivateSheet',
        source: 'upload',
        licence: 'private',
        isSynthetic: false,
        fileType: 'csv',
        columns: [],
        missingMarkers: [],
        importedAt: new Date().toISOString(),
      },
      saveCustomDatasetLocally: false,
      datasetVersion: 'v1',
      pipeline: {
        selectedFeatures: ['age', 'income'],
        targetColumn: 'churn',
        numericImputation: 'median',
        categoricalImputation: 'most-frequent',
        constantNumericFill: 0,
        constantCategoryFill: 'missing',
        encoding: 'one-hot',
        scaling: 'standard',
        cleaningSteps: [],
      },
      split: {
        trainRatio: 0.8,
        valRatio: 0,
        testRatio: 0.2,
        seed: 42,
        strategy: 'stratified',
      },
      trainingConfig: {
        problemType: 'classification',
        algorithmId: 'logistic-regression',
        targetColumn: 'churn',
        featureColumns: ['age', 'income'],
        hyperparameters: { maxIter: 500 },
        split: {
          trainRatio: 0.8,
          valRatio: 0,
          testRatio: 0.2,
          seed: 42,
          strategy: 'stratified',
        },
        pipeline: {
          selectedFeatures: ['age', 'income'],
          targetColumn: 'churn',
          numericImputation: 'median',
          categoricalImputation: 'most-frequent',
          constantNumericFill: 0,
          constantCategoryFill: 'missing',
          encoding: 'one-hot',
          scaling: 'standard',
          cleaningSteps: [],
        },
      },
      experimentRuns: [],
    } as unknown as StudioProject;

    const out = generateStudioPythonCode(fakePrivateProject);
    assert.equal(out.datasetPath, 'your_dataset.csv');
    assert.ok(out.pythonCode.includes('LogisticRegression'));
    assert.ok(out.pythonCode.includes('ColumnTransformer'));
    assert.ok(out.differences.some((d) => d.includes('never embedded')));
    assert.equal(JSON.parse(out.notebookJson).nbformat, 4);
  });
});

describe('exercises & guided projects catalogs', () => {
  it('contains 44 unique exercises across 5 tracks', () => {
    assert.equal(CODING_TRACKS.length, 5);
    assert.equal(CODING_EXERCISES.length, 44);
    const ids = new Set(CODING_EXERCISES.map((e) => e.id));
    assert.equal(ids.size, 44);
    for (const ex of CODING_EXERCISES) {
      assert.ok(ex.starterCode.length > 0);
      assert.ok(ex.solutionCode.length > 0);
      assert.ok(ex.tests.length > 0);
      assert.ok(ex.hinglishSummary.length > 0);
      assert.ok(ex.relatedLessonRoute.startsWith('/learn/'));
    }
  });

  it('contains 10 guided projects with 4 Beginner, 4 Intermediate, 2 Advanced', () => {
    assert.equal(GUIDED_PYTHON_PROJECTS.length, 10);
    const counts = { Beginner: 0, Intermediate: 0, Advanced: 0 };
    for (const p of GUIDED_PYTHON_PROJECTS) {
      counts[p.difficulty] += 1;
      assert.ok(p.steps.length >= 2);
      assert.ok(p.datasetNotice.length > 10);
      assert.ok(p.limitations.length >= 1);
    }
    assert.deepEqual(counts, { Beginner: 4, Intermediate: 4, Advanced: 2 });

    // 4 overlapping Studio projects linked bidirectionally
    for (const studioId of [
      'gp-student-marks',
      'gp-iris-flowers',
      'gp-customer-seg',
      'gp-customer-churn',
    ]) {
      assert.ok(getPythonProjectForStudioId(studioId));
    }

    // Project 09 explicitly notes 8x8 Digits vs 28x28 MNIST
    const digits = GUIDED_PYTHON_PROJECTS.find((p) => p.id === 'py-proj-digits-8x8');
    assert.ok(digits);
    assert.ok(digits.datasetNotice.includes('8×8'));
    assert.ok(digits.datasetNotice.includes('MNIST'));
  });
});
