import type {
  VisualiserCatalogEntry,
  VisualiserCategory,
  VisualiserSlug,
} from '../types/visualiser';

export const VISUALISER_CATEGORIES: VisualiserCategory[] = [
  'Mathematics',
  'Regression',
  'Classification',
  'Clustering',
  'Dimensionality Reduction',
  'Neural Networks',
  'Computer Vision',
  'Reinforcement Learning',
  'Language Models',
];

export const VISUALISER_CATALOG: VisualiserCatalogEntry[] = [
  {
    slug: 'linear-regression',
    route: '/visualise/linear-regression',
    name: 'Linear Regression',
    titleBefore: 'Find the line that',
    titleAccent: 'fits.',
    category: 'Regression',
    difficulty: 'Beginner',
    estimatedMinutes: 8,
    oneLineExplanation:
      'Drag points, add outliers, and watch least-squares math or gradient descent minimise squared error.',
    hinglishExplanation:
      'Points drag karein, outliers add karein aur dekhein kaise best-fit line squared error ko kam karti hai.',
    objective:
      'Understand slope, intercept, residuals, squared error areas, OLS closed-form fit, and gradient descent.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'mint',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'linear-regression',
        title: 'Linear Regression',
        moduleNumber: '06',
      },
      {
        moduleId: 'm08-evaluation',
        lessonId: 'regression-metrics',
        title: 'Regression Metrics (MAE, MSE, R²)',
        moduleNumber: '08',
      },
    ],
    glossaryTermIds: ['linear-regression', 'mse', 'r-squared', 'gradient-descent'],
    challenges: [
      {
        id: 'lr-beat-error',
        title: 'Beat the Error Target',
        objective:
          'Manually adjust slope & intercept on the Study Hours dataset until MSE drops below 18.0.',
        hinglishObjective:
          'Slope aur intercept ko adjust karke Study Hours dataset par MSE ko 18.0 se neeche laayein.',
        hint: 'Watch the vertical dashed residual lines—tilt the slope until errors above and below balance cleanly.',
        successDescription: 'You balanced the residuals near the least-squares optimum!',
      },
      {
        id: 'lr-fit-with-gd',
        title: 'Converge with Gradient Descent',
        objective:
          'Run Gradient Descent training to reach R² ≥ 0.88 on the active dataset.',
        hinglishObjective:
          'Gradient Descent run karein taaki R² kam se kam 0.88 tak pahunch jaaye.',
        hint: 'Use a steady learning rate (around 0.015–0.025) and play through the steps.',
        successDescription: 'Gradient descent converged cleanly to a strong linear fit.',
      },
    ],
    deepDive: {
      formulaTitle: 'Ordinary Least Squares & Gradient',
      formulaExpression: 'ŷ = m·x + b   |   MSE = (1/n) Σ (yᵢ - ŷᵢ)²',
      variables: [
        { symbol: 'm', meaning: 'Slope (change in y per 1 unit increase in x)' },
        { symbol: 'b', meaning: 'Intercept (predicted y when x = 0)' },
        { symbol: 'yᵢ - ŷᵢ', meaning: 'Residual error for point i' },
      ],
      pseudocode: [
        '1. Compute mean(x) and mean(y)',
        '2. slope m = Σ(xᵢ - x̄)(yᵢ - ȳ) / Σ(xᵢ - x̄)²',
        '3. intercept b = ȳ - m · x̄',
        '4. Or iteratively step: m ← m - α·∂MSE/∂m, b ← b - α·∂MSE/∂b',
      ],
      pythonSnippet: `def fit_ols(xs, ys):
    mx, my = sum(xs)/len(xs), sum(ys)/len(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den = sum((x - mx) ** 2 for x in xs)
    m = num / den  # guarded if den == 0
    b = my - m * mx
    return m, b`,
      limitations: [
        'Assumes a linear relationship between X and Y; curves suffer high bias.',
        'Squaring residuals makes OLS strongly sensitive to extreme outliers.',
        'Undefined closed-form slope when all X values are identical (zero variance).',
      ],
      complexity: 'OLS: O(n) single pass · Gradient Descent: O(iterations · n)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'logistic-regression',
    route: '/visualise/logistic-regression',
    name: 'Logistic Regression',
    titleBefore: 'When does a prediction become a',
    titleAccent: 'decision?',
    category: 'Classification',
    difficulty: 'Beginner',
    estimatedMinutes: 9,
    oneLineExplanation:
      'Turn study hours into pass probabilities via the sigmoid curve and slide the decision threshold live.',
    hinglishExplanation:
      'Sigmoid curve se study hours ko pass probability mein badlein aur decision threshold move karke FP/FN dekhein.',
    objective:
      'Separate continuous probability p̂ = σ(wx + b) from hard binary threshold classification and inspect confusion matrix shifts.',
    modelTypeTag: 'Trained Browser Classifier',
    accent: 'peach',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'logistic-regression',
        title: 'Logistic Regression',
        moduleNumber: '06',
      },
      {
        moduleId: 'm08-evaluation',
        lessonId: 'confusion-matrix',
        title: 'Confusion Matrix & Precision/Recall',
        moduleNumber: '08',
      },
    ],
    glossaryTermIds: ['logistic-regression', 'sigmoid', 'precision', 'recall'],
    challenges: [
      {
        id: 'log-high-precision',
        title: 'Zero False Positives',
        objective:
          'Train the model or raise the threshold so Precision reaches 1.00 (zero false alarms) while keeping at least 4 True Positives.',
        hinglishObjective:
          'Threshold ya weights adjust karein taaki Precision 1.00 ho aur kam se kam 4 True Positives rahein.',
        hint: 'First train logistic regression with Binary Cross-Entropy, then raise threshold slightly above 0.5.',
        successDescription: 'Raising the threshold made positive predictions strict and precise!',
      },
      {
        id: 'log-catch-all-pass',
        title: 'High Recall Safety Net',
        objective:
          'Tune parameters so Recall reaches 1.00 with Accuracy ≥ 0.80.',
        hinglishObjective:
          'Recall 1.00 aur Accuracy kam se kam 0.80 achieve karein.',
        hint: 'Train for 30+ iterations and lower the classification threshold gently if a borderline pass is missed.',
        successDescription: 'You captured every actual pass while maintaining clean overall accuracy.',
      },
    ],
    deepDive: {
      formulaTitle: 'Sigmoid & Binary Cross-Entropy',
      formulaExpression: 'p̂ = 1 / (1 + e^(-(w·x + b)))   |   L = -[y·log(p̂) + (1-y)·log(1-p̂)]',
      variables: [
        { symbol: 'w, b', meaning: 'Slope weight and intercept bias inside log-odds z = wx + b' },
        { symbol: 'p̂', meaning: 'Predicted probability strictly in (0, 1)' },
        { symbol: 'τ', meaning: 'Classification threshold: predict 1 when p̂ ≥ τ' },
      ],
      pseudocode: [
        '1. Compute logit z = w · xᵢ + b',
        '2. Apply numerically stable sigmoid: p̂ = σ(z)',
        '3. Compute error (p̂ - yᵢ) and gradients ∂L/∂w, ∂L/∂b',
        '4. Update parameters and apply threshold τ for class labels',
      ],
      pythonSnippet: `import math
def sigmoid(z):
    if z >= 0:
        return 1 / (1 + math.exp(-z))
    ez = math.exp(z)
    return ez / (1 + ez)`,
      limitations: [
        'Decision boundary is strictly linear (a single cutoff point in 1D, hyperplane in nD).',
        'Unregularised weights can grow very large on perfectly separable data.',
      ],
      complexity: 'Training: O(iterations · n) · Inference: O(d)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'knn',
    route: '/visualise/knn',
    name: 'K-Nearest Neighbours',
    titleBefore: 'How nearby examples',
    titleAccent: 'vote.',
    category: 'Classification',
    difficulty: 'Beginner',
    estimatedMinutes: 8,
    oneLineExplanation:
      'Step through distance measurement, neighbour sorting, distance weighting, and side-by-side K comparison.',
    hinglishExplanation:
      'Test point ke paas waale K points ki distance measure karke unka majority vote live dekhein.',
    objective:
      'Trace KNN step-by-step from raw Euclidean/Manhattan distances to sorted neighbours, majority vote, and boundary shifts.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'blue',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'knn',
        title: 'K-Nearest Neighbours (KNN)',
        moduleNumber: '06',
      },
      {
        moduleId: 'm03-math-ml',
        lessonId: 'scalars-vectors-matrices',
        title: 'Distance Metrics & Vectors',
        moduleNumber: '03',
      },
    ],
    glossaryTermIds: ['knn', 'euclidean-distance', 'decision-boundary'],
    challenges: [
      {
        id: 'knn-flip-prediction',
        title: 'Flip the Prediction Vote',
        objective:
          'Add or move training points (without deleting all others) until the active test point flips its predicted class.',
        hinglishObjective:
          'Naye points add karke active test point ka predicted class flip karke dikhaayein.',
        hint: 'Switch to Add Red or Add Blue and place examples close to the white test ring.',
        successDescription: 'Changing local neighbourhood density directly flipped the KNN decision!',
      },
      {
        id: 'knn-compare-k',
        title: 'Spot K Sensitivity',
        objective:
          'Select the Outlier or Overlapping preset and find a test point where K=1 and K=7 disagree in Side-by-Side Comparison.',
        hinglishObjective:
          'Outlier ya Overlapping preset mein aisa point dhoondhein jahan K=1 aur K=7 alag prediction dein.',
        hint: 'Place the test ring right beside an isolated outlier point inside the opposite region.',
        successDescription: 'Small K follows noise closely while larger K smooths across neighbours.',
      },
    ],
    deepDive: {
      formulaTitle: 'Euclidean & Manhattan Distances',
      formulaExpression: 'd₂ = √((x₁-x₂)² + (y₁-y₂)²)   |   d₁ = |x₁-x₂| + |y₁-y₂|',
      variables: [
        { symbol: 'K', meaning: 'Number of closest neighbours polled for a prediction' },
        { symbol: 'wᵢ', meaning: 'Uniform (1) or Distance-Weighted (1 / (d + ε)) vote weight' },
      ],
      pseudocode: [
        '1. Measure distance from test point to every training example',
        '2. Sort training examples by ascending distance',
        '3. Select top K neighbours',
        '4. Sum votes (uniform or 1/d) and return majority class',
      ],
      pythonSnippet: `def knn_predict(train, q, k=3):
    ranked = sorted(train, key=lambda p: ((p.x-q.x)**2 + (p.y-q.y)**2)**0.5)
    votes = {"red": 0, "blue": 0}
    for p in ranked[:k]:
        votes[p.label] += 1
    return "Red" if votes["red"] >= votes["blue"] else "Blue"`,
      limitations: [
        'Slow prediction O(n·d) on huge datasets because every query scans training points.',
        'Very sensitive to unscaled features (large ranges dominate distances).',
      ],
      complexity: 'Training: O(1) lazy · Inference: O(n · d + n log n)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'decision-tree',
    route: '/visualise/decision-tree',
    name: 'Decision Tree',
    titleBefore: 'How does a machine ask',
    titleAccent: 'questions?',
    category: 'Classification',
    difficulty: 'Beginner',
    estimatedMinutes: 10,
    oneLineExplanation:
      'Inspect Gini impurity and Entropy splits, trace sample inputs down branches, and compare shallow vs deep trees.',
    hinglishExplanation:
      'Gini impurity aur Entropy se machine kaise best yes/no question chunti hai, path trace karke samjhein.',
    objective:
      'Understand recursive purity splitting, Gini vs Entropy calculations, decision paths, and depth-driven overfitting.',
    modelTypeTag: 'Trained Browser Classifier',
    accent: 'mint',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'decision-trees',
        title: 'Decision Trees',
        moduleNumber: '06',
      },
      {
        moduleId: 'm08-evaluation',
        lessonId: 'overfitting-underfitting',
        title: 'Overfitting vs Underfitting',
        moduleNumber: '08',
      },
    ],
    glossaryTermIds: ['decision-tree', 'gini-impurity', 'overfitting'],
    challenges: [
      {
        id: 'dt-shallow-fit',
        title: 'Shallow Accurate Tree',
        objective:
          'Train a tree with Max Depth = 2 that achieves at least 85% training accuracy on the Fruit or Cricket dataset.',
        hinglishObjective:
          'Sirf Max Depth = 2 rakh kar kam se kam 85% accuracy haasil karein.',
        hint: 'Clear datasets have 1–2 dominant features that separate classes in just two splits.',
        successDescription: 'Shallow trees capture clean rules without memorising tiny noise pockets.',
      },
      {
        id: 'dt-impurity-zero',
        title: 'Reach Pure Leaves',
        objective:
          'Increase Max Depth until all leaves reach 0.00 impurity or 100% accuracy on the active table.',
        hinglishObjective:
          'Depth badha kar 100% training accuracy tak tree train karein, aur dekhein overfitting risk.',
        hint: 'Compare depth 2 vs depth 5 on the Overfitting Comparison panel below.',
        successDescription: 'Pure training leaves look 100% accurate—yet overly specific rules can overfit new data.',
      },
    ],
    deepDive: {
      formulaTitle: 'Gini Impurity & Shannon Entropy',
      formulaExpression: 'Gini = 1 - Σ pᵢ²   |   Entropy = -Σ pᵢ log₂(pᵢ)',
      variables: [
        { symbol: 'pᵢ', meaning: 'Fraction of samples belonging to class i at a node' },
        { symbol: 'Gain', meaning: 'Parent impurity minus weighted average child impurity' },
      ],
      pseudocode: [
        '1. If pure or depth == max_depth or samples < min_leaf: return majority Leaf',
        '2. Evaluate every candidate split rule across features',
        '3. Pick split maximising Impurity Reduction (Information Gain)',
        '4. Recurse left (rule true) and right (rule false)',
      ],
      pythonSnippet: `def gini(counts):
    total = sum(counts)
    return 1.0 - sum((c / total) ** 2 for c in counts) if total else 0.0`,
      limitations: [
        'Greedy top-down splits may miss globally optimal combinations.',
        'Unpruned deep trees easily memorise noise (high variance / overfitting).',
      ],
      complexity: 'Training: O(m · n log n) · Inference: O(depth)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'random-forest',
    route: '/visualise/random-forest',
    name: 'Random Forest',
    titleBefore: 'What happens when many trees',
    titleAccent: 'vote?',
    category: 'Classification',
    difficulty: 'Intermediate',
    estimatedMinutes: 10,
    oneLineExplanation:
      'Build bootstrapped trees with random feature subsets, inspect each tree, and watch majority voting stabilise decisions.',
    hinglishExplanation:
      'Har tree bootstrap data aur random features se seekhta hai—sabka majority vote final prediction banata hai.',
    objective:
      'Observe bootstrap sampling (bagging), random feature subsets, individual tree paths, and ensemble vote aggregation.',
    modelTypeTag: 'Trained Browser Classifier',
    accent: 'mint',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'random-forest',
        title: 'Random Forests',
        moduleNumber: '06',
      },
      {
        moduleId: 'm09-advanced-ml',
        lessonId: 'bagging',
        title: 'Bagging & Variance Reduction',
        moduleNumber: '09',
      },
    ],
    glossaryTermIds: ['random-forest', 'bagging', 'ensemble-learning'],
    challenges: [
      {
        id: 'rf-unanimous-or-majority',
        title: 'Stabilise with 9 Trees',
        objective:
          'Train a forest of at least 9 trees and achieve ≥ 85% accuracy across all examples.',
        hinglishObjective:
          'Kam se kam 9 trees train karke ≥ 85% accuracy haasil karein.',
        hint: 'Increase Tree Count to 9–11 and keep Depth at 3 so trees stay diverse yet expressive.',
        successDescription: 'Pooling diverse trees smooths individual noisy splits into a stable boundary.',
      },
      {
        id: 'rf-beat-single-tree',
        title: 'Inspect Vote Consensus',
        objective:
          'Test the active query sample across all trees and observe a split vote (at least 1 tree disagreeing with the majority).',
        hinglishObjective:
          'Aisa query sample test karein jahan kam se kam 1 tree majority se alag vote de.',
        hint: 'Adjust feature sliders near the boundary between classes and run the Forest Vote playback.',
        successDescription: 'Vote fractions reveal borderline uncertainty—though vote share is not a calibrated probability!',
      },
    ],
    deepDive: {
      formulaTitle: 'Bagging & Random Subspace Majority Vote',
      formulaExpression: 'ŷ = argmax_c Σ_{t=1..T} 𝟙(h_t(x) = c)',
      variables: [
        { symbol: 'T', meaning: 'Number of independently trained decision trees' },
        { symbol: 'h_t(x)', meaning: 'Class prediction from tree t built on bootstrap sample B_t' },
      ],
      pseudocode: [
        '1. For t = 1..T: draw bootstrap sample B_t of size n with replacement',
        '2. Train tree t considering only m random features at each node split',
        '3. Route query x through all T trees simultaneously',
        '4. Aggregate discrete tree votes and report majority class',
      ],
      pythonSnippet: `from collections import Counter
def forest_predict(trees, x):
    votes = [tree_predict(t, x) for t in trees]
    return Counter(votes).most_common(1)[0][0]`,
      limitations: [
        'Less directly interpretable than inspecting a single small decision tree.',
        'Raw vote fraction (e.g. 7/9) reflects tree agreement, not calibrated probability.',
      ],
      complexity: 'Training: O(T · m · n log n) · Inference: O(T · depth)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'k-means',
    route: '/visualise/k-means',
    name: 'K-Means Clustering',
    titleBefore: 'Discover hidden',
    titleAccent: 'groups.',
    category: 'Clustering',
    difficulty: 'Beginner',
    estimatedMinutes: 9,
    oneLineExplanation:
      'Watch centroids assign points, slide with trails to cluster means, and compare Random vs K-Means++ starts.',
    hinglishExplanation:
      'Bina labels ke centroids kaise points ke beech chal kar natural groups dhoondhte hain, live dekhein.',
    objective:
      'Step through K-Means assignment & mean updates, inspect WCSS elbow plots, and test initialisation & non-spherical limits.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'lavender',
    relatedLessons: [
      {
        moduleId: 'm07-unsupervised',
        lessonId: 'kmeans',
        title: 'K-Means Clustering',
        moduleNumber: '07',
      },
      {
        moduleId: 'm07-unsupervised',
        lessonId: 'clustering',
        title: 'Clustering Intuition',
        moduleNumber: '07',
      },
    ],
    glossaryTermIds: ['kmeans', 'unsupervised-learning', 'centroid'],
    challenges: [
      {
        id: 'km-three-clusters',
        title: 'Converge 3 Clean Clusters',
        objective:
          'Set K = 3 on the 3-Blobs dataset using K-Means++ and step to convergence.',
        hinglishObjective:
          '3-Blobs dataset par K = 3 aur K-Means++ ke saath convergence tak step karein.',
        hint: 'K-Means++ spreads initial centres far apart so all 3 blobs are captured cleanly.',
        successDescription: 'K-Means++ placed each centroid cleanly inside a distinct cluster!',
      },
      {
        id: 'km-elbow-spot',
        title: 'Spot the Elbow at K = 3',
        objective:
          'Compute the Elbow Curve across K = 1..6 and verify why inertia flattens sharply after K = 3.',
        hinglishObjective:
          'Elbow Curve run karke dekhein ki K = 3 ke baad WCSS reduction kyun slow ho jaati hai.',
        hint: 'Click Run Elbow Check in the right rail and compare K=2 -> K=3 vs K=3 -> K=4.',
        successDescription: 'Once true groups are separated, extra centroids only split dense blobs marginally.',
      },
    ],
    deepDive: {
      formulaTitle: 'Within-Cluster Sum of Squares (WCSS)',
      formulaExpression: 'J = Σ_{k=1..K} Σ_{xᵢ ∈ C_k} ||xᵢ - μ_k||²',
      variables: [
        { symbol: 'μ_k', meaning: 'Mean coordinate vector (centroid) of cluster C_k' },
        { symbol: 'J', meaning: 'Total squared distance from every point to its assigned centroid' },
      ],
      pseudocode: [
        '1. Initialise K centroids (Random or K-Means++ D²-weighted sampling)',
        '2. Assign each point xᵢ to nearest centroid argmin_k ||xᵢ - μ_k||²',
        '3. Recompute each centroid μ_k as mean of assigned points',
        '4. Repeat until assignments stop changing or max iterations reached',
      ],
      pythonSnippet: `for _ in range(max_iters):
    clusters = assign_nearest(points, centroids)
    next_c = [mean_point(pts) if pts else old for pts, old in zip(clusters, centroids)]
    if converged(centroids, next_c): break
    centroids = next_c`,
      limitations: [
        'Struggles with rings, crescent moons, or clusters of wildly different sizes.',
        'Random initialisation can trap K-Means in suboptimal local minima.',
      ],
      complexity: 'O(iterations · K · n · d)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'svm',
    route: '/visualise/svm',
    name: 'Support Vector Machine',
    titleBefore: 'Find the widest separating',
    titleAccent: 'margin.',
    category: 'Classification',
    difficulty: 'Intermediate',
    estimatedMinutes: 10,
    oneLineExplanation:
      'Optimise a genuine soft-margin linear SVM, highlight support vectors, and inspect how C balances margin vs errors.',
    hinglishExplanation:
      'Asli soft-margin SVM solver chalakar support vectors aur C parameter ka margin trade-off dekhein.',
    objective:
      'Understand margin width 2/||w||, exact support vectors yᵢ(w·xᵢ + b) ≤ 1, hinge-loss violations, and regularisation C.',
    modelTypeTag: 'Trained Soft-Margin Solver',
    accent: 'peach',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'svm',
        title: 'Support Vector Machines (SVM)',
        moduleNumber: '06',
      },
      {
        moduleId: 'm09-advanced-ml',
        lessonId: 'regularisation',
        title: 'Regularisation Intuition',
        moduleNumber: '09',
      },
    ],
    glossaryTermIds: ['svm', 'margin', 'hyperplane'],
    challenges: [
      {
        id: 'svm-widen-margin',
        title: 'Widen the Street',
        objective:
          'On the Overlapping or Outlier preset, lower C (≤ 0.5) so the margin widens above 1.2 units while keeping ≥ 85% accuracy.',
        hinglishObjective:
          'Outlier/Overlap data par C ko kam (≤ 0.5) karke margin chauda karein aur ≥ 85% accuracy rakhein.',
        hint: 'Smaller C tolerates occasional slack violations in exchange for a safer, wider margin.',
        successDescription: 'Soft regularisation prioritised a wider street instead of contorting for one noisy point.',
      },
      {
        id: 'svm-strict-c',
        title: 'Tighten Boundary with High C',
        objective:
          'Set C ≥ 5.0 and inspect how the solver shrinks margin violations near the boundary.',
        hinglishObjective:
          'C ≥ 5.0 set karke dekhein kaise SVM boundary ke paas ke points par strict penalty lagata hai.',
        hint: 'Move C high in Experiment mode and watch support vectors and margin lines re-optimise.',
        successDescription: 'High C penalises margin violations heavily, narrowing the street.',
      },
    ],
    deepDive: {
      formulaTitle: 'Soft-Margin Primal Hinge Objective',
      formulaExpression: 'min_{w,b}  ½||w||² + C · Σ max(0, 1 - yᵢ(w·xᵢ + b))',
      variables: [
        { symbol: 'w, b', meaning: 'Normal vector and bias defining hyperplane w·x + b = 0' },
        { symbol: '2 / ||w||', meaning: 'Geometric distance between +1 and -1 margin hyperplanes' },
        { symbol: 'C', meaning: 'Penalty weight on slack / margin violations' },
      ],
      pseudocode: [
        '1. Initialise weights w, bias b = 0',
        '2. For each step with decaying learning rate η:',
        '3. If yᵢ(w·xᵢ + b) < 1: update with both ½||w||² pull and C·yᵢ·xᵢ violation push',
        '4. Mark examples with yᵢ(w·xᵢ + b) ≤ 1 + ε as Support Vectors / violations',
      ],
      pythonSnippet: `# Primal subgradient update per example (y in {-1, +1})
margin = y * (dot(w, x) + b)
w = [wj - lr * wj for wj in w]  # L2 margin maximiser
if margin < 1:
    w = [wj + lr * C * y * xj for wj, xj in zip(w, x)]
    b += lr * C * y`,
      limitations: [
        'A linear SVM cannot separate concentric rings or XOR without a kernel feature map.',
        'Sensitive to feature scaling because ||w|| directly measures Euclidean distance.',
      ],
      complexity: 'Primal Subgradient: O(iterations · n · d)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'naive-bayes',
    route: '/visualise/naive-bayes',
    name: 'Naive Bayes Text Classifier',
    titleBefore: 'How do words influence a',
    titleAccent: 'prediction?',
    category: 'Language Models',
    difficulty: 'Beginner',
    estimatedMinutes: 8,
    oneLineExplanation:
      'Edit training messages, tune Laplace smoothing α, and trace log-probabilities from tokens to spam classification.',
    hinglishExplanation:
      'Training messages edit karein, Laplace smoothing badlein aur dekhein har word spam score ko kaise push karta hai.',
    objective:
      'Trace tokenisation, Laplace smoothing, log priors, log conditional word probabilities, and word-level evidence bars.',
    modelTypeTag: 'Educational Numerical Example',
    accent: 'peach',
    relatedLessons: [
      {
        moduleId: 'm06-supervised',
        lessonId: 'naive-bayes',
        title: 'Naive Bayes',
        moduleNumber: '06',
      },
      {
        moduleId: 'm11-nlp',
        lessonId: 'text-classification',
        title: 'Text Classification',
        moduleNumber: '11',
      },
    ],
    glossaryTermIds: ['naive-bayes', 'tokenisation', 'tf-idf'],
    challenges: [
      {
        id: 'nb-zero-prob-trap',
        title: 'Cure Unseen-Word Collapse',
        objective:
          'Test a sentence containing an unseen word with α = 0 vs α = 1.0 and see how Laplace smoothing prevents zero probability.',
        hinglishObjective:
          'Ek naya word type karke α = 0 aur α = 1.0 ke farq se zero-probability collapse ko samjhein.',
        hint: 'Type a new word not in the vocabulary table while α = 0, then raise α to 1.0.',
        successDescription: 'Laplace smoothing guarantees unseen words never wipe out entire class probabilities!',
      },
      {
        id: 'nb-flip-message',
        title: 'Shift Word Evidence',
        objective:
          'Edit or add a message in the training corpus to change how an ambiguous test message gets classified.',
        hinglishObjective:
          'Training corpus mein ek message add ya edit karke test message ka prediction flip karein.',
        hint: 'Add a word from your test message to several Ham or Spam examples and watch its log-odds reverse.',
        successDescription: 'Conditional word probabilities update immediately from your training corpus!',
      },
    ],
    deepDive: {
      formulaTitle: 'Log-Space Multinomial Naive Bayes',
      formulaExpression: 'log P(c|d) ∝ log P(c) + Σ log((count(w,c) + α) / (N_c + α|V|))',
      variables: [
        { symbol: 'α', meaning: 'Laplace smoothing pseudocount preventing log(0) on unseen tokens' },
        { symbol: '|V|', meaning: 'Total unique words across the training corpus vocabulary' },
      ],
      pseudocode: [
        '1. Tokenise every document and count word occurrences per class',
        '2. Compute class priors P(Spam), P(Ham)',
        '3. Compute smoothed likelihoods P(w | c) in log-space',
        '4. Sum log P(c) + Σ log P(w|c) and normalise via softmax',
      ],
      pythonSnippet: `import math
log_p = math.log(class_prior)
for word in tokens:
    count = word_counts[cls].get(word, 0)
    log_p += math.log((count + alpha) / (total_words[cls] + alpha * vocab_size))`,
      limitations: [
        'Assumes words appear conditionally independent given class ("naive" assumption).',
        'This editable mini-corpus teaches mechanics; real UCI spam weights live in the Spam Lab.',
      ],
      complexity: 'Training: O(total tokens) · Inference: O(tokens in query)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'gradient-descent',
    route: '/visualise/gradient-descent',
    name: 'Gradient Descent',
    titleBefore: 'Watch a model',
    titleAccent: 'learn.',
    category: 'Mathematics',
    difficulty: 'Intermediate',
    estimatedMinutes: 11,
    oneLineExplanation:
      'Explore a 3D Three.js loss surface & 2D contours—tune learning rate, momentum, and witness oscillation or divergence.',
    hinglishExplanation:
      '3D loss valley mein dekhein learning rate aur momentum optimization point ko minimum tak kaise le jaate hain.',
    objective:
      'Visualise multi-parameter gradient steps on convex and non-convex surfaces with live gradient vector arithmetic and divergence guards.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'mint',
    relatedLessons: [
      {
        moduleId: 'm03-math-ml',
        lessonId: 'intro-gradient-descent',
        title: 'Gradient Descent Intuition',
        moduleNumber: '03',
      },
      {
        moduleId: 'm10-deep-learning',
        lessonId: 'backpropagation',
        title: 'Backpropagation Intuition',
        moduleNumber: '10',
      },
    ],
    glossaryTermIds: ['gradient-descent', 'learning-rate', 'loss-function'],
    challenges: [
      {
        id: 'gd-smooth-converge',
        title: 'Reach Low Loss Smoothly',
        objective:
          'Starting from (-2.2, 1.8) on the Quadratic Bowl, converge to Loss < 0.05 without diverging.',
        hinglishObjective:
          'Quadratic Bowl par (-2.2, 1.8) se shuru karke bina diverge hue Loss < 0.05 tak pahunchein.',
        hint: 'Try learning rate around 0.15–0.25 with gentle momentum (0.2–0.5).',
        successDescription: 'Steps shrank cleanly as gradients flattened near the valley floor!',
      },
      {
        id: 'gd-compare-lr',
        title: 'Compare Calm vs Too-Large LR',
        objective:
          'Run Side-by-Side Comparison showing one stable LR (converges) against an oversized LR (oscillates or diverges).',
        hinglishObjective:
          'Comparison mode mein ek calm LR aur ek bahut bada LR chalakar oscillation ya divergence dekhein.',
        hint: 'Set Learning Rate > 0.65 on the Quadratic Bowl against 0.15 to trigger instability.',
        successDescription: 'Oversized steps overshoot the minimum and climb up the opposite wall.',
      },
    ],
    deepDive: {
      formulaTitle: 'Gradient Descent with Momentum',
      formulaExpression: 'v_{t+1} = β·v_t - η·∇L(θ_t)   |   θ_{t+1} = θ_t + v_{t+1}',
      variables: [
        { symbol: 'η', meaning: 'Learning rate controlling step scale opposite the gradient' },
        { symbol: '∇L(θ)', meaning: 'Vector of partial derivatives [∂L/∂θ₁, ∂L/∂θ₂]' },
        { symbol: 'β', meaning: 'Momentum decay smoothing zig-zag oscillations' },
      ],
      pseudocode: [
        '1. Evaluate loss L(θ) and gradient ∇L(θ) at current coordinates',
        '2. Update velocity v = β·v - η·∇L(θ)',
        '3. Step parameters θ_next = θ + v',
        '4. Stop cleanly if ||∇L|| < ε (converged) or |L| > 1e6 (diverged)',
      ],
      pythonSnippet: `def gd_step(x, y, vx, vy, lr=0.15, beta=0.4):
    gx, gy = grad_loss(x, y)
    vx = beta * vx - lr * gx
    vy = beta * vy - lr * gy
    return x + vx, y + vy, vx, vy`,
      limitations: [
        'Non-convex landscapes can trap gradient descent in local minima or flat saddle points.',
        'Steps stop immediately upon detecting non-finite or diverging magnitudes.',
      ],
      complexity: 'O(iterations · cost of gradient evaluation)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'neural-network',
    route: '/visualise/neural-network',
    name: 'Neural Network Playground',
    titleBefore: 'See inside a neural',
    titleAccent: 'network.',
    category: 'Neural Networks',
    difficulty: 'Intermediate',
    estimatedMinutes: 12,
    oneLineExplanation:
      'Build 1–3 hidden layers, pick ReLU/Sigmoid/Tanh, click any neuron to inspect math, and train XOR live.',
    hinglishExplanation:
      'Hidden layers aur ReLU/Tanh chunein, kisi bhi neuron par click karke weighted sum dekhein aur XOR train karein.',
    objective:
      'Trace real forward pass sums, activation outputs, backpropagation training loss, and non-linear decision boundaries.',
    modelTypeTag: 'Trained Browser Classifier',
    accent: 'lavender',
    relatedLessons: [
      {
        moduleId: 'm10-deep-learning',
        lessonId: 'intro-neural-networks',
        title: 'Introduction to Neural Networks',
        moduleNumber: '10',
      },
      {
        moduleId: 'm10-deep-learning',
        lessonId: 'activation-functions',
        title: 'Activation Functions',
        moduleNumber: '10',
      },
    ],
    glossaryTermIds: ['neural-network', 'backpropagation', 'activation-function'],
    challenges: [
      {
        id: 'nn-solve-xor',
        title: 'Crack the XOR Problem',
        objective:
          'Configure at least 1 hidden layer (≥ 3 neurons, non-linear activation) and train until XOR accuracy reaches 100% (4/4) or loss < 0.15.',
        hinglishObjective:
          'Hidden layer ke saath XOR dataset ko train karke loss < 0.15 aur 100% accuracy tak le jaayein.',
        hint: 'Use 1–2 hidden layers of 4 neurons with Tanh or ReLU and learning rate ~0.25.',
        successDescription: 'Non-linear hidden neurons bent space so XOR became cleanly separable!',
      },
      {
        id: 'nn-inspect-neuron',
        title: 'Trace a Neuron Calculation',
        objective:
          'Click any hidden or output neuron in the network graph to inspect its live Weighted Sum z and Activation a(z) for a sample input.',
        hinglishObjective:
          'Graph mein kisi bhi hidden ya output neuron ko click karke uska z aur activation dekhein.',
        hint: 'Tap any circle inside the layer diagram while inspecting an example.',
        successDescription: 'Deep learning reduces to stacked linear dot products followed by simple non-linear curves.',
      },
    ],
    deepDive: {
      formulaTitle: 'Forward Layer & Backprop Chain Rule',
      formulaExpression: 'z^(l) = W^(l)·a^(l-1) + b^(l)   |   a^(l) = φ(z^(l))',
      variables: [
        { symbol: 'W^(l)', meaning: 'Weight matrix connecting layer l-1 to layer l' },
        { symbol: 'φ', meaning: 'Element-wise non-linear activation (ReLU, Sigmoid, or Tanh)' },
      ],
      pseudocode: [
        '1. Forward: store pre-activations z and activations a across all layers',
        '2. Compute Binary Cross-Entropy loss at output probability p̂',
        '3. Backward: propagate δ^(l) via ∂L/∂z^(l) = (W^(l+1)ᵀ δ^(l+1)) ⊙ φ′(z^(l))',
        '4. Update weights W ← W - η·∇W and biases b ← b - η·∇b',
      ],
      pythonSnippet: `for layer in reversed(layers):
    dz = d_loss * act_deriv(layer.z)
    dw = outer(layer.prev_a, dz)
    layer.w -= lr * dw`,
      limitations: [
        'Teaching MLP is bounded to small synthetic 2D benchmarks (unlike the pretrained 784-input MNIST Digit Lab).',
        'Sensitive to poor initial seeds or overly large learning rates.',
      ],
      complexity: 'O(epochs · n · Σ(dim_l · dim_{l+1}))',
    },
    hasPlaybackEngine: false,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'convolution',
    route: '/visualise/convolution',
    name: 'CNN & Image Filters',
    titleBefore: 'How does a computer see an',
    titleAccent: 'image?',
    category: 'Computer Vision',
    difficulty: 'Intermediate',
    estimatedMinutes: 9,
    oneLineExplanation:
      'Slide a 3×3 filter across image pixels, watch dot-product math cell by cell, test ReLU/Pooling, or upload locally.',
    hinglishExplanation:
      '3×3 filter ko pixels par slide karke exact multiply-add math, ReLU aur Max Pooling live dekhein.',
    objective:
      'Connect grayscale matrices, editable 3×3 convolution kernels, stride/padding, ReLU activation, and 2×2 pooling.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'mint',
    relatedLessons: [
      {
        moduleId: 'm12-vision',
        lessonId: 'filters-edge-detection',
        title: 'Filters and Edge Detection',
        moduleNumber: '12',
      },
      {
        moduleId: 'm12-vision',
        lessonId: 'cnn-vision',
        title: 'Convolutional Neural Networks',
        moduleNumber: '12',
      },
    ],
    glossaryTermIds: ['cnn', 'kernel', 'pooling'],
    challenges: [
      {
        id: 'cnn-vertical-edges',
        title: 'Detect Sharp Vertical Edges',
        objective:
          'Apply a Vertical Edge or Sobel X filter on the Digit / Vertical Bar sample and step through at least 5 convolution windows.',
        hinglishObjective:
          'Vertical Edge ya Sobel X filter chunein aur kam se kam 5 convolution steps play/step karein.',
        hint: 'Notice how flat uniform regions sum to 0 while dark-to-bright transitions produce high positive/negative peaks.',
        successDescription: 'Hand-crafted edge filters respond strongly wherever pixel brightness jumps!',
      },
      {
        id: 'cnn-relu-pool',
        title: 'Apply ReLU + Max Pooling',
        objective:
          'Enable ReLU and Max Pooling together on an edge feature map and inspect how dimensions shrink while keeping strongest responses.',
        hinglishObjective:
          'ReLU aur Max Pooling dono enable karke dekhein output map kaise compact aur non-negative hota hai.',
        hint: 'Toggle ReLU on and select Max Pooling in the right controls panel.',
        successDescription: 'ReLU clears negative edge polarity and pooling preserves dominant local features.',
      },
    ],
    deepDive: {
      formulaTitle: '2D Discrete Convolution & Output Size',
      formulaExpression: 'Out[r,c] = Σᵢ Σⱼ Img[r·s + i, c·s + j] · K[i,j]',
      variables: [
        { symbol: 'K', meaning: '3×3 filter kernel (manually chosen here, learned automatically in trained CNNs)' },
        { symbol: 's', meaning: 'Stride step size between adjacent windows' },
        { symbol: 'O', meaning: 'Output width = ⌊(W + 2P - 3)/s⌋ + 1' },
      ],
      pseudocode: [
        '1. Optionally zero-pad input matrix by P pixels on every border',
        '2. Slide 3×3 window at stride s across rows and columns',
        '3. Sum 9 elementwise multiplications into each output pixel',
        '4. Optionally clip negatives (ReLU) and downsample 2×2 blocks (Pooling)',
      ],
      pythonSnippet: `val = sum(
    padded[r * stride + kr][c * stride + kc] * kernel[kr][kc]
    for kr in range(3) for kc in range(3)
)`,
      limitations: [
        'Demonstrates manually designed filters—production CNNs learn thousands of kernels via backpropagation.',
        'Local uploaded images are downscaled cleanly to 20×20 grayscale in-browser.',
      ],
      complexity: 'O(OutRows · OutCols · K²)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: false,
  },
  {
    slug: 'pca',
    route: '/visualise/pca',
    name: 'Principal Component Analysis',
    titleBefore: 'Keep the important',
    titleAccent: 'information.',
    category: 'Dimensionality Reduction',
    difficulty: 'Intermediate',
    estimatedMinutes: 10,
    oneLineExplanation:
      'Centre & standardise data, compute true covariance eigenvectors, rotate a test axis, and measure reconstruction loss.',
    hinglishExplanation:
      'Data centre karein, covariance matrix ke principal axes dekhein aur apna khud ka axis ghuma kar variance compare karein.',
    objective:
      'Demystify PCA via mean-centering, covariance eigendecomposition, variance explained %, and 2D->1D / 3D->2D projections.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'blue',
    relatedLessons: [
      {
        moduleId: 'm07-unsupervised',
        lessonId: 'dimensionality-reduction',
        title: 'Dimensionality Reduction',
        moduleNumber: '07',
      },
      {
        moduleId: 'm07-unsupervised',
        lessonId: 'pca',
        title: 'PCA Intuition',
        moduleNumber: '07',
      },
    ],
    glossaryTermIds: ['pca', 'dimensionality-reduction', 'covariance'],
    challenges: [
      {
        id: 'pca-match-pc1',
        title: 'Beat Your Own Projection',
        objective:
          'Rotate the manual projection axis until its captured variance comes within 2% of the calculated PC1 variance.',
        hinglishObjective:
          'Manual projection axis ko ghuma kar PC1 ki captured variance ke 2% ke andar laayein.',
        hint: 'Align the orange dashed manual line right along the green PC1 eigenvector arrow.',
        successDescription: 'No other line captures more variance than PC1—that is why eigenvectors are optimal!',
      },
      {
        id: 'pca-scale-effect',
        title: 'Spot Scaling Sensitivity',
        objective:
          'Switch to the Different-Scales dataset and toggle Standardisation ON vs OFF to see PC1 orientation shift.',
        hinglishObjective:
          'Different-Scales dataset par Standardisation ON/OFF karke dekhein PC1 direction kaise badalti hai.',
        hint: 'Without z-score scaling, whichever axis has larger raw numbers dominates variance.',
        successDescription: 'Always inspect feature scales before trusting PCA directions!',
      },
    ],
    deepDive: {
      formulaTitle: 'Covariance Eigendecomposition',
      formulaExpression: 'Σ = (1/n) X_cᵀ X_c   |   Σ v_k = λ_k v_k',
      variables: [
        { symbol: 'X_c', meaning: 'Mean-centred (and optionally standardised) feature matrix' },
        { symbol: 'v_k', meaning: 'k-th orthogonal Principal Component unit eigenvector' },
        { symbol: 'λ_k / Σλ', meaning: 'Fraction of total variance preserved by component k' },
      ],
      pseudocode: [
        '1. Subtract feature mean from every column (and divide by std if enabled)',
        '2. Compute symmetric d×d covariance matrix C = (1/n) XᵀX',
        '3. Solve symmetric Jacobi eigenvalues λ₁ ≥ λ₂ ≥ ... and eigenvectors',
        '4. Project Z = X · V_k and reconstruct X̂ = Z · V_kᵀ to measure error',
      ],
      pythonSnippet: `xc = x - x.mean(axis=0)
cov = (xc.T @ xc) / len(xc)
eigvals, eigvecs = np.linalg.eigh(cov)`,
      limitations: [
        'PCA preserves maximum global variance, not necessarily class-separating directions.',
        'Linear projections miss curved manifolds like spirals or concentric circles.',
      ],
      complexity: 'Covariance + Jacobi: O(n · d² + d³)',
    },
    hasPlaybackEngine: true,
    hasWhatIf: true,
    hasComparison: true,
  },
  {
    slug: 'reinforcement-learning',
    route: '/visualise/reinforcement-learning',
    name: 'Reinforcement Learning Maze',
    titleBefore: 'Can a machine learn from',
    titleAccent: 'mistakes?',
    category: 'Reinforcement Learning',
    difficulty: 'Intermediate',
    estimatedMinutes: 11,
    oneLineExplanation:
      'Play manually or run genuine tabular Q-Learning in an editable grid maze with Q-tables, policies, and reward curves.',
    hinglishExplanation:
      'Khud khelein ya asli Q-Learning chalakar dekhein agent rewards aur penalties se maze solve karna kaise seekhta hai.',
    objective:
      'Contrast manual trial-and-error against Bellman Q-updates, epsilon-greedy exploration, and unreachable goal detection.',
    modelTypeTag: 'Interactive Numerical Simulation',
    accent: 'yellow',
    relatedLessons: [
      {
        moduleId: 'm14-rl',
        lessonId: 'q-learning',
        title: 'Q-Learning Intuition',
        moduleNumber: '14',
      },
      {
        moduleId: 'm14-rl',
        lessonId: 'exploration-exploitation',
        title: 'Exploration vs Exploitation',
        moduleNumber: '14',
      },
    ],
    glossaryTermIds: ['reinforcement-learning', 'q-learning', 'reward'],
    challenges: [
      {
        id: 'rl-solve-maze',
        title: 'Train an Agent to Reach Goal',
        objective:
          'Train Q-Learning for at least 30 episodes so the greedy learned policy reaches the Goal tile cleanly.',
        hinglishObjective:
          'Kam se kam 30 episodes Q-Learning train karein taaki learned policy Goal tak pahunch jaaye.',
        hint: 'Ensure Goal is reachable (green BFS check), then run 40–60 episodes with α=0.3, γ=0.9.',
        successDescription: 'Bellman backups propagated goal value backward across safe tiles!',
      },
      {
        id: 'rl-block-detour',
        title: 'Adapt to a New Wall',
        objective:
          'Place a wall obstacle on the agent’s original path and retrain so the policy routes around the detour.',
        hinglishObjective:
          'Purane raaste par ek wall laga kar dubara train karein taaki agent naya safe raasta seekhe.',
        hint: 'Click a white tile on the grid to convert it to a wall, reset Q-table, and run training.',
        successDescription: 'Unlike hardcoded paths, Q-learning discovers fresh trajectories after environment edits.',
      },
    ],
    deepDive: {
      formulaTitle: 'Tabular Bellman Q-Learning Update',
      formulaExpression: 'Q(s,a) ← Q(s,a) + α [ r + γ · max_{a′} Q(s′,a′) - Q(s,a) ]',
      variables: [
        { symbol: 'α', meaning: 'Learning rate balancing new reward experience vs old estimates' },
        { symbol: 'γ', meaning: 'Discount factor weighting future rewards vs immediate steps' },
        { symbol: 'ε', meaning: 'Exploration probability for trying random actions vs greedy best' },
      ],
      pseudocode: [
        '1. Initialise Q[s][a] = 0 for all states and 4 actions',
        '2. Pick action a via ε-greedy (random with prob ε, else argmax Q[s])',
        '3. Take step (s -> s′, reward r), update Q[s][a] with Bellman target',
        '4. Terminate episode on Goal, Hazard, or max step guard (40 steps)',
      ],
      pythonSnippet: `td_target = reward + gamma * max(Q[next_state].values())
Q[state][action] += alpha * (td_target - Q[state][action])`,
      limitations: [
        'Tabular Q-learning only scales to small discrete state spaces; large grids require function approximation.',
        'Hard wall blockages are flagged proactively via BFS reachability verification.',
      ],
      complexity: 'O(episodes · max_steps) per run',
    },
    hasPlaybackEngine: false,
    hasWhatIf: true,
    hasComparison: false,
  },
  {
    slug: 'attention',
    route: '/visualise/attention',
    name: 'Transformer Attention',
    titleBefore: 'How do words',
    titleAccent: 'connect?',
    category: 'Language Models',
    difficulty: 'Intermediate',
    estimatedMinutes: 10,
    oneLineExplanation:
      'Compute real scaled dot-product attention across Query, Key, and Value vectors with an interactive heatmap.',
    hinglishExplanation:
      'Query, Key aur Value vectors edit karke scaled dot-product attention aur softmax heatmap calculate hote dekhein.',
    objective:
      'Walk step-by-step through Q·Kᵀ / √dₖ scaling, softmax normalisation, and weighted V aggregation on editable token vectors.',
    modelTypeTag: 'Educational Numerical Example',
    accent: 'lavender',
    relatedLessons: [
      {
        moduleId: 'm13-genai-llm',
        lessonId: 'attention-mechanism',
        title: 'The Attention Mechanism',
        moduleNumber: '13',
      },
      {
        moduleId: 'm13-genai-llm',
        lessonId: 'transformers-overview',
        title: 'Transformers Architecture',
        moduleNumber: '13',
      },
    ],
    glossaryTermIds: ['attention-mechanism', 'transformer', 'softmax'],
    challenges: [
      {
        id: 'att-resolve-pronoun',
        title: 'Track Pronoun Focus',
        objective:
          'Switch between "big" and "small" sentence presets and inspect how attention weight on "it" shifts between "trophy" and "suitcase".',
        hinglishObjective:
          '"big" aur "small" presets badal kar dekhein "it" token ka dhyan "trophy" se "suitcase" par kaise shift hota hai.',
        hint: 'Click the token "it" in the sentence strip and watch its outgoing connection thickness.',
        successDescription: 'Contextual dot products re-route meaning based on surrounding adjectives!',
      },
      {
        id: 'att-boost-link',
        title: 'Amplify a Custom Token Link',
        objective:
          'Edit a Query or Key coordinate for the active token and raise its strongest non-self attention weight above 35%.',
        hinglishObjective:
          'Query ya Key coordinate edit karke kisi non-self token par attention weight 35% se upar le jaayein.',
        hint: 'Align Query vector signs with the target Key vector signs along dimensions 1 and 2.',
        successDescription: 'Higher aligned Q·K dot products turn directly into sharper softmax weights.',
      },
    ],
    deepDive: {
      formulaTitle: 'Scaled Dot-Product Attention',
      formulaExpression: 'Attention(Q, K, V) = softmax( (Q · Kᵀ) / √dₖ ) · V',
      variables: [
        { symbol: 'Q, K, V', meaning: 'Query ("looking for"), Key ("offers tag"), Value ("content carried") vectors' },
        { symbol: '√dₖ', meaning: 'Dimension scale factor keeping dot products from saturating softmax' },
      ],
      pseudocode: [
        '1. Compute raw similarity scores s_ij = (q_i · k_j) / √dₖ',
        '2. Normalise each row across j via softmax to get weights α_ij summing to 1',
        '3. Multiply each weight α_ij by value vector v_j and sum to produce output_i',
      ],
      pythonSnippet: `scores = [dot(Q[i], K[j]) / math.sqrt(dk) for j in range(n)]
weights = softmax(scores)
output_i = sum_vectors([scale(w, V[j]) for w, j in zip(weights, range(n))])`,
      limitations: [
        'Uses small transparent 4D educational embeddings rather than multi-billion-parameter commercial LLM weights.',
        'Quadratic O(n²) memory growth across long token sequences.',
      ],
      complexity: 'O(n² · dₖ) per attention head',
    },
    hasPlaybackEngine: true,
    hasWhatIf: false,
    hasComparison: false,
  },
  {
    slug: 'mathematics',
    route: '/visualise/mathematics',
    name: 'Interactive Mathematics Lab',
    titleBefore: 'Visual math behind',
    titleAccent: 'machine learning.',
    category: 'Mathematics',
    difficulty: 'Beginner',
    estimatedMinutes: 15,
    oneLineExplanation:
      'Six hands-on math modules: Statistics, Probability & Bayes, Linear Algebra, Calculus, Correlation, and Activations.',
    hinglishExplanation:
      '6 interactive math modules: Statistics, Probability, Vectors & Matrices, Derivatives, Correlation aur Activation Functions.',
    objective:
      'Build rock-solid visual intuition for every core mathematical building block behind Machine Learning algorithms.',
    modelTypeTag: 'Mathematical Explorer',
    accent: 'blue',
    relatedLessons: [
      {
        moduleId: 'm03-math-ml',
        lessonId: 'mean-median-mode',
        title: 'Mean, Median & Mode',
        moduleNumber: '03',
      },
      {
        moduleId: 'm03-math-ml',
        lessonId: 'intro-derivatives',
        title: 'Functions, Slopes & Derivatives',
        moduleNumber: '03',
      },
    ],
    glossaryTermIds: ['cosine-similarity', 'bayes-theorem', 'relu', 'softmax'],
    challenges: [
      {
        id: 'math-outlier-r',
        title: 'Observe Correlation vs Causation & Outliers',
        objective:
          'Open the Correlation module, load the Zero-Correlation / Nonlinear preset or add an outlier, and watch Pearson r jump or collapse.',
        hinglishObjective:
          'Correlation tab mein Nonlinear ya Outlier example load karke Pearson r ka badlav dekhein.',
        hint: 'Notice how a clean parabola can yield r ≈ 0.00 despite having an exact curved relationship!',
        successDescription: 'Pearson r only captures straight-line relationships—and outliers pull it sharply.',
      },
      {
        id: 'math-bayes-flip',
        title: 'Explore Bayes Posterior Updates',
        objective:
          'Test how rare base priors P(H) affect posterior P(H|E) in the Probability module.',
        hinglishObjective:
          'Probability module mein Base Rate P(H) kam/zyada karke Bayes Posterior P(H|E) par asar dekhein.',
        hint: 'Even a 95% accurate test produces many false positives if the underlying base rate is tiny (e.g. 2%).',
        successDescription: 'Base-rate neglect is one of the most important probability traps in ML evaluation.',
      },
    ],
    deepDive: {
      formulaTitle: 'Core ML Math Reference',
      formulaExpression: 'cos(θ) = (a·b)/(‖a‖‖b‖)   |   P(H|E) = P(E|H)P(H)/P(E)',
      variables: [
        { symbol: 'r', meaning: 'Pearson linear correlation in [-1, 1] (does NOT imply causation)' },
        { symbol: 'σ(z)', meaning: 'Logistic sigmoid and vector Softmax probability normalisers' },
      ],
      pseudocode: [
        'Module A: Descriptive Statistics (population vs sample variance, quartiles)',
        'Module B: Seeded Probability & Bayes Theorem',
        'Module C: 2D Vector Geometry, Cosine Similarity & Matrix Multiplication',
        'Module D: Tangents, Derivatives, Partial Gradients & Chain Rule',
        'Module E: Interactive Scatter Pearson r Explorer',
        'Module F: Sigmoid, ReLU, Tanh, Leaky ReLU & Vector Softmax',
      ],
      pythonSnippet: `def pearson_r(xs, ys):
    mx, my = sum(xs)/len(xs), sum(ys)/len(ys)
    num = sum((x-mx)*(y-my) for x, y in zip(xs, ys))
    dx = sum((x-mx)**2 for x in xs) ** 0.5
    dy = sum((y-my)**2 for y in ys) ** 0.5
    return num / (dx * dy)`,
      limitations: [
        'ReLU derivative at exact x = 0 follows the standard left-subgradient convention (0.0).',
        'Zero-variance or empty-input edge cases return safe null indicators rather than NaN.',
      ],
      complexity: 'Interactive real-time O(n) / O(d²) evaluation',
    },
    hasPlaybackEngine: false,
    hasWhatIf: false,
    hasComparison: false,
  },
];

export function getVisualiserBySlug(slug: string | undefined): VisualiserCatalogEntry | undefined {
  if (!slug) return undefined;
  return VISUALISER_CATALOG.find((item) => item.slug === (slug as VisualiserSlug));
}

export function getVisualisersForLesson(moduleId: string, lessonId: string): VisualiserCatalogEntry[] {
  const exact = VISUALISER_CATALOG.filter((item) =>
    item.relatedLessons.some((l) => l.moduleId === moduleId && l.lessonId === lessonId),
  );
  const modOnly = VISUALISER_CATALOG.filter(
    (item) =>
      !exact.includes(item) && item.relatedLessons.some((l) => l.moduleId === moduleId),
  );
  return [...exact, ...modOnly];
}
