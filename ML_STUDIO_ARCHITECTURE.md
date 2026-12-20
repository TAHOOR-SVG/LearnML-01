# LearnML ML Studio Architecture

## 1. Module Topology (`src/studio/`)

```text
src/studio/
├── algorithms/
│   ├── mlEngine.ts          # 14 multi-feature browser ML algorithms + prediction engine
│   └── registry.ts          # Metadata, defaults, hyperparameter ranges, visualiser links
├── automl/
│   └── autoMl.ts            # Bounded preset search with time cap & cancellation
├── components/
│   ├── ConfigureAndTrainPanel.tsx   # Stages 04 & 05 UI
│   ├── DatasetUploadZone.tsx        # CSV/TSV/XLSX/JSON drag-and-drop importer
│   ├── EvaluateAndExplainPanel.tsx  # Stages 06 & 07 UI (metrics, confusion matrix, PDF/JSON)
│   ├── ExploreAndEdaPanel.tsx       # Stage 02 data grid, column profiler & EDA Lab
│   ├── PreparePipelinePanel.tsx     # Stage 03 quality checklist, cleaning & feature engineering
│   └── StudioIllustrations.tsx      # Pipeline & problem-type inline SVG graphics
├── datasets/
│   ├── guidedProjects.ts    # 4 Guided Mini Projects with checkpoints
│   └── sampleDatasets.ts    # 10 deterministic synthetic educational datasets
├── evaluation/
│   └── metrics.ts           # Classification, regression & clustering evaluation + baselines
├── explainability/
│   └── explainer.ts         # Local explanations + validation permutation importance
├── hooks/
│   └── StudioContext.tsx    # Shared studio state, IndexedDB sync & Web Worker lifecycle
├── pages/
│   ├── ModelComparePage.tsx     # /studio/compare
│   ├── PredictionStudioPage.tsx # /studio/predict
│   ├── ProjectsPage.tsx         # /studio/projects
│   ├── SampleDatasetsPage.tsx   # /studio/datasets
│   ├── StudioHubPage.tsx        # /studio
│   ├── StudioShell.tsx          # Lazy-loaded route wrapper mounting StudioProvider
│   ├── StudioWorkspacePage.tsx  # /studio/workspace
│   └── WhatIfSimulatorPage.tsx  # /studio/what-if
├── parsers/
│   └── datasetParser.ts     # PapaParse, SheetJS safe mode, JSON flatten, CSV formula guard
├── preprocessing/
│   ├── expressionParser.ts  # Safe recursive-descent arithmetic parser (no eval)
│   ├── pipeline.ts          # Immutable cleaning + strict train-only fit/transform pipeline
│   └── profiler.ts          # Type inference, stats, correlation, IQR outliers, quality audit
├── reports/
│   └── reportGenerator.ts   # PDF experiment report (jsPDF) & formula-safe metrics CSV
├── storage/
│   └── projectStorage.ts    # IndexedDB (learnml_studio_idb_v1) + strict JSON export/import
├── tests/
│   └── studio.test.ts       # 16 unit/numerical tests (node:test)
├── training/
│   └── splitting.ts         # Seeded PRNG, random/stratified/chronological/group splits, K-fold
├── types/
│   └── studio.ts            # Versioned schema & artifact contracts
└── workers/
    └── studioWorker.ts      # Dedicated module Web Worker for non-blocking training
```

## 2. Routing & Bundle Isolation
- All `/studio/*` routes are nested inside `<Route path="/studio" element={<StudioShell />}>` in `src/App.tsx`.
- `StudioShell` is lazy-loaded so non-Studio LearnML pages pay zero bundle or context overhead.
- Navigating across `/studio`, `/studio/datasets`, `/studio/workspace`, `/studio/compare`, `/studio/predict`, `/studio/what-if`, and `/studio/projects` preserves active in-memory `rawRows` even when the user does not opt into persisting custom rows in IndexedDB.

## 3. Data Flow & Leakage Boundary
1. Raw file/sample rows enter `StudioContext.rawRows`.
2. Immutable cleaning steps (`applyCleaningSteps`) produce `cleanedRows` and `cleanedColumns`.
3. On training (inside `studioWorker.ts` with synchronous fallback):
   - `computeDatasetSplit` partitions row indices deterministically using a seeded PRNG.
   - `fitPipeline` fits imputation, encoding, scaling, and label mapping **exclusively on training rows**.
   - `trainModelArtifact` trains the chosen algorithm on transformed training vectors only.
   - `evaluateModelBundle` transforms validation/test rows using the frozen `FittedPipeline` without refitting.
4. Any edit to cells, column types, cleaning steps, preprocessing options, features, target, split, or hyperparameters stamps `activeProject.modelStaleReason` so stale metrics are visibly flagged.

## 4. Storage Strategy
- Primary persistence: IndexedDB database `learnml_studio_idb_v1` with two object stores: `projects` and `datasets`.
- Fallback: `localStorage` (`learnml_studio_projects_meta_v1`) when IndexedDB is unavailable.
- Custom uploaded rows are only written to the `datasets` store when the user explicitly opts in during upload.
