import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRICULUM_MODULES_META,
  loadAllCurriculumModules,
  resolveLegacyLessonRedirect,
  searchAcademyContent,
} from './curriculum';
import { GLOSSARY_ENTRIES } from './glossary/glossaryData';
import {
  detectPrerequisiteCycle,
  validateCurriculumIntegrity,
} from './services/validation';
import {
  DEFAULT_ONBOARDING,
  deleteStudyNote,
  formatNotesAsMarkdown,
  generateDeterministicRoadmap,
  nextIntervalDays,
  rateRevisionItem,
  readAcademyProgress,
  readBookmarks,
  readRevisionSchedule,
  readStudyNotes,
  recordKnowledgeCheckAttempt,
  saveStudyNote,
  toggleAcademyLessonComplete,
  toggleBookmark,
} from './services/curriculumStorage';
import { getLessonTranslation } from './translations/hinglish';
import { writeLearningProgress, type StorageBackend } from '../services/storage';
import type { ModuleMetadata } from './types/curriculum';

function createMemoryStorage(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('full 16-module curriculum and 100+ glossary entries pass integrity check cleanly', async () => {
  const modules = await loadAllCurriculumModules();
  assert.equal(modules.length, 16);
  const res = validateCurriculumIntegrity(modules, GLOSSARY_ENTRIES);
  assert.deepEqual(res.errors, []);
  assert.equal(res.valid, true);
  assert.ok(res.stats.lessonCount >= 80, `Expected >= 80 lessons, got ${res.stats.lessonCount}`);
  assert.ok(res.stats.glossaryCount >= 100, `Expected >= 100 glossary terms, got ${res.stats.glossaryCount}`);
  assert.equal(modules.length, CURRICULUM_MODULES_META.length);
});

test('CURRICULUM_MODULES_META matches loaded module summaries cleanly', async () => {
  const modules = await loadAllCurriculumModules();
  for (const mod of modules) {
    const meta = CURRICULUM_MODULES_META.find((m) => m.id === mod.id);
    assert.ok(meta, `Missing metadata for ${mod.id}`);
    assert.equal(meta.lessonSummaries.length, mod.lessons.length);
    for (let i = 0; i < mod.lessons.length; i += 1) {
      assert.equal(meta.lessonSummaries[i].id, mod.lessons[i].id);
    }
  }
});

test('prerequisite cycle detector catches synthetic circular dependencies', () => {
  const sample: ModuleMetadata[] = [
    { ...CURRICULUM_MODULES_META[0], id: 'a', prerequisiteIds: ['b'] },
    { ...CURRICULUM_MODULES_META[1], id: 'b', prerequisiteIds: ['a'] },
  ];
  const cycle = detectPrerequisiteCycle(sample);
  assert.ok(cycle && cycle.length >= 2);
});

test('Phase 01 legacy lesson URLs and completed lessons migrate seamlessly', () => {
  assert.equal(
    resolveLegacyLessonRedirect('what-is-ml'),
    '/learn/m01-intro-ai/what-is-ml',
  );
  assert.equal(
    resolveLegacyLessonRedirect('accuracy-precision-recall'),
    '/learn/m08-evaluation/precision',
  );

  const mem = createMemoryStorage();
  writeLearningProgress(
    {
      completedLessonIds: ['what-is-ml', 'overfitting-underfitting'],
      lastVisitedLessonId: 'what-is-ml',
      updatedAtIso: '2026-12-19T10:00:00.000Z',
    },
    mem,
  );
  const migrated = readAcademyProgress(mem);
  assert.ok(migrated.completedLessonKeys.includes('m01-intro-ai::what-is-ml'));
  assert.ok(
    migrated.completedLessonKeys.includes('m08-evaluation::overfitting-underfitting'),
  );
});

test('deterministic roadmap personalises start module & pace by profile', () => {
  const beginnerMap = generateDeterministicRoadmap(
    { ...DEFAULT_ONBOARDING, experienceLevel: 'beginner', dailyMinutes: 15 },
    CURRICULUM_MODULES_META,
  );
  assert.equal(beginnerMap.recommendedStartModuleId, 'm01-intro-ai');
  assert.equal(beginnerMap.weeklyMinutes, 105);

  const practitionerMap = generateDeterministicRoadmap(
    {
      ...DEFAULT_ONBOARDING,
      experienceLevel: 'practitioner',
      objective: 'internships-interviews',
      dailyMinutes: 45,
    },
    CURRICULUM_MODULES_META,
  );
  assert.equal(practitionerMap.recommendedStartModuleId, 'm08-evaluation');
  assert.ok(
    practitionerMap.practicalActivities.some((a) =>
      a.route.includes('confusion-matrix'),
    ),
  );
});

test('spaced repetition intervals advance deterministically and enqueue wrong answers', () => {
  assert.equal(nextIntervalDays(1, 'good'), 3);
  assert.equal(nextIntervalDays(1, 'easy'), 7);
  assert.equal(nextIntervalDays(14, 'hard'), 1);

  const mem = createMemoryStorage();
  recordKnowledgeCheckAttempt(
    {
      questionId: 'q-test-1',
      concept: 'Confusion Matrix',
      moduleId: 'm08-evaluation',
      lessonId: 'confusion-matrix',
      correct: false,
    },
    '2026-12-20T00:00:00.000Z',
    mem,
  );
  const queue1 = readRevisionSchedule(mem);
  assert.equal(queue1.length, 1);
  assert.equal(queue1[0].intervalDays, 1);
  assert.equal(queue1[0].mistakeCount, 1);

  const queue2 = rateRevisionItem(
    'q-test-1',
    'easy',
    '2026-12-20T01:00:00.000Z',
    mem,
  );
  assert.equal(queue2[0].intervalDays, 7);
  assert.equal(queue2[0].streak, 1);
});

test('bookmarks, notes CRUD, markdown export, and lesson completion toggle cleanly', () => {
  const mem = createMemoryStorage();

  toggleAcademyLessonComplete('m01-intro-ai', 'what-is-ai', mem);
  assert.ok(
    readAcademyProgress(mem).completedLessonKeys.includes(
      'm01-intro-ai::what-is-ai',
    ),
  );

  toggleBookmark(
    {
      id: 'formula:m08:f1',
      kind: 'formula',
      title: 'F1 Score',
      subtitle: 'Module 08',
      route: '/learn/m08-evaluation/f1-score',
      formulaExpression: '2 * P * R / (P + R)',
    },
    mem,
  );
  assert.equal(readBookmarks(mem).length, 1);

  saveStudyNote(
    {
      moduleId: 'm08-evaluation',
      moduleTitle: '08 · Model Evaluation',
      lessonId: 'precision',
      lessonTitle: 'Precision',
      content: 'Use precision when false spam alarms harm users.',
    },
    mem,
  );
  const savedNotes = readStudyNotes(mem);
  assert.equal(savedNotes.length, 1);
  const md = formatNotesAsMarkdown(savedNotes);
  assert.ok(md.includes('Use precision when false spam alarms harm users.'));

  deleteStudyNote(savedNotes[0].id, mem);
  assert.equal(readStudyNotes(mem).length, 0);
});

test('unified search & Hinglish fallback contract work deterministically', () => {
  const hits = searchAcademyContent('confusion matrix', GLOSSARY_ENTRIES);
  assert.ok(hits.some((h) => h.route.includes('confusion-matrix')));

  const tr = getLessonTranslation('m01-intro-ai', 'what-is-ai');
  assert.equal(tr.hasHinglish, true);
  assert.ok(tr.translation?.openingQuestion);

  const untranslated = getLessonTranslation('m09-advanced-ml', 'bagging');
  assert.equal(untranslated.hasHinglish, false);
  assert.equal(untranslated.translation, null);
});
