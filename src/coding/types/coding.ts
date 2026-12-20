export type CodingDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type CodingTrackId =
  | 'foundations'
  | 'numpy'
  | 'pandas'
  | 'visualisation'
  | 'ml';

export type PythonPackageName =
  | 'numpy'
  | 'pandas'
  | 'matplotlib'
  | 'scikit-learn'
  | 'scipy';

export type RuntimeStatus =
  | 'idle'
  | 'loading-runtime'
  | 'loading-packages'
  | 'ready'
  | 'running'
  | 'error'
  | 'stopped';

export interface DataFramePreview {
  name: string;
  columns: string[];
  rows: (string | number | boolean | null)[][];
  totalRows: number;
  totalCols: number;
  truncated: boolean;
  csv: string;
}

export interface MatplotlibFigure {
  index: number;
  mimeType: 'image/png';
  base64: string;
  width: number;
  height: number;
}

export interface PythonErrorInfo {
  type: string;
  message: string;
  line: number | null;
  traceback: string;
}

export interface TestCaseResult {
  name: string;
  passed: boolean;
  message: string;
}

export interface ExecutionResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  lastValue: string | null;
  dataframes: DataFramePreview[];
  figures: MatplotlibFigure[];
  error: PythonErrorInfo | null;
  durationMs: number;
  loadedPackages: PythonPackageName[];
  truncatedStdout: boolean;
  truncatedStderr: boolean;
  cancelled?: boolean;
  timedOut?: boolean;
  testResults?: TestCaseResult[];
}

export interface LineExplanation {
  lineNumber: number;
  code: string;
  en: string;
  hinglish: string;
  concept?: string;
}

export interface ExplanationResult {
  source: 'curated' | 'heuristic';
  summaryEn: string;
  summaryHinglish: string;
  lines: LineExplanation[];
  variables: string[];
  commonMistakes: string[];
}

export interface FriendlyErrorExplanation {
  errorType: string;
  line: number | null;
  titleEn: string;
  summaryEn: string;
  fixEn: string;
  titleHinglish: string;
  summaryHinglish: string;
  fixHinglish: string;
  rawMessage: string;
  traceback: string;
}

export interface CodingTestAssertion {
  name: string;
  code: string;
  failureHint: string;
}

export interface CodingExercise {
  id: string;
  number: string;
  track: CodingTrackId;
  levelLabel: string;
  difficulty: CodingDifficulty;
  title: string;
  objective: string;
  problemStatement: string;
  starterCode: string;
  predictPrompt?: string;
  modifyPrompt?: string;
  hints: string[];
  solutionCode: string;
  tests: CodingTestAssertion[];
  relatedLessonRoute: string;
  relatedLessonTitle: string;
  hinglishSummary: string;
  packages: PythonPackageName[];
  datasets?: string[];
  curatedExplanations: {
    lineContains: string;
    en: string;
    hinglish: string;
    concept?: string;
  }[];
  commonMistakes: string[];
}

export interface ProjectStep {
  id: string;
  number: string;
  title: string;
  objective: string;
  explanation: string;
  starterCode: string;
  hints: string[];
  solutionCode: string;
  checkCode?: string;
  checkDescription?: string;
  datasets?: string[];
  packages: PythonPackageName[];
}

export interface GuidedPythonProject {
  id: string;
  number: string;
  title: string;
  shortDescription: string;
  difficulty: CodingDifficulty;
  estimatedMinutes: number;
  problemType: 'classification' | 'regression' | 'clustering' | 'recommendation' | 'nlp' | 'eda';
  datasetLabel: string;
  datasetSource: string;
  datasetNotice: string;
  datasets: string[];
  packages: PythonPackageName[];
  learningObjectives: string[];
  prerequisites: string[];
  relatedStudioProjectId?: string;
  relatedLessonRoute: string;
  finalChallenge: string;
  limitations: string[];
  steps: ProjectStep[];
}

export interface SavedScript {
  id: string;
  title: string;
  code: string;
  createdAt: string;
  updatedAt: string;
  sourceLabel?: string;
}

export type NotebookCellType = 'code' | 'markdown';

export interface NotebookCell {
  id: string;
  type: NotebookCellType;
  source: string;
  executionCount: number | null;
  lastRunSource: string | null;
  output: ExecutionResult | null;
  collapsed: boolean;
}

export interface SavedNotebook {
  id: string;
  title: string;
  cells: NotebookCell[];
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseProgress {
  exerciseId: string;
  attempted: boolean;
  completed: boolean;
  lastCode: string;
  attempts: number;
  updatedAt: string;
}

export interface ProjectProgress {
  projectId: string;
  completedStepIds: string[];
  currentStepIndex: number;
  stepCode: Record<string, string>;
  completed: boolean;
  updatedAt: string;
}

export interface UnfinishedActivity {
  kind: 'playground' | 'exercise' | 'project' | 'notebook';
  id: string;
  title: string;
  route: string;
  subtitle: string;
  updatedAt: string;
}

export interface CodingProgressSnapshot {
  attemptedExercises: number;
  completedExercises: number;
  totalExercises: number;
  validatedChallenges: number;
  completedProjects: number;
  totalProjects: number;
  savedScriptsCount: number;
  savedNotebooksCount: number;
  unfinishedActivity: UnfinishedActivity | null;
}

export interface RuntimeStatusEvent {
  status: RuntimeStatus;
  message: string;
  packages?: PythonPackageName[];
}
