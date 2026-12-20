import type { GuidedMiniProject } from '../types/studio';

export const GUIDED_MINI_PROJECTS: GuidedMiniProject[] = [
  {
    id: 'gp-student-marks',
    number: '01',
    title: 'Predict Student Marks',
    datasetId: 'student-performance',
    problemType: 'regression',
    targetColumn: 'final_marks',
    recommendedAlgorithm: 'linear-regression',
    problemStatement:
      'Estimate final examination marks (0–100) from study hours, attendance, previous scores, and sleep habits using regression.',
    learningObjectives: [
      'Select a numerical regression target and relevant predictors',
      'Clean missing values without leaking validation/test statistics',
      'Interpret MAE, RMSE, R², and prediction limitations honestly',
    ],
    steps: [
      {
        title: 'Inspect the missing values',
        instruction: 'Open the Explore stage and notice that study_hours and attendance_pct contain missing cells.',
        stage: 'explore',
      },
      {
        title: 'Enable median imputation & scaling',
        instruction: 'Inside Prepare, keep numeric imputation on Median and scaling on Standardisation (fit on train only).',
        stage: 'prepare',
      },
      {
        title: 'Train Linear Regression',
        instruction: 'Select Regression → final_marks → Linear Regression and run training.',
        stage: 'train',
      },
      {
        title: 'Compare against Mean Baseline',
        instruction: 'Check whether RMSE beats the Mean Baseline and test a custom study-hour input.',
        stage: 'evaluate',
      },
    ],
    checkpoints: [
      {
        id: 'cp-sm-dataset',
        label: 'Load Student Performance dataset',
        hint: 'Click "Start Guided Project" or choose Student Performance from Sample Datasets.',
        checkDescription: 'Dataset loaded with final_marks column.',
      },
      {
        id: 'cp-sm-train',
        label: 'Train a regression model',
        hint: 'Configure Regression with target final_marks and click Start Training.',
        checkDescription: 'Active regression model trained cleanly.',
      },
      {
        id: 'cp-sm-eval',
        label: 'Verify RMSE beats baseline',
        hint: 'Look at the Evaluation stage to see your RMSE vs Mean Baseline RMSE.',
        checkDescription: 'Evaluation metrics generated on validation/test split.',
      },
    ],
    expectedInterpretation:
      'Higher study hours and prior scores typically align with higher predicted marks, yet correlation never proves causation and synthetic models cannot capture real student context.',
    relatedLessonRoute: '/learn/m05-regression',
    relatedVisualiserRoute: '/visualise/linear-regression',
    accent: 'blue',
  },
  {
    id: 'gp-iris-flowers',
    number: '02',
    title: 'Classify Iris Flowers',
    datasetId: 'iris',
    problemType: 'classification',
    targetColumn: 'species',
    recommendedAlgorithm: 'logistic-regression',
    problemStatement:
      'Distinguish Setosa, Versicolor, and Virginica iris flowers from four sepal and petal measurements.',
    learningObjectives: [
      'Train a multiclass classifier with stratified splitting',
      'Read a 3×3 confusion matrix and click cells to inspect misclassifications',
      'Compare Logistic Regression against Decision Tree and KNN',
    ],
    steps: [
      {
        title: 'Check class balance',
        instruction: 'Open Explore → EDA Lab and verify all three species have 50 balanced examples.',
        stage: 'explore',
      },
      {
        title: 'Use stratified split',
        instruction: 'Keep Stratified splitting active inside Configure so every class stays represented.',
        stage: 'configure',
      },
      {
        title: 'Train & read confusion matrix',
        instruction: 'Train Logistic Regression and inspect per-class Precision, Recall, and F1.',
        stage: 'evaluate',
      },
    ],
    checkpoints: [
      {
        id: 'cp-iris-dataset',
        label: 'Load Iris Flower dataset',
        hint: 'Start this project to load all 150 records across 3 species.',
        checkDescription: 'Iris dataset loaded.',
      },
      {
        id: 'cp-iris-train',
        label: 'Train multiclass classifier',
        hint: 'Use Logistic Regression, KNN, or Decision Tree on target species.',
        checkDescription: 'Classification model trained.',
      },
      {
        id: 'cp-iris-compare',
        label: 'Compare a second algorithm',
        hint: 'Visit /studio/compare or save a second experiment run inside the workspace.',
        checkDescription: 'At least 2 experiment runs recorded.',
      },
    ],
    expectedInterpretation:
      'Setosa is usually cleanly separated by petal length alone, while Versicolor and Virginica overlap slightly — showing why confusion matrices reveal more than a single accuracy score.',
    relatedLessonRoute: '/learn/m06-classification',
    relatedVisualiserRoute: '/visualise/logistic-regression',
    accent: 'lavender',
  },
  {
    id: 'gp-customer-seg',
    number: '03',
    title: 'Customer Segmentation',
    datasetId: 'customer-segmentation',
    problemType: 'clustering',
    targetColumn: null,
    recommendedAlgorithm: 'k-means',
    problemStatement:
      'Discover distinct customer groups from unlabelled income, spending score, age, and visit patterns.',
    learningObjectives: [
      'Exclude identifier columns (customer_id) before clustering',
      'Standardise features so income and visit counts share comparable weight',
      'Choose cluster count K using inertia and silhouette score (not accuracy)',
    ],
    steps: [
      {
        title: 'Exclude ID column',
        instruction: 'In Prepare, make sure customer_id is unchecked so arbitrary IDs do not distort distances.',
        stage: 'prepare',
      },
      {
        title: 'Scale numeric features',
        instruction: 'Keep Standardisation enabled before running K-Means.',
        stage: 'prepare',
      },
      {
        title: 'Train K-Means (K = 4)',
        instruction: 'Choose Clustering → K-Means with k=4 and examine the Silhouette Score and 2D plot.',
        stage: 'evaluate',
      },
    ],
    checkpoints: [
      {
        id: 'cp-seg-dataset',
        label: 'Load Customer Segmentation dataset',
        hint: 'No target column is required for unsupervised clustering.',
        checkDescription: 'Clustering dataset loaded.',
      },
      {
        id: 'cp-seg-train',
        label: 'Train K-Means clustering model',
        hint: 'Select Clustering → K-Means and click Start Training.',
        checkDescription: 'Clustering model active with valid silhouette score.',
      },
    ],
    expectedInterpretation:
      'Clusters are descriptive groupings discovered from scaled geometry — not ground-truth labels. Always inspect representative rows before acting on segments.',
    relatedLessonRoute: '/learn/m08-unsupervised',
    relatedVisualiserRoute: '/visualise/k-means',
    accent: 'yellow',
  },
  {
    id: 'gp-customer-churn',
    number: '04',
    title: 'Customer Churn',
    datasetId: 'customer-churn',
    problemType: 'classification',
    targetColumn: 'churn',
    recommendedAlgorithm: 'random-forest-classifier',
    problemStatement:
      'Predict whether synthetic subscribers churn on an imbalanced dataset with mixed numeric and categorical features.',
    learningObjectives: [
      'Apply one-hot encoding to contract_type, plan_tier, and autopay',
      'Compare raw accuracy against minority-class Precision, Recall, and F1',
      'Explore What-If changes in tenure and support tickets',
    ],
    steps: [
      {
        title: 'Notice class imbalance',
        instruction: 'Check the target column churn inside Explore to see the ratio of Yes vs No.',
        stage: 'explore',
      },
      {
        title: 'Encode categories cleanly',
        instruction: 'In Prepare, keep One-Hot Encoding active and Median numeric imputation.',
        stage: 'prepare',
      },
      {
        title: 'Evaluate Recall & F1',
        instruction: 'Train Random Forest or Logistic Regression and compare against Majority Baseline.',
        stage: 'evaluate',
      },
    ],
    checkpoints: [
      {
        id: 'cp-churn-dataset',
        label: 'Load Customer Churn dataset',
        hint: 'Start this guided project to load 180 mixed-type records.',
        checkDescription: 'Customer Churn dataset loaded.',
      },
      {
        id: 'cp-churn-train',
        label: 'Train churn classifier',
        hint: 'Train a classification model targeting churn.',
        checkDescription: 'Active classification model trained.',
      },
      {
        id: 'cp-churn-eval',
        label: 'Inspect minority-class precision & recall',
        hint: 'Check per-class metrics in Stage 06 Evaluate.',
        checkDescription: 'Classification breakdown generated.',
      },
    ],
    expectedInterpretation:
      'When most customers stay, a naive model predicting "No" always looks accurate. Precision, Recall, F1, and ROC-AUC expose whether churners are actually detected.',
    relatedLessonRoute: '/learn/m07-evaluation',
    relatedVisualiserRoute: '/visualise/random-forest',
    accent: 'peach',
  },
];
