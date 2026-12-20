# LearnML — Phase 03 Algorithm Validation Matrix

All 15 algorithm engines in `src/visualisation/algorithms/` are pure TypeScript modules tested under `node:test` via `npm test` (**43/43 passing**).

| Engine | Core Formula / Method | Edge-Case & Numerical Guards | Automated Test Verification |
|---|---|---|---|
| `linearRegression.ts` | Ordinary Least Squares slope `m = Cov(x,y)/Var(x)`, intercept `b = ȳ − m·x̄`, SSE, MSE, RMSE, `R²` | Guards zero X-variance (`denom === 0`) without producing `NaN`/`Infinity` | Exact line recovery + zero-variance guard |
| `logisticRegression.ts` | Stable sigmoid `σ(z)`, Binary Cross-Entropy loss, batch gradient descent | Clamps extreme logits and `ε`-clips probabilities inside `log()`; guards zero-denominator precision/recall | Extreme logits (`±100`), BCE convergence, zero-div precision |
| `knnVisualiser.ts` | Euclidean (`L2`) & Manhattan (`L1`) distances, uniform or `1/(d+ε)` weighting | Deterministic tie-breaking by distance / index; guards `d=0` | Distance metrics, weighting, tie-break determinism |
| `decisionTree.ts` | Greedy binary splits maximising Gini or Shannon Entropy information gain | Depth & min-samples-leaf termination; leaf-slot SVG placement avoids horizontal overlap | Gini/Entropy split purity and tree structure checks |
| `randomForest.ts` | Bootstrapped dataset sampling + random feature subsets + majority vote aggregation | Deterministic seeded PRNG for reproducible trees and out-of-bag estimates | Ensemble vote aggregation matches constituent trees |
| `kMeans.ts` | Lloyd's assignment & centroid recomputation, WCSS inertia, Elbow curve `k=1..6` | Handles empty clusters cleanly without crashing or producing `NaN` centroids | Monotonic WCSS decrease to convergence + Elbow curve |
| `svmVisualiser.ts` | Soft-margin hinge-loss optimisation via subgradient updates, margin `2/‖w‖`, support vector identification | Bounds parameter updates and exposes `C` regularisation sensitivity | Clean separation on separable data + `C` sensitivity |
| `naiveBayesText.ts` | Multinomial Naive Bayes in log-space with Laplace smoothing `α` | Demonstrates zero-probability collapse when `α = 0` on unseen tokens vs smoothed fallback | Log-space numerical stability + `α=0` collapse detection |
| `gradientDescent.ts` | Multi-parameter updates `θ ← θ − η·∇L` with momentum `β` on quadratic & non-convex surfaces | Divergence cutoff stops runaway trajectories safely with explicit `diverged` status | Quadratic convergence + high-LR divergence safety halt |
| `neuralNetwork.ts` | Feedforward MLP (`tanh`/`relu`/`sigmoid` hidden + sigmoid output) with analytic backpropagation & BCE loss | Seeded weight initialisation; live neuron inspection of `z` and `a(z)` | Analytic gradients match numerical finite differences; learns XOR |
| `convolution.ts` | 2D cross-correlation with configurable padding & stride, ReLU activation, 2×2 Max Pooling | Validates exact output spatial dimensions `⌊(n + 2p − k)/s⌋ + 1` | Output shapes verified across padding, stride, ReLU & pooling |
| `pca.ts` | Centred covariance matrix eigendecomposition (2D closed-form & 3D Jacobi/power iteration), explained variance ratios | Handles collinear/degenerate axes cleanly | Explained variance ratios sum to `1.0` in both 2D and 3D |
| `reinforcementLearning.ts` | Tabular Q-learning with `ε`-greedy exploration, discount `γ`, learning rate `α` | BFS reachability check detects completely walled-off goals before training | BFS unreachable guard + default maze solution convergence |
| `transformerAttention.ts` | Scaled Dot-Product Attention `softmax(Q·Kᵀ / √dₖ)·V` on editable 4D token embeddings | Log-sum-exp max-subtraction prevents `exp()` overflow | Every attention matrix row sums to `1.0`; pronoun context shift |
| `mathematicsLab.ts` | Descriptive stats, Bayes theorem, 2×2 matrix ops, chain rule derivatives, Pearson `r`, ReLU & Softmax | Zero-variance Pearson `r` guard & max-shift Softmax stability | All 6 mathematical modules validated against exact analytical outputs |

## Catalog Integrity Verification

- Test #29 asserts all **15 slugs** exist in `VISUALISER_CATALOG`, routes match `/visualise/<slug>`, and every linked `moduleId` / `lessonId` resolves cleanly inside Phase 02's curriculum dataset.
