import { EXAM_QUESTIONS_PART_A } from './questions/partA';
import { EXAM_QUESTIONS_PART_B } from './questions/partB';
import { EXAM_QUESTIONS_PART_C } from './questions/partC';
import type { ServerExamQuestion } from './questions/types';
import type { ExamDifficulty, ExamTopicId } from '../../shared/certificationTypes';

export type { ServerExamQuestion };

/**
 * SERVER-ONLY Formal Examination Question Bank (208 original questions).
 * NEVER imported by client/browser code or exposed via public endpoints.
 * All questions are marked `reviewStatus: 'draft_automated_check'` honestly
 * until human subject-matter review is completed.
 */
export const FORMAL_EXAM_QUESTION_BANK: readonly ServerExamQuestion[] = [
  ...EXAM_QUESTIONS_PART_A,
  ...EXAM_QUESTIONS_PART_B,
  ...EXAM_QUESTIONS_PART_C,
];

const QUESTION_BY_ID = new Map<string, ServerExamQuestion>(
  FORMAL_EXAM_QUESTION_BANK.map((q) => [q.id, q]),
);

export function getServerQuestionById(questionId: string): ServerExamQuestion | null {
  return QUESTION_BY_ID.get(questionId) ?? null;
}

export function getQuestionPool(
  topicId: ExamTopicId,
  difficulty: ExamDifficulty,
): ServerExamQuestion[] {
  return FORMAL_EXAM_QUESTION_BANK.filter(
    (q) => q.topicId === topicId && q.difficulty === difficulty,
  );
}

export function getQuestionBankStats() {
  const byTopic: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};
  const byType: Record<string, number> = {};
  const uniqueIds = new Set<string>();

  for (const q of FORMAL_EXAM_QUESTION_BANK) {
    uniqueIds.add(q.id);
    byTopic[q.topicId] = (byTopic[q.topicId] || 0) + 1;
    byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    byType[q.type] = (byType[q.type] || 0) + 1;
  }

  return {
    totalQuestions: FORMAL_EXAM_QUESTION_BANK.length,
    uniqueIds: uniqueIds.size,
    byTopic,
    byDifficulty,
    byType,
    reviewStatus: 'draft_automated_check' as const,
  };
}
