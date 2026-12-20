import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  STUDIO_LIMITS,
  type DataRow,
  type Dataset,
  type RawCell,
} from '../types/studio';
import { inferDatasetColumns } from '../preprocessing/profiler';

export const DEFAULT_MISSING_MARKERS = ['', 'NA', 'N/A', 'null', 'NULL', 'nan', 'NaN', 'None', '-'];

export interface ParseOptions {
  delimiter?: '' | ',' | ';' | '\t';
  hasHeader?: boolean;
  missingMarkers?: string[];
  sheetName?: string;
  flattenNestedJson?: boolean;
  maxRows?: number;
  sampleRows?: number;
}

export interface ParsedDatasetResult {
  dataset: Dataset;
  warnings: string[];
  sheets?: string[];
}

export function stripUtf8Bom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Deduplicate empty or repeated column headers safely.
 * e.g. ["id", "id", ""] -> ["id", "id_2", "column_3"]
 */
export function deduplicateHeaders(rawHeaders: string[]): { headers: string[]; hadDuplicates: boolean } {
  const seen = new Map<string, number>();
  let hadDuplicates = false;
  const headers = rawHeaders.map((raw, idx) => {
    const base = (String(raw ?? '').trim() || `column_${idx + 1}`).replace(/[\r\n]+/g, ' ');
    const count = seen.get(base) ?? 0;
    if (count === 0) {
      seen.set(base, 1);
      return base;
    }
    hadDuplicates = true;
    let next = count + 1;
    let candidate = `${base}_${next}`;
    while (seen.has(candidate)) {
      next++;
      candidate = `${base}_${next}`;
    }
    seen.set(base, next);
    seen.set(candidate, 1);
    return candidate;
  });
  return { headers, hadDuplicates };
}

function normalizeCellValue(val: unknown, missingSet: Set<string>): RawCell {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'boolean') return val;
  const str = String(val).trim();
  if (missingSet.has(str)) return null;
  if (/^-?\d+$/.test(str)) {
    const n = Number(str);
    if (Number.isSafeInteger(n)) return n;
  }
  if (/^-?\d+\.\d+$/.test(str)) {
    const n = Number(str);
    if (Number.isFinite(n)) return n;
  }
  return str;
}

function maybeSampleRows(rows: DataRow[], maxRows: number, sampleRows?: number): {
  rows: DataRow[];
  sampledFromRows?: number;
  warning?: string;
} {
  if (sampleRows && rows.length > sampleRows) {
    const step = rows.length / sampleRows;
    const sampled = Array.from({ length: sampleRows }, (_, i) => rows[Math.floor(i * step)]);
    return {
      rows: sampled,
      sampledFromRows: rows.length,
      warning: `Dataset sampled evenly to ${sampleRows.toLocaleString()} rows from ${rows.length.toLocaleString()} records.`,
    };
  }
  if (rows.length > maxRows) {
    return {
      rows: rows.slice(0, maxRows),
      sampledFromRows: rows.length,
      warning: `Browser limit reached (${maxRows.toLocaleString()} rows). Loaded the first ${maxRows.toLocaleString()} of ${rows.length.toLocaleString()} rows.`,
    };
  }
  return { rows };
}

export function parseCsvString(
  rawContent: string,
  fileName = 'dataset.csv',
  options: ParseOptions = {},
): ParsedDatasetResult {
  const warnings: string[] = [];
  const cleanText = stripUtf8Bom(rawContent);
  if (!cleanText.trim()) {
    throw new Error('The uploaded CSV/TSV file is empty.');
  }

  const missingMarkers = options.missingMarkers ?? DEFAULT_MISSING_MARKERS;
  const missingSet = new Set(missingMarkers.map((m) => m.trim()));
  const hasHeader = options.hasHeader !== false;

  const parsed = Papa.parse<string[]>(cleanText, {
    delimiter: options.delimiter ?? '',
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`Could not parse file: ${parsed.errors[0].message}`);
  }
  if (parsed.errors.length > 0) {
    warnings.push(
      `Recovered from ${parsed.errors.length} formatting warning(s) (first: ${parsed.errors[0].message}).`,
    );
  }

  const matrix = parsed.data;
  if (matrix.length === 0) {
    throw new Error('No tabular rows found in the uploaded file.');
  }

  const firstRow = matrix[0] ?? [];
  const rawHeaders = hasHeader
    ? firstRow.map((h) => String(h ?? ''))
    : firstRow.map((_, idx) => `column_${idx + 1}`);
  if (rawHeaders.length > STUDIO_LIMITS.maxColumns) {
    throw new Error(
      `File has ${rawHeaders.length} columns, exceeding the browser limit of ${STUDIO_LIMITS.maxColumns}.`,
    );
  }

  const { headers, hadDuplicates } = deduplicateHeaders(rawHeaders);
  if (hadDuplicates) {
    warnings.push('Duplicate or empty column headers were renamed automatically (e.g. col_2).');
  }

  const dataRows = hasHeader ? matrix.slice(1) : matrix;
  const rawObjects: DataRow[] = dataRows.map((cells) => {
    const row: DataRow = {};
    for (let c = 0; c < headers.length; c++) {
      row[headers[c]] = normalizeCellValue(cells[c], missingSet);
    }
    return row;
  });

  if (rawObjects.length === 0) {
    throw new Error('The file contains headers but zero data rows.');
  }

  const limited = maybeSampleRows(
    rawObjects,
    options.maxRows ?? STUDIO_LIMITS.maxRows,
    options.sampleRows,
  );
  if (limited.warning) warnings.push(limited.warning);

  const fileType = fileName.toLowerCase().endsWith('.tsv') ? 'tsv' : 'csv';
  const dataset: Dataset = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: fileName.replace(/\.(csv|tsv)$/i, ''),
    source: `Local browser file (${fileName})`,
    licence: 'User-supplied local file (stays on device)',
    isSynthetic: false,
    fileType,
    fileName,
    rows: limited.rows,
    columns: inferDatasetColumns(limited.rows),
    missingMarkers,
    importedAt: new Date().toISOString(),
    sampledFromRows: limited.sampledFromRows,
  };
  return { dataset, warnings };
}

function flattenOneLevel(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [nestedK, nestedV] of Object.entries(v as Record<string, unknown>)) {
        out[`${k}.${nestedK}`] = nestedV;
      }
    } else if (Array.isArray(v)) {
      out[k] = JSON.stringify(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function parseJsonString(
  rawContent: string,
  fileName = 'dataset.json',
  options: ParseOptions = {},
): ParsedDatasetResult {
  const warnings: string[] = [];
  const cleanText = stripUtf8Bom(rawContent);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText);
  } catch {
    throw new Error('Invalid JSON syntax. Please provide a valid JSON array of record objects.');
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('JSON must be a non-empty array of objects (e.g. [{"col": 1}, {"col": 2}]).');
  }

  const firstObj = parsed[0];
  if (!firstObj || typeof firstObj !== 'object' || Array.isArray(firstObj)) {
    throw new Error('Each item inside the JSON array must be an object mapping column names to values.');
  }

  const hasNested = parsed.some((item) => {
    if (!item || typeof item !== 'object') return false;
    return Object.values(item as Record<string, unknown>).some(
      (val) => val !== null && typeof val === 'object',
    );
  });

  if (hasNested && !options.flattenNestedJson) {
    throw new Error(
      'Nested JSON objects or arrays detected. Enable "Flatten nested objects" to convert one level into dot-separated columns.',
    );
  }

  const missingMarkers = options.missingMarkers ?? DEFAULT_MISSING_MARKERS;
  const missingSet = new Set(missingMarkers.map((m) => m.trim()));

  const headerSet = new Set<string>();
  const normalizedRecords = parsed.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('All entries in the JSON array must be plain objects.');
    }
    const flat = options.flattenNestedJson
      ? flattenOneLevel(item as Record<string, unknown>)
      : (item as Record<string, unknown>);
    Object.keys(flat).forEach((k) => headerSet.add(k));
    return flat;
  });

  const rawHeaders = Array.from(headerSet);
  if (rawHeaders.length > STUDIO_LIMITS.maxColumns) {
    throw new Error(
      `JSON has ${rawHeaders.length} columns, exceeding the browser limit of ${STUDIO_LIMITS.maxColumns}.`,
    );
  }
  const { headers, hadDuplicates } = deduplicateHeaders(rawHeaders);
  if (hadDuplicates) {
    warnings.push('Duplicate or empty JSON keys were renamed automatically.');
  }

  const rows: DataRow[] = normalizedRecords.map((rec) => {
    const row: DataRow = {};
    for (let i = 0; i < headers.length; i++) {
      row[headers[i]] = normalizeCellValue(rec[rawHeaders[i]], missingSet);
    }
    return row;
  });

  const limited = maybeSampleRows(
    rows,
    options.maxRows ?? STUDIO_LIMITS.maxRows,
    options.sampleRows,
  );
  if (limited.warning) warnings.push(limited.warning);

  return {
    dataset: {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: fileName.replace(/\.json$/i, ''),
      source: `Local browser file (${fileName})`,
      licence: 'User-supplied local file (stays on device)',
      isSynthetic: false,
      fileType: 'json',
      fileName,
      rows: limited.rows,
      columns: inferDatasetColumns(limited.rows),
      missingMarkers,
      importedAt: new Date().toISOString(),
      sampledFromRows: limited.sampledFromRows,
    },
    warnings,
  };
}

export function listXlsxSheets(buffer: ArrayBuffer): string[] {
  const wb = XLSX.read(buffer, {
    type: 'array',
    bookSheets: true,
    cellFormula: false,
  });
  return wb.SheetNames;
}

export function parseXlsxBuffer(
  buffer: ArrayBuffer,
  fileName = 'workbook.xlsx',
  options: ParseOptions = {},
): ParsedDatasetResult {
  const warnings: string[] = [];
  // Strictly read values only — never evaluate macros or formulas
  const wb = XLSX.read(buffer, {
    type: 'array',
    cellFormula: false,
    cellHTML: false,
    cellText: false,
    bookVBA: false,
  });
  if (!wb.SheetNames.length) {
    throw new Error('The Excel workbook contains no readable worksheets.');
  }

  const targetSheet =
    options.sheetName && wb.SheetNames.includes(options.sheetName)
      ? options.sheetName
      : wb.SheetNames[0];
  const sheet = wb.Sheets[targetSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    raw: true,
    blankrows: false,
  });

  if (matrix.length < 2) {
    throw new Error(`Worksheet "${targetSheet}" needs a header row and at least one data row.`);
  }

  const rawHeaders = (matrix[0] ?? []).map((h, i) => String(h ?? `column_${i + 1}`));
  if (rawHeaders.length > STUDIO_LIMITS.maxColumns) {
    throw new Error(
      `Worksheet "${targetSheet}" has ${rawHeaders.length} columns, exceeding the ${STUDIO_LIMITS.maxColumns}-column browser limit.`,
    );
  }
  const { headers, hadDuplicates } = deduplicateHeaders(rawHeaders);
  if (hadDuplicates) {
    warnings.push('Duplicate or empty worksheet headers were renamed automatically.');
  }

  const missingMarkers = options.missingMarkers ?? DEFAULT_MISSING_MARKERS;
  const missingSet = new Set(missingMarkers.map((m) => m.trim()));

  const rows: DataRow[] = matrix.slice(1).map((cells) => {
    const row: DataRow = {};
    for (let c = 0; c < headers.length; c++) {
      row[headers[c]] = normalizeCellValue(cells[c], missingSet);
    }
    return row;
  });

  const limited = maybeSampleRows(
    rows,
    options.maxRows ?? STUDIO_LIMITS.maxRows,
    options.sampleRows,
  );
  if (limited.warning) warnings.push(limited.warning);

  return {
    dataset: {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: `${fileName.replace(/\.xlsx?$/i, '')} (${targetSheet})`,
      source: `Local Excel workbook (${fileName} · ${targetSheet})`,
      licence: 'User-supplied local file (stays on device)',
      isSynthetic: false,
      fileType: 'xlsx',
      fileName,
      rows: limited.rows,
      columns: inferDatasetColumns(limited.rows),
      missingMarkers,
      importedAt: new Date().toISOString(),
      sampledFromRows: limited.sampledFromRows,
    },
    warnings,
    sheets: wb.SheetNames,
  };
}

/**
 * Prevent spreadsheet formula injection (=, +, -, @, tab, CR) when exporting CSV text.
 */
export function sanitizeCsvCell(value: RawCell): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRowsToSafeCsv(rows: DataRow[], columns: string[]): string {
  const headerLine = columns.map((c) => sanitizeCsvCell(c)).join(',');
  const lines = rows.map((row) => columns.map((c) => sanitizeCsvCell(row[c])).join(','));
  return [headerLine, ...lines].join('\n');
}

export function triggerDownloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
