import type {
  CurriculumModule,
  GlossaryEntry,
  ModuleMetadata,
} from '../types/curriculum';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  stats: {
    moduleCount: number;
    lessonCount: number;
    knowledgeCheckCount: number;
    moduleAssessmentCount: number;
    exerciseCount: number;
    glossaryCount: number;
  };
}

const VALID_EXPERIMENT_ROUTES = new Set([
  '/experiments',
  '/experiments/digit-recognition',
  '/experiments/spam-detection',
  '/experiments/movie-recommendation',
  '/playground',
  '/train',
  '/quiz',
  '/learn',
]);

export function detectPrerequisiteCycle(modules: ModuleMetadata[]): string[] | null {
  const map = new Map(modules.map((m) => [m.id, m]));
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function dfs(id: string, trail: string[]): string[] | null {
    if (visiting.has(id)) return [...trail, id];
    if (visited.has(id)) return null;
    visiting.add(id);
    const mod = map.get(id);
    if (mod) {
      for (const pre of mod.prerequisiteIds) {
        const cycle = dfs(pre, [...trail, id]);
        if (cycle) return cycle;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return null;
  }

  for (const mod of modules) {
    const cycle = dfs(mod.id, []);
    if (cycle) return cycle;
  }
  return null;
}

export function validateCurriculumIntegrity(
  modules: CurriculumModule[],
  glossary: GlossaryEntry[],
): ValidationResult {
  const errors: string[] = [];
  const moduleIds = new Set<string>();
  const globalLessonCompositeKeys = new Set<string>();
  const questionIds = new Set<string>();
  const exerciseIds = new Set<string>();
  const glossaryIds = new Set(glossary.map((g) => g.id));

  let lessonCount = 0;
  let knowledgeCheckCount = 0;
  let moduleAssessmentCount = 0;
  let exerciseCount = 0;

  for (const mod of modules) {
    if (moduleIds.has(mod.id)) {
      errors.push(`Duplicate module ID: ${mod.id}`);
    }
    moduleIds.add(mod.id);
  }

  for (const mod of modules) {
    for (const pre of mod.prerequisiteIds) {
      if (!moduleIds.has(pre)) {
        errors.push(`Module ${mod.id} references missing prerequisite: ${pre}`);
      }
    }
    if (mod.nextModuleId && !moduleIds.has(mod.nextModuleId)) {
      errors.push(
        `Module ${mod.id} references missing nextModuleId: ${mod.nextModuleId}`,
      );
    }

    if (mod.lessons.length === 0) {
      errors.push(`Module ${mod.id} has zero lessons`);
    }

    for (const lesson of mod.lessons) {
      lessonCount += 1;
      const comp = `${mod.id}::${lesson.id}`;
      if (globalLessonCompositeKeys.has(comp)) {
        errors.push(`Duplicate lesson key: ${comp}`);
      }
      globalLessonCompositeKeys.add(comp);

      if (lesson.moduleId !== mod.id) {
        errors.push(`Lesson ${lesson.id} moduleId mismatch (${lesson.moduleId} !== ${mod.id})`);
      }
      if (!lesson.title.trim() || lesson.explanation.length === 0) {
        errors.push(`Empty lesson content in ${comp}`);
      }
      if (!lesson.analogy.scenario.trim() || !lesson.keyTakeaway.trim()) {
        errors.push(`Missing analogy or keyTakeaway in ${comp}`);
      }

      if (lesson.experimentLink) {
        const baseRoute = lesson.experimentLink.route.split('?')[0];
        if (!VALID_EXPERIMENT_ROUTES.has(baseRoute) && !baseRoute.startsWith('/learn/')) {
          errors.push(`Invalid experiment route "${lesson.experimentLink.route}" in ${comp}`);
        }
      }

      for (const termId of lesson.glossaryTerms) {
        if (!glossaryIds.has(termId)) {
          errors.push(`Broken glossary term "${termId}" in ${comp}`);
        }
      }

      if (lesson.exercise) {
        exerciseCount += 1;
        if (exerciseIds.has(lesson.exercise.id)) {
          errors.push(`Duplicate exercise ID: ${lesson.exercise.id}`);
        }
        exerciseIds.add(lesson.exercise.id);
      }

      if (lesson.knowledgeChecks.length < 2) {
        errors.push(`Lesson ${comp} has fewer than 2 knowledge check questions`);
      }

      for (const qc of lesson.knowledgeChecks) {
        knowledgeCheckCount += 1;
        if (questionIds.has(qc.id)) {
          errors.push(`Duplicate knowledge check ID: ${qc.id}`);
        }
        questionIds.add(qc.id);
        if (!qc.options.some((o) => o.id === qc.correctOptionId)) {
          errors.push(`Invalid correctOptionId in question ${qc.id}`);
        }
      }
    }

    if (mod.moduleAssessment.length === 0) {
      errors.push(`Module ${mod.id} missing moduleAssessment questions`);
    }

    for (const mq of mod.moduleAssessment) {
      moduleAssessmentCount += 1;
      if (questionIds.has(mq.id)) {
        errors.push(`Duplicate module assessment question ID: ${mq.id}`);
      }
      questionIds.add(mq.id);
      if (!mq.options.some((o) => o.id === mq.correctOptionId)) {
        errors.push(`Invalid correctOptionId in module assessment ${mq.id}`);
      }
    }
  }

  const cycle = detectPrerequisiteCycle(modules);
  if (cycle) {
    errors.push(`Circular prerequisite detected: ${cycle.join(' -> ')}`);
  }

  for (const entry of glossary) {
    if (!entry.term.trim() || !entry.definition.trim()) {
      errors.push(`Empty glossary entry: ${entry.id}`);
    }
    const targetKey = `${entry.lessonLink.moduleId}::${entry.lessonLink.lessonId}`;
    if (!globalLessonCompositeKeys.has(targetKey)) {
      errors.push(`Glossary entry ${entry.id} links to missing lesson ${targetKey}`);
    }
    for (const rel of entry.relatedIds) {
      if (!glossaryIds.has(rel)) {
        errors.push(`Glossary entry ${entry.id} references missing relatedId ${rel}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      moduleCount: modules.length,
      lessonCount,
      knowledgeCheckCount,
      moduleAssessmentCount,
      exerciseCount,
      glossaryCount: glossary.length,
    },
  };
}
