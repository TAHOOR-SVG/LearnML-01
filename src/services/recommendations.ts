export interface Recommendation {
  id: string;
  type: 'lesson' | 'visualiser' | 'coding' | 'revision' | 'project';
  title: string;
  category: string;
  reason: string;
  route: string;
  priority: 'high' | 'medium' | 'normal';
}

export interface RecommendationContext {
  completedLessonsCount: number;
  completedGuidedStepsCount: number;
  quizzesTakenCount: number;
  lastQuizScore?: { score: number; total: number };
  completedCodingExercisesCount: number;
  completedProjectsCount: number;
  dueRevisionCount: number;
  nextIncompleteLesson?: { id: string; title: string; route: string };
}

export function generateRecommendations(context: RecommendationContext): Recommendation[] {
  const recs: Recommendation[] = [];

  // 1. Revision Flashcards if due (High Priority)
  if (context.dueRevisionCount > 0) {
    recs.push({
      id: 'revision_cards',
      type: 'revision',
      title: 'Smart Spaced Repetition',
      category: 'Active Recall',
      reason: `You have ${context.dueRevisionCount} flashcard${context.dueRevisionCount === 1 ? '' : 's'} scheduled for review today.`,
      route: '/learn/revision',
      priority: 'high',
    });
  }

  // 2. Next Academy Lesson
  if (context.nextIncompleteLesson) {
    recs.push({
      id: 'next_lesson',
      type: 'lesson',
      title: context.nextIncompleteLesson.title,
      category: 'Academy Curriculum',
      reason: 'Continue building structured machine learning theoretical foundations.',
      route: context.nextIncompleteLesson.route,
      priority: 'high',
    });
  } else {
    recs.push({
      id: 'studio_explore',
      type: 'lesson',
      title: 'No-Code Machine Learning Studio',
      category: 'Hands-on Practice',
      reason: 'You have made significant progress in core lessons. Train and compare models on custom datasets.',
      route: '/studio',
      priority: 'high',
    });
  }

  // 3. Interactive Visualiser
  if (context.completedGuidedStepsCount < 3) {
    recs.push({
      id: 'visualiser_linreg',
      type: 'visualiser',
      title: 'Linear Regression Visualiser',
      category: 'Algorithm Studio',
      reason: 'Directly manipulate the slope and intercept to understand Ordinary Least Squares and MSE minimization.',
      route: '/visualise/linear-regression',
      priority: 'high',
    });
  } else {
    recs.push({
      id: 'visualiser_decision_tree',
      type: 'visualiser',
      title: 'Decision Tree Visualiser',
      category: 'Algorithm Studio',
      reason: 'Inspect hierarchical feature threshold splits and Gini impurity calculations visually.',
      route: '/visualise/decision-tree',
      priority: 'medium',
    });
  }

  // 4. Coding Challenge / Python Playground
  if (context.completedCodingExercisesCount < 5) {
    recs.push({
      id: 'coding_numpy',
      type: 'coding',
      title: 'NumPy Vector & Matrix Operations',
      category: 'Python Playground',
      reason: 'Practise essential array broadcasting and linear algebra computations used in model weights.',
      route: '/build/python',
      priority: 'medium',
    });
  } else {
    recs.push({
      id: 'guided_project_knn',
      type: 'project',
      title: 'Customer Churn Classification Project',
      category: 'Guided Project',
      reason: 'Apply feature scaling, model fitting, and evaluation on real tabular telemetry.',
      route: '/build/projects',
      priority: 'medium',
    });
  }

  const priorityOrder: Record<string, number> = { high: 0, medium: 1, normal: 2 };
  recs.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return recs.slice(0, 3);
}
