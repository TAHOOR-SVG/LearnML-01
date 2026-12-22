import type { StudioProject } from '../../studio/types/studio';
import { exportScriptToIpynb } from '../notebooks/ipynb';

export interface GeneratedPythonArtifact {
  pythonCode: string;
  notebookJson: string;
  datasetPath: string;
  modelSummary: string;
  differences: string[];
}

const SAMPLE_TO_CSV: Record<string, string> = {
  'house-prices': '/data/house_prices.csv',
  'student-performance': '/data/student_performance.csv',
  iris: '/data/iris.csv',
  'customer-segmentation': '/data/customer_segmentation.csv',
  'titanic-survival': '/data/titanic_survival.csv',
  'fruit-classification': '/data/fruit_classification.csv',
  'employee-attrition': '/data/employee_attrition.csv',
  'sales-prediction': '/data/sales_prediction.csv',
  'weather-classification': '/data/weather_classification.csv',
  'customer-churn': '/data/customer_churn.csv',
};

function pyString(val: string): string {
  return JSON.stringify(val);
}

function getModelSnippet(project: StudioProject): {
  importLine: string;
  initLine: string;
  note?: string;
} {
  const algo = project.trainingConfig.algorithmId;
  const hp = project.trainingConfig.hyperparameters;

  switch (algo) {
    case 'logistic-regression':
      return {
        importLine: 'from sklearn.linear_model import LogisticRegression',
        initLine: `model = LogisticRegression(max_iter=${Number(hp.maxIter ?? 500)}, random_state=${project.split.seed})`,
      };
    case 'knn-classifier':
      return {
        importLine: 'from sklearn.neighbors import KNeighborsClassifier',
        initLine: `model = KNeighborsClassifier(n_neighbors=${Number(hp.k ?? 5)})`,
      };
    case 'decision-tree-classifier':
      return {
        importLine: 'from sklearn.tree import DecisionTreeClassifier',
        initLine: `model = DecisionTreeClassifier(max_depth=${Number(hp.maxDepth ?? 5)}, random_state=${project.split.seed})`,
      };
    case 'random-forest-classifier':
      return {
        importLine: 'from sklearn.ensemble import RandomForestClassifier',
        initLine: `model = RandomForestClassifier(n_estimators=${Number(hp.nEstimators ?? 40)}, max_depth=${Number(hp.maxDepth ?? 6)}, random_state=${project.split.seed})`,
      };
    case 'naive-bayes-gaussian':
      return {
        importLine: 'from sklearn.naive_bayes import GaussianNB',
        initLine: 'model = GaussianNB()',
      };
    case 'linear-svm':
      return {
        importLine: 'from sklearn.svm import LinearSVC',
        initLine: `model = LinearSVC(C=${Number(hp.c ?? 1)}, random_state=${project.split.seed})`,
        note: 'Learnbit No-Code uses a compact primal linear SVM; scikit-learn LinearSVC uses liblinear optimization, so exact weights may differ slightly.',
      };
    case 'linear-regression':
      return {
        importLine: 'from sklearn.linear_model import LinearRegression',
        initLine: 'model = LinearRegression()',
      };
    case 'ridge-regression':
      return {
        importLine: 'from sklearn.linear_model import Ridge',
        initLine: `model = Ridge(alpha=${Number(hp.alpha ?? 1)})`,
      };
    case 'knn-regressor':
      return {
        importLine: 'from sklearn.neighbors import KNeighborsRegressor',
        initLine: `model = KNeighborsRegressor(n_neighbors=${Number(hp.k ?? 5)})`,
      };
    case 'decision-tree-regressor':
      return {
        importLine: 'from sklearn.tree import DecisionTreeRegressor',
        initLine: `model = DecisionTreeRegressor(max_depth=${Number(hp.maxDepth ?? 5)}, random_state=${project.split.seed})`,
      };
    case 'random-forest-regressor':
      return {
        importLine: 'from sklearn.ensemble import RandomForestRegressor',
        initLine: `model = RandomForestRegressor(n_estimators=${Number(hp.nEstimators ?? 40)}, max_depth=${Number(hp.maxDepth ?? 6)}, random_state=${project.split.seed})`,
      };
    case 'k-means':
      return {
        importLine: 'from sklearn.cluster import KMeans',
        initLine: `model = KMeans(n_clusters=${Number(hp.k ?? 3)}, n_init=10, random_state=${project.split.seed})`,
      };
    case 'dbscan':
      return {
        importLine: 'from sklearn.cluster import DBSCAN',
        initLine: `model = DBSCAN(eps=${Number(hp.eps ?? 0.5)}, min_samples=${Number(hp.minSamples ?? 5)})`,
      };
    case 'hierarchical':
      return {
        importLine: 'from sklearn.cluster import AgglomerativeClustering',
        initLine: `model = AgglomerativeClustering(n_clusters=${Number(hp.k ?? 3)})`,
      };
    default:
      return {
        importLine: 'from sklearn.linear_model import LogisticRegression',
        initLine: 'model = LogisticRegression(max_iter=500)',
      };
  }
}

/**
 * Deterministic generator turning a Phase 04 StudioProject config into
 * readable, equivalent scikit-learn Python code.
 * SECURITY: Never embeds private user dataset rows inside generated code.
 */
export function generateStudioPythonCode(project: StudioProject): GeneratedPythonArtifact {
  const isSample = Boolean(project.sampleDatasetId && SAMPLE_TO_CSV[project.sampleDatasetId]);
  const datasetPath = isSample
    ? SAMPLE_TO_CSV[project.sampleDatasetId!]
    : 'your_dataset.csv';

  const features = project.pipeline.selectedFeatures.length > 0
    ? project.pipeline.selectedFeatures
    : project.trainingConfig.featureColumns;
  const target = project.trainingConfig.targetColumn;
  const problemType = project.trainingConfig.problemType;
  const modelSnippet = getModelSnippet(project);

  const differences: string[] = [
    'Minor metric differences can occur between Learnbit’s JavaScript training engine and scikit-learn due to random seeds, solver tolerances, and tie-breaking.',
    'Generated code uses ColumnTransformer + Pipeline to keep preprocessing fit strictly on training data (zero leakage).',
  ];
  if (!isSample) {
    differences.push(
      'Private uploaded dataset rows are never embedded in generated code. Replace "your_dataset.csv" with your local CSV file path.',
    );
  }
  if (modelSnippet.note) {
    differences.push(modelSnippet.note);
  }
  if (project.pipeline.cleaningSteps.some((s) => s.enabled)) {
    differences.push(
      'Custom Studio cleaning steps (such as outlier capping or expression columns) are summarised as comments so you can verify exact rules in pandas.',
    );
  }

  const cleaningComments = project.pipeline.cleaningSteps
    .filter((s) => s.enabled)
    .map((s) => `# Studio cleaning step: ${s.label} (${s.columns.join(', ') || 'all'})`);

  const numImpStrategy =
    project.pipeline.numericImputation === 'constant'
      ? `strategy='constant', fill_value=${project.pipeline.constantNumericFill}`
      : `strategy='${project.pipeline.numericImputation === 'most-frequent' ? 'most_frequent' : project.pipeline.numericImputation}'`;

  const catImpStrategy =
    project.pipeline.categoricalImputation === 'most-frequent'
      ? `strategy='most_frequent'`
      : `strategy='constant', fill_value=${pyString(project.pipeline.constantCategoryFill || 'missing')}`;

  let scalerImport = '';
  let scalerLine = "'passthrough'";
  if (project.pipeline.scaling === 'standard') {
    scalerImport = 'StandardScaler';
    scalerLine = 'StandardScaler()';
  } else if (project.pipeline.scaling === 'minmax') {
    scalerImport = 'MinMaxScaler';
    scalerLine = 'MinMaxScaler()';
  } else if (project.pipeline.scaling === 'robust') {
    scalerImport = 'RobustScaler';
    scalerLine = 'RobustScaler()';
  }

  const encoderImport =
    project.pipeline.encoding === 'ordinal'
      ? 'OrdinalEncoder'
      : 'OneHotEncoder';
  const encoderLine =
    project.pipeline.encoding === 'ordinal'
      ? "OrdinalEncoder(handle_unknown='use_encoded_value', unknown_value=-1)"
      : "OneHotEncoder(handle_unknown='ignore')";

  const prepImports = [scalerImport, project.pipeline.encoding === 'none' ? '' : encoderImport]
    .filter(Boolean)
    .join(', ');

  const lines: string[] = [
    `# Equivalent scikit-learn pipeline exported from Learnbit ML Studio`,
    `# Project: ${project.name}`,
    `# Task: ${problemType} | Algorithm: ${project.trainingConfig.algorithmId}`,
    `# Note: Private dataset rows are never embedded here.`,
    ``,
    `import pandas as pd`,
    `from sklearn.compose import ColumnTransformer`,
    `from sklearn.impute import SimpleImputer`,
    `from sklearn.pipeline import Pipeline`,
    ...(prepImports ? [`from sklearn.preprocessing import ${prepImports}`] : []),
    modelSnippet.importLine,
  ];

  if (problemType === 'classification') {
    lines.push(
      `from sklearn.model_selection import train_test_split`,
      `from sklearn.metrics import accuracy_score, classification_report, confusion_matrix`,
    );
  } else if (problemType === 'regression') {
    lines.push(
      `from sklearn.model_selection import train_test_split`,
      `from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score`,
    );
  } else {
    lines.push(`from sklearn.metrics import silhouette_score`);
  }

  lines.push(
    ``,
    `# 1. Load dataset`,
    `df = pd.read_csv(${pyString(datasetPath)})`,
    ...cleaningComments,
    ``,
    `# 2. Select features`,
    `feature_cols = [${features.map(pyString).join(', ')}]`,
    `X = df[feature_cols].copy()`,
    `numeric_cols = X.select_dtypes(include=['number']).columns.tolist()`,
    `categorical_cols = [c for c in feature_cols if c not in numeric_cols]`,
    ``,
    `# 3. Leakage-safe preprocessing pipeline`,
    `numeric_pipe = Pipeline([`,
    `    ('imputer', SimpleImputer(${numImpStrategy})),`,
    `    ('scaler', ${scalerLine}),`,
    `])`,
    `categorical_pipe = Pipeline([`,
    `    ('imputer', SimpleImputer(${catImpStrategy})),`,
    ...(project.pipeline.encoding === 'none'
      ? []
      : [`    ('encoder', ${encoderLine}),`]),
    `])`,
    `preprocessor = ColumnTransformer([`,
    `    ('num', numeric_pipe, numeric_cols),`,
    `    ('cat', categorical_pipe, categorical_cols),`,
    `])`,
    ``,
  );

  if (problemType === 'clustering') {
    lines.push(
      `# 4. Fit clustering pipeline`,
      `${modelSnippet.initLine}`,
      `pipeline = Pipeline([`,
      `    ('prep', preprocessor),`,
      `    ('cluster', model),`,
      `])`,
      `labels = pipeline.fit_predict(X)`,
      `df['cluster'] = labels`,
      `print('Cluster counts:')`,
      `print(df['cluster'].value_counts().sort_index())`,
      `transformed = pipeline.named_steps['prep'].transform(X)`,
      `unique_labels = set(labels)`,
      `if len(unique_labels) > 1 and -1 not in unique_labels:`,
      `    print('Silhouette score:', round(silhouette_score(transformed, labels), 3))`,
    );
  } else {
    const testSize = Math.max(0.1, Math.min(0.4, project.split.testRatio || 0.2));
    lines.push(
      `y = df[${pyString(target ?? 'target')}]`,
      ``,
      `# 4. Train / test split`,
      `X_train, X_test, y_train, y_test = train_test_split(`,
      `    X, y, test_size=${testSize.toFixed(2)}, random_state=${project.split.seed}${
        problemType === 'classification' && project.split.strategy === 'stratified'
          ? ', stratify=y'
          : ''
      }`,
      `)`,
      ``,
      `# 5. Train model`,
      `${modelSnippet.initLine}`,
      `pipeline = Pipeline([`,
      `    ('prep', preprocessor),`,
      `    ('model', model),`,
      `])`,
      `pipeline.fit(X_train, y_train)`,
      `preds = pipeline.predict(X_test)`,
      ``,
      `# 6. Evaluate on unseen test split`,
    );

    if (problemType === 'classification') {
      lines.push(
        `print('Test Accuracy:', round(accuracy_score(y_test, preds), 3))`,
        `print('\\nConfusion Matrix:')`,
        `print(confusion_matrix(y_test, preds))`,
        `print('\\nClassification Report:')`,
        `print(classification_report(y_test, preds))`,
      );
    } else {
      lines.push(
        `print('MAE:', round(mean_absolute_error(y_test, preds), 3))`,
        `print('RMSE:', round(root_mean_squared_error(y_test, preds), 3))`,
        `print('R2:', round(r2_score(y_test, preds), 3))`,
      );
    }
  }

  const pythonCode = lines.join('\n');
  const notebookJson = exportScriptToIpynb(
    `${project.name} — Python Code`,
    pythonCode,
    'Generated deterministically from Learnbit ML Studio. Click Run explicitly to execute.',
  );

  return {
    pythonCode,
    notebookJson,
    datasetPath,
    modelSummary: `${project.trainingConfig.algorithmId} (${problemType})`,
    differences,
  };
}
