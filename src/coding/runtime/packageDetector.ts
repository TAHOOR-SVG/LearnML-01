import type { PythonPackageName } from '../types/coding';

const IMPORT_TO_PACKAGE: Record<string, PythonPackageName> = {
  numpy: 'numpy',
  np: 'numpy',
  pandas: 'pandas',
  pd: 'pandas',
  matplotlib: 'matplotlib',
  pyplot: 'matplotlib',
  pylab: 'matplotlib',
  sklearn: 'scikit-learn',
  scipy: 'scipy',
};

const PACKAGE_DEPENDENCIES: Record<PythonPackageName, PythonPackageName[]> = {
  numpy: ['numpy'],
  pandas: ['numpy', 'pandas'],
  matplotlib: ['numpy', 'matplotlib'],
  scipy: ['numpy', 'scipy'],
  'scikit-learn': ['numpy', 'scipy', 'scikit-learn'],
};

export const ALLOWED_DATASET_FILENAMES = new Set<string>([
  'house_prices.csv',
  'student_performance.csv',
  'iris.csv',
  'customer_segmentation.csv',
  'titanic_survival.csv',
  'fruit_classification.csv',
  'employee_attrition.csv',
  'sales_prediction.csv',
  'weather_classification.csv',
  'customer_churn.csv',
  'sms_spam.csv',
  'movies.csv',
]);

function stripCommentsAndStrings(code: string): string {
  // Remove triple-quoted strings, single/double-quoted strings, and comments conservatively
  // so words like "import pandas" inside print statements don't trigger unnecessary downloads.
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    if (ch === '#') {
      while (i < n && code[i] !== '\n') i += 1;
      continue;
    }
    if (
      (ch === '"' || ch === "'") &&
      code[i + 1] === ch &&
      code[i + 2] === ch
    ) {
      const q = ch.repeat(3);
      i += 3;
      while (i < n && code.slice(i, i + 3) !== q) {
        if (code[i] === '\\') i += 1;
        i += 1;
      }
      i += 3;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i += 1;
      while (i < n && code[i] !== q && code[i] !== '\n') {
        if (code[i] === '\\') i += 1;
        i += 1;
      }
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

export function detectRequiredPackages(
  code: string,
  extraPackages: PythonPackageName[] = [],
): PythonPackageName[] {
  const cleaned = stripCommentsAndStrings(code);
  const found = new Set<PythonPackageName>();

  const addWithDeps = (pkg: PythonPackageName) => {
    for (const dep of PACKAGE_DEPENDENCIES[pkg]) {
      found.add(dep);
    }
  };

  for (const extra of extraPackages) {
    addWithDeps(extra);
  }

  const lines = cleaned.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Match: from <root>[.sub] import ...
    const fromMatch = line.match(/^from\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\.[a-zA-Z0-9_.]+)?\s+import\b/);
    if (fromMatch) {
      const mapped = IMPORT_TO_PACKAGE[fromMatch[1]];
      if (mapped) addWithDeps(mapped);
      continue;
    }

    // Match: import a, b as c, d.e
    const importMatch = line.match(/^import\s+(.+)$/);
    if (importMatch) {
      const parts = importMatch[1].split(',');
      for (const part of parts) {
        const modRoot = part.trim().split(/\s+as\s+/)[0].split('.')[0].trim();
        const mapped = IMPORT_TO_PACKAGE[modRoot];
        if (mapped) addWithDeps(mapped);
      }
    }
  }

  const order: PythonPackageName[] = [
    'numpy',
    'scipy',
    'pandas',
    'matplotlib',
    'scikit-learn',
  ];
  return order.filter((pkg) => found.has(pkg));
}

export function detectReferencedDatasets(
  code: string,
  extraDatasets: string[] = [],
): string[] {
  const found = new Set<string>();
  for (const d of extraDatasets) {
    if (ALLOWED_DATASET_FILENAMES.has(d)) found.add(d);
  }

  const regex = /\/data\/([a-zA-Z0-9_.-]+\.csv)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(code)) !== null) {
    const file = match[1];
    if (ALLOWED_DATASET_FILENAMES.has(file)) {
      found.add(file);
    }
  }
  return Array.from(found);
}
