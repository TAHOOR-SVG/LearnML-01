export type LearningLanguage = 'en' | 'hinglish';

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type ModuleCategoryAccent =
  | 'mint'
  | 'peach'
  | 'lavender'
  | 'blue'
  | 'yellow'
  | 'rose';

export type ExperienceLevel =
  | 'beginner'
  | 'familiar'
  | 'python-data'
  | 'practitioner';

export type LearningObjectiveGoal =
  | 'understand-ml'
  | 'data-scientist'
  | 'build-projects'
  | 'college-exams'
  | 'internships-interviews'
  | 'improve-skills';

export type LearningPreferenceStyle =
  | 'visual'
  | 'practical'
  | 'math'
  | 'coding'
  | 'balanced';

export interface OnboardingPreferences {
  completed: boolean;
  skipped: boolean;
  experienceLevel: ExperienceLevel;
  objective: LearningObjectiveGoal;
  dailyMinutes: number;
  language: LearningLanguage;
  styles: LearningPreferenceStyle[];
  updatedAtIso: string;
}

export interface GeneratedRoadmap {
  recommendedStartModuleId: string;
  recommendedSequenceIds: string[];
  firstLessonId: string;
  weeklyMinutes: number;
  estimatedTotalMinutes: number;
  estimatedWeeks: number;
  practicalActivities: { title: string; route: string; reason: string }[];
  revisionFrequencyLabel: string;
  rationale: string[];
}

export interface MathSymbolDesc {
  symbol: string;
  meaning: string;
}

export interface FormulaSection {
  title: string;
  expression: string;
  symbols: MathSymbolDesc[];
  workedExample: {
    inputs: string;
    steps: string[];
    result: string;
    interpretation: string;
  };
}

export interface PythonCodeSection {
  title: string;
  code: string;
  lineByLine: { line: string; explanation: string }[];
  expectedOutput: string;
  note?: string;
}

export type ExerciseItem =
  | {
      id: string;
      kind: 'predict-output';
      concept: string;
      difficulty: DifficultyLevel;
      prompt: string;
      codeOrSetup: string;
      options: { id: string; text: string }[];
      correctOptionId: string;
      hint: string;
      explanation: string;
    }
  | {
      id: string;
      kind: 'numeric';
      concept: string;
      difficulty: DifficultyLevel;
      prompt: string;
      context?: string;
      expectedValue: number;
      tolerance: number;
      unit?: string;
      hint: string;
      explanation: string;
    }
  | {
      id: string;
      kind: 'matching';
      concept: string;
      difficulty: DifficultyLevel;
      prompt: string;
      pairs: { id: string; left: string; right: string }[];
      hint: string;
      explanation: string;
    }
  | {
      id: string;
      kind: 'ordering';
      concept: string;
      difficulty: DifficultyLevel;
      prompt: string;
      correctOrder: string[];
      hint: string;
      explanation: string;
    };

export type QuestionKind =
  | 'multiple-choice'
  | 'true-false'
  | 'scenario'
  | 'identify-mistake'
  | 'predict-output';

export interface KnowledgeCheckItem {
  id: string;
  kind: QuestionKind;
  concept: string;
  difficulty: DifficultyLevel;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
  misconception?: string;
  lessonRef: { moduleId: string; lessonId: string };
}

export type InteractiveSimulationKey =
  | 'ai-ml-dl-hierarchy'
  | 'rules-vs-ml-classifier'
  | 'problem-needs-ml'
  | 'python-predict-trace'
  | 'stats-live-explorer'
  | 'vector-direction-explorer'
  | 'probability-dice-explorer'
  | 'slope-gradient-explorer'
  | 'dataset-table-explorer'
  | 'preprocessing-workbench'
  | 'confusion-matrix-lab'
  | 'clustering-kmeans-demo'
  | 'artificial-neuron-lab'
  | 'nlp-tokenizer-lab'
  | 'vision-pixel-filter-lab'
  | 'genai-attention-tokens'
  | 'rl-gridworld-demo'
  | 'mlops-drift-pipeline';

export interface CurriculumReference {
  title: string;
  source: string;
  url: string;
}

export interface ExperimentLinkRef {
  title: string;
  route: string;
  description: string;
  ctaLabel: string;
}

export interface CurriculumLesson {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  durationMinutes: number;
  difficulty: DifficultyLevel;
  objective: string;
  openingQuestion: string;
  explanation: string[];
  analogy: {
    title: string;
    scenario: string;
  };
  howItWorksSteps: string[];
  simulationKey?: InteractiveSimulationKey;
  workedExample?: {
    title: string;
    steps: string[];
    conclusion: string;
  };
  formula?: FormulaSection;
  pythonExample?: PythonCodeSection;
  commonMistake: {
    title: string;
    mistake: string;
    correction: string;
  };
  exercise?: ExerciseItem;
  knowledgeChecks: KnowledgeCheckItem[];
  keyTakeaway: string;
  glossaryTerms: string[];
  experimentLink?: ExperimentLinkRef;
  references: CurriculumReference[];
}

export interface ModuleMetadata {
  id: string;
  number: string;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  prerequisiteIds: string[];
  accent: ModuleCategoryAccent;
  learningObjectives: string[];
  lessonSummaries: {
    id: string;
    order: number;
    title: string;
    durationMinutes: number;
    difficulty: DifficultyLevel;
    keywords: string[];
  }[];
  relatedExperiment?: ExperimentLinkRef;
  nextModuleId: string | null;
}

export interface CurriculumModule extends ModuleMetadata {
  lessons: CurriculumLesson[];
  moduleAssessment: KnowledgeCheckItem[];
  references: CurriculumReference[];
}

export interface HinglishLessonTranslation {
  title?: string;
  openingQuestion: string;
  explanation: string[];
  analogy?: {
    title: string;
    scenario: string;
  };
  howItWorksSteps?: string[];
  commonMistake?: {
    title: string;
    mistake: string;
    correction: string;
  };
  keyTakeaway: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  category:
    | 'Foundations'
    | 'Data & Math'
    | 'Algorithms'
    | 'Evaluation'
    | 'Deep Learning & NLP'
    | 'Vision, GenAI & RL'
    | 'Deployment & Ethics';
  definition: string;
  example?: string;
  formula?: string;
  hinglish?: string;
  relatedIds: string[];
  lessonLink: { moduleId: string; lessonId: string; label: string };
}

export interface LessonBookmark {
  id: string;
  kind: 'lesson' | 'glossary' | 'formula';
  title: string;
  subtitle: string;
  route: string;
  formulaExpression?: string;
  savedAtIso: string;
}

export interface StudyNote {
  id: string;
  moduleId: string;
  moduleTitle: string;
  lessonId?: string;
  lessonTitle?: string;
  content: string;
  updatedAtIso: string;
}

export interface RevisionScheduleItem {
  questionId: string;
  concept: string;
  moduleId: string;
  lessonId: string;
  intervalDays: 1 | 3 | 7 | 14 | 30;
  nextDueIso: string;
  lastPracticedIso: string;
  mistakeCount: number;
  streak: number;
}

export interface AssessmentAttempt {
  id: string;
  scope: 'module' | 'cumulative' | 'revision';
  moduleId?: string;
  title: string;
  completedAtIso: string;
  correctCount: number;
  totalQuestions: number;
  incorrectQuestionIds: string[];
}

export interface AcademyProgressState {
  version: number;
  startedLessonKeys: string[];
  completedLessonKeys: string[];
  completedExerciseIds: string[];
  answeredCheckResults: Record<
    string,
    {
      correct: boolean;
      attempts: number;
      lastAnsweredIso: string;
      moduleId: string;
      lessonId: string;
      concept: string;
    }
  >;
  assessmentAttempts: AssessmentAttempt[];
  lastVisited: { moduleId: string; lessonId: string } | null;
  language: LearningLanguage;
  activeLearningSeconds: number;
  recentGlossaryIds: string[];
  updatedAtIso: string;
}
