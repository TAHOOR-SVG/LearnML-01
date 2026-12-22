export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  criteria: string;
  iconType: 'step' | 'curious' | 'pattern' | 'model' | 'python' | 'detective' | 'streak' | 'solver' | 'explorer' | 'creator';
  maxProgress: number;
  currentProgress: number;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface StudentStatsInput {
  completedLessonsCount: number;
  completedGuidedStepsCount: number;
  validatedCodingChallengesCount: number;
  completedGuidedProjectsCount: number;
  quizAttemptsCount: number;
  hasTrainedModel: boolean;
  streakDays: number;
}

export const XP_REWARDS = {
  LESSON_COMPLETED: 10,
  KNOWLEDGE_CHECK_PASSED: 5,
  EXPERIMENT_CHALLENGE_COMPLETED: 15,
  CODING_CHALLENGE_COMPLETED: 20,
  MODULE_ASSESSMENT_PASSED: 30,
  GUIDED_PROJECT_COMPLETED: 50,
} as const;

export function calculateTotalXp(stats: StudentStatsInput): number {
  return (
    stats.completedLessonsCount * XP_REWARDS.LESSON_COMPLETED +
    stats.completedGuidedStepsCount * XP_REWARDS.EXPERIMENT_CHALLENGE_COMPLETED +
    stats.validatedCodingChallengesCount * XP_REWARDS.CODING_CHALLENGE_COMPLETED +
    stats.quizAttemptsCount * XP_REWARDS.KNOWLEDGE_CHECK_PASSED +
    stats.completedGuidedProjectsCount * XP_REWARDS.GUIDED_PROJECT_COMPLETED +
    (stats.hasTrainedModel ? XP_REWARDS.MODULE_ASSESSMENT_PASSED : 0)
  );
}

export function evaluateBadges(stats: StudentStatsInput): AchievementBadge[] {
  return [
    {
      id: 'first_step',
      title: 'First Step',
      description: 'Complete your first machine learning lesson.',
      criteria: '1 lesson completed',
      iconType: 'step',
      maxProgress: 1,
      currentProgress: Math.min(1, stats.completedLessonsCount),
      unlocked: stats.completedLessonsCount >= 1,
    },
    {
      id: 'curious_learner',
      title: 'Curious Learner',
      description: 'Complete five interactive lessons.',
      criteria: '5 lessons completed',
      iconType: 'curious',
      maxProgress: 5,
      currentProgress: Math.min(5, stats.completedLessonsCount),
      unlocked: stats.completedLessonsCount >= 5,
    },
    {
      id: 'pattern_explorer',
      title: 'Pattern Explorer',
      description: 'Complete three visualiser labs or experiments.',
      criteria: '3 visualiser challenges completed',
      iconType: 'pattern',
      maxProgress: 3,
      currentProgress: Math.min(3, stats.completedGuidedStepsCount),
      unlocked: stats.completedGuidedStepsCount >= 3,
    },
    {
      id: 'model_builder',
      title: 'Model Builder',
      description: 'Train your first machine learning model in Studio or Playground.',
      criteria: '1 model trained',
      iconType: 'model',
      maxProgress: 1,
      currentProgress: stats.hasTrainedModel ? 1 : 0,
      unlocked: stats.hasTrainedModel,
    },
    {
      id: 'python_starter',
      title: 'Python Starter',
      description: 'Complete five Python programming exercises.',
      criteria: '5 Python challenges solved',
      iconType: 'python',
      maxProgress: 5,
      currentProgress: Math.min(5, stats.validatedCodingChallengesCount),
      unlocked: stats.validatedCodingChallengesCount >= 5,
    },
    {
      id: 'data_detective',
      title: 'Data Detective',
      description: 'Explore a dataset and inspect features or correlations.',
      criteria: '1 dataset explored in Studio or Code',
      iconType: 'detective',
      maxProgress: 1,
      currentProgress: stats.completedGuidedStepsCount >= 2 ? 1 : 0,
      unlocked: stats.completedGuidedStepsCount >= 2,
    },
    {
      id: 'consistent_learner',
      title: 'Consistent Learner',
      description: 'Maintain a 7-day active learning streak.',
      criteria: '7-day streak',
      iconType: 'streak',
      maxProgress: 7,
      currentProgress: Math.min(7, stats.streakDays),
      unlocked: stats.streakDays >= 7,
    },
    {
      id: 'problem_solver',
      title: 'Problem Solver',
      description: 'Pass 10 quiz checks and challenges.',
      criteria: '10 assessments passed',
      iconType: 'solver',
      maxProgress: 10,
      currentProgress: Math.min(10, stats.quizAttemptsCount + stats.validatedCodingChallengesCount),
      unlocked: stats.quizAttemptsCount + stats.validatedCodingChallengesCount >= 10,
    },
    {
      id: 'ml_explorer',
      title: 'Machine Learning Explorer',
      description: 'Complete the foundational learning stage in Learnbit Academy.',
      criteria: 'Foundations stage completed',
      iconType: 'explorer',
      maxProgress: 10,
      currentProgress: Math.min(10, stats.completedLessonsCount),
      unlocked: stats.completedLessonsCount >= 10,
    },
    {
      id: 'project_creator',
      title: 'Project Creator',
      description: 'Complete a guided Python machine learning project.',
      criteria: '1 guided project completed',
      iconType: 'creator',
      maxProgress: 1,
      currentProgress: Math.min(1, stats.completedGuidedProjectsCount),
      unlocked: stats.completedGuidedProjectsCount >= 1,
    },
  ];
}
