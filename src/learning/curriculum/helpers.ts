import type {
  CurriculumReference,
  DifficultyLevel,
  KnowledgeCheckItem,
  QuestionKind,
} from '../types/curriculum';

export const TRUSTED_REFS: Record<string, CurriculumReference> = {
  googleMlCrash: {
    title: 'Machine Learning Crash Course',
    source: 'Google for Developers',
    url: 'https://developers.google.com/machine-learning/crash-course',
  },
  scikitLearn: {
    title: 'Scikit-learn User Guide',
    source: 'scikit-learn',
    url: 'https://scikit-learn.org/stable/user_guide.html',
  },
  numpyDocs: {
    title: 'NumPy User Guide',
    source: 'NumPy Documentation',
    url: 'https://numpy.org/doc/stable/user/index.html',
  },
  pandasDocs: {
    title: 'Pandas Getting Started',
    source: 'pandas Documentation',
    url: 'https://pandas.pydata.org/docs/getting_started/index.html',
  },
  matplotlibDocs: {
    title: 'Matplotlib Tutorials',
    source: 'Matplotlib Documentation',
    url: 'https://matplotlib.org/stable/tutorials/index.html',
  },
  pythonDocs: {
    title: 'The Python Tutorial',
    source: 'Python Software Foundation',
    url: 'https://docs.python.org/3/tutorial/',
  },
  pytorchDocs: {
    title: 'PyTorch Tutorials',
    source: 'PyTorch Documentation',
    url: 'https://pytorch.org/tutorials/',
  },
  tensorflowDocs: {
    title: 'TensorFlow Tutorials',
    source: 'TensorFlow Documentation',
    url: 'https://www.tensorflow.org/tutorials',
  },
  uciRepo: {
    title: 'UCI Machine Learning Repository',
    source: 'UC Irvine',
    url: 'https://archive.ics.uci.edu/',
  },
  mnistRef: {
    title: 'The MNIST Database of Handwritten Digits',
    source: 'LeCun, Cortes & Burges',
    url: 'https://yann.lecun.com/exdb/mnist/',
  },
  movielensRef: {
    title: 'The MovieLens Datasets',
    source: 'Harper & Konstan (GroupLens)',
    url: 'https://grouplens.org/datasets/movielens/',
  },
};

export function makeCheck(params: {
  id: string;
  moduleId: string;
  lessonId: string;
  concept: string;
  kind?: QuestionKind;
  difficulty?: DifficultyLevel;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  misconception?: string;
}): KnowledgeCheckItem {
  const letters = ['a', 'b', 'c', 'd'];
  const opts = params.options.map((text, idx) => ({
    id: `${params.id}-${letters[idx] ?? idx}`,
    text,
  }));
  const correctOpt = opts[params.correctIndex];
  if (!correctOpt) {
    throw new Error(`Invalid correctIndex for check ${params.id}`);
  }
  return {
    id: params.id,
    kind: params.kind ?? 'multiple-choice',
    concept: params.concept,
    difficulty: params.difficulty ?? 'Beginner',
    prompt: params.prompt,
    options: opts,
    correctOptionId: correctOpt.id,
    explanation: params.explanation,
    misconception: params.misconception,
    lessonRef: {
      moduleId: params.moduleId,
      lessonId: params.lessonId,
    },
  };
}
