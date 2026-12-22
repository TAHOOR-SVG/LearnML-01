import { CURRICULUM_MODULES_META } from '../learning/curriculum/index';
import { GLOSSARY_ENTRIES } from '../learning/glossary/glossaryData';
import { VISUALISER_CATALOG } from '../visualisation/registry/catalog';
import type { CurriculumRef } from './types';

const STATIC_TOOLS: CurriculumRef[] = [
  {
    id: 'tool-python-playground',
    title: 'Python Coding Playground',
    route: '/build/python',
    kind: 'coding',
    summary: 'Write and run real Python ML code directly in your browser.',
    badge: 'Coding',
  },
  {
    id: 'tool-notebook',
    title: 'Interactive ML Notebook',
    route: '/build/notebook',
    kind: 'coding',
    summary: 'Cell-by-cell Python notebook experiments inside Learnbit.',
    badge: 'Notebook',
  },
  {
    id: 'tool-guided-projects',
    title: 'Guided ML Projects',
    route: '/build/projects',
    kind: 'coding',
    summary: 'Step-by-step end-to-end ML mini projects with checks.',
    badge: 'Projects',
  },
  {
    id: 'tool-studio',
    title: 'No-Code ML Studio',
    route: '/studio',
    kind: 'tool',
    summary: 'Explore datasets, train models, inspect metrics, and run what-if simulations.',
    badge: 'ML Studio',
  },
  {
    id: 'tool-studio-compare',
    title: 'Model Comparison Studio',
    route: '/studio/compare',
    kind: 'tool',
    summary: 'Compare trained models side by side across evaluation metrics.',
    badge: 'ML Studio',
  },
  {
    id: 'tool-quiz',
    title: 'Quiz & Practice Lab',
    route: '/quiz',
    kind: 'tool',
    summary: 'Quick Practice, Module Tests, and Final Practice Assessment.',
    badge: 'Practice',
  },
  {
    id: 'tool-revision',
    title: 'Revision Queue',
    route: '/learn/revision',
    kind: 'tool',
    summary: 'Personalised revision plan based on your progress and missed topics.',
    badge: 'Revision',
  },
  {
    id: 'tool-interview',
    title: 'Mock Interview Practice',
    route: '/practice/interview',
    kind: 'tool',
    summary: 'Practice ML viva and internship questions one turn at a time.',
    badge: 'Interview',
  },
  {
    id: 'exp-digits',
    title: 'Handwritten Digit Recognition Lab',
    route: '/experiments/digit-recognition',
    kind: 'experiment',
    summary: 'Draw digits 0–9 and watch a 3-layer neural network inspect pixels.',
    badge: 'Experiment',
  },
  {
    id: 'exp-spam',
    title: 'SMS Spam Detection Lab',
    route: '/experiments/spam-detection',
    kind: 'experiment',
    summary: 'Inspect TF-IDF Naive Bayes token weights live on any SMS.',
    badge: 'Experiment',
  },
  {
    id: 'exp-movies',
    title: 'Movie Recommendation Lab',
    route: '/experiments/movie-recommendation',
    kind: 'experiment',
    summary: 'See how cosine similarity matches multi-genre movie vectors.',
    badge: 'Experiment',
  },
  {
    id: 'exp-knn',
    title: 'Interactive KNN Playground',
    route: '/playground',
    kind: 'experiment',
    summary: 'Drop points and compare K=1 to K=9 decision boundaries.',
    badge: 'Experiment',
  },
  {
    id: 'exp-train',
    title: 'Train Your First Model Lab',
    route: '/train',
    kind: 'experiment',
    summary: 'Add apple and orange examples to train a live browser classifier.',
    badge: 'Experiment',
  },
  {
    id: 'tool-glossary',
    title: 'ML Glossary',
    route: '/learn/glossary',
    kind: 'glossary',
    summary: 'Search concise English and Hinglish definitions of ML terms.',
    badge: 'Glossary',
  },
];

let cachedRefs: CurriculumRef[] | null = null;
let cachedRouteSet: Set<string> | null = null;

export function getAllCurriculumRefs(): CurriculumRef[] {
  if (cachedRefs) return cachedRefs;
  const list: CurriculumRef[] = [...STATIC_TOOLS];

  for (const mod of CURRICULUM_MODULES_META) {
    list.push({
      id: `mod-${mod.id}`,
      title: `Module ${mod.number}: ${mod.title}`,
      route: `/learn/${mod.id}`,
      kind: 'module',
      summary: mod.description,
      badge: `Module ${mod.number}`,
    });
    for (const lesson of mod.lessonSummaries) {
      list.push({
        id: `lesson-${mod.id}-${lesson.id}`,
        title: lesson.title,
        route: `/learn/${mod.id}/${lesson.id}`,
        kind: 'lesson',
        summary: `${mod.shortTitle} · ${lesson.keywords.join(', ')}`,
        badge: `Lesson ${mod.number}`,
      });
    }
  }

  for (const vis of VISUALISER_CATALOG) {
    list.push({
      id: `vis-${vis.slug}`,
      title: `${vis.name} Visualiser`,
      route: vis.route,
      kind: 'visualiser',
      summary: vis.oneLineExplanation,
      badge: 'Visualiser',
    });
  }

  for (const entry of GLOSSARY_ENTRIES) {
    const targetRoute = entry.lessonLink
      ? `/learn/${entry.lessonLink.moduleId}/${entry.lessonLink.lessonId}`
      : '/learn/glossary';
    list.push({
      id: `gloss-${entry.id}`,
      title: entry.term,
      route: targetRoute,
      kind: 'glossary',
      summary: entry.definition,
      badge: 'Glossary',
    });
  }

  cachedRefs = list;
  return list;
}

export function getValidInternalRoutes(): Set<string> {
  if (cachedRouteSet) return cachedRouteSet;
  const routes = new Set<string>([
    '/',
    '/explore',
    '/progress',
    '/learn',
    '/learn/glossary',
    '/learn/bookmarks',
    '/learn/notes',
    '/learn/revision',
    '/visualise',
    '/visualise/mathematics',
    '/studio',
    '/studio/datasets',
    '/studio/workspace',
    '/studio/compare',
    '/studio/predict',
    '/studio/what-if',
    '/studio/projects',
    '/build/python',
    '/build/notebook',
    '/build/projects',
    '/quiz',
    '/practice/interview',
    '/experiments',
    '/playground',
    '/train',
    '/history',
    '/about',
    '/profile',
    '/settings',
    '/login',
    '/signup',
  ]);
  for (const ref of getAllCurriculumRefs()) {
    routes.add(ref.route);
  }
  cachedRouteSet = routes;
  return routes;
}

/** Strict allowlist validator preventing broken or injected internal routes */
export function validateInternalRoute(route: string): boolean {
  if (!route || typeof route !== 'string') return false;
  if (!route.startsWith('/') || route.startsWith('//')) return false;
  const clean = route.split('?')[0].split('#')[0];
  return getValidInternalRoutes().has(clean);
}

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'of', 'to', 'and', 'a', 'an', 'for', 'with', 'on', 'at', 'by', 'this', 'that',
  'what', 'how', 'why', 'can', 'you', 'me', 'my', 'please', 'explain', 'simple', 'simply', 'give',
  'example', 'examples', 'hinglish', 'english', 'about', 'does', 'do', 'mean', 'tell', 'help',
]);

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

export function retrieveCurriculumRefs(query: string, limit = 5): CurriculumRef[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) {
    return STATIC_TOOLS.slice(0, Math.min(limit, 4));
  }

  const scored: Array<{ ref: CurriculumRef; score: number }> = [];
  for (const ref of getAllCurriculumRefs()) {
    const titleLower = ref.title.toLowerCase();
    const summaryLower = ref.summary.toLowerCase();
    let score = 0;

    for (const token of tokens) {
      if (titleLower === token) score += 12;
      else if (titleLower.includes(token)) score += 6;
      if (summaryLower.includes(token)) score += 2;
    }

    if (score > 0) {
      if (ref.kind === 'lesson') score += 1.5;
      if (ref.kind === 'visualiser') score += 1.2;
      scored.push({ ref, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const uniqueRoutes = new Set<string>();
  const results: CurriculumRef[] = [];
  for (const item of scored) {
    if (uniqueRoutes.has(item.ref.route)) continue;
    uniqueRoutes.add(item.ref.route);
    results.push(item.ref);
    if (results.length >= limit) break;
  }

  return results;
}
