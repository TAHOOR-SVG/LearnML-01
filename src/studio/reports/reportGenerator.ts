import { jsPDF } from 'jspdf';
import type { ExperimentRun, ModelArtifact, StudioProject } from '../types/studio';
import { triggerDownloadText, sanitizeCsvCell } from '../parsers/datasetParser';

export interface ReportOptions {
  studentName?: string;
  includeDataQuality?: boolean;
  includeComparison?: boolean;
  includeLimitations?: boolean;
  qualitySummary?: string[];
  comparisonRuns?: ExperimentRun[];
}

export function generateExperimentPdfReport(
  project: StudioProject,
  model: ModelArtifact,
  options: ReportOptions = {},
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const pageW = doc.internal.pageSize.getWidth();
  let y = 46;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 790) {
      doc.addPage();
      y = 48;
    }
  };

  // Header band
  doc.setFillColor(232, 246, 240);
  doc.roundedRect(margin, y - 16, pageW - margin * 2, 64, 10, 10, 'F');
  doc.setTextColor(8, 107, 87);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('LEARNML · NO-CODE ML STUDIO EXPERIMENT REPORT', margin + 16, y + 4);
  doc.setTextColor(20, 33, 61);
  doc.setFontSize(18);
  doc.text(project.name.slice(0, 48), margin + 16, y + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 97, 93);
  const metaLine = [
    options.studentName ? `Student: ${options.studentName}` : null,
    `Date: ${new Date().toLocaleDateString()}`,
    `Schema v${project.schemaVersion}`,
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.text(metaLine, margin + 16, y + 40);
  y += 74;

  const addSectionTitle = (title: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(8, 107, 87);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(220, 228, 223);
    doc.line(margin, y, pageW - margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
  };

  const addKeyValue = (label: string, val: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(val, margin + 150, y);
    y += 15;
  };

  // 1. Dataset & Problem Overview
  addSectionTitle('1. Dataset & Problem Overview');
  addKeyValue('Dataset', project.datasetMeta.name);
  addKeyValue('Source', project.datasetMeta.source.slice(0, 65));
  addKeyValue('Licence', project.datasetMeta.licence.slice(0, 65));
  addKeyValue('Dimensions', `${project.datasetMeta.columns.length} columns · Train=${model.datasetMeta.trainRows}, Val=${model.datasetMeta.valRows}, Test=${model.datasetMeta.testRows}`);
  addKeyValue('Problem Type', model.problemType.toUpperCase());
  addKeyValue('Target Column', model.targetColumn ?? 'None (Unsupervised)');
  addKeyValue('Algorithm', model.algorithmLabel);
  addKeyValue('Training Time', `${model.trainingTimeMs.toFixed(1)} ms`);
  y += 6;

  // 2. Preprocessing Pipeline
  addSectionTitle('2. Preprocessing & Split Configuration');
  addKeyValue('Input Features', model.pipeline.config.selectedFeatures.join(', ').slice(0, 68));
  addKeyValue('Numeric Imputation', model.pipeline.config.numericImputation);
  addKeyValue('Categorical Encoding', model.pipeline.config.encoding);
  addKeyValue('Feature Scaling', model.pipeline.config.scaling);
  addKeyValue(
    'Split Strategy',
    `${project.split.strategy} (Seed ${project.split.seed}, ${Math.round(project.split.trainRatio * 100)}/${Math.round(project.split.valRatio * 100)}/${Math.round(project.split.testRatio * 100)})`,
  );
  addKeyValue('Hyperparameters', JSON.stringify(model.hyperparameters).slice(0, 72));
  y += 6;

  // 3. Evaluation Metrics
  addSectionTitle('3. Actual Evaluation Metrics');
  const evalObj = model.evaluation;
  const primary = evalObj?.test ?? evalObj?.validation ?? evalObj?.train;
  if (primary?.classification) {
    const c = primary.classification;
    addKeyValue('Reported Split', `${primary.splitLabel.toUpperCase()} (${primary.sampleCount} rows)`);
    addKeyValue('Accuracy', `${(c.accuracy * 100).toFixed(2)}% (Majority baseline: ${(c.baselineMajorityAccuracy * 100).toFixed(2)}%)`);
    addKeyValue('Precision (Macro)', `${(c.precisionMacro * 100).toFixed(2)}%`);
    addKeyValue('Recall (Macro)', `${(c.recallMacro * 100).toFixed(2)}%`);
    addKeyValue('F1 Score (Macro)', `${(c.f1Macro * 100).toFixed(2)}%`);
    if (c.rocAuc !== null && c.rocAuc !== undefined) {
      addKeyValue('ROC-AUC', c.rocAuc.toFixed(4));
    }
  } else if (primary?.regression) {
    const r = primary.regression;
    addKeyValue('Reported Split', `${primary.splitLabel.toUpperCase()} (${primary.sampleCount} rows)`);
    addKeyValue('MAE', r.mae.toFixed(4));
    addKeyValue('RMSE', `${r.rmse.toFixed(4)} (Mean baseline: ${r.baselineMeanRmse.toFixed(4)})`);
    addKeyValue('R² Score', r.r2 !== null ? r.r2.toFixed(4) : 'Undefined (constant target)');
  } else if (primary?.clustering) {
    const cl = primary.clustering;
    addKeyValue('Clusters Found', `${cl.clusterCount} (Noise points: ${cl.noiseCount})`);
    addKeyValue('Silhouette Score', cl.silhouetteScore !== null ? cl.silhouetteScore.toFixed(4) : 'N/A');
    addKeyValue('Inertia', cl.inertia !== null ? cl.inertia.toFixed(2) : 'N/A');
  } else {
    doc.text('No evaluation results attached to this model yet.', margin, y);
    y += 16;
  }
  y += 6;

  // 4. Data Quality Summary
  if (options.includeDataQuality && options.qualitySummary && options.qualitySummary.length > 0) {
    addSectionTitle('4. Data Quality Findings');
    options.qualitySummary.slice(0, 8).forEach((line) => {
      ensureSpace(15);
      doc.text(`• ${line.slice(0, 95)}`, margin, y);
      y += 14;
    });
    y += 6;
  }

  // 5. Model Comparison
  if (options.includeComparison && options.comparisonRuns && options.comparisonRuns.length > 0) {
    addSectionTitle('5. Saved Experiment Comparison');
    options.comparisonRuns.slice(0, 6).forEach((run) => {
      ensureSpace(16);
      const metricsStr = Object.entries(run.validationMetrics)
        .map(([k, v]) => `${k}=${v !== null ? v.toFixed(3) : 'N/A'}`)
        .join(', ');
      doc.text(`• ${run.algorithmLabel}: ${metricsStr} (${run.trainingTimeMs.toFixed(1)} ms)`, margin, y);
      y += 14;
    });
    y += 6;
  }

  // 6. Limitations & Privacy
  if (options.includeLimitations !== false) {
    addSectionTitle('6. Limitations & Local Privacy Notice');
    const lines = [
      '• All data processing and model training executed locally inside the user browser.',
      '• Raw uploaded records are intentionally excluded from this generated PDF report.',
      '• Model scores describe statistical association on this dataset and do not prove causation.',
      '• Synthetic educational datasets are intended for learning only, not real-world decisions.',
    ];
    lines.forEach((l) => {
      ensureSpace(14);
      doc.text(l, margin, y);
      y += 14;
    });
  }

  doc.save(`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-learnml-report.pdf`);
}

export function exportMetricsCsv(runs: ExperimentRun[], filename = 'learnml-model-comparison.csv'): void {
  const metricKeys = Array.from(
    new Set(runs.flatMap((r) => Object.keys(r.validationMetrics))),
  );
  const cols = ['run_name', 'algorithm', 'problem_type', 'training_ms', ...metricKeys];
  const lines = [
    cols.map(sanitizeCsvCell).join(','),
    ...runs.map((r) =>
      [
        r.name,
        r.algorithmLabel,
        r.problemType,
        r.trainingTimeMs,
        ...metricKeys.map((k) => r.validationMetrics[k] ?? ''),
      ]
        .map((v) => sanitizeCsvCell(v as string | number))
        .join(','),
    ),
  ];
  triggerDownloadText(filename, lines.join('\n'), 'text/csv;charset=utf-8;');
}
