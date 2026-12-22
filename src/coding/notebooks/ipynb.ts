import type { NotebookCell } from '../types/coding';

interface IpynbCell {
  cell_type: 'code' | 'markdown';
  metadata: Record<string, unknown>;
  source: string[];
  execution_count?: number | null;
  outputs?: Array<{
    output_type: string;
    name?: string;
    text?: string[];
    data?: Record<string, string | string[]>;
  }>;
}

interface IpynbDocument {
  nbformat: 4;
  nbformat_minor: 5;
  metadata: {
    kernelspec: {
      display_name: string;
      language: string;
      name: string;
    };
    language_info: {
      name: string;
      version: string;
    };
  };
  cells: IpynbCell[];
}

export interface ImportedNotebookResult {
  cells: NotebookCell[];
  warnings: string[];
}

const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_IMPORT_CELLS = 120;

function splitSourceLines(source: string): string[] {
  if (!source) return [];
  const lines = source.split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

function normalizeSource(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) {
    return raw.map((item) => (typeof item === 'string' ? item : String(item))).join('');
  }
  return '';
}

export function exportNotebookToIpynb(cells: NotebookCell[], title = 'Learnbit Notebook'): string {
  const formattedCells: IpynbCell[] = cells.map((cell) => {
    if (cell.type === 'markdown') {
      return {
        cell_type: 'markdown',
        metadata: {},
        source: splitSourceLines(cell.source),
      };
    }

    const outputs: IpynbCell['outputs'] = [];
    if (cell.output) {
      if (cell.output.stdout) {
        outputs.push({
          output_type: 'stream',
          name: 'stdout',
          text: splitSourceLines(cell.output.stdout),
        });
      }
      if (cell.output.stderr) {
        outputs.push({
          output_type: 'stream',
          name: 'stderr',
          text: splitSourceLines(cell.output.stderr),
        });
      }
      for (const fig of cell.output.figures) {
        outputs.push({
          output_type: 'display_data',
          data: { 'image/png': fig.base64 },
        });
      }
      if (cell.output.lastValue !== null) {
        outputs.push({
          output_type: 'execute_result',
          data: { 'text/plain': splitSourceLines(cell.output.lastValue) },
        });
      }
    }

    return {
      cell_type: 'code',
      metadata: {},
      execution_count: cell.executionCount ?? null,
      source: splitSourceLines(cell.source),
      outputs,
    };
  });

  const doc: IpynbDocument = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3 (Learnbit Pyodide)',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.12',
      },
    },
    cells: formattedCells,
  };

  void title;
  return JSON.stringify(doc, null, 2);
}

/**
 * Safely parses an imported .ipynb file into Learnbit notebook cells.
 * Never executes any imported code automatically!
 */
export function parseIpynbSafely(rawJson: string): ImportedNotebookResult {
  if (rawJson.length > MAX_IMPORT_BYTES) {
    throw new Error('Notebook file is too large (maximum 2 MB for browser import).');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('This file is not valid JSON or a valid .ipynb notebook.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid notebook structure.');
  }

  const doc = parsed as Record<string, unknown>;
  if (typeof doc.nbformat !== 'number' || doc.nbformat < 4) {
    throw new Error('Only Jupyter nbformat v4 notebooks are supported.');
  }

  if (!Array.isArray(doc.cells)) {
    throw new Error('Notebook is missing a valid cells array.');
  }

  const warnings: string[] = [];
  if (doc.cells.length > MAX_IMPORT_CELLS) {
    warnings.push(`Only the first ${MAX_IMPORT_CELLS} cells were imported for browser performance.`);
  }

  const cells: NotebookCell[] = [];
  let sawRawCell = false;
  let sawOutputs = false;

  for (const [idx, item] of doc.cells.slice(0, MAX_IMPORT_CELLS).entries()) {
    if (!item || typeof item !== 'object') continue;
    const rawCell = item as Record<string, unknown>;
    const cellType = rawCell.cell_type;
    const source = normalizeSource(rawCell.source);

    if (cellType === 'code' || cellType === 'markdown') {
      if (cellType === 'code' && Array.isArray(rawCell.outputs) && rawCell.outputs.length > 0) {
        sawOutputs = true;
      }
      cells.push({
        id: `cell-${Date.now()}-${idx}`,
        type: cellType,
        source,
        executionCount: null,
        lastRunSource: null,
        output: null,
        collapsed: false,
      });
    } else if (cellType === 'raw') {
      sawRawCell = true;
      cells.push({
        id: `cell-${Date.now()}-${idx}`,
        type: 'markdown',
        source,
        executionCount: null,
        lastRunSource: null,
        output: null,
        collapsed: false,
      });
    }
  }

  if (cells.length === 0) {
    throw new Error('No code or Markdown cells were found in this notebook.');
  }
  if (sawRawCell) {
    warnings.push('Raw cells were imported as Markdown cells.');
  }
  if (sawOutputs) {
    warnings.push(
      'Stored notebook outputs were cleared on import for security. Click Run Cell explicitly to execute code.',
    );
  }

  return { cells, warnings };
}

export function exportScriptToIpynb(title: string, code: string, intro?: string): string {
  const cells: NotebookCell[] = [];
  if (intro) {
    cells.push({
      id: 'intro-md',
      type: 'markdown',
      source: `# ${title}\n\n${intro}`,
      executionCount: null,
      lastRunSource: null,
      output: null,
      collapsed: false,
    });
  }
  cells.push({
    id: 'code-1',
    type: 'code',
    source: code,
    executionCount: null,
    lastRunSource: null,
    output: null,
    collapsed: false,
  });
  return exportNotebookToIpynb(cells, title);
}
