# Studio Validation Summary — Phase 04

## 1. Automated Verification (`npm test`)
- Command: `node --import tsx --test 'src/**/*.test.ts'`
- Total tests: **59 passed, 0 failed** (43 preserved Phase 01–03 tests + 16 new Phase 04 tests).
- Verified Phase 04 test cases (`src/studio/tests/studio.test.ts`):
  1. All 10 bundled offline synthetic datasets load cleanly with valid schema and `isSynthetic: true`.
  2. All 4 guided mini projects reference valid sample datasets and checkpoints.
  3. CSV parsing handles UTF-8 BOM, quoted commas, duplicate header deduplication, and missing markers.
  4. Header deduplication produces deterministic unique column names (`x`, `x_2`, `x_3`, `column_4`).
  5. JSON parsing rejects nested objects by default and flattens one level to dot-separated keys (`metrics.speed`) when opted in.
  6. Safe XLSX buffer parsing reads worksheet values with formulas disabled.
  7. CSV formula-injection neutralization prefixes `=`, `+`, `-`, `@` cells with `'`.
  8. Safe recursive-descent expression parser handles precedence, `[bracketed columns]`, division-by-zero (`null`), and rejects code injection (`process.exit(1)`, `alert("xss")`).
  9. Strict train-only pipeline fitting ensures extreme test values never pollute training scaler mean, excludes target column, and handles unseen categories with finite outputs + warnings.
  10. Data quality audit detects duplicate-target leakage.
  11. Cleaning steps (`trim-whitespace`, `remove-duplicates`) execute immutably without mutating raw rows.
  12. Stratified splits are reproducible across identical random seeds and preserve total row count.
  13. All 14 algorithms train and evaluate cleanly; the 12 inductive models predict unseen rows directly while `dbscan` and `hierarchical` honestly throw an unsupported-inference guard.
  14. Constant-target regression guards `R²` as `null` without `NaN` or `Infinity`.
  15. Bounded AutoML runs preset candidates on validation splits and selects a strong best trial (`> 0.70` accuracy on Iris).
  16. Native Model JSON export/import round-trips identical predictions and enforces explicit opt-in for KNN training rows.

## 2. Build & Type Checking
- `compile_applet` (`vite build`): **Passed** after aligning `framer-motion` to `12.43.0` to match resolved `motion-dom@12.43.0`.
- `lint_applet` (`tsc --noEmit`): **0 errors**.

## 3. Browser Audit (`playwright-cli`, Round 2)
- Emulated OS dark mode (`prefers-color-scheme: dark`): confirmed strict light theme (`rgb(249, 250, 247)`).
- Console & page errors: **`0` errors** (`errors: []`).
- Desktop navigation (`1440×900`): `8` links on `1` row (`distinctRows: 1`).
- End-to-end interactive flow verified: `/studio/datasets` -> `Student Performance` -> Stage `05 Train` -> Web Worker training -> automatic jump to Stage `06 Evaluate` (`RMSE 4.896 vs Baseline 9.000`, `MAE 4.198`, `R² 0.704`) -> `/studio/compare` AutoML (`Random Forest Regression — RMSE = 4.6381`) -> `/studio/predict` -> `/studio/what-if` -> `/studio/projects`.
- Visual & responsive fixes applied from Round 2 inspection:
  1. Centered and resized subtitles inside `StudioPipelineIllustration` SVG and reduced desktop illustration height so all 3 entry cards fit above the fold on `1440×900`.
  2. Changed `Navbar.tsx` horizontal nav breakpoint from `md:` to `lg:` to eliminate the `768×1024` header overflow flagged across all 10 routes.
  3. Synced `ModelComparePage.tsx` AutoML trial table column header to the actual run metric (`effectiveMetric` / `autoTrials[0].metricName`) instead of stale `'accuracy'` state, and capped single-bar width with `maxBarSize={72}`.
