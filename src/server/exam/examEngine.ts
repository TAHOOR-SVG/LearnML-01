import crypto from 'node:crypto';
import type {
  ActiveExamPayload,
  AttemptStatus,
  ClientExamQuestion,
  ExamResultSummary,
  ExamTopicId,
  TopicScoreBreakdown,
} from '../../shared/certificationTypes';
import {
  EXAM_DURATION_MINUTES,
  EXAM_TOPIC_QUOTAS,
  MARKS_PER_QUESTION,
  PASSING_SCORE_PERCENT,
  RETEST_COOLDOWN_MS,
  UNPROCTORED_EXAM_NOTICE,
  buildVerificationUrl,
} from './programs';
import { getQuestionPool, getServerQuestionById, type ServerExamQuestion } from './questionBank';

export interface StoredQuestionAssignment {
  index: number;
  questionId: string;
  /** Maps displayed option slot (0..3) -> original ServerExamQuestion.options index (0..3). */
  optionOrder: [number, number, number, number];
}

export interface StoredExamAttempt {
  attemptId: string;
  uid: string;
  courseId: string;
  courseTitle: string;
  examConfigVersion: string;
  status: AttemptStatus;
  seed: string;
  honourPledgeAcceptedAt: string;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  assignments: StoredQuestionAssignment[];
  /** Keyed by questionId -> selected displayed option slot (0..3). */
  answers: Record<string, number>;
  flaggedIds: string[];
  marksEarned: number | null;
  totalMarks: number;
  scorePercent: number | null;
  correctCount: number | null;
  incorrectCount: number | null;
  unansweredCount: number | null;
  passed: boolean | null;
  topicBreakdown: TopicScoreBreakdown[] | null;
  cooldownEndsAt: string | null;
  certificateId: string | null;
  verificationId: string | null;
  /** Immutable snapshot of the name confirmed before the assessment timer started. */
  confirmedCertificateName?: string | null;
  nameConfirmedAt?: string | null;
}

/** Deterministic PRNG (Mulberry32) seeded from SHA-256 hash of seed string. */
function createSeededRng(seed: string): () => number {
  const hash = crypto.createHash('sha256').update(seed).digest();
  let state = hash.readUInt32LE(0);
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Generates an unpredictable, human-friendly Certificate ID.
 * Format: LBT-YYYY-XXXXXXXXXX (10 Crockford-like unambiguous uppercase chars).
 * Historical LML-YYYY-... records remain accepted for verification and display.
 */
const CERT_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateUnpredictableCode(length = 10): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CERT_ALPHABET[bytes[i] % CERT_ALPHABET.length];
  }
  return out;
}

export function generateCertificateId(date = new Date()): string {
  return `LBT-${date.getUTCFullYear()}-${generateUnpredictableCode(10)}`;
}

export function generateVerificationId(): string {
  return `VRF-${generateUnpredictableCode(12)}`;
}

export function generateAttemptId(): string {
  return `att_${crypto.randomBytes(12).toString('hex')}`;
}

export function validateCertificateDisplayName(raw: unknown): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  if (typeof raw !== 'string') {
    return { valid: false, normalized: '', error: 'Please enter your full name.' };
  }
  // Collapse whitespace and strip ASCII control chars while preserving full Unicode letters
  const normalized = raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (normalized.length < 2) {
    return { valid: false, normalized: '', error: 'Name must be at least 2 characters.' };
  }
  if (normalized.length > 80) {
    return { valid: false, normalized: '', error: 'Name must be 80 characters or fewer.' };
  }
  if (/[<>[\]{}]/.test(normalized)) {
    return { valid: false, normalized: '', error: 'Name cannot contain bracket or HTML characters.' };
  }
  return { valid: true, normalized };
}

/**
 * Selects exactly 50 unique questions following the official topic & difficulty blueprint,
 * shuffling both question order and option order per attempt.
 */
export function buildExamAssignments(seed: string): StoredQuestionAssignment[] {
  const rng = createSeededRng(seed);
  const chosen: ServerExamQuestion[] = [];
  const usedIds = new Set<string>();

  for (const quota of EXAM_TOPIC_QUOTAS) {
    const slots: Array<{ diff: 'Beginner' | 'Intermediate' | 'Advanced'; count: number }> = [
      { diff: 'Beginner', count: quota.beginner },
      { diff: 'Intermediate', count: quota.intermediate },
      { diff: 'Advanced', count: quota.advanced },
    ];

    for (const slot of slots) {
      if (slot.count <= 0) continue;
      const pool = seededShuffle(
        getQuestionPool(quota.topicId, slot.diff).filter((q) => !usedIds.has(q.id)),
        rng,
      );
      if (pool.length < slot.count) {
        throw new Error(
          `Insufficient formal exam questions for topic ${quota.topicId} / ${slot.diff} (need ${slot.count}, have ${pool.length}).`,
        );
      }
      for (const q of pool.slice(0, slot.count)) {
        usedIds.add(q.id);
        chosen.push(q);
      }
    }
  }

  const ordered = seededShuffle(chosen, rng);
  return ordered.map((q, index) => {
    const optionOrder = seededShuffle([0, 1, 2, 3], rng) as [number, number, number, number];
    return {
      index,
      questionId: q.id,
      optionOrder,
    };
  });
}

/**
 * Converts a stored server attempt into a sanitized client payload with NO answer keys.
 */
export function toActiveExamPayload(
  attempt: StoredExamAttempt,
  nowMs = Date.now(),
): ActiveExamPayload {
  const topicLabelMap = new Map<ExamTopicId, string>(
    EXAM_TOPIC_QUOTAS.map((t) => [t.topicId, t.label]),
  );

  const questions: ClientExamQuestion[] = attempt.assignments.map((assign) => {
    const q = getServerQuestionById(assign.questionId);
    if (!q) {
      throw new Error(`Missing question ${assign.questionId} in server bank.`);
    }
    const shuffledOptions = assign.optionOrder.map((origIdx) => q.options[origIdx]);
    return {
      index: assign.index,
      questionId: q.id,
      topicId: q.topicId,
      topicLabel: topicLabelMap.get(q.topicId) || q.topicId,
      difficulty: q.difficulty,
      type: q.type,
      prompt: q.prompt,
      ...(q.codeSnippet ? { codeSnippet: q.codeSnippet } : {}),
      options: shuffledOptions,
      marks: MARKS_PER_QUESTION,
    };
  });

  return {
    attemptId: attempt.attemptId,
    courseId: attempt.courseId,
    courseTitle: attempt.courseTitle,
    examConfigVersion: attempt.examConfigVersion,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverNow: new Date(nowMs).toISOString(),
    durationMinutes: EXAM_DURATION_MINUTES,
    totalQuestions: attempt.assignments.length,
    totalMarks: attempt.totalMarks,
    passingScorePercent: PASSING_SCORE_PERCENT,
    questions,
    answers: { ...attempt.answers },
    flaggedIds: [...attempt.flaggedIds],
    confirmedCertificateName: attempt.confirmedCertificateName ?? null,
  };
}

export interface GradeAttemptOutcome {
  status: AttemptStatus;
  marksEarned: number;
  totalMarks: number;
  scorePercent: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  passed: boolean;
  topicBreakdown: TopicScoreBreakdown[];
  cooldownEndsAt: string | null;
  submittedAt: string;
}

/**
 * Pure server-authoritative grading engine.
 * Strictly passes at scorePercent >= 80 (80 passes, 78 fails).
 * Zero negative marking. Unanswered questions earn 0.
 */
export function gradeAttempt(
  attempt: StoredExamAttempt,
  options: {
    submittedAtMs?: number;
    expired?: boolean;
    passingScorePercent?: number;
    retestCooldownMs?: number;
  } = {},
): GradeAttemptOutcome {
  const passingThreshold = options.passingScorePercent ?? PASSING_SCORE_PERCENT;
  const cooldownMs = options.retestCooldownMs ?? RETEST_COOLDOWN_MS;
  const submittedMs = options.submittedAtMs ?? Date.now();
  const submittedAt = new Date(submittedMs).toISOString();

  const topicBuckets = new Map<
    ExamTopicId,
    { label: string; route: string; total: number; correct: number }
  >();
  for (const quota of EXAM_TOPIC_QUOTAS) {
    topicBuckets.set(quota.topicId, {
      label: quota.label,
      route: quota.recommendedRoute,
      total: 0,
      correct: 0,
    });
  }

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  for (const assign of attempt.assignments) {
    const q = getServerQuestionById(assign.questionId);
    if (!q) {
      throw new Error(`Cannot grade attempt: missing question ${assign.questionId}.`);
    }
    const bucket = topicBuckets.get(q.topicId);
    if (bucket) bucket.total += 1;

    const selectedDisplayIdx = attempt.answers[q.id];
    if (
      typeof selectedDisplayIdx !== 'number' ||
      !Number.isInteger(selectedDisplayIdx) ||
      selectedDisplayIdx < 0 ||
      selectedDisplayIdx > 3
    ) {
      unansweredCount += 1;
      continue;
    }

    const mappedOriginalIndex = assign.optionOrder[selectedDisplayIdx];
    if (mappedOriginalIndex === q.correctOptionIndex) {
      correctCount += 1;
      if (bucket) bucket.correct += 1;
    } else {
      incorrectCount += 1;
    }
  }

  const totalQuestions = attempt.assignments.length;
  const totalMarks = totalQuestions * MARKS_PER_QUESTION;
  const marksEarned = correctCount * MARKS_PER_QUESTION;
  const scorePercent =
    totalMarks > 0 ? Math.round((marksEarned / totalMarks) * 10000) / 100 : 0;
  // Exact integer comparison prevents floating-point rounding surprises (e.g. 79.99999 never rounds up to 80)
  const passed = totalMarks > 0 && marksEarned * 100 >= totalMarks * passingThreshold;

  const topicBreakdown: TopicScoreBreakdown[] = [];
  for (const quota of EXAM_TOPIC_QUOTAS) {
    const bucket = topicBuckets.get(quota.topicId);
    if (!bucket || bucket.total === 0) continue;
    const tTotalMarks = bucket.total * MARKS_PER_QUESTION;
    const tMarksEarned = bucket.correct * MARKS_PER_QUESTION;
    const tPct = Math.round((bucket.correct / bucket.total) * 100);
    topicBreakdown.push({
      topicId: quota.topicId,
      topicLabel: bucket.label,
      totalQuestions: bucket.total,
      correctCount: bucket.correct,
      marksEarned: tMarksEarned,
      totalMarks: tTotalMarks,
      percentage: tPct,
      recommendedRoute: bucket.route,
      needsReview: tPct < 80,
    });
  }

  return {
    status: options.expired ? 'expired_submitted' : 'submitted',
    marksEarned,
    totalMarks,
    scorePercent,
    correctCount,
    incorrectCount,
    unansweredCount,
    passed,
    topicBreakdown,
    cooldownEndsAt: passed ? null : new Date(submittedMs + cooldownMs).toISOString(),
    submittedAt,
  };
}

export function isAttemptExpired(attempt: StoredExamAttempt, nowMs = Date.now()): boolean {
  return attempt.status === 'in_progress' && nowMs >= Date.parse(attempt.expiresAt);
}

export function toExamResultSummary(
  attempt: StoredExamAttempt,
  verificationBaseUrl?: string,
): ExamResultSummary {
  const startedMs = Date.parse(attempt.startedAt);
  const submittedMs = attempt.submittedAt ? Date.parse(attempt.submittedAt) : Date.now();
  const breakdown = attempt.topicBreakdown || [];
  const weakTopics = [...breakdown]
    .filter((t) => t.needsReview)
    .sort((a, b) => a.percentage - b.percentage);

  const passed = Boolean(attempt.passed);
  const verificationUrl = attempt.verificationId
    ? buildVerificationUrl(attempt.verificationId, verificationBaseUrl)
    : null;

  return {
    attemptId: attempt.attemptId,
    courseId: attempt.courseId,
    courseTitle: attempt.courseTitle,
    status: attempt.status,
    passed,
    scorePercent: attempt.scorePercent ?? 0,
    marksEarned: attempt.marksEarned ?? 0,
    totalMarks: attempt.totalMarks,
    correctCount: attempt.correctCount ?? 0,
    incorrectCount: attempt.incorrectCount ?? 0,
    unansweredCount: attempt.unansweredCount ?? 0,
    totalQuestions: attempt.assignments.length,
    passingScorePercent: PASSING_SCORE_PERCENT,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt || new Date().toISOString(),
    durationSeconds: Math.max(0, Math.round((submittedMs - startedMs) / 1000)),
    topicBreakdown: breakdown,
    weakTopics,
    cooldownEndsAt: attempt.cooldownEndsAt,
    certificateId: attempt.certificateId,
    verificationId: attempt.verificationId,
    verificationUrl,
    canIssueCertificate: passed && !attempt.certificateId,
    unproctoredNotice: UNPROCTORED_EXAM_NOTICE,
  };
}
