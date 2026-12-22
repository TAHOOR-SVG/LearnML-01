# Learnbit Curriculum Audit

## Verified Counts

- **Modules**: `16` (`m01-intro-ai` through `m16-responsible`, verified via `CURRICULUM_MODULES_META`)
- **Lessons**: `136` (sum of `lessonSummaries.length` across all 16 modules)
- **Lessons with `pythonExample` blocks**: `23`

## Python Example Execution Audit (Python 3.11.2)

All 23 `pythonExample` snippets in `src/learning/curriculum/modules/*.ts` were parsed and executed against their `expectedOutput` field using Python `3.11.2`:

| Outcome | Count | Notes |
|---|---|---|
| `ast.parse` Syntax Validation | `23 / 23` PASS | `0` syntax errors |
| Standard-Library Execution vs `expectedOutput` | `13 / 13` PASS | Exact match, `0` mismatches, `0` runtime errors |
| Third-Party Library Required (`BLOCKED` in container) | `10` | `numpy` (1), `pandas` (1), `matplotlib` (1), `sklearn` (7) — syntax valid |
| Missing `expectedOutput` | `0` | All 23 blocks define expected output |

### Verified Standard-Library Snippets (`13/13 PASS`)
- `m02_python_ml.ts`: `intro-python`, `variables-types`, `lists-tuples-dicts`, `conditions-loops`, `functions`
- `m03_math_ml.ts`: `intro-gradient-descent`
- `m05_preprocessing.ts`: `encoding-categorical`
- `m06_supervised.ts`: `logistic-regression`, `knn`
- `m08_evaluation.ts`: `cross-validation`
- `m10_deep_learning.ts`: `forward-propagation`
- `m11_nlp.ts`: `bag-of-words`
- `m12_vision.ts`: `pixels-and-channels`

### Third-Party Library Snippets (`10`, Syntax Verified / Runtime BLOCKED in Container)
- `m02_python_ml.ts`: `intro-numpy` (`numpy`), `intro-pandas` (`pandas`), `intro-matplotlib` (`matplotlib`)
- `m06_supervised.ts`: `linear-regression`, `decision-trees`, `random-forest`, `svm`, `naive-bayes` (`sklearn`)
- `m07_unsupervised.ts`: `kmeans`, `pca` (`sklearn`)

## Factual Corrections Applied
- **`src/pages/AboutPage.tsx`**: Updated MovieLens description from *"collaborative filtering"* to *"content-based cosine similarity over genre vectors"* to match the actual implementation in `src/models/live.ts` (`recommend()`).
- **Formatting & Arrows (`src/learning/components/LearningBlocks.tsx`, `src/learning/services/curriculumStorage.ts`)**: Plain ASCII `->` / `<->` outside inline code spans now render cleanly as `→` / `↔`.
- **Markdown Notes Export**: Updated heading from `# LearnML Personal Study Notes` to `# Learnbit Personal Study Notes`.

## Reader Experience Verification
- Portaled `BottomSheet` (`createPortal(..., document.body)`, `z-[120]`) and `GlossaryTermPopover` (`z-[130]`) fix the fixed-overlay transform trap.
- `Outline` now exposes all 16 modules in an accordion, `Notes` provides UID-isolated persistence with debounced autosave and honest Saved/Saving/Failed status, and `Preferences` supports EN/Hinglish, text size, line spacing, Focus mode, and Reset.
