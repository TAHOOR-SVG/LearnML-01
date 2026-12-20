import { useCallback, useEffect, useState } from 'react';
import {
  GUIDED_STEPS,
  markGuidedStep,
  readGuidedJourney,
  readLearningProgress,
  readQuizResults,
  resetGuidedJourney,
  type GuidedJourneyState,
} from '../services/storage';
import type { GuidedStepId, LearningProgressState, QuizAttemptRecord } from '../types';

export function useUnifiedProgress() {
  const [journey, setJourney] = useState<GuidedJourneyState>(() =>
    readGuidedJourney(),
  );
  const [lessons, setLessons] = useState<LearningProgressState>(() =>
    readLearningProgress(),
  );
  const [quizzes, setQuizzes] = useState<QuizAttemptRecord[]>(() =>
    readQuizResults(),
  );

  const refresh = useCallback(() => {
    setJourney(readGuidedJourney());
    setLessons(readLearningProgress());
    setQuizzes(readQuizResults());
  }, []);

  useEffect(() => {
    window.addEventListener('learnml.progress', refresh);
    window.addEventListener('lm.visit', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('learnml.progress', refresh);
      window.removeEventListener('lm.visit', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);

  const completeStep = useCallback((stepId: GuidedStepId) => {
    const next = markGuidedStep(stepId);
    setJourney(next);
  }, []);

  const resetJourney = useCallback(() => {
    const empty = resetGuidedJourney();
    setJourney(empty);
  }, []);

  const nextIncompleteStep =
    GUIDED_STEPS.find((s) => !journey.completedStepIds.includes(s.id)) ?? null;

  return {
    steps: GUIDED_STEPS,
    journey,
    lessons,
    quizzes,
    completedCount: journey.completedStepIds.length,
    totalSteps: GUIDED_STEPS.length,
    nextIncompleteStep,
    completeStep,
    resetJourney,
    refresh,
  };
}
