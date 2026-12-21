import { validateInternalRoute } from './curriculumIndex';
import type { GeneratedPracticeQuestion, HintLevel } from './types';

export interface ValidationOutcome {
  validQuestions: GeneratedPracticeQuestion[];
  rejectedCount: number;
  reasons: string[];
}

export function validatePracticeQuestions(raw: unknown): ValidationOutcome {
  const reasons: string[] = [];
  if (!Array.isArray(raw)) {
    return { validQuestions: [], rejectedCount: 0, reasons: ['Input is not an array'] };
  }

  const validQuestions: GeneratedPracticeQuestion[] = [];
  const seenPrompts = new Set<string>();
  let rejectedCount = 0;

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: not an object`);
      continue;
    }

    const question = typeof item.question === 'string' ? item.question.trim() : '';
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';
    const options = Array.isArray(item.options)
      ? item.options.filter((o): o is string => typeof o === 'string' && o.trim().length > 0).map((o) => o.trim())
      : [];
    const correctIndex =
      typeof item.correctIndex === 'number' && Number.isInteger(item.correctIndex)
        ? item.correctIndex
        : -1;

    const norm = question.toLowerCase().replace(/\s+/g, ' ');
    if (question.length < 8) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: prompt too short`);
      continue;
    }
    if (seenPrompts.has(norm)) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: duplicate question`);
      continue;
    }
    if (options.length < 2 || options.length > 5) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: invalid option count`);
      continue;
    }
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: duplicate options`);
      continue;
    }
    if (correctIndex < 0 || correctIndex >= options.length) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: correctIndex out of range`);
      continue;
    }
    if (explanation.length < 5) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: missing explanation`);
      continue;
    }

    // Simple numerical answer consistency check for arithmetic options
    if (
      item.type === 'numerical' &&
      !options[correctIndex].match(/\d/)
    ) {
      rejectedCount += 1;
      reasons.push(`Item ${i + 1}: numerical question answer has no numeric value`);
      continue;
    }

    seenPrompts.add(norm);
    const allowedTypes = new Set([
      'mcq',
      'true_false',
      'numerical',
      'scenario',
      'predict_output',
      'identify_mistake',
    ]);
    const type = allowedTypes.has(String(item.type))
      ? (String(item.type) as GeneratedPracticeQuestion['type'])
      : 'mcq';

    validQuestions.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `q-${i + 1}`,
      type,
      topic: typeof item.topic === 'string' && item.topic.trim() ? item.topic.trim() : 'Machine Learning',
      difficulty:
        item.difficulty === 'intermediate' || item.difficulty === 'advanced'
          ? item.difficulty
          : 'beginner',
      question,
      options,
      correctAnswer: options[correctIndex],
      correctIndex,
      explanation,
      hint: typeof item.hint === 'string' && item.hint.trim()
        ? item.hint.trim()
        : 'Review the core definition carefully.',
      isAiGenerated: Boolean(item.isAiGenerated ?? true),
    });
  }

  return { validQuestions, rejectedCount, reasons };
}

export interface DeterministicScoreResult {
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  weakTopics: string[];
  strongTopics: string[];
}

export function scorePracticeSession(
  questions: Array<{ id: string; topic: string; correctIndex: number }>,
  answers: Record<string, number>,
): DeterministicScoreResult {
  const totalQuestions = questions.length;
  if (totalQuestions === 0) {
    return { correctCount: 0, totalQuestions: 0, percentage: 0, weakTopics: [], strongTopics: [] };
  }

  let correctCount = 0;
  const topicStats = new Map<string, { right: number; total: number }>();

  for (const q of questions) {
    const stat = topicStats.get(q.topic) || { right: 0, total: 0 };
    stat.total += 1;
    if (answers[q.id] === q.correctIndex) {
      correctCount += 1;
      stat.right += 1;
    }
    topicStats.set(q.topic, stat);
  }

  const weakTopics: string[] = [];
  const strongTopics: string[] = [];
  for (const [topic, st] of topicStats.entries()) {
    const ratio = st.right / st.total;
    if (ratio < 0.6) weakTopics.push(topic);
    else if (ratio >= 0.8) strongTopics.push(topic);
  }

  return {
    correctCount,
    totalQuestions,
    percentage: Math.round((correctCount / totalQuestions) * 100),
    weakTopics,
    strongTopics,
  };
}

export function getNextHintLevel(current: number): HintLevel {
  if (current < 1) return 1;
  if (current >= 4) return 4;
  return (current + 1) as HintLevel;
}

export function getHintLevelLabel(level: HintLevel): string {
  switch (level) {
    case 1:
      return 'Hint 1 · Concept';
    case 2:
      return 'Hint 2 · Next Step';
    case 3:
      return 'Hint 3 · Partial Example';
    case 4:
      return 'Hint 4 · Guided Solution';
  }
}

export function sanitizeMarkdownUrl(url: string): { safe: boolean; href: string; isInternal: boolean } {
  const trimmed = (url || '').trim();
  if (!trimmed) return { safe: false, href: '', isInternal: false };

  // Reject javascript:, data:, vbscript:, protocol-relative //
  if (/^(javascript|data|vbscript|file):/i.test(trimmed) || trimmed.startsWith('//')) {
    return { safe: false, href: '', isInternal: false };
  }

  if (trimmed.startsWith('/')) {
    return validateInternalRoute(trimmed)
      ? { safe: true, href: trimmed.split('#')[0], isInternal: true }
      : { safe: false, href: '', isInternal: false };
  }

  return { safe: false, href: '', isInternal: false };
}

export function extractFirstPythonCodeBlock(markdown: string): string | null {
  const match = markdown.match(/```(?:python|py)?\s*\n([\s\S]*?)```/i);
  return match?.[1]?.trim() || null;
}
