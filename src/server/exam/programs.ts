import { CURRICULUM_MODULES_META } from '../../learning/curriculum';
import type {
  ExamTopicQuota,
  MandatoryActivityDefinition,
  PublicProgramSummary,
} from '../../shared/certificationTypes';

export const ML_FOUNDATIONS_COURSE_ID = 'ml-foundations-and-applications';
export const EXAM_CONFIG_VERSION = 'v1.0.0';
export const CERTIFICATE_TEMPLATE_VERSION = 'v3.0.0';

const COURSE_ID_ALIASES: Record<string, string> = {
  'ml-foundations-and-applications': ML_FOUNDATIONS_COURSE_ID,
  'ml-foundations': ML_FOUNDATIONS_COURSE_ID,
  'machine-learning-foundations': ML_FOUNDATIONS_COURSE_ID,
  'machine-learning-foundations-and-applications': ML_FOUNDATIONS_COURSE_ID,
  'learnml-ml-foundations': ML_FOUNDATIONS_COURSE_ID,
  'learnbit-ml-foundations': ML_FOUNDATIONS_COURSE_ID,
};

export function canonicalizeCourseId(raw: string): string {
  const cleaned = String(raw || '').trim().toLowerCase();
  return COURSE_ID_ALIASES[cleaned] || cleaned;
}

export const CERT_ISSUER_NAME = 'Learnbit';
export const CERT_ISSUER_SIGNATORY = 'Tahoor Mulla';
export const CERT_ISSUER_TITLE = 'Creator & Developer, Learnbit';
export const CERT_DISCLAIMER =
  'Issued by Learnbit to recognise demonstrated proficiency through its final assessment.';
export const UNPROCTORED_EXAM_NOTICE =
  'Online unproctored examination completed under the Learnbit student honour pledge.';

export const PASSING_SCORE_PERCENT = 80;
export const MARKS_PER_QUESTION = 2;
export const EXAM_TOTAL_QUESTIONS = 50;
export const EXAM_TOTAL_MARKS = EXAM_TOTAL_QUESTIONS * MARKS_PER_QUESTION;
export const EXAM_DURATION_MINUTES = 60;
export const RETEST_COOLDOWN_MINUTES = 30;
export const RETEST_COOLDOWN_MS = RETEST_COOLDOWN_MINUTES * 60 * 1000;
export const RETEST_COOLDOWN_HOURS = RETEST_COOLDOWN_MINUTES / 60;
export const MAX_ATTEMPTS_PER_24H = 3;
export const ATTEMPT_WINDOW_24H_MS = 24 * 60 * 60 * 1000;

export const EXAM_TOPIC_QUOTAS: ExamTopicQuota[] = [
  {
    topicId: 'fundamentals',
    label: 'AI & ML Fundamentals',
    total: 5,
    beginner: 2,
    intermediate: 2,
    advanced: 1,
    moduleIds: ['m01-intro-ai', 'm04-understanding-data'],
    recommendedRoute: '/learn/m01-intro-ai/what-is-ai',
  },
  {
    topicId: 'python-data',
    label: 'Python & Data Handling',
    total: 5,
    beginner: 2,
    intermediate: 2,
    advanced: 1,
    moduleIds: ['m02-python-ml'],
    recommendedRoute: '/learn/m02-python-ml/intro-python',
  },
  {
    topicId: 'math-stats',
    label: 'Mathematics & Statistics',
    total: 5,
    beginner: 2,
    intermediate: 2,
    advanced: 1,
    moduleIds: ['m03-math-ml'],
    recommendedRoute: '/learn/m03-math-ml/why-math-matters',
  },
  {
    topicId: 'preprocessing',
    label: 'Data Preprocessing',
    total: 5,
    beginner: 2,
    intermediate: 2,
    advanced: 1,
    moduleIds: ['m05-preprocessing'],
    recommendedRoute: '/learn/m05-preprocessing/data-cleaning',
  },
  {
    topicId: 'supervised',
    label: 'Supervised Learning',
    total: 6,
    beginner: 2,
    intermediate: 3,
    advanced: 1,
    moduleIds: ['m06-supervised', 'm09-advanced-ml'],
    recommendedRoute: '/learn/m06-supervised/intro-supervised',
  },
  {
    topicId: 'unsupervised',
    label: 'Unsupervised Learning',
    total: 4,
    beginner: 2,
    intermediate: 1,
    advanced: 1,
    moduleIds: ['m07-unsupervised'],
    recommendedRoute: '/learn/m07-unsupervised/learning-without-labels',
  },
  {
    topicId: 'evaluation',
    label: 'Model Evaluation',
    total: 5,
    beginner: 2,
    intermediate: 2,
    advanced: 1,
    moduleIds: ['m08-evaluation'],
    recommendedRoute: '/learn/m08-evaluation/why-evaluate',
  },
  {
    topicId: 'deep-learning',
    label: 'Deep Learning',
    total: 4,
    beginner: 1,
    intermediate: 2,
    advanced: 1,
    moduleIds: ['m10-deep-learning'],
    recommendedRoute: '/learn/m10-deep-learning/intro-neural-networks',
  },
  {
    topicId: 'nlp-vision',
    label: 'NLP & Computer Vision',
    total: 4,
    beginner: 2,
    intermediate: 1,
    advanced: 1,
    moduleIds: ['m11-nlp', 'm12-vision'],
    recommendedRoute: '/learn/m11-nlp/intro-nlp',
  },
  {
    topicId: 'genai-rl',
    label: 'Generative AI & RL',
    total: 3,
    beginner: 1,
    intermediate: 1,
    advanced: 1,
    moduleIds: ['m13-genai-llm', 'm14-rl'],
    recommendedRoute: '/learn/m13-genai-llm/what-is-genai',
  },
  {
    topicId: 'deployment-ethics',
    label: 'Deployment & Responsible AI',
    total: 4,
    beginner: 2,
    intermediate: 2,
    advanced: 0,
    moduleIds: ['m15-mlops', 'm16-responsible'],
    recommendedRoute: '/learn/m15-mlops/notebook-to-app',
  },
];

export const MANDATORY_ACTIVITIES: MandatoryActivityDefinition[] = [
  {
    id: 'lab-digit-recognition',
    label: 'Handwritten Digit Recognition Lab',
    description: 'Inspect how grayscale 28×28 preprocessing feeds Learnbit’s neural network.',
    route: '/experiments/digit-recognition',
  },
  {
    id: 'lab-spam-detection',
    label: 'SMS Spam Detection Lab',
    description: 'Explore TF-IDF Naive Bayes token weights on live text messages.',
    route: '/experiments/spam-detection',
  },
  {
    id: 'studio-model-run',
    label: 'No-Code ML Studio Experiment',
    description: 'Train and evaluate at least one model inside ML Studio.',
    route: '/studio/workspace',
  },
  {
    id: 'python-practice-check',
    label: 'Python ML Coding Exercise',
    description: 'Validate at least one Python ML exercise in the Playground.',
    route: '/build/python',
  },
];

export interface CertificationProgramDefinition {
  courseId: string;
  version: string;
  title: string;
  subtitle: string;
  requiredModuleIds: string[];
  requiredLessonKeys: string[];
  mandatoryActivities: MandatoryActivityDefinition[];
  passingScorePercent: number;
  durationMinutes: number;
  marksPerQuestion: number;
  totalQuestions: number;
  retestCooldownMs: number;
}

/**
 * Dynamically derives required lesson keys from the authoritative curriculum metadata.
 * Format matches Academy progress storage: `${moduleId}/${lessonId}` (and accepts `:` separator normalized).
 */
export function normalizeLessonKey(raw: string): string {
  return raw.trim().replace(/:/g, '/');
}

export function getMlFoundationsRequiredLessons(): string[] {
  const keys: string[] = [];
  for (const mod of CURRICULUM_MODULES_META) {
    for (const lesson of mod.lessonSummaries) {
      keys.push(`${mod.id}/${lesson.id}`);
    }
  }
  return keys;
}

export const ML_FOUNDATIONS_PROGRAM: CertificationProgramDefinition = {
  courseId: ML_FOUNDATIONS_COURSE_ID,
  version: EXAM_CONFIG_VERSION,
  title: 'Machine Learning Foundations and Applications',
  subtitle:
    'Comprehensive curriculum mastery across AI fundamentals, Python, mathematics, preprocessing, classical ML, deep learning, NLP, computer vision, GenAI, RL, deployment, and responsible AI.',
  requiredModuleIds: CURRICULUM_MODULES_META.map((m) => m.id),
  requiredLessonKeys: getMlFoundationsRequiredLessons(),
  mandatoryActivities: MANDATORY_ACTIVITIES,
  passingScorePercent: PASSING_SCORE_PERCENT,
  durationMinutes: EXAM_DURATION_MINUTES,
  marksPerQuestion: MARKS_PER_QUESTION,
  totalQuestions: EXAM_TOTAL_QUESTIONS,
  retestCooldownMs: RETEST_COOLDOWN_MS,
};

export function getProgramById(courseId: string): CertificationProgramDefinition | null {
  if (canonicalizeCourseId(courseId) === ML_FOUNDATIONS_COURSE_ID) return ML_FOUNDATIONS_PROGRAM;
  return null;
}

export function getPublicProgramSummary(
  program: CertificationProgramDefinition,
): PublicProgramSummary {
  const difficultyDistribution = EXAM_TOPIC_QUOTAS.reduce(
    (acc, q) => {
      acc.Beginner += q.beginner;
      acc.Intermediate += q.intermediate;
      acc.Advanced += q.advanced;
      return acc;
    },
    { Beginner: 0, Intermediate: 0, Advanced: 0 },
  );

  return {
    courseId: program.courseId,
    version: program.version,
    title: program.title,
    subtitle: program.subtitle,
    issuerName: CERT_ISSUER_NAME,
    issuerSignatory: CERT_ISSUER_SIGNATORY,
    issuerTitle: CERT_ISSUER_TITLE,
    disclaimer: CERT_DISCLAIMER,
    passingScorePercent: program.passingScorePercent,
    totalQuestions: program.totalQuestions,
    marksPerQuestion: program.marksPerQuestion,
    totalMarks: program.totalQuestions * program.marksPerQuestion,
    durationMinutes: program.durationMinutes,
    negativeMarking: false,
    retestCooldownHours: Number((program.retestCooldownMs / (60 * 60 * 1000)).toFixed(2)),
    retestCooldownMinutes: Math.round(program.retestCooldownMs / (60 * 1000)),
    maxAttemptsPer24h: MAX_ATTEMPTS_PER_24H,
    totalRequiredLessons: program.requiredLessonKeys.length,
    mandatoryActivities: program.mandatoryActivities,
    topicDistribution: EXAM_TOPIC_QUOTAS,
    difficultyDistribution,
    templateVersion: CERTIFICATE_TEMPLATE_VERSION,
    unproctoredNotice: UNPROCTORED_EXAM_NOTICE,
  };
}

const DEFAULT_PRODUCTION_SITE_URL = 'https://learnbitofficial.netlify.app';

/**
 * Resolves the canonical public verification base URL.
 * Rejects localhost/127.0.0.1 in production environments so QR codes never point to dev servers.
 */
export function resolvePublicSiteUrl(): string {
  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.NETLIFY === 'true' ||
    process.env.CONTEXT === 'production';

  const candidates = [
    process.env.PUBLIC_SITE_URL,
    process.env.URL,
    process.env.APP_URL,
  ];

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    try {
      const parsed = new URL(raw.trim());
      const host = parsed.hostname.toLowerCase();
      const isLocal =
        host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host.endsWith('.local');
      if (isProd && (isLocal || host === 'ml-learn.netlify.app')) continue;
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      return parsed.origin;
    } catch {
      continue;
    }
  }

  return DEFAULT_PRODUCTION_SITE_URL;
}

export function buildVerificationUrl(verificationId: string, baseUrlOverride?: string): string {
  const base = (baseUrlOverride || resolvePublicSiteUrl()).replace(/\/+$/, '');
  return `${base}/verify/${encodeURIComponent(verificationId)}`;
}
