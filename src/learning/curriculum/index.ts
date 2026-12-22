import type {
  CurriculumModule,
  GlossaryEntry,
  ModuleMetadata,
} from '../types/curriculum';

export const CURRICULUM_MODULES_META: ModuleMetadata[] = [
  {
    id: 'm01-intro-ai',
    number: '01',
    order: 1,
    title: 'Introduction to Artificial Intelligence',
    shortTitle: 'Intro to AI',
    description:
      'Discover how software moves from fixed human rules to learning patterns directly from real examples, where AI helps daily life, and why models still fail.',
    difficulty: 'Beginner',
    estimatedMinutes: 48,
    prerequisiteIds: [],
    accent: 'mint',
    learningObjectives: [
      'Distinguish Artificial Intelligence, Machine Learning, and Deep Learning accurately.',
      'Explain how example-based learning differs from traditional if-else programming.',
      'Recognise supervised, unsupervised, and reinforcement learning tasks in everyday apps.',
      'Identify when a problem truly needs Machine Learning versus simple rules.',
    ],
    nextModuleId: 'm02-python-ml',
    relatedExperiment: {
      title: 'Handwritten Digit Recognition Lab',
      route: '/experiments/digit-recognition',
      description: 'Draw digits 0–9 and watch a real neural network inspect pixel intensities.',
      ctaLabel: 'Try this in the lab',
    },
    lessonSummaries: [
      { id: 'what-is-ai', order: 1, title: 'What is Artificial Intelligence?', durationMinutes: 5, difficulty: 'Beginner', keywords: ['ai', 'intelligence', 'agents'] },
      { id: 'traditional-vs-ml', order: 2, title: 'Traditional Programming vs Machine Learning', durationMinutes: 6, difficulty: 'Beginner', keywords: ['rules', 'examples', 'programming'] },
      { id: 'ai-ml-dl', order: 3, title: 'AI vs Machine Learning vs Deep Learning', durationMinutes: 6, difficulty: 'Beginner', keywords: ['hierarchy', 'neural networks', 'deep learning'] },
      { id: 'what-is-ml', order: 4, title: 'How Machines Learn from Examples', durationMinutes: 7, difficulty: 'Beginner', keywords: ['patterns', 'weights', 'training'] },
      { id: 'types-of-ml', order: 5, title: 'Types of Machine Learning', durationMinutes: 7, difficulty: 'Beginner', keywords: ['supervised', 'unsupervised', 'reinforcement'] },
      { id: 'real-life-apps', order: 6, title: 'Real-Life Applications', durationMinutes: 5, difficulty: 'Beginner', keywords: ['spam', 'recommendations', 'vision'] },
      { id: 'why-machines-make-mistakes', order: 7, title: 'Why Machines Make Mistakes', durationMinutes: 6, difficulty: 'Beginner', keywords: ['errors', 'bias', 'edge cases'] },
      { id: 'responsible-use-ai', order: 8, title: 'Responsible Use of AI', durationMinutes: 6, difficulty: 'Beginner', keywords: ['ethics', 'oversight', 'fairness'] },
    ],
  },
  {
    id: 'm02-python-ml',
    number: '02',
    order: 2,
    title: 'Python for Machine Learning',
    shortTitle: 'Python for ML',
    description:
      'Build practical coding intuition from scratch: variables, collections, loops, functions, and fast vector/table workflows with NumPy, Pandas, and Matplotlib.',
    difficulty: 'Beginner',
    estimatedMinutes: 52,
    prerequisiteIds: ['m01-intro-ai'],
    accent: 'blue',
    learningObjectives: [
      'Read and predict outputs of core Python structures: lists, tuples, dictionaries, loops, and functions.',
      'Explain why NumPy vectorised arrays run drastically faster than Python loops for ML.',
      'Inspect tabular datasets cleanly with Pandas DataFrames and plot trends in Matplotlib.',
    ],
    nextModuleId: 'm03-math-ml',
    lessonSummaries: [
      { id: 'intro-python', order: 1, title: 'Introduction to Python for ML', durationMinutes: 5, difficulty: 'Beginner', keywords: ['python', 'workflow', 'inference'] },
      { id: 'variables-types', order: 2, title: 'Variables and Data Types', durationMinutes: 6, difficulty: 'Beginner', keywords: ['int', 'float', 'string', 'bool'] },
      { id: 'lists-tuples-dicts', order: 3, title: 'Lists, Tuples, and Dictionaries', durationMinutes: 7, difficulty: 'Beginner', keywords: ['lists', 'tuples', 'dicts'] },
      { id: 'conditions-loops', order: 4, title: 'Conditions and Loops', durationMinutes: 7, difficulty: 'Beginner', keywords: ['if', 'for', 'loops'] },
      { id: 'functions', order: 5, title: 'Functions & Reusable Logic', durationMinutes: 6, difficulty: 'Beginner', keywords: ['def', 'return', 'parameters'] },
      { id: 'intro-numpy', order: 6, title: 'Introduction to NumPy', durationMinutes: 7, difficulty: 'Beginner', keywords: ['numpy', 'arrays', 'vectorisation'] },
      { id: 'intro-pandas', order: 7, title: 'Introduction to Pandas', durationMinutes: 7, difficulty: 'Beginner', keywords: ['pandas', 'dataframe', 'csv'] },
      { id: 'intro-matplotlib', order: 8, title: 'Introduction to Matplotlib', durationMinutes: 7, difficulty: 'Beginner', keywords: ['matplotlib', 'plots', 'scatter'] },
    ],
  },
  {
    id: 'm03-math-ml',
    number: '03',
    order: 3,
    title: 'Mathematics Foundations for ML',
    shortTitle: 'Math Foundations',
    description:
      'Turn intimidating math into intuitive pictures: vectors, cosine similarity, statistics, probability, slopes, derivatives, and gradient descent.',
    difficulty: 'Beginner',
    estimatedMinutes: 62,
    prerequisiteIds: ['m01-intro-ai'],
    accent: 'lavender',
    learningObjectives: [
      'Represent data rows cleanly as vectors and datasets as matrices.',
      'Calculate Mean, Median, Mode, Variance, and Standard Deviation by hand and in code.',
      'Distinguish Correlation from Causation and grasp conditional probability.',
      'Visualise derivatives as slopes and gradient descent as stepping downhill.',
    ],
    nextModuleId: 'm04-understanding-data',
    relatedExperiment: {
      title: 'Movie Cosine Similarity Lab',
      route: '/experiments/movie-recommendation',
      description: 'Inspect how multi-genre vectors and cosine angle rank matching movies.',
      ctaLabel: 'Explore vector angles live',
    },
    lessonSummaries: [
      { id: 'why-math-matters', order: 1, title: 'Why Math Matters in Machine Learning', durationMinutes: 5, difficulty: 'Beginner', keywords: ['intuition', 'vectors', 'loss'] },
      { id: 'scalars-vectors-matrices', order: 2, title: 'Scalars, Vectors, and Matrices', durationMinutes: 8, difficulty: 'Beginner', keywords: ['vector', 'matrix', 'cosine'] },
      { id: 'mean-median-mode', order: 3, title: 'Mean, Median, and Mode', durationMinutes: 6, difficulty: 'Beginner', keywords: ['mean', 'median', 'outliers'] },
      { id: 'variance-std', order: 4, title: 'Variance and Standard Deviation', durationMinutes: 7, difficulty: 'Beginner', keywords: ['spread', 'variance', 'std'] },
      { id: 'probability', order: 5, title: 'Probability Essentials', durationMinutes: 7, difficulty: 'Beginner', keywords: ['probability', 'bayes', 'odds'] },
      { id: 'correlation-covariance', order: 6, title: 'Correlation vs Covariance', durationMinutes: 7, difficulty: 'Beginner', keywords: ['correlation', 'covariance', 'causation'] },
      { id: 'functions-graphs', order: 7, title: 'Functions and Graphs', durationMinutes: 6, difficulty: 'Beginner', keywords: ['slope', 'intercept', 'linear'] },
      { id: 'intro-derivatives', order: 8, title: 'Introduction to Derivatives', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['derivative', 'slope', 'rate'] },
      { id: 'intro-gradient-descent', order: 9, title: 'Gradient Descent Intuition', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['gradient descent', 'learning rate', 'minimum'] },
    ],
  },
  {
    id: 'm04-understanding-data',
    number: '04',
    order: 4,
    title: 'Understanding Data',
    shortTitle: 'Understanding Data',
    description:
      'See how raw observations turn into clean ML tables—distinguishing features, labels, variable types, train/validation/test splits, distributions, and dataset bias.',
    difficulty: 'Beginner',
    estimatedMinutes: 50,
    prerequisiteIds: ['m01-intro-ai'],
    accent: 'peach',
    learningObjectives: [
      'Separate Features (X) from Labels (Y) in real ML tables.',
      'Differentiate numerical vs categorical and structured vs unstructured data.',
      'Design leak-free Train / Validation / Test splits.',
      'Spot skewed distributions and sampling bias inside training data.',
    ],
    nextModuleId: 'm05-preprocessing',
    relatedExperiment: {
      title: 'Train Your First Model Studio',
      route: '/train',
      description: 'Add labelled apple and orange feature rows live and watch how dataset bias shifts the classifier.',
      ctaLabel: 'Experiment with training data',
    },
    lessonSummaries: [
      { id: 'what-is-dataset', order: 1, title: 'What is a Dataset?', durationMinutes: 6, difficulty: 'Beginner', keywords: ['dataset', 'samples', 'table'] },
      { id: 'rows-and-columns', order: 2, title: 'Rows and Columns (Samples & Attributes)', durationMinutes: 6, difficulty: 'Beginner', keywords: ['rows', 'columns', 'records'] },
      { id: 'features-and-labels', order: 3, title: 'Features and Labels', durationMinutes: 6, difficulty: 'Beginner', keywords: ['features', 'labels', 'target'] },
      { id: 'numerical-vs-categorical', order: 4, title: 'Numerical vs Categorical Data', durationMinutes: 6, difficulty: 'Beginner', keywords: ['numeric', 'categorical', 'nominal'] },
      { id: 'structured-vs-unstructured', order: 5, title: 'Structured vs Unstructured Data', durationMinutes: 6, difficulty: 'Beginner', keywords: ['tabular', 'images', 'text'] },
      { id: 'train-val-test-split', order: 6, title: 'Train, Validation, and Test Splits', durationMinutes: 8, difficulty: 'Beginner', keywords: ['train split', 'validation', 'test'] },
      { id: 'data-distribution', order: 7, title: 'Data Distribution & Skew', durationMinutes: 6, difficulty: 'Beginner', keywords: ['distribution', 'skew', 'histogram'] },
      { id: 'data-bias', order: 8, title: 'Data Bias & Sampling Gaps', durationMinutes: 6, difficulty: 'Beginner', keywords: ['bias', 'sampling', 'representation'] },
    ],
  },
  {
    id: 'm05-preprocessing',
    number: '05',
    order: 5,
    title: 'Data Preprocessing & Feature Engineering',
    shortTitle: 'Data Preprocessing',
    description:
      'Turn messy real-world tables into crisp ML-ready features—handling missing values, duplicates, outliers, categorical encoding, scaling, and leakage prevention.',
    difficulty: 'Beginner',
    estimatedMinutes: 54,
    prerequisiteIds: ['m04-understanding-data'],
    accent: 'yellow',
    learningObjectives: [
      'Choose thoughtfully between dropping, median-imputing, or flagging missing values.',
      'Explain why duplicate rows bias training metrics and inflate evaluation.',
      'Apply One-Hot vs Ordinal encoding and Normalisation vs Standardisation properly.',
      'Prevent Data Leakage by fitting scalers/imputers on training folds only.',
    ],
    nextModuleId: 'm06-supervised',
    lessonSummaries: [
      { id: 'data-cleaning', order: 1, title: 'Data Cleaning Principles', durationMinutes: 6, difficulty: 'Beginner', keywords: ['cleaning', 'validation', 'garbage in'] },
      { id: 'missing-values', order: 2, title: 'Handling Missing Values', durationMinutes: 7, difficulty: 'Beginner', keywords: ['missing', 'imputation', 'median'] },
      { id: 'duplicate-records', order: 3, title: 'Duplicate Records', durationMinutes: 5, difficulty: 'Beginner', keywords: ['duplicates', 'deduplication', 'leakage'] },
      { id: 'outliers', order: 4, title: 'Detecting & Handling Outliers', durationMinutes: 7, difficulty: 'Beginner', keywords: ['outliers', 'iqr', 'clipping'] },
      { id: 'encoding-categorical', order: 5, title: 'Encoding Categorical Features', durationMinutes: 7, difficulty: 'Beginner', keywords: ['one-hot', 'ordinal', 'encoding'] },
      { id: 'normalisation-standardisation', order: 6, title: 'Normalisation vs Standardisation', durationMinutes: 8, difficulty: 'Beginner', keywords: ['scaling', 'min-max', 'z-score'] },
      { id: 'feature-selection', order: 7, title: 'Feature Selection & Signal', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['features', 'correlation', 'signal'] },
      { id: 'data-leakage', order: 8, title: 'Data Leakage', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['leakage', 'split', 'scaler'] },
    ],
  },
  {
    id: 'm06-supervised',
    number: '06',
    order: 6,
    title: 'Core Supervised Learning Algorithms',
    shortTitle: 'Supervised Learning',
    description:
      'Master the 7 core classical ML algorithms visually and practically: Linear & Logistic Regression, KNN, Decision Trees, Random Forests, SVM, and Naive Bayes.',
    difficulty: 'Beginner',
    estimatedMinutes: 68,
    prerequisiteIds: ['m04-understanding-data', 'm05-preprocessing'],
    accent: 'mint',
    learningObjectives: [
      'Separate continuous Regression targets from discrete Classification targets.',
      'Explain Linear vs Logistic Regression, K-Nearest Neighbors, and SVM margin boundaries.',
      'Contrast Decision Trees and Random Forests, plus TF-IDF Naive Bayes as used in Spam Lab.',
    ],
    nextModuleId: 'm07-unsupervised',
    relatedExperiment: {
      title: 'Interactive KNN Playground',
      route: '/playground',
      description: 'Place Red and Blue training points and inspect K=1..9 decision regions live.',
      ctaLabel: 'Explore KNN Playground',
    },
    lessonSummaries: [
      { id: 'intro-supervised', order: 1, title: 'Introduction to Supervised Learning', durationMinutes: 6, difficulty: 'Beginner', keywords: ['supervised', 'labels', 'fit'] },
      { id: 'regression-vs-classification', order: 2, title: 'Regression vs Classification', durationMinutes: 6, difficulty: 'Beginner', keywords: ['regression', 'classification'] },
      { id: 'linear-regression', order: 3, title: 'Linear Regression', durationMinutes: 8, difficulty: 'Beginner', keywords: ['line', 'slope', 'mse'] },
      { id: 'logistic-regression', order: 4, title: 'Logistic Regression', durationMinutes: 8, difficulty: 'Beginner', keywords: ['sigmoid', 'probability', 'boundary'] },
      { id: 'knn', order: 5, title: 'K-Nearest Neighbors (KNN)', durationMinutes: 8, difficulty: 'Beginner', keywords: ['knn', 'distance', 'voting'] },
      { id: 'decision-trees', order: 6, title: 'Decision Trees', durationMinutes: 8, difficulty: 'Beginner', keywords: ['tree', 'gini', 'splits'] },
      { id: 'random-forest', order: 7, title: 'Random Forest', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['bagging', 'ensemble', 'trees'] },
      { id: 'svm', order: 8, title: 'Support Vector Machines (SVM)', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['margin', 'support vectors', 'kernel'] },
      { id: 'naive-bayes', order: 9, title: 'Naive Bayes & Word Probability', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['naive bayes', 'spam', 'priors'] },
    ],
  },
  {
    id: 'm07-unsupervised',
    number: '07',
    order: 7,
    title: 'Unsupervised Learning',
    shortTitle: 'Unsupervised Learning',
    description:
      'Discover hidden structure in unlabelled datasets using K-Means, Hierarchical Clustering, DBSCAN, Dimensionality Reduction, and PCA.',
    difficulty: 'Intermediate',
    estimatedMinutes: 54,
    prerequisiteIds: ['m03-math-ml', 'm05-preprocessing'],
    accent: 'lavender',
    learningObjectives: [
      'Contrast unsupervised pattern discovery against supervised label prediction.',
      'Step through K-Means centroids, Hierarchical dendrograms, and density-based DBSCAN.',
      'Explain why PCA compresses high-dimensional features onto maximum-variance directions.',
    ],
    nextModuleId: 'm08-evaluation',
    lessonSummaries: [
      { id: 'learning-without-labels', order: 1, title: 'Learning Without Labels', durationMinutes: 6, difficulty: 'Beginner', keywords: ['unsupervised', 'structure'] },
      { id: 'clustering', order: 2, title: 'Clustering Fundamentals', durationMinutes: 6, difficulty: 'Beginner', keywords: ['clusters', 'distance'] },
      { id: 'kmeans', order: 3, title: 'K-Means Clustering', durationMinutes: 8, difficulty: 'Beginner', keywords: ['kmeans', 'centroids', 'elbow'] },
      { id: 'hierarchical', order: 4, title: 'Hierarchical Clustering', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['dendrogram', 'agglomerative'] },
      { id: 'dbscan', order: 5, title: 'DBSCAN (Density Clustering)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['dbscan', 'noise', 'density'] },
      { id: 'dimensionality-reduction', order: 6, title: 'Dimensionality Reduction', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['dimensions', 'compression'] },
      { id: 'pca', order: 7, title: 'Principal Component Analysis (PCA)', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['pca', 'variance', 'projection'] },
      { id: 'customer-segmentation', order: 8, title: 'Customer Segmentation Mini Project', durationMinutes: 6, difficulty: 'Beginner', keywords: ['segments', 'clusters', 'business'] },
    ],
  },
  {
    id: 'm08-evaluation',
    number: '08',
    order: 8,
    title: 'Model Evaluation & Generalisation',
    shortTitle: 'Model Evaluation',
    description:
      'Go far beyond misleading accuracy scores: compute TP/TN/FP/FN confusion matrices live, master Precision/Recall/F1, MAE/RMSE/R², overfitting, and K-Fold CV.',
    difficulty: 'Beginner',
    estimatedMinutes: 64,
    prerequisiteIds: ['m06-supervised'],
    accent: 'peach',
    learningObjectives: [
      'Spot why raw accuracy breaks completely on imbalanced datasets.',
      'Calculate Accuracy, Precision, Recall, and F1 interactively from Confusion Matrix counts.',
      'Compare MAE, MSE, RMSE, and R² for regression problems.',
      'Diagnose Overfitting vs Underfitting and verify models with K-Fold Cross-Validation.',
    ],
    nextModuleId: 'm09-advanced-ml',
    relatedExperiment: {
      title: 'Test Overfitting Live in KNN Playground',
      route: '/playground',
      description: 'Compare K=1 jagged memorisation against smooth K=5 boundaries on overlapping clusters.',
      ctaLabel: 'Compare K=1 vs K=5 live',
    },
    lessonSummaries: [
      { id: 'why-evaluate', order: 1, title: 'Why Evaluation Matters (Accuracy Trap)', durationMinutes: 6, difficulty: 'Beginner', keywords: ['evaluation', 'imbalance'] },
      { id: 'accuracy', order: 2, title: 'Accuracy & Its Limits', durationMinutes: 6, difficulty: 'Beginner', keywords: ['accuracy', 'baseline'] },
      { id: 'confusion-matrix', order: 3, title: 'Confusion Matrix Lab (TP/TN/FP/FN)', durationMinutes: 8, difficulty: 'Beginner', keywords: ['confusion matrix', 'tp', 'fp', 'fn'] },
      { id: 'precision', order: 4, title: 'Precision: When False Alarms Hurt', durationMinutes: 6, difficulty: 'Beginner', keywords: ['precision', 'spam'] },
      { id: 'recall', order: 5, title: 'Recall: When Missed Cases Hurt', durationMinutes: 6, difficulty: 'Beginner', keywords: ['recall', 'sensitivity'] },
      { id: 'f1-score', order: 6, title: 'F1 Score: Harmonic Balance', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['f1', 'harmonic mean'] },
      { id: 'regression-metrics', order: 7, title: 'Regression Metrics (MAE, MSE, RMSE, R²)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['mae', 'rmse', 'r2'] },
      { id: 'overfitting-underfitting', order: 8, title: 'Overfitting vs Underfitting', durationMinutes: 7, difficulty: 'Beginner', keywords: ['overfitting', 'underfitting', 'generalisation'] },
      { id: 'cross-validation', order: 9, title: 'K-Fold Cross-Validation', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['cv', 'folds', 'leakage'] },
      { id: 'model-selection', order: 10, title: 'Model Selection Strategy', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['selection', 'baselines', 'tradeoffs'] },
    ],
  },
  {
    id: 'm09-advanced-ml',
    number: '09',
    order: 9,
    title: 'Improving & Optimising ML Models',
    shortTitle: 'Improving Models',
    description:
      'Level up model reliability with hyperparameter tuning, Bagging vs Boosting ensembles, L1/L2 regularisation, domain feature engineering, and class imbalance fixes.',
    difficulty: 'Intermediate',
    estimatedMinutes: 54,
    prerequisiteIds: ['m08-evaluation'],
    accent: 'yellow',
    learningObjectives: [
      'Separate learned model parameters from user-chosen hyperparameters.',
      'Explain Bagging vs Gradient Boosting variance/bias improvements.',
      'Control overfitting with L1/L2 regularisation and handle severe class imbalance safely.',
    ],
    nextModuleId: 'm10-deep-learning',
    lessonSummaries: [
      { id: 'hyperparameters', order: 1, title: 'Parameters vs Hyperparameters', durationMinutes: 6, difficulty: 'Beginner', keywords: ['hyperparameters', 'weights'] },
      { id: 'hyperparameter-tuning', order: 2, title: 'Grid vs Random Tuning', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['grid search', 'random search'] },
      { id: 'ensemble-learning', order: 3, title: 'Ensemble Learning Intuition', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['ensemble', 'voting'] },
      { id: 'bagging', order: 4, title: 'Bagging (Bootstrap Aggregation)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['bagging', 'variance'] },
      { id: 'boosting', order: 5, title: 'Boosting (Sequential Error Fixing)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['boosting', 'xgboost', 'residuals'] },
      { id: 'regularisation', order: 6, title: 'Regularisation (L1 & L2 Penalties)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['l1', 'l2', 'shrinkage'] },
      { id: 'feature-engineering', order: 7, title: 'Domain Feature Engineering', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['ratios', 'features'] },
      { id: 'class-imbalance', order: 8, title: 'Handling Class Imbalance', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['imbalance', 'weights', 'smote'] },
    ],
  },
  {
    id: 'm10-deep-learning',
    number: '10',
    order: 10,
    title: 'Deep Learning Foundations',
    shortTitle: 'Deep Learning',
    description:
      'Step inside neural networks layer by layer: perceptrons, weights & biases, ReLU/Sigmoid/Tanh activations, forward passes, cross-entropy loss, backpropagation, CNNs, RNNs, and transfer learning.',
    difficulty: 'Intermediate',
    estimatedMinutes: 68,
    prerequisiteIds: ['m03-math-ml', 'm06-supervised'],
    accent: 'mint',
    learningObjectives: [
      'Adjust neuron inputs, weights, bias, and ReLU/Sigmoid/Tanh activations interactively.',
      'Explain why non-linear activation functions unlock multi-layer representation.',
      'Trace Forward Propagation, Loss Functions, and Backpropagation conceptually.',
      'Contrast Dense MLPs (like Learnbit’s Digit Lab), CNNs, RNNs, and Transfer Learning.',
    ],
    nextModuleId: 'm11-nlp',
    relatedExperiment: {
      title: 'Inspect Learnbit’s 3-Layer MNIST Network',
      route: '/experiments/digit-recognition',
      description: 'Test Learnbit’s 784->96->48->10 Dense ReLU + Softmax neural network live.',
      ctaLabel: 'Open Digit Lab',
    },
    lessonSummaries: [
      { id: 'intro-neural-networks', order: 1, title: 'Introduction to Neural Networks', durationMinutes: 6, difficulty: 'Beginner', keywords: ['neural networks', 'layers'] },
      { id: 'artificial-neurons', order: 2, title: 'Inside an Artificial Neuron', durationMinutes: 8, difficulty: 'Beginner', keywords: ['perceptron', 'dot product'] },
      { id: 'weights-biases', order: 3, title: 'Weights and Biases', durationMinutes: 6, difficulty: 'Beginner', keywords: ['weights', 'bias'] },
      { id: 'activation-functions', order: 4, title: 'Activation Functions (ReLU, Sigmoid, Tanh)', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['relu', 'sigmoid', 'tanh'] },
      { id: 'forward-propagation', order: 5, title: 'Forward Propagation', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['forward pass', 'softmax'] },
      { id: 'loss-functions', order: 6, title: 'Loss Functions (Measuring Error)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['loss', 'cross-entropy'] },
      { id: 'backpropagation', order: 7, title: 'Backpropagation Intuition', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['backprop', 'chain rule', 'epoch'] },
      { id: 'cnn', order: 8, title: 'Convolutional Neural Networks (CNNs)', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['cnn', 'filters'] },
      { id: 'rnn-lstm', order: 9, title: 'Recurrent Networks (RNN & LSTM)', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['rnn', 'lstm', 'sequences'] },
      { id: 'transfer-learning', order: 10, title: 'Transfer Learning', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['pretrained', 'fine-tuning'] },
    ],
  },
  {
    id: 'm11-nlp',
    number: '11',
    order: 11,
    title: 'Natural Language Processing (NLP)',
    shortTitle: 'NLP Foundations',
    description:
      'Turn unstructured text into clean signals: tokenisation, stop-word hygiene, Bag of Words, TF-IDF rarity weights, dense embeddings, sentiment, and Naive Bayes spam scoring.',
    difficulty: 'Intermediate',
    estimatedMinutes: 54,
    prerequisiteIds: ['m05-preprocessing', 'm06-supervised'],
    accent: 'peach',
    learningObjectives: [
      'Tokenise sentences interactively and handle punctuation/casing carefully.',
      'Calculate Bag-of-Words vs TF-IDF word rarity weighting cleanly.',
      'Contrast static count vectors against dense Word Embeddings.',
      'Explain how Learnbit’s `sms.json` TF-IDF + Multinomial Naive Bayes works.',
    ],
    nextModuleId: 'm12-vision',
    relatedExperiment: {
      title: 'SMS Spam Detection Lab',
      route: '/experiments/spam-detection',
      description: 'Type custom SMS sentences and watch individual TF-IDF Naive Bayes token weights tip the verdict.',
      ctaLabel: 'Try Spam Lab live',
    },
    lessonSummaries: [
      { id: 'intro-nlp', order: 1, title: 'Introduction to Natural Language Processing', durationMinutes: 6, difficulty: 'Beginner', keywords: ['nlp', 'ambiguity'] },
      { id: 'tokenisation', order: 2, title: 'Tokenisation', durationMinutes: 7, difficulty: 'Beginner', keywords: ['tokens', 'subwords'] },
      { id: 'text-cleaning', order: 3, title: 'Text Cleaning & Normalisation', durationMinutes: 6, difficulty: 'Beginner', keywords: ['lowercase', 'stopwords'] },
      { id: 'bag-of-words', order: 4, title: 'Bag of Words (BoW)', durationMinutes: 7, difficulty: 'Beginner', keywords: ['bow', 'vocabulary'] },
      { id: 'tf-idf', order: 5, title: 'TF-IDF Word Weighting', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['tf-idf', 'rarity'] },
      { id: 'word-embeddings', order: 6, title: 'Word Embeddings', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['embeddings', 'cosine'] },
      { id: 'sentiment-analysis', order: 7, title: 'Sentiment Analysis', durationMinutes: 6, difficulty: 'Beginner', keywords: ['sentiment', 'sarcasm'] },
      { id: 'text-classification', order: 8, title: 'Text Classification (Learnbit Spam Pipeline)', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['spam', 'naive bayes'] },
    ],
  },
  {
    id: 'm12-vision',
    number: '12',
    order: 12,
    title: 'Computer Vision',
    shortTitle: 'Computer Vision',
    description:
      'See how images become pixel grids and RGB channels, explore resizing and 3x3 edge-detection kernels, and contrast image classification, object detection, and CNNs with Learnbit’s Digit Lab.',
    difficulty: 'Intermediate',
    estimatedMinutes: 54,
    prerequisiteIds: ['m10-deep-learning'],
    accent: 'mint',
    learningObjectives: [
      'Represent grayscale and RGB colour images cleanly as numeric pixel arrays.',
      'Explain why preprocessing (centering, grayscale, resizing) drives Digit Lab accuracy.',
      'Apply a 3x3 convolution edge-detection filter interactively onto a pixel grid.',
      'Contrast Image Classification vs Object Detection and Dense MLPs vs CNNs accurately.',
    ],
    nextModuleId: 'm13-genai-llm',
    relatedExperiment: {
      title: 'Handwritten Digit Recognition Lab',
      route: '/experiments/digit-recognition',
      description: 'Watch your canvas drawing pass through grayscale, centering, 28x28 grid, and Dense MLP inference.',
      ctaLabel: 'Try this in the lab',
    },
    lessonSummaries: [
      { id: 'how-computers-see', order: 1, title: 'How Computers Represent Images', durationMinutes: 6, difficulty: 'Beginner', keywords: ['pixels', 'arrays', 'vision'] },
      { id: 'pixels-and-channels', order: 2, title: 'Pixels and Channels', durationMinutes: 6, difficulty: 'Beginner', keywords: ['rgb', 'channels', 'tensor'] },
      { id: 'grayscale-images', order: 3, title: 'Grayscale Images', durationMinutes: 6, difficulty: 'Beginner', keywords: ['grayscale', 'intensity', 'normalisation'] },
      { id: 'image-resizing', order: 4, title: 'Image Resizing', durationMinutes: 7, difficulty: 'Beginner', keywords: ['resize', 'centering', '28x28'] },
      { id: 'filters-edge-detection', order: 5, title: 'Filters and Edge Detection', durationMinutes: 9, difficulty: 'Intermediate', keywords: ['kernel', 'convolution', 'edges'] },
      { id: 'image-classification', order: 6, title: 'Image Classification', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['classification', 'digits', 'softmax'] },
      { id: 'object-detection', order: 7, title: 'Object Detection', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['bounding box', 'detection', 'iou'] },
      { id: 'cnn-vision', order: 8, title: 'Convolutional Neural Networks', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['cnn', 'dense', 'architecture'] },
    ],
  },
  {
    id: 'm13-genai-llm',
    number: '13',
    order: 13,
    title: 'Generative AI & Large Language Models',
    shortTitle: 'GenAI & LLMs',
    description:
      'Understand how Generative AI creates new outputs token-by-token, how self-attention weighs context, how RAG grounds answers, and why hallucinations occur.',
    difficulty: 'Intermediate',
    estimatedMinutes: 64,
    prerequisiteIds: ['m11-nlp'],
    accent: 'lavender',
    learningObjectives: [
      'Contrast Predictive / Discriminative models against Generative AI systems.',
      'Trace how tokens, embeddings, and Transformer attention link context across sentences.',
      'Design clear structured prompts and explain Retrieval-Augmented Generation (RAG).',
      'Recognise hallucinations, context limits, and verification safeguards.',
    ],
    nextModuleId: 'm14-rl',
    relatedExperiment: {
      title: 'Word Weights & Spam Classifier Comparison',
      route: '/experiments/spam-detection',
      description: 'Compare classical TF-IDF word scoring against context-aware Transformer attention.',
      ctaLabel: 'Explore word scoring lab',
    },
    lessonSummaries: [
      { id: 'what-is-genai', order: 1, title: 'What is Generative AI?', durationMinutes: 6, difficulty: 'Beginner', keywords: ['generative', 'content', 'probability'] },
      { id: 'predictive-vs-generative', order: 2, title: 'Predictive vs Generative Models', durationMinutes: 6, difficulty: 'Beginner', keywords: ['discriminative', 'classification', 'generation'] },
      { id: 'tokens', order: 3, title: 'Tokens & Subword Units', durationMinutes: 6, difficulty: 'Beginner', keywords: ['tokens', 'bpe', 'context window'] },
      { id: 'embeddings-context', order: 4, title: 'Embeddings & Context Geometry', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['embeddings', 'vectors', 'semantics'] },
      { id: 'transformers-overview', order: 5, title: 'Transformers Architecture', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['transformer', 'parallel', 'sequence'] },
      { id: 'attention-mechanism', order: 6, title: 'The Attention Mechanism', durationMinutes: 8, difficulty: 'Intermediate', keywords: ['self-attention', 'weights', 'pronouns'] },
      { id: 'large-language-models', order: 7, title: 'Large Language Models (LLMs)', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['next-token', 'pretraining', 'alignment'] },
      { id: 'prompt-engineering', order: 8, title: 'Prompt Engineering', durationMinutes: 6, difficulty: 'Beginner', keywords: ['prompts', 'few-shot', 'constraints'] },
      { id: 'rag-basics', order: 9, title: 'Retrieval-Augmented Generation (RAG)', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['rag', 'retrieval', 'grounding'] },
      { id: 'hallucinations-limits', order: 10, title: 'Hallucinations & Limitations', durationMinutes: 6, difficulty: 'Beginner', keywords: ['hallucinations', 'verification', 'cutoff'] },
    ],
  },
  {
    id: 'm14-rl',
    number: '14',
    order: 14,
    title: 'Reinforcement Learning Basics',
    shortTitle: 'Reinforcement Learning',
    description:
      'Learn how software agents learn sequential choices from rewards and penalties in environments, balancing exploration with exploitation via Q-Learning.',
    difficulty: 'Intermediate',
    estimatedMinutes: 45,
    prerequisiteIds: ['m06-supervised'],
    accent: 'yellow',
    learningObjectives: [
      'Map real-world interactive problems into Agent, Environment, State, Action, and Reward.',
      'Explain why Policies balance short-term rewards against long-term returns.',
      'Compare Exploration vs Exploitation (epsilon-greedy trade-off).',
      'Walk through a deterministic Grid-World Q-Learning loop interactively.',
    ],
    nextModuleId: 'm15-mlops',
    lessonSummaries: [
      { id: 'agents-environments', order: 1, title: 'Agents and Environments', durationMinutes: 6, difficulty: 'Beginner', keywords: ['agent', 'environment', 'loop'] },
      { id: 'states-actions', order: 2, title: 'States and Actions', durationMinutes: 6, difficulty: 'Beginner', keywords: ['state', 'action', 'space'] },
      { id: 'rewards-penalties', order: 3, title: 'Rewards and Penalties', durationMinutes: 7, difficulty: 'Beginner', keywords: ['reward', 'discount', 'return'] },
      { id: 'policies', order: 4, title: 'Policies', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['policy', 'strategy', 'deterministic'] },
      { id: 'exploration-exploitation', order: 5, title: 'Exploration vs Exploitation', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['epsilon-greedy', 'explore', 'exploit'] },
      { id: 'q-learning', order: 6, title: 'Q-Learning Intuition', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['q-table', 'bellman', 'value'] },
      { id: 'rl-real-life', order: 7, title: 'Real-Life RL Applications', durationMinutes: 6, difficulty: 'Beginner', keywords: ['robotics', 'routing', 'games'] },
    ],
  },
  {
    id: 'm15-mlops',
    number: '15',
    order: 15,
    title: 'Deployment, MLOps & Real-World AI',
    shortTitle: 'MLOps & Deployment',
    description:
      'Follow how notebook models become reliable live software—from serialising weights (`digits.json`, `sms.json`) and APIs vs browser inference to data drift monitoring and safe retraining.',
    difficulty: 'Intermediate',
    estimatedMinutes: 56,
    prerequisiteIds: ['m08-evaluation'],
    accent: 'blue',
    learningObjectives: [
      'Contrast research notebooks vs reproducible, packaged production ML pipelines.',
      'Explain how saving weights + preprocessing settings keeps training and inference aligned.',
      'Compare server API inference against private browser-based ML using Learnbit itself as an architecture case study.',
      'Detect data drift, monitor live health, and plan safe model retraining.',
    ],
    nextModuleId: 'm16-responsible',
    relatedExperiment: {
      title: 'Inspect Learnbit’s Browser Inference Live',
      route: '/experiments/spam-detection',
      description: 'Run SMS Naive Bayes entirely on your device using shipped `sms.json` vocabulary weights.',
      ctaLabel: 'Open Spam Lab',
    },
    lessonSummaries: [
      { id: 'notebook-to-app', order: 1, title: 'From Notebook to App', durationMinutes: 6, difficulty: 'Beginner', keywords: ['notebook', 'pipeline', 'production'] },
      { id: 'saving-loading-models', order: 2, title: 'Saving and Loading Models', durationMinutes: 6, difficulty: 'Beginner', keywords: ['weights', 'json', 'serialisation'] },
      { id: 'model-inference', order: 3, title: 'Model Inference', durationMinutes: 6, difficulty: 'Beginner', keywords: ['latency', 'batch', 'real-time'] },
      { id: 'apis-for-ml', order: 4, title: 'APIs for ML Predictions', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['rest', 'json', 'contracts'] },
      { id: 'browser-based-ml', order: 5, title: 'Browser-Based ML (Learnbit Case Study)', durationMinutes: 7, difficulty: 'Beginner', keywords: ['privacy', 'offline', 'static'] },
      { id: 'model-deployment', order: 6, title: 'Model Deployment Strategies', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['canary', 'shadow', 'rollback'] },
      { id: 'monitoring-models', order: 7, title: 'Monitoring Models', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['monitoring', 'latency', 'telemetry'] },
      { id: 'data-drift', order: 8, title: 'Data Drift & Concept Drift', durationMinutes: 7, difficulty: 'Intermediate', keywords: ['drift', 'distribution', 'shift'] },
      { id: 'model-retraining', order: 9, title: 'Model Retraining & Versioning', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['retraining', 'versioning', 'regression test'] },
    ],
  },
  {
    id: 'm16-responsible',
    number: '16',
    order: 16,
    title: 'Responsible AI, Ethics & Critical Thinking',
    shortTitle: 'Responsible AI',
    description:
      'Build critical engineering judgement across algorithmic fairness, privacy protection, explainability, human-in-the-loop oversight, limitations, and real-world case studies.',
    difficulty: 'Beginner',
    estimatedMinutes: 48,
    prerequisiteIds: ['m08-evaluation'],
    accent: 'rose',
    learningObjectives: [
      'Trace how biased historical training data produces unfair group-level error disparities.',
      'Apply data minimisation and browser/local privacy practices.',
      'Explain why interpretable models and error breakdowns build honest user trust.',
      'Design Human-in-the-Loop safeguards and honest limitation notices for real apps.',
    ],
    nextModuleId: null,
    relatedExperiment: {
      title: 'Cumulative Quiz & Word-Weight Inspection',
      route: '/experiments/spam-detection',
      description: 'Inspect individual word log-odds inside Spam Lab to see human-readable feature explainability.',
      ctaLabel: 'Inspect explainability live',
    },
    lessonSummaries: [
      { id: 'fairness-and-bias', order: 1, title: 'Fairness and Algorithmic Bias', durationMinutes: 6, difficulty: 'Beginner', keywords: ['fairness', 'bias', 'groups'] },
      { id: 'data-privacy', order: 2, title: 'Data Privacy & Minimisation', durationMinutes: 6, difficulty: 'Beginner', keywords: ['privacy', 'pii', 'local'] },
      { id: 'explainability', order: 3, title: 'Explainability & Transparency', durationMinutes: 6, difficulty: 'Beginner', keywords: ['xai', 'attribution', 'trust'] },
      { id: 'human-oversight', order: 4, title: 'Human-in-the-Loop Oversight', durationMinutes: 6, difficulty: 'Beginner', keywords: ['hitl', 'review', 'appeals'] },
      { id: 'model-limitations', order: 5, title: 'Model Limitations & Scope', durationMinutes: 6, difficulty: 'Beginner', keywords: ['scope', 'edge cases', 'safety'] },
      { id: 'responsible-dataset-usage', order: 6, title: 'Responsible Dataset Usage', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['licenses', 'attribution', 'consent'] },
      { id: 'ethical-ai-development', order: 7, title: 'Ethical AI Development Checklist', durationMinutes: 6, difficulty: 'Beginner', keywords: ['checklist', 'testing', 'audit'] },
      { id: 'real-world-case-studies', order: 8, title: 'Real-World Case Studies', durationMinutes: 6, difficulty: 'Intermediate', keywords: ['hiring', 'healthcare', 'moderation'] },
    ],
  },
];

const moduleCache = new Map<string, CurriculumModule>();

export async function loadCurriculumModule(
  moduleId: string,
): Promise<CurriculumModule | null> {
  const cached = moduleCache.get(moduleId);
  if (cached) return cached;

  let loaded: CurriculumModule | null = null;
  switch (moduleId) {
    case 'm01-intro-ai':
      loaded = (await import('./modules/m01_intro_ai')).MODULE_01_INTRO_AI;
      break;
    case 'm02-python-ml':
      loaded = (await import('./modules/m02_python_ml')).MODULE_02_PYTHON_ML;
      break;
    case 'm03-math-ml':
      loaded = (await import('./modules/m03_math_ml')).MODULE_03_MATH_ML;
      break;
    case 'm04-understanding-data':
      loaded = (await import('./modules/m04_data')).MODULE_04_DATA;
      break;
    case 'm05-preprocessing':
      loaded = (await import('./modules/m05_preprocessing'))
        .MODULE_05_PREPROCESSING;
      break;
    case 'm06-supervised':
      loaded = (await import('./modules/m06_supervised')).MODULE_06_SUPERVISED;
      break;
    case 'm07-unsupervised':
      loaded = (await import('./modules/m07_unsupervised'))
        .MODULE_07_UNSUPERVISED;
      break;
    case 'm08-evaluation':
      loaded = (await import('./modules/m08_evaluation')).MODULE_08_EVALUATION;
      break;
    case 'm09-advanced-ml':
      loaded = (await import('./modules/m09_advanced_ml'))
        .MODULE_09_ADVANCED_ML;
      break;
    case 'm10-deep-learning':
      loaded = (await import('./modules/m10_deep_learning'))
        .MODULE_10_DEEP_LEARNING;
      break;
    case 'm11-nlp':
      loaded = (await import('./modules/m11_nlp')).MODULE_11_NLP;
      break;
    case 'm12-vision':
      loaded = (await import('./modules/m12_vision')).MODULE_12_VISION;
      break;
    case 'm13-genai-llm':
      loaded = (await import('./modules/m13_genai_llm')).MODULE_13_GENAI_LLM;
      break;
    case 'm14-rl':
      loaded = (await import('./modules/m14_rl')).MODULE_14_RL;
      break;
    case 'm15-mlops':
      loaded = (await import('./modules/m15_mlops')).MODULE_15_MLOPS;
      break;
    case 'm16-responsible':
      loaded = (await import('./modules/m16_responsible'))
        .MODULE_16_RESPONSIBLE;
      break;
    default:
      loaded = null;
  }

  if (loaded) {
    moduleCache.set(moduleId, loaded);
  }
  return loaded;
}

export async function loadAllCurriculumModules(): Promise<CurriculumModule[]> {
  const mods = await Promise.all(
    CURRICULUM_MODULES_META.map((m) => loadCurriculumModule(m.id)),
  );
  return mods.filter((m): m is CurriculumModule => m !== null);
}

const LEGACY_LESSON_REDIRECT: Record<
  string,
  { moduleId: string; lessonId: string }
> = {
  'what-is-ml': { moduleId: 'm01-intro-ai', lessonId: 'what-is-ml' },
  'supervised-vs-unsupervised': {
    moduleId: 'm06-supervised',
    lessonId: 'intro-supervised',
  },
  'classification-vs-regression': {
    moduleId: 'm06-supervised',
    lessonId: 'regression-vs-classification',
  },
  'examples-and-datasets': {
    moduleId: 'm04-understanding-data',
    lessonId: 'what-is-dataset',
  },
  'features-and-labels': {
    moduleId: 'm04-understanding-data',
    lessonId: 'features-and-labels',
  },
  'training-testing': {
    moduleId: 'm04-understanding-data',
    lessonId: 'train-val-test-split',
  },
  'overfitting-underfitting': {
    moduleId: 'm08-evaluation',
    lessonId: 'overfitting-underfitting',
  },
  'accuracy-precision-recall': {
    moduleId: 'm08-evaluation',
    lessonId: 'precision',
  },
};

export function resolveLegacyLessonRedirect(
  legacyLessonId: string | null,
): string | null {
  if (!legacyLessonId) return null;
  const hit = LEGACY_LESSON_REDIRECT[legacyLessonId];
  return hit ? `/learn/${hit.moduleId}/${hit.lessonId}` : null;
}

export interface AcademySearchHit {
  id: string;
  kind: 'module' | 'lesson' | 'glossary' | 'experiment';
  title: string;
  subtitle: string;
  route: string;
  badge: string;
}

const EXPERIMENT_SEARCH_CATALOG: AcademySearchHit[] = [
  {
    id: 'exp-digits',
    kind: 'experiment',
    title: 'Handwritten Digit Recognition Lab',
    subtitle: 'Draw 0–9 and inspect 28x28 pixels + 784->96->48->10 neural probabilities.',
    route: '/experiments/digit-recognition',
    badge: 'Lab · Neural Network',
  },
  {
    id: 'exp-spam',
    kind: 'experiment',
    title: 'SMS Spam Detection Lab',
    subtitle: 'Test messages and inspect TF-IDF Naive Bayes token weights live.',
    route: '/experiments/spam-detection',
    badge: 'Lab · Naive Bayes',
  },
  {
    id: 'exp-movies',
    kind: 'experiment',
    title: 'Movie Recommendation Lab',
    subtitle: 'Select films to compute multi-genre cosine similarity matches.',
    route: '/experiments/movie-recommendation',
    badge: 'Lab · Cosine Similarity',
  },
  {
    id: 'exp-knn',
    kind: 'experiment',
    title: 'Interactive KNN Playground',
    subtitle: 'Drop red/blue dots, tune K, and observe live decision boundaries.',
    route: '/playground',
    badge: 'Playground · KNN',
  },
  {
    id: 'exp-train',
    kind: 'experiment',
    title: 'Train Your First Model Studio',
    subtitle: 'Train a browser fruit classifier on apples & oranges interactively.',
    route: '/train',
    badge: 'Studio · Training',
  },
];

export function searchAcademyContent(
  rawQuery: string,
  glossary: GlossaryEntry[],
): AcademySearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const hits: AcademySearchHit[] = [];

  for (const exp of EXPERIMENT_SEARCH_CATALOG) {
    if (
      exp.title.toLowerCase().includes(q) ||
      exp.subtitle.toLowerCase().includes(q) ||
      exp.badge.toLowerCase().includes(q)
    ) {
      hits.push(exp);
    }
  }

  for (const mod of CURRICULUM_MODULES_META) {
    if (
      mod.title.toLowerCase().includes(q) ||
      mod.description.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `mod-${mod.id}`,
        kind: 'module',
        title: `${mod.number} · ${mod.title}`,
        subtitle: `${mod.lessonSummaries.length} lessons · ${mod.estimatedMinutes} min · ${mod.difficulty}`,
        route: `/learn/${mod.id}/${mod.lessonSummaries[0]?.id ?? ''}`,
        badge: 'Module',
      });
    }

    for (const les of mod.lessonSummaries) {
      const hay = `${les.title} ${les.keywords.join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `les-${mod.id}-${les.id}`,
          kind: 'lesson',
          title: les.title,
          subtitle: `Module ${mod.number} · ${mod.shortTitle} · ${les.durationMinutes} min`,
          route: `/learn/${mod.id}/${les.id}`,
          badge: 'Lesson',
        });
      }
    }
  }

  for (const term of glossary) {
    const hay = `${term.term} ${term.definition} ${term.category}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        id: `gloss-${term.id}`,
        kind: 'glossary',
        title: term.term,
        subtitle: term.definition,
        route: `/learn/glossary?term=${encodeURIComponent(term.id)}`,
        badge: `Glossary · ${term.category}`,
      });
    }
  }

  return hits.slice(0, 24);
}
