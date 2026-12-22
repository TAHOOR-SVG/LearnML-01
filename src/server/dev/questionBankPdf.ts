import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import type { StoredExamAttempt } from '../exam/examEngine';
import { EXAM_TOPIC_QUOTAS } from '../exam/programs';
import { getServerQuestionById } from '../exam/questionBank';
import type { ExamTopicId } from '../../shared/certificationTypes';
import {
  buildQuestionBankExport,
  cleanMarkdownInline,
  summarizePromptShort,
  toAcademicPdfSafeText,
  type ExportedQuestionItem,
  type QuestionBankExportPayload,
} from './questionBankExport';

const PDF_COLORS = {
  paper: [252, 250, 246] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  midnight: [20, 19, 41] as [number, number, number],
  slate: [75, 73, 98] as [number, number, number],
  muted: [110, 108, 132] as [number, number, number],
  violet: [104, 66, 250] as [number, number, number],
  violetSoft: [245, 242, 255] as [number, number, number],
  violetBorder: [212, 202, 246] as [number, number, number],
  lime: [193, 250, 72] as [number, number, number],
  hairline: [226, 222, 240] as [number, number, number],
  optionBg: [250, 249, 253] as [number, number, number],
  greenInk: [6, 95, 70] as [number, number, number],
  greenFill: [232, 246, 240] as [number, number, number],
  greenBorder: [16, 130, 96] as [number, number, number],
  amberFill: [255, 248, 235] as [number, number, number],
  amberBorder: [217, 189, 130] as [number, number, number],
  amberInk: [107, 78, 22] as [number, number, number],
};

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 13;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const HEADER_BOTTOM_Y = 17;
const FOOTER_TOP_Y = PAGE_H - 13;

let cachedLogoData: { dataUrl: string; aspect: number } | null | undefined;

function loadBrandLogo(): { dataUrl: string; aspect: number } | null {
  if (cachedLogoData !== undefined) return cachedLogoData;
  const candidates = [
    path.resolve(process.cwd(), 'public/assets/brand/learnbit-logo-horizontal.png'),
    path.resolve(process.cwd(), 'dist/assets/brand/learnbit-logo-horizontal.png'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const buf = fs.readFileSync(file);
      if (buf.length < 32 || buf.readUInt32BE(0) !== 0x89504e47) continue;
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      cachedLogoData = {
        dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
        aspect: w > 0 && h > 0 ? w / h : 1200 / 419,
      };
      return cachedLogoData;
    } catch {
      continue;
    }
  }
  cachedLogoData = null;
  return null;
}

function stampRunningHeadersAndFooters(
  doc: jsPDF,
  headerTitle: string,
  headerRight: string,
  skipHeaderOnFirstPage = true,
) {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (!skipHeaderOnFirstPage || p > 1) {
      doc.setFillColor(...PDF_COLORS.violet);
      doc.rect(0, 0, PAGE_W * 0.84, 1.8, 'F');
      doc.setFillColor(...PDF_COLORS.lime);
      doc.rect(PAGE_W * 0.84, 0, PAGE_W * 0.16, 1.8, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...PDF_COLORS.midnight);
      doc.text(toAcademicPdfSafeText(headerTitle), MARGIN_X, 10.5);

      doc.setFont('courier', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...PDF_COLORS.violet);
      doc.text(toAcademicPdfSafeText(headerRight), PAGE_W - MARGIN_X, 10.5, {
        align: 'right',
      });

      doc.setDrawColor(...PDF_COLORS.hairline);
      doc.setLineWidth(0.28);
      doc.line(MARGIN_X, 13, PAGE_W - MARGIN_X, 13);
    }

    doc.setDrawColor(...PDF_COLORS.hairline);
    doc.setLineWidth(0.28);
    doc.line(MARGIN_X, FOOTER_TOP_Y - 2, PAGE_W - MARGIN_X, FOOTER_TOP_Y - 2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text(
      'Learnbit  |  Master it, bit by bit.  |  Private Owner Academic Review Only',
      MARGIN_X,
      FOOTER_TOP_Y + 3,
    );

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_TOP_Y + 3, {
      align: 'right',
    });
  }
}

interface MeasuredQuestionLayout {
  promptLines: string[];
  codeLines: string[];
  pythonOutputLines: string[];
  optionLayouts: Array<{
    letter: 'A' | 'B' | 'C' | 'D';
    isCorrect: boolean;
    lines: string[];
    boxHeight: number;
  }>;
  correctSummaryLines: string[];
  explanationLines: string[];
  formulaLines: string[];
  totalHeight: number;
}

function measureQuestionCard(doc: jsPDF, q: ExportedQuestionItem): MeasuredQuestionLayout {
  const innerW = CONTENT_W - 8;
  // 10% safety factor ensures text never overflows right card borders across varied PDF font substitutions
  const safeTextW = innerW * 0.9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const promptLines = doc.splitTextToSize(
    toAcademicPdfSafeText(q.prompt),
    safeTextW,
  ) as string[];

  let codeLines: string[] = [];
  if (q.codeSnippet) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.8);
    const rawCodeLines = toAcademicPdfSafeText(q.codeSnippet).split('\n');
    for (const raw of rawCodeLines) {
      const wrapped = doc.splitTextToSize(raw || ' ', innerW - 8) as string[];
      codeLines.push(...wrapped);
    }
  }

  let pythonOutputLines: string[] = [];
  if (q.pythonOutput) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.8);
    pythonOutputLines = doc.splitTextToSize(
      `Python Output: ${toAcademicPdfSafeText(q.pythonOutput)}`,
      innerW - 8,
    ) as string[];
  }

  const letters = ['A', 'B', 'C', 'D'] as const;
  const optionLayouts = q.options.map((opt, idx) => {
    const isCorrect = idx === q.correctOptionIndex;
    doc.setFont('helvetica', isCorrect ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    const optTextW = (innerW - (isCorrect ? 34 : 14)) * 0.9;
    const lines = doc.splitTextToSize(toAcademicPdfSafeText(opt), optTextW) as string[];
    const boxHeight = Math.max(6.8, lines.length * 3.8 + 3.0);
    return {
      letter: letters[idx],
      isCorrect,
      lines,
      boxHeight,
    };
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  const correctSummaryLines = doc.splitTextToSize(
    toAcademicPdfSafeText(
      `Correct Answer: Option ${q.correctOptionLetter} - ${q.correctOptionText}`,
    ),
    safeTextW,
  ) as string[];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.1);
  const explanationLines = doc.splitTextToSize(
    toAcademicPdfSafeText(`Explanation: ${q.explanation}`),
    safeTextW,
  ) as string[];

  let formulaLines: string[] = [];
  if (q.formulaOrCalculation) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.8);
    formulaLines = doc.splitTextToSize(
      toAcademicPdfSafeText(`Formula / Calculation: ${q.formulaOrCalculation}`),
      innerW - 8,
    ) as string[];
  }

  let h = 4; // top pad
  h += 6.5; // meta badge row
  h += promptLines.length * 4.3 + 2.5;
  if (codeLines.length > 0) {
    h += codeLines.length * 3.6 + 4.5 + 1.8;
  }
  if (pythonOutputLines.length > 0) {
    h += pythonOutputLines.length * 3.6 + 3.6 + 2.0;
  }
  for (const o of optionLayouts) {
    h += o.boxHeight + 1.6;
  }
  h += 1.5;
  h += correctSummaryLines.length * 3.8 + 1.4;
  h += explanationLines.length * 3.7 + 1.8;
  if (formulaLines.length > 0) {
    h += formulaLines.length * 3.6 + 4.2 + 1.5;
  }
  h += 3.5; // bottom pad

  return {
    promptLines,
    codeLines,
    pythonOutputLines,
    optionLayouts,
    correctSummaryLines,
    explanationLines,
    formulaLines,
    totalHeight: h,
  };
}

function drawQuestionCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  q: ExportedQuestionItem,
  layout: MeasuredQuestionLayout,
) {
  const innerX = x + 4;
  const innerW = w - 8;

  // Card background & hairline border
  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.hairline);
  doc.setLineWidth(0.32);
  doc.roundedRect(x, y, w, layout.totalHeight, 2.2, 2.2, 'FD');

  let cursorY = y + 4;

  // Question Header Metadata Strip
  doc.setFillColor(...PDF_COLORS.midnight);
  doc.roundedRect(innerX, cursorY, 13.5, 4.8, 1.1, 1.1, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...PDF_COLORS.lime);
  doc.text(`Q${q.questionNumber}`, innerX + 6.75, cursorY + 3.3, { align: 'center' });

  doc.setFillColor(...PDF_COLORS.violetSoft);
  doc.roundedRect(innerX + 15.2, cursorY, 24.5, 4.8, 1.1, 1.1, 'F');
  doc.setTextColor(...PDF_COLORS.violet);
  doc.text(q.id, innerX + 27.45, cursorY + 3.3, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.9);
  doc.setTextColor(...PDF_COLORS.slate);
  const metaRight = toAcademicPdfSafeText(
    `${q.topicLabel}  |  ${q.difficulty}  |  ${q.typeLabel}`,
  );
  doc.text(metaRight, x + w - 9, cursorY + 3.3, { align: 'right' });

  cursorY += 7.2;

  // Prompt
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PDF_COLORS.midnight);
  doc.text(layout.promptLines, innerX, cursorY + 2.8, { lineHeightFactor: 1.24 });
  cursorY += layout.promptLines.length * 4.3 + 2.0;

  // Code Snippet
  if (layout.codeLines.length > 0) {
    const codeH = layout.codeLines.length * 3.6 + 4.5;
    doc.setFillColor(...PDF_COLORS.midnight);
    doc.roundedRect(innerX, cursorY, innerW, codeH, 1.4, 1.4, 'F');
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(235, 244, 255);
    doc.text(layout.codeLines, innerX + 3, cursorY + 3.8, { lineHeightFactor: 1.26 });
    cursorY += codeH + 1.8;
  }

  // Python Output Highlight
  if (layout.pythonOutputLines.length > 0) {
    const outH = layout.pythonOutputLines.length * 3.6 + 3.6;
    doc.setFillColor(...PDF_COLORS.greenFill);
    doc.setDrawColor(...PDF_COLORS.greenBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(innerX, cursorY, innerW, outH, 1.2, 1.2, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...PDF_COLORS.greenInk);
    doc.text(layout.pythonOutputLines, innerX + 3, cursorY + 3.3, {
      lineHeightFactor: 1.25,
    });
    cursorY += outH + 2.0;
  }

  // Options A..D (correct answer highlighted in green)
  for (const opt of layout.optionLayouts) {
    if (opt.isCorrect) {
      doc.setFillColor(...PDF_COLORS.greenFill);
      doc.setDrawColor(...PDF_COLORS.greenBorder);
      doc.setLineWidth(0.36);
    } else {
      doc.setFillColor(...PDF_COLORS.optionBg);
      doc.setDrawColor(...PDF_COLORS.hairline);
      doc.setLineWidth(0.22);
    }
    doc.roundedRect(innerX, cursorY, innerW, opt.boxHeight, 1.3, 1.3, 'FD');

    // Letter Circle/Badge
    if (opt.isCorrect) {
      doc.setFillColor(...PDF_COLORS.greenInk);
    } else {
      doc.setFillColor(...PDF_COLORS.white);
      doc.setDrawColor(...PDF_COLORS.hairline);
    }
    doc.roundedRect(innerX + 2.2, cursorY + 1.4, 4.8, 4.2, 1.0, 1.0, opt.isCorrect ? 'F' : 'FD');

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    if (opt.isCorrect) {
      doc.setTextColor(255, 255, 255);
    } else {
      doc.setTextColor(...PDF_COLORS.slate);
    }
    doc.text(opt.letter, innerX + 4.6, cursorY + 4.3, { align: 'center' });

    doc.setFont('helvetica', opt.isCorrect ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...(opt.isCorrect ? PDF_COLORS.greenInk : PDF_COLORS.midnight));
    doc.text(opt.lines, innerX + 9.0, cursorY + 4.3, { lineHeightFactor: 1.24 });

    if (opt.isCorrect) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(...PDF_COLORS.greenInk);
      doc.text('CORRECT', innerX + innerW - 2.2, cursorY + 4.3, { align: 'right' });
    }

    cursorY += opt.boxHeight + 1.6;
  }

  cursorY += 1.2;

  // Correct Answer Text Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...PDF_COLORS.greenInk);
  doc.text(layout.correctSummaryLines, innerX, cursorY + 2.7, {
    lineHeightFactor: 1.25,
  });
  cursorY += layout.correctSummaryLines.length * 3.8 + 1.4;

  // Explanation
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.1);
  doc.setTextColor(...PDF_COLORS.slate);
  doc.text(layout.explanationLines, innerX, cursorY + 2.6, {
    lineHeightFactor: 1.25,
  });
  cursorY += layout.explanationLines.length * 3.7 + 1.6;

  // Formula / Calculation (when applicable)
  if (layout.formulaLines.length > 0) {
    const fH = layout.formulaLines.length * 3.6 + 3.6;
    doc.setFillColor(...PDF_COLORS.violetSoft);
    doc.setDrawColor(...PDF_COLORS.violetBorder);
    doc.setLineWidth(0.24);
    doc.roundedRect(innerX, cursorY, innerW, fH, 1.2, 1.2, 'FD');
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text(layout.formulaLines, innerX + 3, cursorY + 3.3, {
      lineHeightFactor: 1.24,
    });
  }
}

/**
 * Generates Learnbit-Complete-Question-Bank.pdf:
 * - Page 1: Branded header, exam summary metrics, & Table of Contents with exact module page numbers
 * - Pages 2+: All real formal certification questions organized strictly module-wise
 */
export function generateCompleteQuestionBankPdfBuffer(
  payload: QuestionBankExportPayload = buildQuestionBankExport(),
): Buffer {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Page 1 backdrop & top ribbon
  doc.setFillColor(...PDF_COLORS.paper);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
  doc.setFillColor(...PDF_COLORS.violet);
  doc.rect(0, 0, PAGE_W * 0.84, 3.0, 'F');
  doc.setFillColor(...PDF_COLORS.lime);
  doc.rect(PAGE_W * 0.84, 0, PAGE_W * 0.16, 3.0, 'F');

  const logo = loadBrandLogo();
  if (logo) {
    const logoH = 10.2;
    const logoW = logoH * logo.aspect;
    doc.addImage(logo.dataUrl, 'PNG', MARGIN_X, 11, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text('Learnbit', MARGIN_X, 18);
  }

  // Private owner pill
  doc.setFillColor(...PDF_COLORS.amberFill);
  doc.setDrawColor(...PDF_COLORS.amberBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(PAGE_W - MARGIN_X - 72, 11.5, 72, 6.8, 1.8, 1.8, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.1);
  doc.setTextColor(...PDF_COLORS.amberInk);
  doc.text('PRIVATE OWNER REVIEW · NOT PUBLIC', PAGE_W - MARGIN_X - 36, 15.9, {
    align: 'center',
  });

  // Cover Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20.5);
  doc.setTextColor(...PDF_COLORS.midnight);
  doc.text('Complete Certification Question Bank', MARGIN_X, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...PDF_COLORS.slate);
  doc.text(
    'Machine Learning Foundations and Applications — Full Academic & Technical Review',
    MARGIN_X,
    40.5,
  );

  // Summary Stats Grid
  const statBoxW = (CONTENT_W - 9) / 4;
  const stats = [
    { label: 'TOTAL QUESTIONS', value: String(payload.totalQuestions) },
    { label: 'CURRICULUM MODULES', value: String(payload.totalModules) },
    {
      label: 'DIFFICULTY MIX',
      value: `${payload.byDifficulty.Beginner}B / ${payload.byDifficulty.Intermediate}I / ${payload.byDifficulty.Advanced}A`,
    },
    { label: 'EXAM RULE', value: '50 Qs · 60m · 80%' },
  ];
  stats.forEach((s, i) => {
    const sx = MARGIN_X + i * (statBoxW + 3);
    doc.setFillColor(...PDF_COLORS.white);
    doc.setDrawColor(...PDF_COLORS.hairline);
    doc.setLineWidth(0.3);
    doc.roundedRect(sx, 47, statBoxW, 16, 2.0, 2.0, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...PDF_COLORS.violet);
    doc.text(s.label, sx + 3.5, 52.2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text(s.value, sx + 3.5, 59.4);
  });

  // Question Types Summary Line
  doc.setFillColor(...PDF_COLORS.violetSoft);
  doc.setDrawColor(...PDF_COLORS.violetBorder);
  doc.roundedRect(MARGIN_X, 66.5, CONTENT_W, 8.5, 1.5, 1.5, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...PDF_COLORS.midnight);
  doc.text(
    `Question Types: MCQ (${payload.byType.mcq})  |  Scenario (${payload.byType.scenario})  |  Numerical (${payload.byType.numerical})  |  Python Output (${payload.byType['predict-output']})`,
    PAGE_W / 2,
    71.8,
    { align: 'center' },
  );

  // Table of Contents Header on Page 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...PDF_COLORS.midnight);
  doc.text('Table of Contents — Module Index', MARGIN_X, 85);

  const tocTop = 89;
  doc.setFillColor(...PDF_COLORS.midnight);
  doc.roundedRect(MARGIN_X, tocTop, CONTENT_W, 7.2, 1.4, 1.4, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(255, 255, 255);
  doc.text('MOD', MARGIN_X + 4, tocTop + 4.8);
  doc.text('MODULE TITLE', MARGIN_X + 18, tocTop + 4.8);
  doc.text('QUESTIONS', MARGIN_X + 132, tocTop + 4.8, { align: 'right' });
  doc.text('RANGE', MARGIN_X + 157, tocTop + 4.8, { align: 'right' });
  doc.text('PAGE', MARGIN_X + CONTENT_W - 4, tocTop + 4.8, { align: 'right' });

  const tocRowH = 9.4;
  const tocRowYByModuleId = new Map<string, number>();

  payload.modules.forEach((mod, idx) => {
    const ry = tocTop + 8.5 + idx * tocRowH;
    tocRowYByModuleId.set(mod.moduleId, ry);
    doc.setFillColor(...(idx % 2 === 0 ? PDF_COLORS.white : PDF_COLORS.optionBg));
    doc.setDrawColor(...PDF_COLORS.hairline);
    doc.setLineWidth(0.2);
    doc.roundedRect(MARGIN_X, ry, CONTENT_W, tocRowH - 1.1, 1.0, 1.0, 'FD');

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...PDF_COLORS.violet);
    doc.text(mod.moduleNumber, MARGIN_X + 4, ry + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text(toAcademicPdfSafeText(mod.moduleTitle), MARGIN_X + 18, ry + 5.2);

    doc.setFont('courier', 'normal');
    doc.setFontSize(8.0);
    doc.setTextColor(...PDF_COLORS.slate);
    doc.text(String(mod.questionCount), MARGIN_X + 132, ry + 5.2, { align: 'right' });
    doc.text(`Q${mod.startQuestionNumber}-Q${mod.endQuestionNumber}`, MARGIN_X + 157, ry + 5.2, {
      align: 'right',
    });
  });

  // Render all 16 Modules starting cleanly on Page 2
  const moduleStartPage = new Map<string, number>();
  let cursorY = HEADER_BOTTOM_Y;

  const startFreshPage = () => {
    doc.addPage();
    cursorY = HEADER_BOTTOM_Y;
  };

  for (let mIdx = 0; mIdx < payload.modules.length; mIdx++) {
    const mod = payload.modules[mIdx];
    startFreshPage();
    moduleStartPage.set(mod.moduleId, doc.getNumberOfPages());

    // Module Header Banner
    const bannerH = 14;
    doc.setFillColor(...PDF_COLORS.midnight);
    doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, bannerH, 2.0, 2.0, 'F');
    doc.setFillColor(...PDF_COLORS.lime);
    doc.roundedRect(MARGIN_X + 3.5, cursorY + 3.2, 2.2, bannerH - 6.4, 0.8, 0.8, 'F');

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...PDF_COLORS.lime);
    doc.text(`MODULE ${mod.moduleNumber}  (${mod.moduleId})`, MARGIN_X + 8.5, cursorY + 5.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.2);
    doc.setTextColor(255, 255, 255);
    doc.text(toAcademicPdfSafeText(mod.moduleTitle), MARGIN_X + 8.5, cursorY + 10.6);

    doc.setFont('courier', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(224, 220, 250);
    doc.text(
      `${mod.questionCount} Questions (Q${mod.startQuestionNumber}-Q${mod.endQuestionNumber})`,
      PAGE_W - MARGIN_X - 4,
      cursorY + 8.2,
      { align: 'right' },
    );

    cursorY += bannerH + 4;

    for (const q of mod.questions) {
      const layout = measureQuestionCard(doc, q);
      if (cursorY + layout.totalHeight > FOOTER_TOP_Y - 4) {
        startFreshPage();
      }
      drawQuestionCard(doc, MARGIN_X, cursorY, CONTENT_W, q, layout);
      cursorY += layout.totalHeight + 3.6;
    }
  }

  // Stamp exact page numbers into Page 1 Table of Contents
  doc.setPage(1);
  for (const mod of payload.modules) {
    const ry = tocRowYByModuleId.get(mod.moduleId);
    const pageNo = moduleStartPage.get(mod.moduleId);
    if (ry !== undefined && pageNo !== undefined) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...PDF_COLORS.violet);
      doc.text(`p. ${pageNo}`, MARGIN_X + CONTENT_W - 4, ry + 5.2, { align: 'right' });
    }
  }

  stampRunningHeadersAndFooters(
    doc,
    'Learnbit | Complete Question Bank (Private Review)',
    `${payload.totalQuestions} Official Questions | ${payload.totalModules} Modules`,
    true,
  );

  return Buffer.from(doc.output('arraybuffer'));
}

/**
 * Generates Learnbit-Answer-Key.pdf:
 * Compact quick reference containing Question ID, Short Question Description,
 * Full Correct Answer Text, and Topic grouped cleanly by Module.
 */
export function generateQuickAnswerKeyPdfBuffer(
  payload: QuestionBankExportPayload = buildQuestionBankExport(),
): Buffer {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const drawCoverHeader = () => {
    doc.setFillColor(...PDF_COLORS.violet);
    doc.rect(0, 0, PAGE_W * 0.84, 2.8, 'F');
    doc.setFillColor(...PDF_COLORS.lime);
    doc.rect(PAGE_W * 0.84, 0, PAGE_W * 0.16, 2.8, 'F');

    const logo = loadBrandLogo();
    if (logo) {
      const logoH = 8.8;
      const logoW = logoH * logo.aspect;
      doc.addImage(logo.dataUrl, 'PNG', MARGIN_X, 9.5, logoW, logoH);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(...PDF_COLORS.midnight);
      doc.text('Learnbit', MARGIN_X, 16);
    }

    doc.setFillColor(...PDF_COLORS.amberFill);
    doc.setDrawColor(...PDF_COLORS.amberBorder);
    doc.roundedRect(PAGE_W - MARGIN_X - 66, 10, 66, 6.2, 1.5, 1.5, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...PDF_COLORS.amberInk);
    doc.text('PRIVATE ANSWER KEY · OWNER ONLY', PAGE_W - MARGIN_X - 33, 14.1, {
      align: 'center',
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16.5);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text('Certification Exam — Quick Answer Key', MARGIN_X, 27.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...PDF_COLORS.slate);
    doc.text(
      `Covers all ${payload.totalQuestions} official questions. Production options are randomised per student attempt, so full correct option text is shown.`,
      MARGIN_X,
      33,
    );
  };

  drawCoverHeader();
  let cursorY = 39;

  const colIdW = 30;
  const colTopicW = 33;
  const colDescW = 59;
  const colAnsW = CONTENT_W - colIdW - colTopicW - colDescW;

  const drawTableHeader = (y: number) => {
    doc.setFillColor(...PDF_COLORS.midnight);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, 6.4, 1.2, 1.2, 'F');
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(255, 255, 255);
    doc.text('# / QUESTION ID', MARGIN_X + 2.5, y + 4.3);
    doc.text('TOPIC', MARGIN_X + colIdW + 2, y + 4.3);
    doc.text('SHORT DESCRIPTION', MARGIN_X + colIdW + colTopicW + 2, y + 4.3);
    doc.text('CORRECT ANSWER (FULL TEXT)', MARGIN_X + colIdW + colTopicW + colDescW + 2, y + 4.3);
  };

  for (const mod of payload.modules) {
    if (cursorY + 24 > FOOTER_TOP_Y - 4) {
      doc.addPage();
      cursorY = HEADER_BOTTOM_Y;
    }

    // Compact module sub-header
    doc.setFillColor(...PDF_COLORS.violetSoft);
    doc.setDrawColor(...PDF_COLORS.violetBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, 7.2, 1.3, 1.3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text(
      toAcademicPdfSafeText(`Module ${mod.moduleNumber}: ${mod.moduleTitle}`),
      MARGIN_X + 3,
      cursorY + 4.8,
    );
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...PDF_COLORS.violet);
    doc.text(
      `${mod.questionCount} Qs (Q${mod.startQuestionNumber}-Q${mod.endQuestionNumber})`,
      PAGE_W - MARGIN_X - 3,
      cursorY + 4.8,
      { align: 'right' },
    );
    cursorY += 8.4;

    drawTableHeader(cursorY);
    cursorY += 7.2;

    for (let idx = 0; idx < mod.questions.length; idx++) {
      const q = mod.questions[idx];
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const descLines = doc.splitTextToSize(
        toAcademicPdfSafeText(summarizePromptShort(q.prompt, 84)),
        (colDescW - 5) * 0.88,
      ) as string[];
      const topicLines = doc.splitTextToSize(
        toAcademicPdfSafeText(q.topicLabel),
        (colTopicW - 4.5) * 0.88,
      ) as string[];
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      const ansLines = doc.splitTextToSize(
        toAcademicPdfSafeText(q.correctOptionText),
        (colAnsW - 5) * 0.88,
      ) as string[];

      const maxLines = Math.max(descLines.length, topicLines.length, ansLines.length, 2);
      const rowH = Math.max(9.2, maxLines * 3.3 + 2.8);

      if (cursorY + rowH > FOOTER_TOP_Y - 4) {
        doc.addPage();
        cursorY = HEADER_BOTTOM_Y;
        drawTableHeader(cursorY);
        cursorY += 7.2;
      }

      doc.setFillColor(...(idx % 2 === 0 ? PDF_COLORS.white : PDF_COLORS.optionBg));
      doc.setDrawColor(...PDF_COLORS.hairline);
      doc.setLineWidth(0.2);
      doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'FD');

      // Subtle green highlight fill on the answer cell
      doc.setFillColor(...PDF_COLORS.greenFill);
      doc.rect(MARGIN_X + colIdW + colTopicW + colDescW, cursorY, colAnsW, rowH, 'FD');

      doc.setFont('courier', 'bold');
      doc.setFontSize(7.1);
      doc.setTextColor(...PDF_COLORS.midnight);
      doc.text(`#${q.questionNumber}`, MARGIN_X + 2.5, cursorY + 3.8);
      doc.setTextColor(...PDF_COLORS.violet);
      doc.text(q.id, MARGIN_X + 2.5, cursorY + 7.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...PDF_COLORS.slate);
      doc.text(topicLines, MARGIN_X + colIdW + 2, cursorY + 3.8, { lineHeightFactor: 1.2 });

      doc.setTextColor(...PDF_COLORS.midnight);
      doc.text(descLines, MARGIN_X + colIdW + colTopicW + 2, cursorY + 3.8, {
        lineHeightFactor: 1.2,
      });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_COLORS.greenInk);
      doc.text(ansLines, MARGIN_X + colIdW + colTopicW + colDescW + 2, cursorY + 3.8, {
        lineHeightFactor: 1.2,
      });

      cursorY += rowH;
    }

    cursorY += 4.5;
  }

  stampRunningHeadersAndFooters(
    doc,
    'Learnbit | Quick Answer Key (Private Review)',
    `${payload.totalQuestions} Questions | Full Correct Answers`,
    true,
  );

  return Buffer.from(doc.output('arraybuffer'));
}

/**
 * Generates Learnbit-QA-Exam-Answer-Key.pdf matching the exact 50-question shuffled order
 * and exact randomized option letters (A/B/C/D) of a specific isolated QA examination attempt.
 */
export function generateQaExamAnswerKeyPdfBuffer(attempt: StoredExamAttempt): Buffer {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const topicMap = new Map<ExamTopicId, string>(
    EXAM_TOPIC_QUOTAS.map((t) => [t.topicId, t.label]),
  );
  const letters = ['A', 'B', 'C', 'D'] as const;

  // Header Banner
  doc.setFillColor(...PDF_COLORS.violet);
  doc.rect(0, 0, PAGE_W * 0.84, 2.8, 'F');
  doc.setFillColor(...PDF_COLORS.lime);
  doc.rect(PAGE_W * 0.84, 0, PAGE_W * 0.16, 2.8, 'F');

  const logo = loadBrandLogo();
  if (logo) {
    const logoH = 8.8;
    const logoW = logoH * logo.aspect;
    doc.addImage(logo.dataUrl, 'PNG', MARGIN_X, 9, logoW, logoH);
  }

  doc.setFillColor(...PDF_COLORS.amberFill);
  doc.setDrawColor(...PDF_COLORS.amberBorder);
  doc.roundedRect(PAGE_W - MARGIN_X - 70, 9.5, 70, 6.2, 1.5, 1.5, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...PDF_COLORS.amberInk);
  doc.text('ISOLATED QA EXAM KEY · DEV ONLY', PAGE_W - MARGIN_X - 35, 13.6, {
    align: 'center',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...PDF_COLORS.midnight);
  doc.text('QA Examination Session — Matched Answer Key', MARGIN_X, 26.5);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...PDF_COLORS.slate);
  const candidate = toAcademicPdfSafeText(attempt.confirmedCertificateName || 'QA Owner Reviewer');
  doc.text(
    `Attempt: ${attempt.attemptId}  |  Candidate: ${candidate}  |  Questions: ${attempt.assignments.length}  |  Pass: 80%`,
    MARGIN_X,
    32,
  );

  let cursorY = 38;
  const colNoW = 28;
  const colLetterW = 18;
  const colPromptW = 62;
  const colAnsW = CONTENT_W - colNoW - colLetterW - colPromptW;

  const drawHeader = (y: number) => {
    doc.setFillColor(...PDF_COLORS.midnight);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, 6.6, 1.2, 1.2, 'F');
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(255, 255, 255);
    doc.text('EXAM # / ID', MARGIN_X + 2.5, y + 4.4);
    doc.text('OPT', MARGIN_X + colNoW + colLetterW / 2, y + 4.4, { align: 'center' });
    doc.text('QUESTION PROMPT & TOPIC', MARGIN_X + colNoW + colLetterW + 2, y + 4.4);
    doc.text('CORRECT OPTION TEXT', MARGIN_X + colNoW + colLetterW + colPromptW + 2, y + 4.4);
  };

  drawHeader(cursorY);
  cursorY += 7.5;

  for (let i = 0; i < attempt.assignments.length; i++) {
    const assign = attempt.assignments[i];
    const q = getServerQuestionById(assign.questionId);
    if (!q) continue;

    const displayedSlotIdx = assign.optionOrder.indexOf(q.correctOptionIndex);
    const displayLetter = displayedSlotIdx >= 0 ? letters[displayedSlotIdx] : '?';
    const correctText = cleanMarkdownInline(q.options[q.correctOptionIndex]);
    const topicLabel = topicMap.get(q.topicId) || q.topicId;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    const promptSummaryLines = doc.splitTextToSize(
      toAcademicPdfSafeText(`[${topicLabel}] ${summarizePromptShort(q.prompt, 80)}`),
      (colPromptW - 5) * 0.88,
    ) as string[];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const ansLines = doc.splitTextToSize(
      toAcademicPdfSafeText(correctText),
      (colAnsW - 5) * 0.88,
    ) as string[];

    const rowH = Math.max(9.6, Math.max(promptSummaryLines.length, ansLines.length, 2) * 3.4 + 2.8);

    if (cursorY + rowH > FOOTER_TOP_Y - 4) {
      doc.addPage();
      cursorY = HEADER_BOTTOM_Y;
      drawHeader(cursorY);
      cursorY += 7.5;
    }

    doc.setFillColor(...(i % 2 === 0 ? PDF_COLORS.white : PDF_COLORS.optionBg));
    doc.setDrawColor(...PDF_COLORS.hairline);
    doc.setLineWidth(0.2);
    doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'FD');

    // Green Option Letter Box
    doc.setFillColor(...PDF_COLORS.greenFill);
    doc.rect(MARGIN_X + colNoW, cursorY, colLetterW, rowH, 'FD');
    doc.setFillColor(...PDF_COLORS.greenInk);
    doc.roundedRect(MARGIN_X + colNoW + 4.5, cursorY + rowH / 2 - 2.8, 9, 5.6, 1.2, 1.2, 'F');
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(255, 255, 255);
    doc.text(displayLetter, MARGIN_X + colNoW + 9, cursorY + rowH / 2 + 1.1, {
      align: 'center',
    });

    // Exam Number & Question ID
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...PDF_COLORS.midnight);
    doc.text(`Q${assign.index + 1}`, MARGIN_X + 2.5, cursorY + 4.0);
    doc.setFontSize(6.8);
    doc.setTextColor(...PDF_COLORS.violet);
    doc.text(q.id, MARGIN_X + 2.5, cursorY + 7.4);

    // Prompt + Topic
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...PDF_COLORS.slate);
    doc.text(promptSummaryLines, MARGIN_X + colNoW + colLetterW + 2, cursorY + 3.8, {
      lineHeightFactor: 1.2,
    });

    // Full Correct Option Text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_COLORS.greenInk);
    doc.text(ansLines, MARGIN_X + colNoW + colLetterW + colPromptW + 2, cursorY + 3.8, {
      lineHeightFactor: 1.2,
    });

    cursorY += rowH;
  }

  stampRunningHeadersAndFooters(
    doc,
    'Learnbit | QA Examination Answer Key (Shuffled Option Match)',
    `Attempt ${attempt.attemptId}`,
    true,
  );

  return Buffer.from(doc.output('arraybuffer'));
}
