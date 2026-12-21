import { CURRICULUM_MODULES_META } from '../learning/curriculum/index';
import { GLOSSARY_ENTRIES } from '../learning/glossary/glossaryData';
import { VISUALISER_CATALOG } from '../visualisation/registry/catalog';
import { CODING_EXERCISES } from '../coding/exercises/catalog';
import { GUIDED_PYTHON_PROJECTS } from '../coding/projects/catalog';

export interface PlatformStatsSnapshot {
  modules: number;
  lessons: number;
  visualisers: number;
  codingExercises: number;
  guidedProjects: number;
  glossaryTerms: number;
}

/**
 * Computes genuine platform counts dynamically from live application registries.
 */
export function getPlatformStats(): PlatformStatsSnapshot {
  const modules = CURRICULUM_MODULES_META.length;
  const lessons = CURRICULUM_MODULES_META.reduce(
    (sum, mod) => sum + mod.lessonSummaries.length,
    0,
  );
  return {
    modules,
    lessons,
    visualisers: VISUALISER_CATALOG.length,
    codingExercises: CODING_EXERCISES.length,
    guidedProjects: GUIDED_PYTHON_PROJECTS.length,
    glossaryTerms: GLOSSARY_ENTRIES.length,
  };
}
