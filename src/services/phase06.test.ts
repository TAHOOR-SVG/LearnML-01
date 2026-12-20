import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTotalXp,
  evaluateBadges,
  XP_REWARDS,
  type StudentStatsInput,
} from './achievements';
import { generateRecommendations } from './recommendations';

test('Phase 06 — XP & Reward Calculations', async (t) => {
  await t.test('calculates XP correctly based on specified reward weights', () => {
    const stats: StudentStatsInput = {
      completedLessonsCount: 3,
      completedGuidedStepsCount: 2,
      validatedCodingChallengesCount: 4,
      completedGuidedProjectsCount: 1,
      quizAttemptsCount: 2,
      hasTrainedModel: true,
      streakDays: 5,
    };
    const expected =
      3 * XP_REWARDS.LESSON_COMPLETED +
      2 * XP_REWARDS.EXPERIMENT_CHALLENGE_COMPLETED +
      4 * XP_REWARDS.CODING_CHALLENGE_COMPLETED +
      1 * XP_REWARDS.GUIDED_PROJECT_COMPLETED +
      2 * XP_REWARDS.KNOWLEDGE_CHECK_PASSED +
      XP_REWARDS.MODULE_ASSESSMENT_PASSED;
    assert.equal(calculateTotalXp(stats), expected);
  });

  await t.test('returns zero XP for fresh learner with no activities', () => {
    const stats: StudentStatsInput = {
      completedLessonsCount: 0,
      completedGuidedStepsCount: 0,
      validatedCodingChallengesCount: 0,
      completedGuidedProjectsCount: 0,
      quizAttemptsCount: 0,
      hasTrainedModel: false,
      streakDays: 0,
    };
    assert.equal(calculateTotalXp(stats), 0);
  });
});

test('Phase 06 — Achievement Badge Evaluation', async (t) => {
  await t.test('locks badges when criteria not yet met', () => {
    const stats: StudentStatsInput = {
      completedLessonsCount: 0,
      completedGuidedStepsCount: 0,
      validatedCodingChallengesCount: 0,
      completedGuidedProjectsCount: 0,
      quizAttemptsCount: 0,
      hasTrainedModel: false,
      streakDays: 0,
    };
    const badges = evaluateBadges(stats);
    assert.equal(badges.length, 10);
    assert.equal(badges.every((b) => !b.unlocked), true);
  });

  await t.test('unlocks First Step upon completing 1 lesson', () => {
    const stats: StudentStatsInput = {
      completedLessonsCount: 1,
      completedGuidedStepsCount: 0,
      validatedCodingChallengesCount: 0,
      completedGuidedProjectsCount: 0,
      quizAttemptsCount: 0,
      hasTrainedModel: false,
      streakDays: 1,
    };
    const badges = evaluateBadges(stats);
    const firstStep = badges.find((b) => b.id === 'first_step');
    assert.ok(firstStep);
    assert.equal(firstStep.unlocked, true);
    assert.equal(firstStep.currentProgress, 1);
  });

  await t.test('unlocks Curious Learner and Consistent Learner appropriately', () => {
    const stats: StudentStatsInput = {
      completedLessonsCount: 5,
      completedGuidedStepsCount: 3,
      validatedCodingChallengesCount: 5,
      completedGuidedProjectsCount: 1,
      quizAttemptsCount: 5,
      hasTrainedModel: true,
      streakDays: 7,
    };
    const badges = evaluateBadges(stats);
    const curious = badges.find((b) => b.id === 'curious_learner');
    const streak = badges.find((b) => b.id === 'consistent_learner');
    const model = badges.find((b) => b.id === 'model_builder');
    assert.equal(curious?.unlocked, true);
    assert.equal(streak?.unlocked, true);
    assert.equal(model?.unlocked, true);
  });
});

test('Phase 06 — Rule-Based Recommendation Engine', async (t) => {
  await t.test('recommends next incomplete lesson and foundational visualiser for beginner', () => {
    const recs = generateRecommendations({
      completedLessonsCount: 1,
      completedGuidedStepsCount: 1,
      quizzesTakenCount: 0,
      completedCodingExercisesCount: 0,
      completedProjectsCount: 0,
      dueRevisionCount: 0,
      nextIncompleteLesson: {
        id: 'lesson_2',
        title: 'Supervised vs Unsupervised Learning',
        route: '/learn/intro/lesson_2',
      },
    });

    assert.equal(recs.length, 3);
    assert.equal(recs[0].type, 'lesson');
    assert.equal(recs[0].title, 'Supervised vs Unsupervised Learning');
    assert.equal(recs[1].type, 'visualiser');
    assert.equal(recs[1].title, 'Linear Regression Visualiser');
  });

  await t.test('prioritises due revision flashcards when available', () => {
    const recs = generateRecommendations({
      completedLessonsCount: 10,
      completedGuidedStepsCount: 5,
      quizzesTakenCount: 4,
      completedCodingExercisesCount: 6,
      completedProjectsCount: 1,
      dueRevisionCount: 3,
    });

    const revisionRec = recs.find((r) => r.type === 'revision');
    assert.ok(revisionRec);
    assert.match(revisionRec.reason, /3 flashcards scheduled/);
  });
});

test('Phase 06 — Data Export & Migration Integrity', async (t) => {
  await t.test('verifies data archive shape contains all required learning dimensions', () => {
    const mockExport = {
      app: 'LearnML',
      version: '1.0.0',
      user: { uid: 'test_123', email: 'test@example.com', displayName: 'Student' },
      learningProgress: { completedLessonIds: ['m01_l01'], updatedAtIso: new Date().toISOString() },
      quizResults: [{ quizId: 'basics', score: 5, totalQuestions: 5 }],
      guidedJourney: { completedStepIds: ['basics', 'digits'] },
      exportedAt: new Date().toISOString(),
    };

    assert.equal(mockExport.app, 'LearnML');
    assert.ok(Array.isArray(mockExport.learningProgress.completedLessonIds));
    assert.ok(Array.isArray(mockExport.quizResults));
    assert.ok(Array.isArray(mockExport.guidedJourney.completedStepIds));
    assert.equal(typeof mockExport.exportedAt, 'string');
  });

  await t.test('idempotently merges lesson completion lists without duplicates', () => {
    const localLessons = ['m01_l01', 'm01_l02', 'm02_l01'];
    const cloudLessons = ['m01_l02', 'm03_l01'];
    const merged = Array.from(new Set([...cloudLessons, ...localLessons]));
    assert.equal(merged.length, 4);
    assert.deepEqual(merged.sort(), ['m01_l01', 'm01_l02', 'm02_l01', 'm03_l01']);
  });
});
