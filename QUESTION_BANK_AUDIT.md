# Learnbit Question Bank Audit

## Scope & Security Policy

- **Source Files**: `src/server/exam/questions/partA.ts`, `src/server/exam/questions/partB.ts`, `src/server/exam/questions/partC.ts`
- **No Answer Keys Exposed**: This report documents aggregate metrics, structural validation, and verification status only. Individual answer indices, option letters, and solution keys are intentionally omitted.

## Structural Summary

| Metric | Value | Status |
|---|---|---|
| Total Formal Assessment Questions | `208` | PASS |
| Unique IDs (duplicates) | `0` duplicates | PASS |
| Option count (all 4 unique options) | `208 / 208` | PASS |
| Answer index distribution (`[0, 1, 2, 3]`) | `52 / 52 / 52 / 52` | PASS |
| Question types | `mcq: 150`, `scenario: 26`, `numerical: 22`, `predict-output: 10` | PASS |
| Difficulty spread | `Beginner: 82`, `Intermediate: 80`, `Advanced: 46` | PASS |

## Substantive Accuracy Verification

### 1. Executable Python `predict-output` Questions (`10` total)
Verified via Python `3.11.2`:
- `ast.parse` syntax validation: **10 / 10 PASS** (0 syntax errors).
- Standard-library runtime execution vs keyed answer: **5 / 5 PASS** (`FE-PY-B01`, `FE-PY-B06`, `FE-PY-B07`, `FE-PY-I03`, `FE-PY-A01`; 0 mismatches).
- Third-party library (`numpy`) execution: **2 BLOCKED** in container (`FE-PY-I01`, `FE-PY-I05`; syntax valid, `numpy` not installed in container).
- Inline NumPy array shape/sum prompts (`FE-PY-I02`, `FE-PY-I07`, `FE-PY-A03`): **3 / 3 PASS** by analytical verification (`(2, 3)`, `[5, 7, 9]`, `(32, 96)`).

### 2. Numerical & Mathematical Verification (`21` analytical checks + `3` inline NumPy checks)
All 24 checked questions matched exact mathematical derivations (`24 / 24 PASS`, `0 FAIL`), including:
- Descriptive stats & linear algebra: median, dot product, Euclidean distance, cosine similarity (identical & orthogonal), population variance.
- Calculus & probability: polynomial derivative, fair-die probability, one-step gradient descent update, Bayes' theorem rare-disease test.
- Preprocessing & evaluation: Min-Max scaling, IQR upper fence, PCA cumulative explained variance, Precision, Recall, MAE, F1 score.
- Deep learning & CNNs: ReLU neuron output, Dense(784 → 96) parameter count (`75,360`), Conv2D `valid` output spatial dimensions (`6×6` with `3×3` stride 1 → `4×4`), sigmoid at `z = 0`.

### 3. Security & Non-Leakage
- Client responses (`ClientExamQuestion` in `src/shared/certificationTypes.ts`) strip `correctOptionIndex`, `explanation`, and internal review metadata before transmission.
- Formal exam runtime prevents Ask Bitty tutoring server-side while an authenticated learner has an `in_progress` attempt.
- Per-attempt shuffling and seeding keep exam delivery non-predictable.

## Limitations & Next Steps
- Install `numpy` in a CI runner if full automated runtime execution of `FE-PY-I01` and `FE-PY-I05` is desired.
- Periodic human SME review of prose distractors (`mcq` / `scenario`) remains good practice ahead of major curriculum updates.
