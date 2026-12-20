import { useCallback, useState } from 'react';
import {
  readLearningProgress,
  writeLearningProgress,
} from '../services/storage';
import type { LearningProgressState } from '../types';

export function useLearningProgress(totalLessons: number) {
  const [progress, setProgress] = useState<LearningProgressState>(() =>
    readLearningProgress()
  );

  const toggleLessonComplete = useCallback((lessonId: string) => {
    setProgress((prev) => {
      const exists = prev.completedLessonIds.includes(lessonId);
      const nextIds = exists
        ? prev.completedLessonIds.filter((id) => id !== lessonId)
        : [...prev.completedLessonIds, lessonId];
      const next: LearningProgressState = {
        completedLessonIds: nextIds,
        lastVisitedLessonId: lessonId,
        updatedAtIso: new Date().toISOString(),
      };
      writeLearningProgress(next);
      return next;
    });
  }, []);

  const markLessonComplete = useCallback((lessonId: string) => {
    setProgress((prev) => {
      if (prev.completedLessonIds.includes(lessonId)) {
        return prev;
      }
      const next: LearningProgressState = {
        completedLessonIds: [...prev.completedLessonIds, lessonId],
        lastVisitedLessonId: lessonId,
        updatedAtIso: new Date().toISOString(),
      };
      writeLearningProgress(next);
      return next;
    });
  }, []);

  const setLastVisited = useCallback((lessonId: string) => {
    setProgress((prev) => {
      if (prev.lastVisitedLessonId === lessonId) {
        return prev;
      }
      const next: LearningProgressState = {
        ...prev,
        lastVisitedLessonId: lessonId,
        updatedAtIso: new Date().toISOString(),
      };
      writeLearningProgress(next);
      return next;
    });
  }, []);

  const resetProgress = useCallback(() => {
    const next: LearningProgressState = {
      completedLessonIds: [],
      lastVisitedLessonId: null,
      updatedAtIso: new Date().toISOString(),
    };
    writeLearningProgress(next);
    setProgress(next);
  }, []);

  const completedCount = progress.completedLessonIds.length;
  const completionPercentage =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return {
    progress,
    completedCount,
    completionPercentage,
    toggleLessonComplete,
    markLessonComplete,
    setLastVisited,
    resetProgress,
  };
}
