import { jsPDF } from 'jspdf';
import type {
  ExperimentHistoryRecord,
  GuidedStepId,
  LearningProgressState,
  QuizAttemptRecord,
} from '../types';
import { formatExperimentTypeLabel } from '../services/historyDb';
import { GUIDED_STEPS } from '../services/storage';

export interface LearningReportData {
  studentName: string;
  generatedAtIso: string;
  completedStepIds: GuidedStepId[];
  learningProgress: LearningProgressState;
  totalLessons: number;
  historyRecords: ExperimentHistoryRecord[];
  quizAttempts: QuizAttemptRecord[];
}

export function buildPersonalTakeaways(data: LearningReportData): string[] {
  const takeaways: string[] = [];
  if (data.completedStepIds.length === 0) {
    takeaways.push(
      'Start with Step 01 (Understand the Basics) or draw a digit in Step 02 to begin tracking hands-on milestones.',
    );
  } else {
    takeaways.push(
      `Completed ${data.completedStepIds.length} of ${GUIDED_STEPS.length} guided Learnbit milestones and ${data.learningProgress.completedLessonIds.length} of ${data.totalLessons} foundational lessons.`,
    );
  }

  if (data.historyRecords.length > 0) {
    const typesUsed = Array.from(
      new Set(data.historyRecords.map((r) => formatExperimentTypeLabel(r.type))),
    );
    takeaways.push(
      `Saved ${data.historyRecords.length} local experiment run(s) across: ${typesUsed.join(', ')}.`,
    );
  } else {
    takeaways.push(
      'No experiment runs have been saved yet; use "Save to History" inside any lab to include runs and digit snapshots here.',
    );
  }

  if (data.quizAttempts.length > 0) {
    const best = data.quizAttempts.reduce(
      (acc, cur) =>
        cur.correctCount / cur.totalQuestions >
        acc.correctCount / acc.totalQuestions
          ? cur
          : acc,
      data.quizAttempts[0],
    );
    const bestPct = Math.round((best.correctCount / best.totalQuestions) * 100);
    takeaways.push(
      `Completed ${data.quizAttempts.length} knowledge quiz attempt(s) with a personal best score of ${best.correctCount}/${best.totalQuestions} (${bestPct}%).`,
    );
  } else {
    takeaways.push(
      'Take the Knowledge Quiz (Step 06) to benchmark your understanding across all 9 ML topics.',
    );
  }

  return takeaways;
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + needed > pageHeight - 18) {
    doc.addPage();
    return 18;
  }
  return y;
}

export function downloadLearningReportPdf(data: LearningReportData): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  // Header Banner
  doc.setFillColor(20, 33, 61); // #14213D
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Learnbit — Personal Learning Report', margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    'Developed by Mulla Tahoor Irfan · AI & ML Internship (InAmigos Foundation — Task 02)',
    margin,
    22,
  );

  y = 38;
  doc.setTextColor(20, 33, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const displayName = data.studentName.trim() || 'Independent Learner';
  doc.text(`Learner: ${displayName}`, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Generated: ${new Date(data.generatedAtIso).toLocaleString()}`,
    margin,
    y + 5.5,
  );
  doc.text('Platform: https://ml-learn.netlify.app/', margin, y + 10.5);

  y += 18;

  // Section 1: Guided Journey Progress
  y = ensureSpace(doc, y, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(8, 107, 87); // #086B57
  doc.text(
    `1. Guided Learning Journey (${data.completedStepIds.length}/${GUIDED_STEPS.length} Steps)`,
    margin,
    y,
  );
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const step of GUIDED_STEPS) {
    y = ensureSpace(doc, y, 7);
    const done = data.completedStepIds.includes(step.id);
    doc.setTextColor(done ? 8 : 71, done ? 107 : 85, done ? 87 : 105);
    doc.text(
      `${done ? '[Completed]' : '[Pending]  '}  ${step.number} — ${step.title}`,
      margin + 2,
      y,
    );
    y += 5.5;
  }

  y += 4;

  // Section 2: Quiz Results
  y = ensureSpace(doc, y, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(8, 107, 87);
  doc.text('2. Quiz & Assessment Summary', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  if (data.quizAttempts.length === 0) {
    doc.text(
      'No completed quiz attempts recorded in local storage yet.',
      margin + 2,
      y,
    );
    y += 7;
  } else {
    for (const attempt of data.quizAttempts.slice(0, 6)) {
      y = ensureSpace(doc, y, 7);
      const pct = Math.round(
        (attempt.correctCount / attempt.totalQuestions) * 100,
      );
      const modeTag = attempt.mode ? ` [${attempt.mode}]` : '';
      doc.text(
        `• ${new Date(attempt.completedAtIso).toLocaleDateString()}${modeTag}: ${attempt.correctCount}/${attempt.totalQuestions} (${pct}%)`,
        margin + 2,
        y,
      );
      y += 5.5;
    }
    y += 2;
  }

  // Section 3: Saved Experiment Runs (with real thumbnails if present)
  y = ensureSpace(doc, y, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(8, 107, 87);
  doc.text(
    `3. Saved Experiment Runs (${data.historyRecords.length})`,
    margin,
    y,
  );
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  if (data.historyRecords.length === 0) {
    doc.text(
      'No experiment runs saved yet. Use "Save to History" in any lab to record observations.',
      margin + 2,
      y,
    );
    y += 7;
  } else {
    for (const rec of data.historyRecords.slice(0, 12)) {
      const hasThumb =
        typeof rec.imageDataUrl === 'string' &&
        rec.imageDataUrl.startsWith('data:image/png');
      const blockHeight = hasThumb ? 19 : 13;
      y = ensureSpace(doc, y, blockHeight);

      if (hasThumb && rec.imageDataUrl) {
        try {
          doc.addImage(rec.imageDataUrl, 'PNG', margin + 2, y - 3, 14, 11);
        } catch {
          // Skip invalid thumbnail gracefully
        }
      }

      const textX = hasThumb ? margin + 19 : margin + 2;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(20, 33, 61);
      doc.text(
        `${formatExperimentTypeLabel(rec.type)} · ${rec.prediction}`,
        textX,
        y,
      );
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      const summaryLines = doc.splitTextToSize(
        rec.inputSummary,
        contentWidth - (textX - margin),
      ) as string[];
      doc.text(summaryLines[0] || '', textX, y + 4.5);
      if (rec.feedback) {
        doc.text(`User feedback: ${rec.feedback}`, textX, y + 9);
      }
      y += blockHeight;
    }
  }

  y += 3;

  // Section 4: Key Takeaways
  y = ensureSpace(doc, y, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(8, 107, 87);
  doc.text('4. Summary Takeaways', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  for (const item of buildPersonalTakeaways(data)) {
    const wrapped = doc.splitTextToSize(`• ${item}`, contentWidth - 4) as string[];
    y = ensureSpace(doc, y, wrapped.length * 5 + 2);
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 5 + 1.5;
  }

  doc.save('Learnbit-Learning-Report.pdf');
}
