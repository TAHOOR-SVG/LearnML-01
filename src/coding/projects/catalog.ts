import type { GuidedPythonProject } from '../types/coding';
import { PROJECTS_PART_A } from './projectsBeginner';
import { PROJECTS_PART_B } from './projectsAdvanced';

export const GUIDED_PYTHON_PROJECTS: GuidedPythonProject[] = [
  ...PROJECTS_PART_A,
  ...PROJECTS_PART_B,
];

export function getGuidedProjectById(id: string): GuidedPythonProject | undefined {
  return GUIDED_PYTHON_PROJECTS.find((p) => p.id === id);
}

export function getPythonProjectForStudioId(
  studioProjectId: string,
): GuidedPythonProject | undefined {
  return GUIDED_PYTHON_PROJECTS.find(
    (p) => p.relatedStudioProjectId === studioProjectId,
  );
}
