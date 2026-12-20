import { useCallback, useEffect, useState } from 'react';
import {
  addActiveLearningSeconds,
  markExerciseCompleted,
  markLessonStarted,
  readAcademyProgress,
  readBookmarks,
  readOnboardingPreferences,
  readRevisionSchedule,
  readStudyNotes,
  recordKnowledgeCheckAttempt,
  resetCurriculumOnlyProgress,
  saveAssessmentAttempt,
  setAcademyLanguage,
  toggleAcademyLessonComplete,
  toggleBookmark,
  writeOnboardingPreferences,
} from '../services/curriculumStorage';
import type {
  AcademyProgressState,
  AssessmentAttempt,
  LearningLanguage,
  LessonBookmark,
  OnboardingPreferences,
  RevisionScheduleItem,
  StudyNote,
} from '../types/curriculum';

export function useAcademyProgress() {
  const [progress, setProgress] = useState<AcademyProgressState>(() =>
    readAcademyProgress(),
  );
  const [onboarding, setOnboarding] = useState<OnboardingPreferences>(() =>
    readOnboardingPreferences(),
  );
  const [bookmarks, setBookmarks] = useState<LessonBookmark[]>(() =>
    readBookmarks(),
  );
  const [notes, setNotes] = useState<StudyNote[]>(() => readStudyNotes());
  const [revisionQueue, setRevisionQueue] = useState<RevisionScheduleItem[]>(
    () => readRevisionSchedule(),
  );

  const refresh = useCallback(() => {
    setProgress(readAcademyProgress());
    setOnboarding(readOnboardingPreferences());
    setBookmarks(readBookmarks());
    setNotes(readStudyNotes());
    setRevisionQueue(readRevisionSchedule());
  }, []);

  useEffect(() => {
    window.addEventListener('learnml.academy', refresh);
    window.addEventListener('learnml.progress', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('learnml.academy', refresh);
      window.removeEventListener('learnml.progress', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);

  const setLanguage = useCallback((lang: LearningLanguage) => {
    setAcademyLanguage(lang);
  }, []);

  const saveOnboarding = useCallback((prefs: OnboardingPreferences) => {
    writeOnboardingPreferences(prefs);
  }, []);

  const startLesson = useCallback((moduleId: string, lessonId: string) => {
    markLessonStarted(moduleId, lessonId);
  }, []);

  const toggleLessonComplete = useCallback(
    (moduleId: string, lessonId: string) => {
      toggleAcademyLessonComplete(moduleId, lessonId);
    },
    [],
  );

  const completeExercise = useCallback((exerciseId: string) => {
    markExerciseCompleted(exerciseId);
  }, []);

  const recordCheck = useCallback(
    (params: {
      questionId: string;
      concept: string;
      moduleId: string;
      lessonId: string;
      correct: boolean;
    }) => {
      recordKnowledgeCheckAttempt(params);
    },
    [],
  );

  const recordAssessment = useCallback(
    (attempt: Omit<AssessmentAttempt, 'id' | 'completedAtIso'>) => {
      saveAssessmentAttempt(attempt);
    },
    [],
  );

  const toggleSavedBookmark = useCallback(
    (item: Omit<LessonBookmark, 'savedAtIso'>) => toggleBookmark(item),
    [],
  );

  const resetCurriculum = useCallback(() => {
    resetCurriculumOnlyProgress();
  }, []);

  const dueRevisionCount = revisionQueue.filter(
    (item) => new Date(item.nextDueIso).getTime() <= Date.now(),
  ).length;

  return {
    progress,
    onboarding,
    bookmarks,
    notes,
    revisionQueue,
    dueRevisionCount,
    setLanguage,
    saveOnboarding,
    startLesson,
    toggleLessonComplete,
    completeExercise,
    recordCheck,
    recordAssessment,
    toggleSavedBookmark,
    resetCurriculum,
    refresh,
  };
}

/**
 * Tracks active study seconds ONLY while the page is visible and user
 * interacted within the last 90 seconds. Pauses automatically when hidden or idle.
 */
export function useActiveStudyTimer(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let lastActivityMs = Date.now();
    const markActive = () => {
      lastActivityMs = Date.now();
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('scroll', markActive, { passive: true });

    const interval = window.setInterval(() => {
      const isVisible = document.visibilityState === 'visible';
      const isRecent = Date.now() - lastActivityMs < 90_000;
      if (isVisible && isRecent) {
        addActiveLearningSeconds(5);
      }
    }, 5_000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('scroll', markActive);
    };
  }, [enabled]);
}
