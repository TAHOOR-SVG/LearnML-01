# Data Preprocessing Guide — LearnML ML Studio

## 1. Strict Train-Only Fitting (Preventing Data Leakage)
LearnML Studio separates **row-level cleaning** from **statistical fitting**:
- Row-level cleaning steps (`trim-whitespace`, `normalize-casing`, `remove-duplicates`, `drop-missing-rows`, `extract-date-parts`, `log1p-column`, safe arithmetic expressions) are immutable transforms producing `cleanedRows` without mutating raw data.
- Statistical parameters (`mean`, `median`, `mode`, `std`, `min`, `max`, `IQR`, category vocabularies, target class label mappings) are computed **exclusively from training split rows** inside `fitPipeline()`.
- Validation, test, and prediction inputs pass through `transformRow()` using the frozen `FittedPipeline`. Unseen categories produce safe finite outputs alongside explicit user warnings.
- Target columns are automatically excluded from `selectedFeatures` and `featureNamesOut`.

## 2. Supported Strategies

| Step | Options | Default |
| --- | --- | --- |
| Numeric Imputation | `median`, `mean`, `constant` | `median` |
| Categorical Imputation | `most-frequent`, `missing-category`, `constant` | `most-frequent` |
| Categorical Encoding | `one-hot`, `ordinal`, `none` | `one-hot` |
| Numeric Scaling | `standard`, `minmax`, `robust`, `none` | `standard` |
| Split Strategies | `random`, `stratified`, `chronological`, `group` | `stratified` (classification), `random` (regression/clustering) |

## 3. Safe Feature Expressions
Custom calculated columns use `compileSafeExpression(expr, allowedColumns)` (`src/studio/preprocessing/expressionParser.ts`), a recursive-descent parser that:
- Allows only numeric literals, `+`, `-`, `*`, `/`, unary `-`, parentheses, and column names present in `allowedColumns` (use `[column name]` for spaces or punctuation).
- Returns `null` safely on division by zero.
- Rejects arbitrary JavaScript syntax, function calls, property access, or unknown identifiers.
- Contains **zero** `eval()` or `new Function()` calls.

## 4. Upload & Export Safety Limits
- Maximum uploaded file size: `20 MB` (`STUDIO_LIMITS.maxFileBytes`)
- Maximum parsed rows: `50,000` (`STUDIO_LIMITS.maxRows`)
- Maximum parsed columns: `100` (`STUDIO_LIMITS.maxColumns`)
- Excel imports disable formulas, HTML, formatted text, and VBA macros (`cellFormula: false, cellHTML: false, cellText: false, bookVBA: false`).
- Exported CSVs neutralise spreadsheet formula injection by prefixing values beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`).
