import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, ShieldCheck, Upload, X } from 'lucide-react';
import {
  DEFAULT_MISSING_MARKERS,
  listXlsxSheets,
  parseCsvString,
  parseJsonString,
  parseXlsxBuffer,
} from '../parsers/datasetParser';
import { STUDIO_LIMITS, type Dataset } from '../types/studio';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

interface DatasetUploadZoneProps {
  onImportComplete: (dataset: Dataset, saveLocally: boolean) => void | Promise<void>;
  compact?: boolean;
}

export const DatasetUploadZone: React.FC<DatasetUploadZoneProps> = ({
  onImportComplete,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingBuffer, setPendingBuffer] = useState<ArrayBuffer | null>(null);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [delimiter, setDelimiter] = useState<'' | ',' | ';' | '\t'>('');
  const [hasHeader, setHasHeader] = useState(true);
  const [flattenJson, setFlattenJson] = useState(false);
  const [sampleRows, setSampleRows] = useState<number>(0);
  const [missingMarkersText, setMissingMarkersText] = useState(DEFAULT_MISSING_MARKERS.join(', '));
  const [saveLocally, setSaveLocally] = useState(false);
  const [previewDataset, setPreviewDataset] = useState<Dataset | null>(null);
  const [parsing, setParsing] = useState(false);

  const resetAll = () => {
    setPendingFile(null);
    setPendingBuffer(null);
    setPendingText(null);
    setSheets([]);
    setSelectedSheet('');
    setPreviewDataset(null);
    setError(null);
    setWarnings([]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const runParse = (
    file: File,
    opts: {
      text?: string | null;
      buffer?: ArrayBuffer | null;
      sheet?: string;
      delim?: '' | ',' | ';' | '\t';
      header?: boolean;
      flatten?: boolean;
      sample?: number;
      markers?: string;
    } = {},
  ) => {
    setError(null);
    setWarnings([]);
    setParsing(true);
    try {
      const ext = file.name.toLowerCase().split('.').pop() ?? '';
      const markers = (opts.markers ?? missingMarkersText)
        .split(',')
        .map((m) => m.trim());
      if (!markers.includes('')) markers.unshift('');

      const common = {
        delimiter: opts.delim ?? delimiter,
        hasHeader: opts.header ?? hasHeader,
        flattenNestedJson: opts.flatten ?? flattenJson,
        missingMarkers: markers,
        sampleRows: (opts.sample ?? sampleRows) > 0 ? (opts.sample ?? sampleRows) : undefined,
      };

      if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
        const text = opts.text ?? pendingText ?? '';
        const res = parseCsvString(text, file.name, {
          ...common,
          delimiter: ext === 'tsv' && !common.delimiter ? '\t' : common.delimiter,
        });
        setPreviewDataset({ ...res.dataset, fileSizeBytes: file.size });
        setWarnings(res.warnings);
      } else if (ext === 'json') {
        const text = opts.text ?? pendingText ?? '';
        const res = parseJsonString(text, file.name, common);
        setPreviewDataset({ ...res.dataset, fileSizeBytes: file.size });
        setWarnings(res.warnings);
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buf = opts.buffer ?? pendingBuffer;
        if (!buf) throw new Error('Unable to read Excel buffer.');
        const res = parseXlsxBuffer(buf, file.name, {
          ...common,
          sheetName: opts.sheet ?? selectedSheet,
        });
        setPreviewDataset({ ...res.dataset, fileSizeBytes: file.size });
        setWarnings(res.warnings);
      } else {
        throw new Error(`Unsupported file type ".${ext}". Please upload CSV, TSV, XLSX, or JSON.`);
      }
    } catch (err) {
      setPreviewDataset(null);
      setError(err instanceof Error ? err.message : 'Unable to parse file.');
    } finally {
      setParsing(false);
    }
  };

  const handleFileSelected = async (file: File) => {
    resetAll();
    if (file.size > STUDIO_LIMITS.maxFileBytes) {
      setError(
        `File is ${(file.size / 1024 / 1024).toFixed(1)} MB — browser safety limit is ${STUDIO_LIMITS.maxFileBytes / 1024 / 1024} MB.`,
      );
      return;
    }
    const ext = file.name.toLowerCase().split('.').pop() ?? '';
    if (!['csv', 'tsv', 'xlsx', 'xls', 'json'].includes(ext)) {
      setError(`Unsupported format ".${ext}". Upload CSV, TSV, XLSX, or JSON record arrays.`);
      return;
    }

    setPendingFile(file);
    setParsing(true);
    try {
      if (ext === 'xlsx' || ext === 'xls') {
        const buf = await file.arrayBuffer();
        setPendingBuffer(buf);
        const foundSheets = listXlsxSheets(buf);
        setSheets(foundSheets);
        const first = foundSheets[0] ?? '';
        setSelectedSheet(first);
        runParse(file, { buffer: buf, sheet: first });
      } else {
        const text = await file.text();
        setPendingText(text);
        runParse(file, { text });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read local file.');
      setParsing(false);
    }
  };

  const ext = pendingFile?.name.toLowerCase().split('.').pop() ?? '';

  return (
    <div className="space-y-4">
      {/* Privacy banner */}
      <div className="inline-flex items-center gap-2 rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0] px-3 py-1.5 text-xs font-semibold text-[#086B57]">
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Your dataset stays on this device. Files are parsed locally — never uploaded to any server.</span>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFileSelected(f);
        }}
        className={`rounded-[16px] border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
          dragging
            ? 'border-[#086B57] bg-[#E8F6F0]/70'
            : 'border-[#BCD2C7] bg-[#F9FAF7] hover:border-[#086B57]'
        } ${compact ? 'p-4 sm:p-5' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.tsv,.xlsx,.xls,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFileSelected(f);
          }}
        />
        <Upload className="w-8 h-8 text-[#086B57] mx-auto mb-2.5" aria-hidden="true" />
        <p className="text-sm sm:text-base font-extrabold text-[#14213D]">
          Drag &amp; drop CSV, TSV, XLSX, or JSON file here
        </p>
        <p className="text-xs text-[#52615D] mt-1 mb-4">
          Up to 20 MB · 50,000 rows · 100 columns · Macros &amp; formulas are never executed.
        </p>
        <SecondaryButton size="sm" onClick={() => inputRef.current?.click()}>
          <FileSpreadsheet className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
          <span>Choose File from Device</span>
        </SecondaryButton>
      </div>

      {parsing ? (
        <p className="text-xs font-mono text-[#086B57]">Parsing dataset locally in browser…</p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[#EABBC9] bg-[#FCEBF2] p-3.5 text-xs text-[#9D174D] flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold">Could not import file</p>
              <p>{error}</p>
            </div>
          </div>
          {ext === 'json' && error.toLowerCase().includes('nested') && pendingFile ? (
            <button
              type="button"
              onClick={() => {
                setFlattenJson(true);
                runParse(pendingFile, { flatten: true });
              }}
              className="px-2.5 py-1 rounded-[7px] bg-white border border-[#EABBC9] font-bold text-[#9D174D] shrink-0 cursor-pointer"
            >
              Flatten &amp; Retry
            </button>
          ) : null}
        </div>
      ) : null}

      {pendingFile ? (
        <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DCE4DF]">
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#14213D] truncate">{pendingFile.name}</p>
              <p className="text-[11px] font-mono text-[#52615D]">
                {ext.toUpperCase()} · {(pendingFile.size / 1024).toFixed(1)} KB
                {previewDataset
                  ? ` · ${previewDataset.rows.length.toLocaleString()} rows × ${previewDataset.columns.length} cols`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] text-xs font-semibold text-[#52615D] hover:text-[#14213D] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>

          {/* Parser Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {(ext === 'csv' || ext === 'tsv') ? (
              <>
                <label className="space-y-1">
                  <span className="font-bold text-[#14213D]">Delimiter</span>
                  <select
                    value={delimiter}
                    onChange={(e) => {
                      const d = e.target.value as '' | ',' | ';' | '\t';
                      setDelimiter(d);
                      runParse(pendingFile, { delim: d });
                    }}
                    className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5"
                  >
                    <option value="">Auto-detect</option>
                    <option value=",">Comma (,)</option>
                    <option value=";">Semicolon (;)</option>
                    <option value="\t">Tab (\t)</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-4 font-semibold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => {
                      setHasHeader(e.target.checked);
                      runParse(pendingFile, { header: e.target.checked });
                    }}
                    className="accent-[#086B57]"
                  />
                  <span>First row is header</span>
                </label>
              </>
            ) : null}

            {(ext === 'xlsx' || ext === 'xls') && sheets.length > 0 ? (
              <label className="space-y-1">
                <span className="font-bold text-[#14213D]">Worksheet</span>
                <select
                  value={selectedSheet}
                  onChange={(e) => {
                    setSelectedSheet(e.target.value);
                    runParse(pendingFile, { sheet: e.target.value });
                  }}
                  className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5"
                >
                  {sheets.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label className="space-y-1">
              <span className="font-bold text-[#14213D]">Row Sampling</span>
              <select
                value={sampleRows}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setSampleRows(s);
                  runParse(pendingFile, { sample: s });
                }}
                className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5"
              >
                <option value={0}>Keep all rows (up to 50k)</option>
                <option value={500}>Sample 500 rows</option>
                <option value={2000}>Sample 2,000 rows</option>
                <option value={5000}>Sample 5,000 rows</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-[#14213D]">Missing Markers</span>
              <input
                value={missingMarkersText}
                onChange={(e) => setMissingMarkersText(e.target.value)}
                onBlur={() => runParse(pendingFile, { markers: missingMarkersText })}
                className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          {warnings.length > 0 ? (
            <div className="rounded-[10px] border border-[#E5CF8B] bg-[#FFF6D9] px-3 py-2 text-xs text-[#92400E] space-y-0.5">
              {warnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          ) : null}

          {previewDataset ? (
            <>
              <div className="overflow-x-auto rounded-[10px] border border-[#DCE4DF]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#F9FAF7] text-[#14213D]">
                    <tr>
                      {previewDataset.columns.slice(0, 8).map((c) => (
                        <th key={c.name} className="px-3 py-2 border-b border-[#DCE4DF] font-mono whitespace-nowrap">
                          {c.name}
                          <span className="ml-1.5 text-[10px] font-normal text-[#086B57]">
                            {c.inferredType}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewDataset.rows.slice(0, 5).map((row, rIdx) => (
                      <tr key={rIdx} className="border-b border-[#EDF2EE] last:border-b-0">
                        {previewDataset.columns.slice(0, 8).map((c) => (
                          <td key={c.name} className="px-3 py-1.5 font-mono text-[#334155] whitespace-nowrap">
                            {row[c.name] === null || row[c.name] === undefined ? (
                              <span className="text-[#B45309] italic">missing</span>
                            ) : (
                              String(row[c.name])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveLocally}
                    onChange={(e) => setSaveLocally(e.target.checked)}
                    className="accent-[#086B57]"
                  />
                  <span>Persist dataset records locally in IndexedDB (opt-in)</span>
                </label>

                <PrimaryButton
                  size="sm"
                  onClick={() => void onImportComplete(previewDataset, saveLocally)}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Import Dataset &amp; Open Workspace</span>
                </PrimaryButton>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
