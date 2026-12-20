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
    const prev = readLearningProgress();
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
    setProgress(next);
  }, []);

  const markLessonComplete = useCallback((lessonId: string) => {
    const prev = readLearningProgress();
    if (prev.completedLessonIds.includes(lessonId)) {
      return;
    }
    const next: LearningProgressState = {
      completedLessonIds: [...prev.completedLessonIds, lessonId],
      lastVisitedLessonId: lessonId,
      updatedAtIso: new Date().toISOString(),
    };
    writeLearningProgress(next);
    setProgress(next);
  }, []);

  const setLastVisited = useCallback((lessonId: string) => {
    const prev = readLearningProgress();
    if (prev.lastVisitedLessonId === lessonId) {
      return;
    }
    const next: LearningProgressState = {
      ...prev,
      lastVisitedLessonId: lessonId,
      updatedAtIso: new Date().toISOString(),
    };
    writeLearningProgress(next);
    setProgress(next);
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
