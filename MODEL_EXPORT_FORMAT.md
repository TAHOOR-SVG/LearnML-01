# Model Export Format — LearnML ML Studio

LearnML exports trained models in a strict, human-readable native JSON format (`formatVersion: 1`). It is **not** Python pickle, ONNX, or TensorFlow SavedModel.

## 1. Envelope Schema

```json
{
  "learnmlModelExport": true,
  "formatVersion": 1,
  "note": "LearnML native JSON model format (not Python pickle, ONNX, or TensorFlow).",
  "model": {
    "id": "model-...",
    "formatVersion": 1,
    "problemType": "regression",
    "algorithmId": "linear-regression",
    "algorithmLabel": "Linear Regression",
    "targetColumn": "price_lakhs",
    "hyperparameters": { "fitIntercept": true },
    "pipeline": { "...": "Frozen FittedPipeline computed on train rows only" },
    "parameters": { "weights": [...], "intercept": 0 },
    "includesTrainingRows": false,
    "evaluation": { "...": "Optional EvaluationBundle" }
  }
}
```

## 2. KNN Training-Row Opt-In
Because K-Nearest Neighbours (`knn-classifier`, `knn-regressor`) requires training vectors at inference time:
- By default, `serializeModelForExport(model, { includeTrainingRows: false })` strips `parameters.trainX` and `parameters.trainY` to avoid unexpectedly exporting training records.
- Users must explicitly opt in (`Include training rows`) when exporting a KNN model intended for re-import and prediction.
- Importing a KNN export that lacks `trainX` or `trainY` is cleanly rejected with a clear error message.

## 3. Import Validation Rules (`validateAndImportModelJson`)
- File size cap: `25 MB` string length limit.
- Verifies valid JSON object, `learnmlModelExport === true`, and `formatVersion === 1`.
- Verifies `algorithmId` belongs to the 14 registered LearnML algorithms.
- Verifies presence of `pipeline` and array `pipeline.featureNamesOut`.
- Validates that linear/ridge `weights` contain finite numeric values only (rejecting `NaN`, `Infinity`, or non-numbers).
