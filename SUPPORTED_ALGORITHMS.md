# Supported Algorithms — LearnML ML Studio

All 14 algorithms are implemented directly in TypeScript (`src/studio/algorithms/mlEngine.ts`) for multi-feature tabular execution inside the browser with zero external servers or Python runtimes.

## Classification (6 Algorithms)

| ID | Name | Key Hyperparameters | Unseen Row Prediction | Local Explanation |
| --- | --- | --- | --- | --- |
| `logistic-regression` | Logistic Regression | `learningRate`, `iterations`, `l2` | Yes (binary & One-vs-Rest multiclass + softmax/sigmoid probabilities) | Log-odds linear contributions |
| `knn-classifier` | K-Nearest Neighbours | `k`, `metric` (`euclidean`/`manhattan`), `weighted` | Yes (requires stored training rows) | Nearest training neighbours |
| `decision-tree-classifier` | Decision Tree | `maxDepth`, `minSamplesLeaf`, `criterion` (`gini`/`entropy`) | Yes | Root-to-leaf decision path trace |
| `random-forest-classifier` | Random Forest | `nTrees`, `maxDepth`, `minSamplesLeaf`, `seed` | Yes | Tree vote breakdown + impurity importance |
| `naive-bayes-gaussian` | Gaussian Naive Bayes | `varSmoothing` | Yes | Per-feature log-likelihood contributions |
| `linear-svm` | Linear SVM (Hinge Loss) | `c`, `learningRate`, `iterations` | Yes (binary & OvR multiclass) | Margin linear contributions |

## Regression (5 Algorithms)

| ID | Name | Key Hyperparameters | Unseen Row Prediction | Local Explanation |
| --- | --- | --- | --- | --- |
| `linear-regression` | Linear Regression | `fitIntercept` | Yes (closed-form normal equations w/ partial pivoting) | Scaled input × weight contributions |
| `ridge-regression` | Ridge Regression | `alpha`, `fitIntercept` | Yes (intercept excluded from L2 penalty) | Scaled input × weight contributions |
| `knn-regressor` | KNN Regression | `k`, `metric`, `weighted` | Yes (requires stored training rows) | Nearest training neighbours |
| `decision-tree-regressor` | Decision Tree Regression | `maxDepth`, `minSamplesLeaf` | Yes | Root-to-leaf split path trace |
| `random-forest-regressor` | Random Forest Regression | `nTrees`, `maxDepth`, `minSamplesLeaf`, `seed` | Yes | Ensemble summary + impurity importance |

## Clustering (3 Algorithms)

| ID | Name | Key Hyperparameters | Unseen Row Prediction | Row Limit / Notes |
| --- | --- | --- | --- | --- |
| `k-means` | K-Means Clustering | `k`, `init` (`kmeans++`/`random`), `maxIterations`, `seed` | Yes (nearest centroid) | Reports inertia & bounded silhouette score |
| `dbscan` | DBSCAN Clustering | `eps`, `minPts` | **No** (throws honest guard; UI shows notice) | Identifies noise points (`cluster = -1`) |
| `hierarchical` | Hierarchical Clustering | `k` (agglomerative linkage) | **No** (throws honest guard; UI shows notice) | Bounded to `<= 250` rows |
