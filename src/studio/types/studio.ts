export const STUDIO_PROJECT_SCHEMA_VERSION = 1;
export const MODEL_EXPORT_FORMAT_VERSION = 1;

export const STUDIO_LIMITS = {
  maxFileBytes: 20 * 1024 * 1024, // 20 MB
  maxRows: 50_000,
  maxColumns: 100,
  recommendedSampleRows: 5_000,
  maxHierarchicalRows: 250,
} as const;

export type RawCell = string | number | boolean | null | undefined;
export type DataRow = Record<string, RawCell>;

export type ColumnType =
  | 'integer'
  | 'decimal'
  | 'categorical'
  | 'boolean'
  | 'date'
  | 'text'
  | 'identifier'
  | 'empty'
  | 'mixed';

export type ProblemType = 'classification' | 'regression' | 'clustering';

export type WorkspaceMode = 'guided' | 'standard' | 'advanced';

export type StudioStage =
  | 'dataset'
  | 'explore'
  | 'prepare'
  | 'configure'
  | 'train'
  | 'evaluate'
  | 'predict';

export type ClassificationAlgorithmId =
  | 'logistic-regression'
  | 'knn-classifier'
  | 'decision-tree-classifier'
  | 'random-forest-classifier'
  | 'naive-bayes-gaussian'
  | 'linear-svm';

export type RegressionAlgorithmId =
  | 'linear-regression'
  | 'ridge-regression'
  | 'knn-regressor'
  | 'decision-tree-regressor'
  | 'random-forest-regressor';

export type ClusteringAlgorithmId = 'k-means' | 'dbscan' | 'hierarchical';

export type AlgorithmId =
  | ClassificationAlgorithmId
  | RegressionAlgorithmId
  | ClusteringAlgorithmId;

export interface DataColumn {
  name: string;
  originalName: string;
  inferredType: ColumnType;
  overrideType?: ColumnType;
  missingCount: number;
  missingRatio: number;
  uniqueCount: number;
  sampleValues: RawCell[];
}

export interface DatasetSchema {
  columns: DataColumn[];
  rowCount: number;
  columnCount: number;
}

export interface Dataset {
  id: string;
  name: string;
  source: string;
  licence: string;
  isSynthetic: boolean;
  fileType: 'csv' | 'tsv' | 'xlsx' | 'json' | 'sample';
  fileName?: string;
  fileSizeBytes?: number;
  rows: DataRow[];
  columns: DataColumn[];
  missingMarkers: string[];
  importedAt: string;
  sampledFromRows?: number;
}

export interface SampleDatasetMeta {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  rowCount: number;
  featureCount: number;
  problemType: ProblemType;
  suggestedTarget: string | null;
  recommendedAlgorithms: AlgorithmId[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  learningObjectives: string[];
  source: string;
  licence: string;
  isSynthetic: boolean;
  accent: 'mint' | 'peach' | 'lavender' | 'yellow' | 'blue' | 'pink';
  targetUnits?: string;
}

export interface NumericStats {
  count: number;
  missingCount: number;
  missingPct: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  mode: number | null;
  std: number;
  variance: number;
  q1: number;
  q3: number;
  iqr: number;
  histogram: { label: string; start: number; end: number; count: number }[];
}

export interface CategoricalStats {
  count: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  frequencies: { value: string; count: number; pct: number }[];
}

export interface ColumnProfile {
  name: string;
  effectiveType: ColumnType;
  uniqueCount: number;
  missingCount: number;
  missingPct: number;
  numeric?: NumericStats;
  categorical?: CategoricalStats;
}

export interface DataQualityIssue {
  id: string;
  severity: 'info' | 'warning' | 'high';
  category:
    | 'missing'
    | 'duplicate'
    | 'constant'
    | 'whitespace'
    | 'casing'
    | 'high-cardinality'
    | 'identifier'
    | 'imbalance'
    | 'leakage'
    | 'outlier'
    | 'mixed-type';
  column?: string;
  title: string;
  whyItMatters: string;
  suggestedAction: string;
  affectedRowCount: number;
  affectedRowIndices: number[];
}

export type TransformationKind =
  | 'drop-missing-rows'
  | 'drop-columns'
  | 'remove-duplicates'
  | 'trim-whitespace'
  | 'normalize-casing'
  | 'cap-outliers-iqr'
  | 'remove-outliers-iqr'
  | 'replace-value'
  | 'cast-numeric'
  | 'create-expression'
  | 'extract-date-parts'
  | 'log1p-column';

export interface TransformationStep {
  id: string;
  kind: TransformationKind;
  label: string;
  enabled: boolean;
  columns: string[];
  params?: Record<string, string | number | boolean | string[]>;
}

export type ImputationStrategy =
  | 'mean'
  | 'median'
  | 'most-frequent'
  | 'constant'
  | 'missing-category';

export type EncodingStrategy = 'one-hot' | 'ordinal' | 'none';
export type ScalingStrategy = 'standard' | 'minmax' | 'robust' | 'none';

export interface PipelineConfig {
  selectedFeatures: string[];
  targetColumn: string | null;
  numericImputation: Exclude<ImputationStrategy, 'missing-category'>;
  categoricalImputation: 'most-frequent' | 'missing-category' | 'constant';
  constantNumericFill: number;
  constantCategoryFill: string;
  encoding: EncodingStrategy;
  ordinalOrders?: Record<string, string[]>;
  scaling: ScalingStrategy;
  cleaningSteps: TransformationStep[];
}

export interface FittedColumnTransform {
  name: string;
  effectiveType: ColumnType;
  numericFill?: number;
  categoryFill?: string;
  categories?: string[];
  encoding?: EncodingStrategy;
  mean?: number;
  std?: number;
  min?: number;
  max?: number;
  median?: number;
  iqr?: number;
}

export interface FittedPipeline {
  version: number;
  config: PipelineConfig;
  featureNamesOut: string[];
  columnTransforms: Record<string, FittedColumnTransform>;
  labelMapping?: {
    classes: string[];
    classToIndex: Record<string, number>;
  };
  inputFeatureTypes: Record<string, ColumnType>;
  warnings: string[];
}

export type SplitStrategy = 'random' | 'stratified' | 'chronological' | 'group';

export interface SplitConfig {
  trainRatio: number;
  valRatio: number;
  testRatio: number;
  seed: number;
  strategy: SplitStrategy;
  groupColumn?: string;
  cvFolds?: number;
}

export interface DatasetSplitIndices {
  train: number[];
  val: number[];
  test: number[];
  warnings: string[];
}

export interface HyperparameterValue {
  [key: string]: number | string | boolean;
}

export interface TrainingConfiguration {
  problemType: ProblemType;
  algorithmId: AlgorithmId;
  targetColumn: string | null;
  featureColumns: string[];
  hyperparameters: HyperparameterValue;
  split: SplitConfig;
  pipeline: PipelineConfig;
  positiveClass?: string;
}

export interface SerializedDecisionNode {
  isLeaf: boolean;
  value?: number; // class index or regression value
  counts?: number[];
  featureIdx?: number;
  threshold?: number;
  impurity: number;
  n: number;
  left?: SerializedDecisionNode;
  right?: SerializedDecisionNode;
}

export interface ModelArtifact {
  formatVersion: number;
  id: string;
  name: string;
  problemType: ProblemType;
  algorithmId: AlgorithmId;
  algorithmLabel: string;
  createdAt: string;
  trainingTimeMs: number;
  hyperparameters: HyperparameterValue;
  pipeline: FittedPipeline;
  targetColumn: string | null;
  targetUnits?: string;
  classes?: string[];
  positiveClass?: string;
  datasetMeta: {
    datasetId: string;
    datasetName: string;
    datasetVersion: string;
    trainRows: number;
    valRows: number;
    testRows: number;
    featureCount: number;
  };
  parameters: Record<string, unknown>;
  lossHistory?: { iteration: number; loss: number }[];
  warnings: string[];
  includesTrainingRows: boolean;
  evaluation?: EvaluationBundle;
}

export interface ConfusionMatrixData {
  labels: string[];
  counts: number[][];
  rowIndices: number[][][]; // original dataset indices per cell [actual][pred]
}

export interface ClassificationMetrics {
  accuracy: number;
  precisionMacro: number;
  recallMacro: number;
  f1Macro: number;
  precisionWeighted: number;
  recallWeighted: number;
  f1Weighted: number;
  perClass: {
    label: string;
    precision: number;
    recall: number;
    f1: number;
    support: number;
  }[];
  confusionMatrix: ConfusionMatrixData;
  rocCurve?: { fpr: number; tpr: number; threshold: number }[];
  rocAuc?: number | null;
  prCurve?: { recall: number; precision: number; threshold: number }[];
  baselineMajorityLabel: string;
  baselineMajorityAccuracy: number;
  positiveClass?: string;
  binaryBreakdown?: { tp: number; tn: number; fp: number; fn: number };
}

export interface RegressionMetrics {
  mae: number;
  mse: number;
  rmse: number;
  r2: number | null;
  baselineMeanRmse: number;
  baselineMeanMae: number;
  baselineMedianMae: number;
  actualVsPredicted: {
    rowIndex: number;
    actual: number;
    predicted: number;
    residual: number;
  }[];
  largestErrors: {
    rowIndex: number;
    actual: number;
    predicted: number;
    absError: number;
  }[];
}

export interface ClusteringMetrics {
  clusterCount: number;
  noiseCount: number;
  inertia: number | null;
  silhouetteScore: number | null;
  clusterSizes: { cluster: string; count: number; pct: number }[];
  points2D: {
    rowIndex: number;
    x: number;
    y: number;
    cluster: number;
    xLabel: string;
    yLabel: string;
    isProjected: boolean;
  }[];
  representatives: { cluster: string; rowIndex: number; preview: DataRow }[];
}

export interface EvaluationResult {
  splitLabel: 'train' | 'validation' | 'test' | 'full';
  sampleCount: number;
  problemType: ProblemType;
  predictionTimeMs: number;
  classification?: ClassificationMetrics;
  regression?: RegressionMetrics;
  clustering?: ClusteringMetrics;
  warnings: string[];
}

export interface EvaluationBundle {
  train: EvaluationResult;
  validation?: EvaluationResult;
  test?: EvaluationResult;
}

export interface PredictionResult {
  rowInput: DataRow;
  predictedLabel: string | number;
  rawScores?: { label: string; score: number }[];
  probabilities?: { label: string; probability: number }[];
  warnings: string[];
  explanation?: LocalExplanation;
}

export interface LocalExplanation {
  method: string;
  summary: string;
  items: { feature: string; value: string; contribution: number; note?: string }[];
  decisionPath?: string[];
  neighbors?: { rowIndex: number; distance: number; label: string; preview: DataRow }[];
  treeVotes?: { label: string; count: number }[];
}

export interface GlobalImportanceItem {
  feature: string;
  importance: number;
  method: 'permutation' | 'coefficient-magnitude' | 'tree-impurity';
}

export interface AutoMLTrial {
  id: string;
  algorithmId: AlgorithmId;
  algorithmLabel: string;
  hyperparameters: HyperparameterValue;
  metricName: string;
  validationScore: number;
  trainingTimeMs: number;
  status: 'completed' | 'failed';
  error?: string;
}

export interface ExperimentRun {
  id: string;
  name: string;
  createdAt: string;
  algorithmId: AlgorithmId;
  algorithmLabel: string;
  problemType: ProblemType;
  hyperparameters: HyperparameterValue;
  trainingTimeMs: number;
  validationMetrics: Record<string, number | null>;
  model: ModelArtifact;
}

export interface StudioProject {
  schemaVersion: number;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  currentStage: StudioStage;
  workspaceMode: WorkspaceMode;
  datasetMeta: Omit<Dataset, 'rows'>;
  saveCustomDatasetLocally: boolean;
  datasetVersion: string;
  sampleDatasetId?: string;
  pipeline: PipelineConfig;
  split: SplitConfig;
  trainingConfig: TrainingConfiguration;
  activeModel?: ModelArtifact;
  modelStaleReason?: string | null;
  experimentRuns: ExperimentRun[];
  guidedProjectId?: string;
  completedCheckpoints?: string[];
  columnTypeOverrides?: Record<string, ColumnType>;
}

export interface GuidedCheckpoint {
  id: string;
  label: string;
  hint: string;
  checkDescription: string;
}

export interface GuidedMiniProject {
  id: string;
  number: string;
  title: string;
  datasetId: string;
  problemType: ProblemType;
  targetColumn: string | null;
  recommendedAlgorithm: AlgorithmId;
  problemStatement: string;
  learningObjectives: string[];
  steps: { title: string; instruction: string; stage: StudioStage }[];
  checkpoints: GuidedCheckpoint[];
  expectedInterpretation: string;
  relatedLessonRoute: string;
  relatedVisualiserRoute: string;
  accent: 'mint' | 'peach' | 'lavender' | 'yellow' | 'blue';
}
