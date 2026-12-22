import { CURRICULUM_MODULES_META } from '../learning/curriculum/index';
import type { RevisionRecommendation } from './types';

export interface RevisionInputState {
  completedLessonIds: string[];
  weakTopics?: string[];
  recentQuizScores?: Array<{ moduleId?: string; topic?: string; score: number; total: number }>;
  skippedIds?: string[];
}

/**
 * Deterministic personalised revision planner using existing Learnbit curriculum metadata
 * and student quiz/lesson activity. Explains clearly why each topic is recommended.
 */
export function buildPersonalisedRevisionPlan(
  state: RevisionInputState,
  limit = 6,
): RevisionRecommendation[] {
  const completed = new Set(state.completedLessonIds || []);
  const skipped = new Set(state.skippedIds || []);
  const weakSet = new Set((state.weakTopics || []).map((t) => t.toLowerCase()));
  const recommendations: RevisionRecommendation[] = [];

  // 1. Weak topics from quiz/practice performance
  for (const mod of CURRICULUM_MODULES_META) {
    const titleLower = mod.title.toLowerCase();
    const shortLower = mod.shortTitle.toLowerCase();
    const matchedWeak = Array.from(weakSet).find(
      (w) => titleLower.includes(w) || shortLower.includes(w) || mod.lessonSummaries.some((l) => l.keywords.some((k) => w.includes(k))),
    );
    const quizMiss = (state.recentQuizScores || []).find(
      (q) =>
        (q.moduleId && q.moduleId === mod.id && q.total > 0 && q.score / q.total < 0.7) ||
        (q.topic && titleLower.includes(q.topic.toLowerCase()) && q.total > 0 && q.score / q.total < 0.7),
    );

    if (matchedWeak || quizMiss) {
      const lesson = mod.lessonSummaries[0];
      const id = `weak-${mod.id}`;
      if (!skipped.has(id)) {
        recommendations.push({
          id,
          moduleId: mod.id,
          moduleTitle: mod.shortTitle,
          lessonId: lesson?.id,
          lessonTitle: lesson?.title,
          route: lesson ? `/learn/${mod.id}/${lesson.id}` : `/learn/${mod.id}`,
          reason: quizMiss
            ? `Recent practice score was ${Math.round((quizMiss.score / quizMiss.total) * 100)}% — reviewing core definitions will lock this in.`
            : `Marked for review because "${matchedWeak}" came up as a tricky area.`,
          priority: 'high',
          kind: 'missed_quiz',
        });
      }
    }
  }

  // 2. Partially completed modules (finish momentum)
  for (const mod of CURRICULUM_MODULES_META) {
    const doneCount = mod.lessonSummaries.filter((l) => completed.has(`${mod.id}:${l.id}`) || completed.has(l.id)).length;
    if (doneCount > 0 && doneCount < mod.lessonSummaries.length) {
      const nextLesson = mod.lessonSummaries.find(
        (l) => !completed.has(`${mod.id}:${l.id}`) && !completed.has(l.id),
      );
      const id = `prog-${mod.id}`;
      if (nextLesson && !skipped.has(id) && !recommendations.some((r) => r.moduleId === mod.id)) {
        recommendations.push({
          id,
          moduleId: mod.id,
          moduleTitle: mod.shortTitle,
          lessonId: nextLesson.id,
          lessonTitle: nextLesson.title,
          route: `/learn/${mod.id}/${nextLesson.id}`,
          reason: `You completed ${doneCount} of ${mod.lessonSummaries.length} lessons here — continue while it is fresh.`,
          priority: 'medium',
          kind: 'in_progress',
        });
      }
    }
  }

  // 3. Spaced quick review of foundational completed lessons
  for (const mod of CURRICULUM_MODULES_META.slice(0, 6)) {
    const doneCount = mod.lessonSummaries.filter((l) => completed.has(`${mod.id}:${l.id}`) || completed.has(l.id)).length;
    const id = `rev-${mod.id}`;
    if (doneCount === mod.lessonSummaries.length && !skipped.has(id) && !recommendations.some((r) => r.moduleId === mod.id)) {
      const lesson = mod.lessonSummaries[Math.min(2, mod.lessonSummaries.length - 1)];
      recommendations.push({
        id,
        moduleId: mod.id,
        moduleTitle: mod.shortTitle,
        lessonId: lesson?.id,
        lessonTitle: lesson?.title,
        route: lesson ? `/learn/${mod.id}/${lesson.id}` : `/learn/${mod.id}`,
        reason: 'Completed module — a 3-minute recall check strengthens long-term retention.',
        priority: 'low',
        kind: 'spaced_review',
      });
    }
  }

  // 4. Starter foundations if new learner
  if (recommendations.length < 3) {
    const starters = [
      CURRICULUM_MODULES_META[0],
      CURRICULUM_MODULES_META[3],
      CURRICULUM_MODULES_META[5],
      CURRICULUM_MODULES_META[7],
    ].filter(Boolean);
    for (const mod of starters) {
      const id = `start-${mod.id}`;
      if (skipped.has(id) || recommendations.some((r) => r.moduleId === mod.id)) continue;
      const lesson = mod.lessonSummaries[0];
      recommendations.push({
        id,
        moduleId: mod.id,
        moduleTitle: mod.shortTitle,
        lessonId: lesson?.id,
        lessonTitle: lesson?.title,
        route: lesson ? `/learn/${mod.id}/${lesson.id}` : `/learn/${mod.id}`,
        reason: 'Core ML foundation recommended before jumping to harder algorithms.',
        priority: 'medium',
        kind: 'foundational',
      });
    }
  }

  return recommendations.slice(0, limit);
}
