# LearnML — Phase 03 Report
## Interactive Algorithm Visualisation Studio & Mathematics Lab

**Status:** Complete & Verified  
**Test Suite:** 43/43 passing (`npm test`) — 28 Phase 01/02 baseline tests preserved + 15 Phase 03 numerical validation tests  
**Type Check & Build:** `tsc --noEmit` (0 errors) · `vite build` (success)  
**Browser Audit:** 22 routes checked across 8 viewports (`320×568` through `1920×1080`) under `colorScheme: 'dark'` emulation — 0 horizontal overflow issues, 0 console/page errors, strict light theme (`rgb(249, 250, 247)` / `#F9FAF7`) maintained.

---

## 1. Executive Summary

Phase 03 delivers the **Interactive Algorithm Visualisation Studio (`/visualise`)** and **15 dedicated interactive visualiser routes** inside the existing LearnML application without altering or regressing any Phase 01 experiments, trained models, or Phase 02 curriculum modules.

All studios share the unified LearnML design system (`#F9FAF7`, `#FFFFFF`, `#14213D`, `#334155`, `#52615D`, `#086B57`, `#C4EF91`), support three progressive learning modes (**Understand**, **Experiment**, **Deep Dive**), include **English / Hinglish** language switching, **Fullscreen workspace** (`Escape` to exit), **Snapshot saving & comparison**, validated **Challenges**, predict-first **What-If scenarios**, and **bidirectional curriculum bridges** (`?from=/learn/...`).

---

## 2. Delivered Studio Routes (16 Total)

| # | Route | Algorithm / Explorer | Model Classification |
|---|---|---|---|
| 0 | `/visualise` | Visualise Studio Hub (Live MSE micro-preview, filters, bookmarks) | Interactive Studio Hub |
| 1 | `/visualise/linear-regression` | Linear Regression (OLS + residual squares + MSE/R²) | Interactive Simulation |
| 2 | `/visualise/logistic-regression` | Logistic Regression (Sigmoid, BCE training, decision boundary) | Trained Browser Classifier |
| 3 | `/visualise/knn` | K-Nearest Neighbours (Euclidean/Manhattan, distance weighting, ties) | Interactive Simulation |
| 4 | `/visualise/decision-tree` | Decision Tree (Gini/Entropy splits, depth control, leaf-slot SVG) | Trained Browser Classifier |
| 5 | `/visualise/random-forest` | Random Forest (Bootstrap ensemble voting, feature bagging) | Trained Browser Classifier |
| 6 | `/visualise/k-means` | K-Means Clustering (Centroid updates, WCSS monotonicity, Elbow curve) | Interactive Simulation |
| 7 | `/visualise/svm` | Support Vector Machine (Margin, support vectors, `C` sensitivity) | Trained Browser Classifier |
| 8 | `/visualise/naive-bayes` | Naive Bayes Text Classifier (Log-space Laplace smoothing, `α=0` collapse) | Educational Numerical Example |
| 9 | `/visualise/gradient-descent` | Gradient Descent (Three.js 3D loss surface + 2D contour fallback) | Interactive Numerical Simulation |
| 10 | `/visualise/neural-network` | Neural Network Playground (Live MLP backprop, neuron inspector, XOR) | Trained Browser Classifier (Synthetic 2D) |
| 11 | `/visualise/convolution` | 2D Convolution & Pooling (Kernel stride, padding, ReLU, 2×2 MaxPool) | Interactive Simulation |
| 12 | `/visualise/pca` | PCA Dimensionality Reduction (Covariance eigendecomposition, 2D/3D variance) | Interactive Simulation |
| 13 | `/visualise/reinforcement-learning` | Q-Learning Grid Maze (BFS unreachable guard, policy arrows, rewards) | Interactive Simulation |
| 14 | `/visualise/attention` | Transformer Self-Attention (`Q·Kᵀ/√dₖ`, softmax arcs, pronoun shift) | Educational Numerical Example |
| 15 | `/visualise/mathematics` | Interactive Mathematics Lab (Stats, Bayes, Matrices, Chain Rule, Pearson r, ReLU/Softmax) | Mathematical Explorer |

---

## 3. Honesty & Transparency Boundaries

- **Trained browser solvers** (Logistic Regression, Decision Tree, Random Forest, SVM, Teaching MLP) execute genuine client-side fitting/optimisation on small educational datasets. The Teaching MLP explicitly links to the Phase 01 MNIST Digit Lab for 784-pixel handwriting inference.
- **Interactive simulations** (Linear Regression OLS, KNN, K-Means, Gradient Descent, Convolution, PCA, Q-Learning) compute deterministic step-by-step math live in TypeScript.
- **Educational numerical examples** (Transformer Attention, editable Naive Bayes corpus) illustrate core mechanics on transparent 4D token vectors / editable text documents rather than claiming to run commercial LLM weights.
- **No unrequested services** were added: no backend APIs, Firebase/CloudSQL auth, Gemini API calls, Python runtime execution, or CSV dataset upload builders.

---

## 4. Phase 01 & Phase 02 Preservation Checks

- All 28 pre-existing unit tests continue to pass untouched.
- Existing Phase 01 navigation (`/experiments`, `/playground`, `/train`, `/quiz`, `/history`, `/about`) and Phase 02 Academy routes (`/learn`, `/learn/:moduleId/:lessonId`) remain fully functional.
- `Navbar.tsx` adds **Visualise** directly after **Learn**; `MobileBottomNav.tsx` exposes **Home | Learn | Visualise | Labs | More** with **Practice Quiz & Assessment** accessible at the top of the **More** drawer.
- `LessonReaderPage.tsx` renders bidirectional **See This Algorithm in Action** cards passing URL-encoded `?from=/learn/<moduleId>/<lessonId>` and returning cleanly via the visualiser back-link.

---

## 5. Browser Verification & Iterative Fixes

- **Three.js 3D Surface (`GradientSurface3D.tsx`)**: Skipped expensive `PMREMGenerator`/`RoomEnvironment` passes on software WebGL renderers (SwiftShader) and added balanced ambient/fill studio lighting plus an immediate synchronous initial render. Verified rendered `<canvas>` (`683×360`) with zero fallback or loading stall.
- **Mobile Hub Preview (`VisualiseHubPage.tsx`)**: Added `whitespace-nowrap shrink-0` to the `MSE` readout pill so it remains single-line on `390×844` viewports.
- **Neural Network Empty Loss Box (`NeuralNetworkVisualiserPage.tsx`)**: Added an explicit empty-state prompt (`"Press Play or Step +20 to plot BCE loss"`) prior to epoch updates.
- **Decision Tree Initial View & Leaf Spacing (`DecisionTreeVisualiserPage.tsx`)**: Added optional `startAtEnd` support to `useSimulationEngine` so the complete trained tree displays immediately on open (while preserving Play/Replay growth animation), and upgraded SVG placement to leaf-ordered slot allocation so sibling depth-3 leaf nodes never overlap horizontally.

---

## 6. Known Boundaries

- Browser-side WebGL performance varies by device GPU; a 2D Contour SVG view is always available alongside the 3D Gradient Descent surface.
- Visualiser bookmarks, recently explored history, snapshots, and challenge completion flags are stored strictly in browser `localStorage` under the isolated key `learnml_visualise_v1`.
