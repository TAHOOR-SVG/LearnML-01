import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearQuizResults,
  readLearningProgress,
  readQuizResults,
  readThemePreference,
  saveQuizResult,
  writeLearningProgress,
  writeThemePreference,
  type StorageBackend,
} from './storage';

function createMemoryStorage(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('theme preference persists and handles invalid values safely', () => {
  const storage = createMemoryStorage();
  assert.equal(readThemePreference(storage), null);
  writeThemePreference('dark', storage);
  assert.equal(readThemePreference(storage), 'dark');
  storage.setItem('learnml_theme', 'purple-invalid');
  assert.equal(readThemePreference(storage), null);
});

test('learning progress recovers cleanly from corrupted JSON', () => {
  const storage = createMemoryStorage();
  storage.setItem('learnml_learning_progress', '{corrupted');
  const fallback = readLearningProgress(storage);
  assert.deepEqual(fallback.completedLessonIds, []);
  assert.equal(fallback.lastVisitedLessonId, null);

  writeLearningProgress(
    {
      completedLessonIds: ['what-is-ml', 'features-and-labels'],
      lastVisitedLessonId: 'features-and-labels',
      updatedAtIso: '2026-12-19T00:00:00.000Z',
    },
    storage
  );
  const loaded = readLearningProgress(storage);
  assert.deepEqual(loaded.completedLessonIds, [
    'what-is-ml',
    'features-and-labels',
  ]);
});

test('quiz results save and clear cleanly', () => {
  const storage = createMemoryStorage();
  saveQuizResult(
    {
      id: 'a1',
      completedAtIso: '2026-12-19T00:00:00.000Z',
      totalQuestions: 4,
      correctCount: 3,
      answers: { q1: 'b' },
    },
    storage
  );
  assert.equal(readQuizResults(storage).length, 1);
  clearQuizResults(storage);
  assert.equal(readQuizResults(storage).length, 0);
});
