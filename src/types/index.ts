export type ThemeMode = 'light' | 'dark';

export type ModelAssetFormat = 'json-weights' | 'tfjs-graph' | 'math-kernel';

export type ModelAvailabilityStatus =
  | 'unavailable'
  | 'loading'
  | 'ready'
  | 'error';

export interface ModelAssetDescriptor {
  id: string;
  name: string;
  version: string;
  format: ModelAssetFormat;
  assetUrl: string;
  expectedSizeKb: number;
  phaseTarget: 'Phase 02' | 'Phase 03';
  description: string;
}

export interface ModelServiceState<TOutput> {
  status: ModelAvailabilityStatus;
  descriptor: ModelAssetDescriptor;
  lastError: string | null;
  result: TOutput | null;
}

export interface ModelService<TInput, TOutput> {
  readonly descriptor: ModelAssetDescriptor;
  isAvailable(): boolean;
  loadAsset(): Promise<void>;
  predict(input: TInput): Promise<TOutput>;
  dispose(): void;
}

export type ExperimentSlug =
  | 'movie-recommendation'
  | 'spam-detection'
  | 'digit-recognition';

export interface ExperimentMeta {
  slug: ExperimentSlug;
  route: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  algorithm: string;
  inputType: string;
  expectedOutput: string;
  datasetName: string;
  datasetSizeInfo: string;
  learnsFrom: string[];
  howItWorksSteps: {
    step: string;
    detail: string;
  }[];
  limitations: string[];
}

export interface MovieItem {
  id: string;
  title: string;
  year: number;
  genres: string[];
  director: string;
  themes: string[];
  synopsis: string;
}

export interface MovieRecommendationInput {
  selectedMovieIds: string[];
  genreWeight: number;
  themeWeight: number;
  recencyBias: number;
  topK: number;
}

export interface MovieRecommendationResult {
  recommendations: {
    movie: MovieItem;
    similarityScore: number;
    matchedFeatures: string[];
  }[];
}

export interface SpamSample {
  id: string;
  label: string;
  category:
    | 'Promotional Offer'
    | 'Prize Notification'
    | 'College Announcement'
    | 'Personal Message'
    | 'Delivery Update'
    | 'Bank Notification'
    | 'Job Offer'
    | 'Suspicious Link';
  text: string;
}

export interface SpamDetectionInput {
  message: string;
}

export interface SpamDetectionResult {
  label: 'spam' | 'ham';
  probability: number;
  influentialTokens: {
    token: string;
    weight: number;
    direction: 'spam' | 'ham';
  }[];
}

export interface DigitRecognitionInput {
  pixels28x28: number[];
}

export interface DigitRecognitionResult {
  predictedDigit: number;
  probabilities: number[];
}

export type PointClass = 'red' | 'blue';

export interface PlaygroundPoint {
  id: string;
  x: number;
  y: number;
  label: PointClass;
}

export interface PlaygroundPreset {
  id: string;
  name: string;
  description: string;
  points: Omit<PlaygroundPoint, 'id'>[];
}

export interface KnnModelInput {
  trainingPoints: PlaygroundPoint[];
  queryPoint: { x: number; y: number };
  k: number;
}

export interface KnnPredictionResult {
  predictedClass: PointClass;
  neighbors: { point: PlaygroundPoint; distance: number }[];
}

export type LessonInteractiveType =
  | 'ml-vs-rules'
  | 'dataset-split'
  | 'features-labels'
  | 'training-loop'
  | 'model-vs-algo'
  | 'prediction-confidence'
  | 'testing-unseen'
  | 'accuracy-imbalance'
  | 'overfitting-curve'
  | 'data-quality'
  | 'supervised-unsupervised'
  | 'classification-regression';

export interface LessonCheckQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonModule {
  id: string;
  order: number;
  title: string;
  summary: string;
  keyTakeaway: string;
  explanation: string[];
  everydayExample: {
    title: string;
    scenario: string;
  };
  technicalNote?: string;
  interactiveType?: LessonInteractiveType;
  checkQuestion?: LessonCheckQuestion;
}

export interface WorkflowStep {
  id: string;
  stepNumber: number;
  title: string;
  shortDesc: string;
  fullExplanation: string;
  practicalExample: string;
  keyQuestion: string;
}

export interface AiHierarchyLayer {
  id: 'ai' | 'ml' | 'dl';
  name: string;
  shortLabel: string;
  definition: string;
  howItWorks: string;
  examples: string[];
}

export interface QuizQuestionDraft {
  id: string;
  topic: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string | null;
  explanation: string;
  misconception?: string;
  suggestedLessonId?: string;
}

export interface QuizTopicStat {
  topic: string;
  correct: number;
  total: number;
}

export interface QuizAttemptRecord {
  id: string;
  completedAtIso: string;
  totalQuestions: number;
  correctCount: number;
  answers: Record<string, string>;
  mode?: 'quick' | 'full' | 'retry';
  topicBreakdown?: QuizTopicStat[];
}

export interface LearningProgressState {
  completedLessonIds: string[];
  lastVisitedLessonId: string | null;
  updatedAtIso: string;
}

export type GuidedStepId =
  | 'basics'
  | 'digits'
  | 'spam'
  | 'movies'
  | 'classifier'
  | 'quiz';

export interface GuidedStepMeta {
  id: GuidedStepId;
  number: string;
  title: string;
  objective: string;
  route: string;
}

export type ExperimentType = 'digit' | 'spam' | 'movie' | 'knn' | 'train';

export interface ExperimentHistoryRecord {
  id: string;
  type: ExperimentType;
  timestamp: string;
  inputSummary: string;
  prediction: string;
  score: number | null;
  comparisonSummary?: string;
  feedback?: 'correct' | 'incorrect';
  rawInputOptIn?: boolean;
  imageDataUrl?: string;
  processedImageDataUrl?: string;
}

export type FruitCategory = 'Apple' | 'Orange';

export interface FruitSample {
  id: string;
  weightGrams: number;
  sweetness: number;
  label: FruitCategory;
  isMislabeled?: boolean;
}

export interface FruitTrainingEpoch {
  epoch: number;
  loss: number;
  trainAccuracy: number;
}

export interface TrainedFruitModel {
  weights: [number, number];
  bias: number;
  meanWeight: number;
  stdWeight: number;
  meanSweetness: number;
  stdSweetness: number;
  epochs: FruitTrainingEpoch[];
  trainCount: number;
  testCount: number;
  trainAccuracy: number;
  testAccuracy: number | null;
  testNote: string;
  seed: number;
}
