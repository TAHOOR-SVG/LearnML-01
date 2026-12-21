import type {
  ExamDifficulty,
  ExamQuestionType,
  ExamTopicId,
} from '../../../shared/certificationTypes';

/**
 * SERVER-ONLY exam question record.
 * NEVER import this file or any file under src/server/exam/questions/ into client bundles.
 */
export interface ServerExamQuestion {
  id: string;
  topicId: ExamTopicId;
  difficulty: ExamDifficulty;
  type: ExamQuestionType;
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string, string];
  correctOptionIndex: 0 | 1 | 2 | 3;
  explanation: string;
  curriculumModuleId: string;
  reviewStatus: 'draft_automated_check';
}
