/**
 * Shared Certification & Final Examination types.
 * SAFE for both client and server imports.
 * NEVER place formal exam answer keys, correctOptionIndex, or internal secrets here.
 */

export type ExamTopicId =
  | 'fundamentals'
  | 'python-data'
  | 'math-stats'
  | 'preprocessing'
  | 'supervised'
  | 'unsupervised'
  | 'evaluation'
  | 'deep-learning'
  | 'nlp-vision'
  | 'genai-rl'
  | 'deployment-ethics';

export type ExamDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type ExamQuestionType = 'mcq' | 'scenario' | 'numerical' | 'predict-output';

export type CertificateStatus = 'valid' | 'revoked' | 'superseded';

export type AttemptStatus =
  | 'in_progress'
  | 'submitted'
  | 'expired_submitted'
  | 'abandoned';

export type EligibilityReasonCode =
  | 'unauthenticated'
  | 'email_unverified'
  | 'missing_name'
  | 'incomplete_lessons'
  | 'incomplete_activities'
  | 'exam_in_progress'
  | 'cooldown_active'
  | 'rate_limited_24h'
  | 'already_certified'
  | 'revoked_certificate'
  | 'eligible';

export interface ExamTopicQuota {
  topicId: ExamTopicId;
  label: string;
  total: number;
  beginner: number;
  intermediate: number;
  advanced: number;
  moduleIds: string[];
  recommendedRoute: string;
}

export interface MandatoryActivityDefinition {
  id: string;
  label: string;
  description: string;
  route: string;
}

export interface PublicProgramSummary {
  courseId: string;
  version: string;
  title: string;
  subtitle: string;
  issuerName: string;
  issuerSignatory: string;
  issuerTitle: string;
  disclaimer: string;
  passingScorePercent: number;
  totalQuestions: number;
  marksPerQuestion: number;
  totalMarks: number;
  durationMinutes: number;
  negativeMarking: boolean;
  retestCooldownHours: number;
  retestCooldownMinutes: number;
  maxAttemptsPer24h: number;
  totalRequiredLessons: number;
  mandatoryActivities: MandatoryActivityDefinition[];
  topicDistribution: ExamTopicQuota[];
  difficultyDistribution: {
    Beginner: number;
    Intermediate: number;
    Advanced: number;
  };
  templateVersion: string;
  unproctoredNotice: string;
}

export interface EligibilityCheckResponse {
  program: PublicProgramSummary;
  eligible: boolean;
  reasonCode: EligibilityReasonCode;
  statusMessage: string;
  emailVerified: boolean;
  confirmedCertificateName: string | null;
  completedLessonsCount: number;
  requiredLessonsCount: number;
  lessonCompletionPercent: number;
  missingLessonIds: string[];
  completedActivityIds: string[];
  requiredActivityIds: string[];
  hasPendingMigrationCheckpoint: boolean;
  activeAttemptId: string | null;
  activeAttemptExpiresAt: string | null;
  cooldownEndsAt: string | null;
  cooldownRemainingMs: number;
  attemptsLast24h: number;
  attemptsRemainingIn24h: number;
  nextAttemptAvailableAt: string | null;
  bestScorePercent: number | null;
  bestPassedAttemptId: string | null;
  issuedCertificateId: string | null;
  issuedCertificateStatus?: CertificateStatus | null;
  attemptCount: number;
  storagePersistenceMode: 'netlify_blobs' | 'firestore' | 'file' | 'memory';
}

/**
 * Sanitized question sent to the student browser during an active attempt.
 * Deliberately excludes correctOptionIndex, explanation, and internal review metadata.
 */
export interface ClientExamQuestion {
  index: number;
  questionId: string;
  topicId: ExamTopicId;
  topicLabel: string;
  difficulty: ExamDifficulty;
  type: ExamQuestionType;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  marks: number;
}

export interface ActiveExamPayload {
  attemptId: string;
  courseId: string;
  courseTitle: string;
  examConfigVersion: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  durationMinutes: number;
  totalQuestions: number;
  totalMarks: number;
  passingScorePercent: number;
  questions: ClientExamQuestion[];
  answers: Record<string, number>;
  flaggedIds: string[];
  confirmedCertificateName?: string | null;
}

export interface TopicScoreBreakdown {
  topicId: ExamTopicId;
  topicLabel: string;
  totalQuestions: number;
  correctCount: number;
  marksEarned: number;
  totalMarks: number;
  percentage: number;
  recommendedRoute: string;
  needsReview: boolean;
}

export interface ExamResultSummary {
  attemptId: string;
  courseId: string;
  courseTitle: string;
  status: AttemptStatus;
  passed: boolean;
  scorePercent: number;
  marksEarned: number;
  totalMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  passingScorePercent: number;
  startedAt: string;
  submittedAt: string;
  durationSeconds: number;
  topicBreakdown: TopicScoreBreakdown[];
  weakTopics: TopicScoreBreakdown[];
  cooldownEndsAt: string | null;
  certificateId: string | null;
  verificationId: string | null;
  verificationUrl: string | null;
  canIssueCertificate: boolean;
  unproctoredNotice: string;
}

export interface ExamHistoryEntry {
  attemptId: string;
  courseId: string;
  status: AttemptStatus;
  passed: boolean;
  scorePercent: number | null;
  marksEarned: number | null;
  totalMarks: number;
  startedAt: string;
  submittedAt: string | null;
  certificateId: string | null;
}

export interface StudentCertificateRecord {
  certificateId: string;
  verificationId: string;
  courseId: string;
  courseTitle: string;
  recipientName: string;
  issuerName: string;
  issuerSignatory: string;
  issuerTitle: string;
  scorePercent: number;
  totalMarks: number;
  marksEarned: number;
  passingScorePercent: number;
  issuedAt: string;
  originalIssuedAt?: string;
  reissuedAt?: string | null;
  status: CertificateStatus;
  showScorePublicly: boolean;
  verificationUrl: string;
  signedVerificationUrl?: string | null;
  templateVersion: string;
  examConfigVersion: string;
  disclaimer: string;
  unproctoredNotice: string;
  integritySealShort: string;
  correctionRequestPending?: boolean;
  reissuedFromCertificateId?: string | null;
  supersededByCertificateId?: string | null;
  revocationReason?: string | null;
}

/**
 * Strictly allowlisted public verification response for /api/verify/:verificationId.
 * NEVER includes private UID, email address, internal attempt IDs, or exam answers.
 */
export interface PublicVerificationResponse {
  state: 'valid' | 'revoked' | 'superseded' | 'invalid' | 'unavailable' | 'sample';
  verified: boolean;
  verificationId?: string;
  certificateId?: string;
  recipientName?: string;
  courseTitle?: string;
  issuerName?: string;
  issuedAt?: string;
  originalIssuedAt?: string;
  reissuedAt?: string | null;
  status?: CertificateStatus;
  scorePercent?: number | null;
  passingScorePercent?: number;
  showScorePublicly?: boolean;
  disclaimer?: string;
  unproctoredNotice?: string;
  supersededByVerificationId?: string | null;
  revocationSummary?: string | null;
  message: string;
}

export interface NameConfirmationResponse {
  confirmedCertificateName: string;
  updatedAt: string;
}

export type CorrectionRequestStatus =
  | 'pending'
  | 'in_review'
  | 'information_required'
  | 'approved'
  | 'rejected'
  | 'withdrawn'
  | 'processing'
  | 'failed_retryable';

export interface CorrectionTimelineEntry {
  at: string;
  actorRole: 'student' | 'admin' | 'system';
  action: string;
  message?: string;
}

export interface StudentCorrectionRequestRecord {
  requestId: string;
  certificateId: string;
  currentName: string;
  requestedName: string;
  reason: string;
  status: CorrectionRequestStatus;
  createdAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
  infoRequestMessage?: string;
  studentReply?: string;
  studentRepliedAt?: string;
  newCertificateId?: string;
  newVerificationId?: string;
  timeline?: CorrectionTimelineEntry[];
}

export interface CertificateCorrectionRequestInput {
  certificateId: string;
  requestedName: string;
  reason: string;
}
