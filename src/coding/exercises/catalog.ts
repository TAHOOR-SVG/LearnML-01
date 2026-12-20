import type { CodingExercise, CodingTrackId } from '../types/coding';
import { FOUNDATIONS_EXERCISES } from './foundations';
import { DATA_TRACK_EXERCISES } from './dataTracks';
import { ML_TRACK_EXERCISES } from './mlTrack';

export const CODING_TRACKS: {
  id: CodingTrackId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'foundations',
    label: 'Level 1 · Python Foundations',
    shortLabel: 'Python Basics',
    description: 'Variables, types, lists, dictionaries, conditions, loops, and functions.',
  },
  {
    id: 'numpy',
    label: 'Level 2 · NumPy',
    shortLabel: 'NumPy',
    description: 'Arrays, vectorised math, statistics, scaling, reshaping, and dot products.',
  },
  {
    id: 'pandas',
    label: 'Level 3 · Pandas',
    shortLabel: 'Pandas',
    description: 'Loading CSVs, filtering, missing values, feature engineering, and groupby.',
  },
  {
    id: 'visualisation',
    label: 'Level 4 · Visualisation',
    shortLabel: 'Charts',
    description: 'Line, bar, histogram, scatter, boxplot, subplots, and correlation heatmaps.',
  },
  {
    id: 'ml',
    label: 'Level 5 · Machine Learning',
    shortLabel: 'ML',
    description: 'Train/test split, regression, classification, KNN, trees, clustering, and CV.',
  },
];

export const CODING_EXERCISES: CodingExercise[] = [
  ...FOUNDATIONS_EXERCISES,
  ...DATA_TRACK_EXERCISES,
  ...ML_TRACK_EXERCISES,
];

export function getExerciseById(id: string): CodingExercise | undefined {
  return CODING_EXERCISES.find((ex) => ex.id === id);
}
