export type TutorLanguage = 'english' | 'hinglish';
export type TutorDepth = 'beginner' | 'intermediate' | 'advanced';
export type TutorPageType =
  | 'home'
  | 'learn'
  | 'lesson'
  | 'visualiser'
  | 'playground'
  | 'studio'
  | 'quiz'
  | 'revision'
  | 'interview'
  | 'progress'
  | 'general';

export type HintLevel = 1 | 2 | 3 | 4;

export interface CurriculumRef {
  id: string;
  title: string;
  route: string;
  kind: 'module' | 'lesson' | 'glossary' | 'visualiser' | 'experiment' | 'coding' | 'tool';
  summary: string;
  badge: string;
}

export interface TutorContext {
  pageType: TutorPageType;
  route?: string;
  moduleId?: string;
  moduleTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  algorithm?: string;
  language: TutorLanguage;
  experienceLevel: TutorDepth;
  learningObjective?: string;
  parameters?: Record<string, string | number | boolean | null>;
  metrics?: Record<string, string | number | boolean | null>;
  /** Only populated when student explicitly previews & approves sharing a code excerpt */
  codeSnippet?: string;
  errorMessage?: string;
  outputExcerpt?: string;
  contextDetached?: boolean;
}

export interface PendingCodeShare {
  mode: 'explain_code' | 'explain_error' | 'review_solution' | 'explain_output' | 'hint';
  prompt: string;
  codeSnippet: string;
  errorMessage?: string;
  outputExcerpt?: string;
  taskDescription?: string;
  hintLevel?: HintLevel;
  redactedCount: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  status?: 'ok' | 'unavailable' | 'error' | 'stopped';
  feedback?: 'helpful' | 'unhelpful' | null;
  resources?: CurriculumRef[];
  codeBlockOnly?: string;
  hintLevel?: HintLevel;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  language: TutorLanguage;
  messages: ChatMessage[];
}

export interface TutorPreferences {
  language: TutorLanguage;
  experienceLevel: TutorDepth;
  cloudHistoryEnabled: boolean;
}

export interface BucketQuota {
  used: number;
  limit: number;
  remaining: number;
}

export interface TutorUsage {
  dateUtc: string;
  resetsAtUtc: string;
  tier: 'authenticated';
  persistenceMode: 'file' | 'memory';
  chat: BucketQuota;
  practice: BucketQuota;
  interview: BucketQuota;
}

export type PracticeQuestionType =
  | 'mixed'
  | 'mcq'
  | 'true_false'
  | 'numerical'
  | 'scenario'
  | 'predict_output'
  | 'identify_mistake';

export interface GeneratedPracticeQuestion {
  id: string;
  type: Exclude<PracticeQuestionType, 'mixed'>;
  topic: string;
  difficulty: TutorDepth;
  question: string;
  options: string[];
  correctAnswer: string;
  correctIndex: number;
  explanation: string;
  hint: string;
  isAiGenerated: boolean;
}

export interface PracticeGenerationConfig {
  topic: string;
  difficulty: TutorDepth;
  count: 5 | 10 | 15;
  questionType: PracticeQuestionType;
  language: TutorLanguage;
}

export type InterviewTrack =
  | 'Beginner Machine Learning'
  | 'Intermediate Machine Learning'
  | 'Advanced Machine Learning'
  | 'College Viva Preparation'
  | 'Data Science Internship'
  | 'Python & ML Foundations';

export interface InterviewFeedback {
  accuracyScore: number;
  clarityScore: number;
  strengths: string[];
  missingPoints: string[];
  improvedAnswer: string;
  encouragement: string;
}

export interface InterviewTurn {
  questionNumber: number;
  question: string;
  answer: string;
  feedback?: InterviewFeedback;
}

export interface RevisionRecommendation {
  id: string;
  moduleId: string;
  moduleTitle: string;
  lessonId?: string;
  lessonTitle?: string;
  route: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  kind: 'missed_quiz' | 'in_progress' | 'spaced_review' | 'foundational';
}
