export type VisualiserSlug =
  | 'linear-regression'
  | 'logistic-regression'
  | 'knn'
  | 'decision-tree'
  | 'random-forest'
  | 'k-means'
  | 'svm'
  | 'naive-bayes'
  | 'gradient-descent'
  | 'neural-network'
  | 'convolution'
  | 'pca'
  | 'reinforcement-learning'
  | 'attention'
  | 'mathematics';

export type VisualiserCategory =
  | 'Mathematics'
  | 'Regression'
  | 'Classification'
  | 'Clustering'
  | 'Dimensionality Reduction'
  | 'Neural Networks'
  | 'Computer Vision'
  | 'Reinforcement Learning'
  | 'Language Models';

export type VisualiserDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type LearningMode = 'understand' | 'experiment' | 'deep-dive';

export type PlaybackSpeed = 0.25 | 0.5 | 1 | 1.5 | 2 | 4;

export interface SimulationStep<TState> {
  stepIndex: number;
  iteration: number;
  title: string;
  explanation: string;
  hinglishExplanation?: string;
  parameters: Record<string, string | number | boolean>;
  calculatedValues: Record<string, string | number>;
  highlightedIds?: string[];
  terminated: boolean;
  terminationReason?: 'converged' | 'max-iterations' | 'diverged' | 'completed';
  state: TState;
}

export interface RelatedLessonRef {
  moduleId: string;
  lessonId: string;
  title: string;
  moduleNumber: string;
}

export interface VisualiserChallengeSpec {
  id: string;
  title: string;
  objective: string;
  hinglishObjective?: string;
  hint: string;
  successDescription: string;
}

export interface VisualiserDeepDiveMeta {
  formulaTitle: string;
  formulaExpression: string;
  variables: { symbol: string; meaning: string }[];
  pseudocode: string[];
  pythonSnippet: string;
  limitations: string[];
  complexity: string;
}

export interface VisualiserCatalogEntry {
  slug: VisualiserSlug;
  route: string;
  name: string;
  titleBefore: string;
  titleAccent: string;
  titleAfter?: string;
  category: VisualiserCategory;
  difficulty: VisualiserDifficulty;
  estimatedMinutes: number;
  oneLineExplanation: string;
  hinglishExplanation: string;
  objective: string;
  modelTypeTag:
    | 'Interactive Numerical Simulation'
    | 'Trained Soft-Margin Solver'
    | 'Trained Browser Classifier'
    | 'Educational Numerical Example'
    | 'Mathematical Explorer';
  accent: 'mint' | 'peach' | 'lavender' | 'yellow' | 'blue' | 'pink';
  relatedLessons: RelatedLessonRef[];
  glossaryTermIds: string[];
  challenges: VisualiserChallengeSpec[];
  deepDive: VisualiserDeepDiveMeta;
  hasPlaybackEngine: boolean;
  hasWhatIf: boolean;
  hasComparison: boolean;
}

export interface SavedSimulationSnapshot {
  id: string;
  slug: VisualiserSlug;
  label: string;
  createdAt: string;
  parameters: Record<string, string | number | boolean>;
  metrics: Record<string, string | number>;
}

export interface VisualiserStorageState {
  version: 1;
  bookmarkedSlugs: VisualiserSlug[];
  recentlyExploredSlugs: VisualiserSlug[];
  completedChallengeIds: string[];
  preferredMode: LearningMode;
  snapshots: SavedSimulationSnapshot[];
}
