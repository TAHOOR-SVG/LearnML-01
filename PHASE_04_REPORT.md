# Phase 04 Report — No-Code Machine Learning Studio

**Project:** LearnML — Interactive Machine Learning Platform  
**Phase:** 04 (No-Code ML Studio, Data Science Workspace & Model Builder)  
**Scope:** Strictly browser-local, offline-capable, zero-backend ML Studio integrated cleanly into the existing Phase 01–03 LearnML application.

## 1. Summary of Delivered Features

1. **Dedicated `/studio` Hub & 6 Sub-Routes** (lazy-loaded under `StudioShell` + shared `StudioProvider`):
   - `/studio` — Editorial landing hub, animated `Dataset -> Prepare -> Model -> Predict` SVG pipeline, 3 entry paths (`Upload My Dataset`, `Explore Sample Datasets`, `Continue My Project`), **4 Guided Mini Projects** with checkpoint status, and Studio Tool cards.
   - `/studio/datasets` — Offline library of **10 deterministic synthetic educational datasets** with problem-type filters, preview dialog, safe CSV download, and one-click workspace launch.
   - `/studio/workspace` — Persistent 7-stage horizontal pipeline (`01 Dataset -> 02 Explore -> 03 Prepare -> 04 Configure -> 05 Train -> 06 Evaluate -> 07 Predict & Export`), `Guided | Standard | Advanced` workspace mode toggle, stale-model warning banner with `"Retrain Now"`, and active guided-project checkpoint strip.
   - `/studio/compare` — Side-by-side multi-algorithm comparison table + Recharts chart on an identical split/seed, safe CSV export, and **bounded local AutoML** (`Find a Suitable Model`) with time cap, cancellation, trial table, and `"Use Best Model in Workspace"`.
   - `/studio/predict` — Auto-generated feature form from fitted pipeline metadata, single & side-by-side **Compare Two Inputs**, probability bars, out-of-range/unseen-category warnings, local explanations, batch CSV scoring, and an honest empty state for DBSCAN/Hierarchical clustering.
   - `/studio/what-if` — **Mode A (Change Inputs)** sliders + live response curve chart; **Mode B (Perturb Training Data)** isolated experiments (`Reduce 50%`, `Label/target noise`, `Outliers`, `20% missing`, `Drop feature`, `Add random noise feature`) keeping the held-out test split fixed.
   - `/studio/projects` — Browser-local IndexedDB project CRUD (resume, rename, duplicate, delete with confirmation), JSON export/import, and storage usage overview.

2. **Local File Parsing & Safety (`src/studio/parsers/datasetParser.ts`)**:
   - Supports `CSV`, `TSV`, `XLSX`, and `JSON` up to `20 MB`, `50,000` rows, `100` columns.
   - PapaParse handles delimiters, quoted commas, UTF-8 BOM stripping, duplicate header deduplication, missing-value markers, and optional sampling.
   - SheetJS reads Excel buffers with `{ cellFormula: false, cellHTML: false, cellText: false, bookVBA: false }`.
   - JSON importer rejects nested objects by default and offers explicit opt-in 1-level dot-separated flattening.
   - CSV formula-injection neutralization prefixes exported cells matching `/^[=+\-@\t\r]/` with `'`.

3. **Exploratory Data Analysis & Data Quality (`ExploreAndEdaPanel.tsx`, `profiler.ts`)**:
   - Sortable, searchable, paginated, editable data table with Undo/Redo and manual column type overrides.
   - Column profiling sidebar (numeric summary stats + Recharts histogram, categorical frequency bars).
   - EDA Lab (Histogram, Bar, Scatter, Line, Missing %, Correlation Heatmap) and deterministic plain-language observations.
   - Data Quality Audit detects missing values, duplicates, constant columns, whitespace/casing inconsistencies, potential IDs, high cardinality, mixed types, IQR outliers, class imbalance, and duplicate/high-correlation target leakage.

4. **Leakage-Safe Preprocessing (`PreparePipelinePanel.tsx`, `pipeline.ts`, `expressionParser.ts`)**:
   - Train-only `fitPipeline` computes numeric imputation (`mean`, `median`, `constant`), categorical imputation (`most-frequent`, `missing-category`, `constant`), encoding (`one-hot`, `ordinal`, `none`), and scaling (`standard`, `minmax`, `robust`, `none`).
   - Target column is automatically excluded from features.
   - Safe recursive-descent arithmetic expression parser supports `+ - * / ()`, unary minus, literals, and `[bracketed column names]` with zero `eval` / `new Function`.

5. **14 Genuine Multi-Feature Browser Algorithms (`src/studio/algorithms/`)**:
   - 6 Classification, 5 Regression, 3 Clustering (see `SUPPORTED_ALGORITHMS.md`).
   - Executed in a dedicated module Web Worker (`src/studio/workers/studioWorker.ts`) with request ID matching, stage progress, elapsed time, cancellation, and synchronous fallback.

6. **Evaluation, Baselines, Explainability & Export**:
   - Classification: Accuracy, macro/weighted Precision/Recall/F1, per-class table, clickable confusion matrix with row indices, binary ROC curve & AUC, majority baseline.
   - Regression: MAE, MSE, RMSE, R² (with constant-target `null` guard), mean/median baselines, Actual vs Predicted scatter, largest errors.
   - Clustering: cluster sizes, noise count, inertia, bounded silhouette score, 2D plot, representatives.
   - Local & global explainability: linear/log-odds/margin contributions, decision tree split path trace, random forest votes + impurity, KNN nearest examples, Naive Bayes log-likelihoods, and validation permutation importance (honestly labelled; never mislabelled as SHAP/LIME).
   - Strict native Model JSON export/import (`formatVersion: 1`, explicit opt-in for KNN training rows) and PDF Experiment Report via `jspdf` (no raw personal rows).

## 2. Design Lock & Phase 01–03 Preservation
- Preserves strict light theme (`#F9FAF7`, `#FFFFFF`, `#14213D`, `#334155`, `#52615D`, `#086B57`, `#C4EF91`) even under OS dark-mode emulation.
- Reuses `PageHeader`, `ExperimentPanel`, `ResultPanel`, `PrimaryButton`, `SecondaryButton`, `StatusBadge`, `Tabs`, `Slider`, `SelectField`, `EmptyState`, `ConfirmationDialog`, and `AccessibleDialog`.
- Adds a compact `Studio` link in `Navbar.tsx` (desktop nav shifted cleanly to `lg:` breakpoint to eliminate `768px` tablet header overflow) and pins `No-Code ML Studio` at the top of `MobileBottomNav.tsx`'s `More` drawer.
- Zero existing Phase 01/02/03 models, datasets, lessons, or visualisers were removed or altered.

## 3. Limitations & Honest Disclosures
- All 10 bundled datasets are deterministic **synthetic educational datasets** (CC0 1.0), not real personal records.
- Model exports use LearnML's native JSON format (`formatVersion: 1`), not Python pickle, ONNX, or TensorFlow.
- Hierarchical clustering is bounded to `<= 250` rows for browser responsiveness.
- DBSCAN and Hierarchical clustering fit groups on the training dataset only and cannot directly assign unseen records on `/studio/predict` or `/studio/what-if`.
- Local datasets are kept in session memory by default and persisted to IndexedDB only when the user opts in.
