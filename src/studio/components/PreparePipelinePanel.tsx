import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  DataColumn,
  DataRow,
  EncodingStrategy,
  PipelineConfig,
  ScalingStrategy,
  TransformationStep,
} from '../types/studio';
import { auditDataQuality, getEffectiveColumnType } from '../preprocessing/profiler';
import { ExperimentPanel, PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

interface PreparePipelinePanelProps {
  rawRows: DataRow[];
  cleanedRows: DataRow[];
  columns: DataColumn[];
  pipeline: PipelineConfig;
  targetColumn: string | null;
  appliedLogs: string[];
  cleaningWarnings: string[];
  onChangePipeline: (next: PipelineConfig, invalidateReason: string) => void;
}

export const PreparePipelinePanel: React.FC<PreparePipelinePanelProps> = ({
  rawRows,
  cleanedRows,
  columns,
  pipeline,
  targetColumn,
  appliedLogs,
  cleaningWarnings,
  onChangePipeline,
}) => {
  const [newColName, setNewColName] = useState('feature_ratio');
  const [expr, setExpr] = useState('');
  const [exprError, setExprError] = useState<string | null>(null);

  const issues = useMemo(
    () => auditDataQuality(cleanedRows, columns, targetColumn),
    [cleanedRows, columns, targetColumn],
  );

  const addStep = (step: TransformationStep, reason: string) => {
    onChangePipeline(
      { ...pipeline, cleaningSteps: [...pipeline.cleaningSteps, step] },
      reason,
    );
  };

  const removeStep = (id: string) => {
    onChangePipeline(
      {
        ...pipeline,
        cleaningSteps: pipeline.cleaningSteps.filter((s) => s.id !== id),
      },
      'Cleaning pipeline modified — retrain model to apply changes.',
    );
  };

  const toggleFeature = (name: string) => {
    const exists = pipeline.selectedFeatures.includes(name);
    const next = exists
      ? pipeline.selectedFeatures.filter((f) => f !== name)
      : [...pipeline.selectedFeatures, name];
    onChangePipeline(
      { ...pipeline, selectedFeatures: next },
      `Feature selection changed (${name}) — retrain model.`,
    );
  };

  const handleApplyIssueQuickFix = (issueId: string, category: string, column?: string) => {
    const stepId = `step-${Date.now()}`;
    if (category === 'duplicate') {
      addStep({ id: stepId, kind: 'remove-duplicates', label: 'Remove exact duplicate rows', enabled: true, columns: [] }, 'Removed duplicate rows — retrain required.');
    } else if (category === 'whitespace' && column) {
      addStep({ id: stepId, kind: 'trim-whitespace', label: `Trim spaces in ${column}`, enabled: true, columns: [column] }, `Trimmed spaces in ${column}.`);
    } else if (category === 'casing' && column) {
      addStep({ id: stepId, kind: 'normalize-casing', label: `Title-case ${column}`, enabled: true, columns: [column], params: { caseMode: 'title' } }, `Standardised casing in ${column}.`);
    } else if (category === 'outlier' && column) {
      addStep({ id: stepId, kind: 'cap-outliers-iqr', label: `Cap IQR outliers in ${column}`, enabled: true, columns: [column], params: { factor: 1.5 } }, `Capped outliers in ${column}.`);
    } else if ((category === 'constant' || category === 'identifier' || category === 'leakage') && column) {
      onChangePipeline(
        {
          ...pipeline,
          selectedFeatures: pipeline.selectedFeatures.filter((f) => f !== column),
        },
        `Excluded "${column}" from training features.`,
      );
    }
  };

  const handleAddExpression = (e: React.FormEvent) => {
    e.preventDefault();
    setExprError(null);
    if (!newColName.trim() || !expr.trim()) {
      setExprError('Provide both a new column name and arithmetic formula.');
      return;
    }
    addStep(
      {
        id: `expr-${Date.now()}`,
        kind: 'create-expression',
        label: `${newColName.trim()} = ${expr.trim()}`,
        enabled: true,
        columns: [],
        params: { newColumn: newColName.trim(), expression: expr.trim() },
      },
      `Added engineered feature "${newColName.trim()}".`,
    );
    setExpr('');
  };

  const numericCols = columns
    .filter((c) => ['integer', 'decimal'].includes(getEffectiveColumnType(c)) && c.name !== targetColumn)
    .map((c) => c.name);
  const dateCols = columns
    .filter((c) => getEffectiveColumnType(c) === 'date')
    .map((c) => c.name);

  return (
    <div className="space-y-4">
      {/* Leakage Safety Banner */}
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0] px-4 py-2.5 text-xs text-[#086B57] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>Leakage-Safe Guarantee:</strong> Imputation, category mappings, and feature scaling are fit on{' '}
          <strong>training rows only</strong> after splitting. Target columns never enter model features.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Data Quality Checklist */}
        <ExperimentPanel className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#14213D]">Data Quality Checklist</h3>
              <p className="text-xs text-[#52615D]">
                {rawRows.length} original rows → {cleanedRows.length} rows after pipeline
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-[6px] border border-[#DCE4DF] bg-[#F9FAF7] font-mono text-xs font-bold text-[#14213D]">
              {issues.length} finding(s)
            </span>
          </div>

          {issues.length === 0 ? (
            <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-4 text-xs text-[#086B57] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>No blocking quality issues detected. Your dataset looks ready to prepare and train!</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {issues.map((issue) => (
                <div
                  key={issue.id}
                  className={`rounded-[11px] border p-3 text-xs space-y-1.5 ${
                    issue.severity === 'high'
                      ? 'border-[#EABBC9] bg-[#FCEBF2]/60'
                      : issue.severity === 'warning'
                        ? 'border-[#E5CF8B] bg-[#FFF6D9]/55'
                        : 'border-[#DCE4DF] bg-[#F9FAF7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5 font-bold text-[#14213D]">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                      <span>{issue.title}</span>
                    </div>
                    {['duplicate', 'whitespace', 'casing', 'outlier', 'constant', 'identifier', 'leakage'].includes(
                      issue.category,
                    ) ? (
                      <button
                        type="button"
                        onClick={() => handleApplyIssueQuickFix(issue.id, issue.category, issue.column)}
                        className="px-2 py-0.5 rounded-[6px] border border-[#086B57] bg-white text-[11px] font-bold text-[#086B57] hover:bg-[#E8F6F0] shrink-0 cursor-pointer"
                      >
                        Apply Fix
                      </button>
                    ) : null}
                  </div>
                  <p className="text-[#334155]">{issue.whyItMatters}</p>
                  <p className="text-[11px] font-mono text-[#52615D]">Tip: {issue.suggestedAction}</p>
                </div>
              ))}
            </div>
          )}

          {/* Active Cleaning Steps */}
          {pipeline.cleaningSteps.length > 0 ? (
            <div className="pt-2 border-t border-[#DCE4DF] space-y-2">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                Active Pipeline Steps ({pipeline.cleaningSteps.length})
              </p>
              {pipeline.cleaningSteps.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-1.5 text-xs"
                >
                  <span className="font-mono text-[#14213D] truncate">
                    {idx + 1}. {st.label}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove step ${st.label}`}
                    onClick={() => removeStep(st.id)}
                    className="text-[#9D174D] hover:opacity-80 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {cleaningWarnings.length > 0 ? (
            <div className="text-[11px] font-mono text-[#92400E] bg-[#FFF6D9] rounded-[8px] px-3 py-2">
              {cleaningWarnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          ) : null}
          {appliedLogs.length > 0 ? (
            <div className="text-[11px] font-mono text-[#52615D] space-y-0.5">
              {appliedLogs.map((l, i) => (
                <p key={i}>✓ {l}</p>
              ))}
            </div>
          ) : null}
        </ExperimentPanel>

        {/* Right: Fitted Transform Controls & Feature Selection */}
        <ExperimentPanel className="lg:col-span-6 space-y-4">
          <h3 className="text-sm font-extrabold text-[#14213D]">Preprocessing &amp; Feature Selection</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-[#14213D]">Numeric Imputation</span>
              <select
                value={pipeline.numericImputation}
                onChange={(e) =>
                  onChangePipeline(
                    { ...pipeline, numericImputation: e.target.value as PipelineConfig['numericImputation'] },
                    'Numeric imputation strategy changed — retrain model.',
                  )
                }
                className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-2"
              >
                <option value="median">Median (Robust)</option>
                <option value="mean">Mean</option>
                <option value="most-frequent">Most Frequent</option>
                <option value="constant">Constant (0)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-[#14213D]">Categorical Imputation</span>
              <select
                value={pipeline.categoricalImputation}
                onChange={(e) =>
                  onChangePipeline(
                    { ...pipeline, categoricalImputation: e.target.value as PipelineConfig['categoricalImputation'] },
                    'Categorical imputation strategy changed — retrain model.',
                  )
                }
                className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-2"
              >
                <option value="most-frequent">Most Frequent</option>
                <option value="missing-category">Explicit "__MISSING__"</option>
                <option value="constant">Constant ("Unknown")</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-[#14213D]">Categorical Encoding</span>
              <select
                value={pipeline.encoding}
                onChange={(e) =>
                  onChangePipeline(
                    { ...pipeline, encoding: e.target.value as EncodingStrategy },
                    'Categorical encoding changed — retrain model.',
                  )
                }
                className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-2"
              >
                <option value="one-hot">One-Hot Encoding</option>
                <option value="ordinal">Ordinal Integer Encoding</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-[#14213D]">Feature Scaling</span>
              <select
                value={pipeline.scaling}
                onChange={(e) =>
                  onChangePipeline(
                    { ...pipeline, scaling: e.target.value as ScalingStrategy },
                    'Feature scaling changed — retrain model.',
                  )
                }
                className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-2"
              >
                <option value="standard">Standardisation (Z-score)</option>
                <option value="minmax">Min-Max Normalisation [0, 1]</option>
                <option value="robust">Robust Scaling (IQR)</option>
                <option value="none">No Scaling</option>
              </select>
            </label>
          </div>

          {/* Feature Selection Checkboxes */}
          <div className="space-y-2 pt-2 border-t border-[#DCE4DF]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#14213D]">
                Input Features ({pipeline.selectedFeatures.length} selected)
              </span>
              <span className="font-mono text-[11px] text-[#52615D]">
                Target excluded automatically
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {columns
                .filter((c) => c.name !== targetColumn)
                .map((c) => {
                  const checked = pipeline.selectedFeatures.includes(c.name);
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => toggleFeature(c.name)}
                      className={`px-2.5 py-1.5 rounded-[8px] border text-xs font-mono font-semibold cursor-pointer ${
                        checked
                          ? 'bg-[#E8F6F0] border-[#086B57] text-[#086B57]'
                          : 'bg-white border-[#DCE4DF] text-[#52615D]'
                      }`}
                    >
                      {checked ? '✓ ' : ''}
                      {c.name}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Quick Date & Log1p Buttons */}
          {(dateCols.length > 0 || numericCols.length > 0) ? (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DCE4DF]">
              {dateCols.slice(0, 2).map((dCol) => (
                <SecondaryButton
                  key={dCol}
                  size="sm"
                  onClick={() =>
                    addStep(
                      {
                        id: `dt-${Date.now()}`,
                        kind: 'extract-date-parts',
                        label: `Extract year/month/day from ${dCol}`,
                        enabled: true,
                        columns: [dCol],
                      },
                      `Extracted date features from ${dCol}.`,
                    )
                  }
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Date parts: {dCol}</span>
                </SecondaryButton>
              ))}
              {numericCols.slice(0, 2).map((nCol) => (
                <SecondaryButton
                  key={nCol}
                  size="sm"
                  onClick={() =>
                    addStep(
                      {
                        id: `log-${Date.now()}`,
                        kind: 'log1p-column',
                        label: `log1p(${nCol})`,
                        enabled: true,
                        columns: [nCol],
                      },
                      `Added log1p(${nCol}).`,
                    )
                  }
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>log1p({nCol})</span>
                </SecondaryButton>
              ))}
            </div>
          ) : null}

          {/* Safe Expression Feature Builder */}
          <form onSubmit={handleAddExpression} className="space-y-2 pt-2 border-t border-[#DCE4DF] text-xs">
            <p className="font-bold text-[#14213D]">Create Derived Feature (Safe Formula — No eval)</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="new_feature"
                className="rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 font-mono"
              />
              <input
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                placeholder={numericCols.length >= 2 ? `${numericCols[0]} / ${numericCols[1]}` : 'col_a * 2'}
                className="sm:col-span-2 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 font-mono"
              />
            </div>
            {exprError ? <p className="text-[#9D174D]">{exprError}</p> : null}
            <PrimaryButton type="submit" size="sm">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Feature Step</span>
            </PrimaryButton>
          </form>
        </ExperimentPanel>
      </div>
    </div>
  );
};
