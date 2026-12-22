import { CURRICULUM_MODULES_META } from '../../learning/curriculum';
import { EXAM_TOPIC_QUOTAS } from '../exam/programs';
import { FORMAL_EXAM_QUESTION_BANK } from '../exam/questionBank';
import type { ServerExamQuestion } from '../exam/questions/types';
import type { ExamDifficulty, ExamQuestionType, ExamTopicId } from '../../shared/certificationTypes';

export interface ExportedQuestionItem {
  questionNumber: number;
  id: string;
  moduleId: string;
  moduleNumber: string;
  moduleTitle: string;
  topicId: ExamTopicId;
  topicLabel: string;
  difficulty: ExamDifficulty;
  type: ExamQuestionType;
  typeLabel: string;
  prompt: string;
  codeSnippet: string | null;
  pythonOutput: string | null;
  formulaOrCalculation: string | null;
  options: [string, string, string, string];
  correctOptionIndex: 0 | 1 | 2 | 3;
  correctOptionLetter: 'A' | 'B' | 'C' | 'D';
  correctOptionText: string;
  explanation: string;
}

export interface ExportedModuleGroup {
  moduleId: string;
  moduleNumber: string;
  moduleTitle: string;
  questionCount: number;
  startQuestionNumber: number;
  endQuestionNumber: number;
  questions: ExportedQuestionItem[];
}

export interface QuestionBankExportPayload {
  generatedAt: string;
  totalQuestions: number;
  totalModules: number;
  byDifficulty: Record<ExamDifficulty, number>;
  byType: Record<ExamQuestionType, number>;
  modules: ExportedModuleGroup[];
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const TYPE_LABELS: Record<ExamQuestionType, string> = {
  mcq: 'Multiple Choice',
  scenario: 'Scenario',
  numerical: 'Numerical / Calculation',
  'predict-output': 'Python Output',
};

const TOPIC_LABEL_BY_ID = new Map<ExamTopicId, string>(
  EXAM_TOPIC_QUOTAS.map((t) => [t.topicId, t.label]),
);

const MODULE_META_BY_ID = new Map(CURRICULUM_MODULES_META.map((m) => [m.id, m]));

/**
 * Strips lightweight inline Markdown formatting (**bold**, `code`) cleanly
 * so PDF text and cards read naturally without raw Markdown delimiters.
 */
export function cleanMarkdownInline(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts Unicode mathematical/Greek/superscript characters into clean WinAnsi / ASCII
 * text so jsPDF built-in Helvetica / Courier fonts never drop mathematical notation.
 */
export function toAcademicPdfSafeText(input: string): string {
  const cleaned = input.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim();
  const replacements: Record<string, string> = {
    '—': ' - ',
    '–': '-',
    '’': "'",
    '‘': "'",
    '“': '"',
    '”': '"',
    '×': 'x',
    'η': 'eta',
    '∇': 'grad',
    'μ': 'mu',
    'σ': 'sigma',
    'ŷ': 'y_hat',
    '≥': '>=',
    '≤': '<=',
    'α': 'alpha',
    '⁻': '^-',
    'ᶻ': '^z',
    '⁰': '^0',
    '≈': '~=',
    'π': 'pi',
    'ε': 'epsilon',
    'γ': 'gamma',
    'ᵗ': '^t',
    '→': '->',
    'ᵀ': '^T',
    '√': 'sqrt',
    '²': '^2',
    '°': ' deg',
    '·': ' .',
    '…': '...',
  };

  let out = '';
  for (const ch of cleaned) {
    if (ch in replacements) {
      out += replacements[ch];
      continue;
    }
    const code = ch.charCodeAt(0);
    if (ch === '\n' || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += ch;
    } else {
      const folded = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      out += /^[\x20-\x7e\xa0-\xff]*$/.test(folded) ? folded : '';
    }
  }
  return out;
}

/**
 * Extracts a concise Formula / Calculation highlight when the question or explanation
 * explicitly states an equation or step-by-step calculation.
 */
export function extractFormulaOrCalculation(q: ServerExamQuestion): string | null {
  const exp = cleanMarkdownInline(q.explanation);
  const prompt = cleanMarkdownInline(q.prompt);

  const hasMathExpression =
    /[=√σ∇ηŷ≈]/.test(exp) ||
    /[=√σ∇ηŷ≈]/.test(prompt) ||
    /(\blog\b|\bmax\(|\bsqrt\()/i.test(exp);

  if (!hasMathExpression) return null;

  // Prefer extracting the equation/calculation clause if the explanation has both formula & prose
  const eqMatch = exp.match(/[^.;]*=[^.;]*/);
  if (eqMatch && eqMatch[0].trim().length >= 5) {
    return eqMatch[0].trim();
  }
  const promptEqMatch = prompt.match(/[A-Za-z_σ∇ηŷ][^?,.;]*=\s*[^?,;]+/);
  if (promptEqMatch && promptEqMatch[0].trim().length >= 5) {
    return promptEqMatch[0].trim();
  }
  return q.type === 'numerical' ? exp : null;
}

/**
 * Derives short one-line prompt summary for the compact Quick Answer Key.
 */
export function summarizePromptShort(prompt: string, maxLen = 78): string {
  const clean = cleanMarkdownInline(prompt);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

export function buildQuestionBankExport(
  questions: readonly ServerExamQuestion[] = FORMAL_EXAM_QUESTION_BANK,
): QuestionBankExportPayload {
  const grouped = new Map<string, ServerExamQuestion[]>();
  for (const mod of CURRICULUM_MODULES_META) {
    grouped.set(mod.id, []);
  }

  for (const q of questions) {
    const bucket = grouped.get(q.curriculumModuleId);
    if (bucket) {
      bucket.push(q);
    } else {
      grouped.set(q.curriculumModuleId, [q]);
    }
  }

  const byDifficulty: Record<ExamDifficulty, number> = {
    Beginner: 0,
    Intermediate: 0,
    Advanced: 0,
  };
  const byType: Record<ExamQuestionType, number> = {
    mcq: 0,
    scenario: 0,
    numerical: 0,
    'predict-output': 0,
  };

  let runningNo = 1;
  const modules: ExportedModuleGroup[] = [];

  for (const mod of CURRICULUM_MODULES_META) {
    const modQuestions = grouped.get(mod.id) || [];
    if (modQuestions.length === 0) continue;

    const startNo = runningNo;
    const items: ExportedQuestionItem[] = modQuestions.map((q) => {
      byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
      byType[q.type] = (byType[q.type] || 0) + 1;

      const meta = MODULE_META_BY_ID.get(q.curriculumModuleId);
      const options = q.options.map((opt) => cleanMarkdownInline(opt)) as [
        string,
        string,
        string,
        string,
      ];
      const correctIdx = q.correctOptionIndex;
      const correctLetter = OPTION_LETTERS[correctIdx];
      const correctText = options[correctIdx];

      const item: ExportedQuestionItem = {
        questionNumber: runningNo++,
        id: q.id,
        moduleId: q.curriculumModuleId,
        moduleNumber: meta?.number || '00',
        moduleTitle: meta?.title || q.curriculumModuleId,
        topicId: q.topicId,
        topicLabel: TOPIC_LABEL_BY_ID.get(q.topicId) || q.topicId,
        difficulty: q.difficulty,
        type: q.type,
        typeLabel: TYPE_LABELS[q.type] || q.type,
        prompt: cleanMarkdownInline(q.prompt),
        codeSnippet: q.codeSnippet ? q.codeSnippet.trimEnd() : null,
        pythonOutput:
          q.codeSnippet || q.type === 'predict-output' ? correctText : null,
        formulaOrCalculation: extractFormulaOrCalculation(q),
        options,
        correctOptionIndex: correctIdx,
        correctOptionLetter: correctLetter,
        correctOptionText: correctText,
        explanation: cleanMarkdownInline(q.explanation),
      };
      return item;
    });

    modules.push({
      moduleId: mod.id,
      moduleNumber: mod.number,
      moduleTitle: mod.title,
      questionCount: items.length,
      startQuestionNumber: startNo,
      endQuestionNumber: runningNo - 1,
      questions: items,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    totalQuestions: runningNo - 1,
    totalModules: modules.length,
    byDifficulty,
    byType,
    modules,
  };
}
