import fs from 'node:fs';
import path from 'node:path';
import { buildQuestionBankExport } from '../src/server/dev/questionBankExport';
import {
  generateCompleteQuestionBankPdfBuffer,
  generateQuickAnswerKeyPdfBuffer,
} from '../src/server/dev/questionBankPdf';

const outDir = path.resolve(process.cwd(), 'owner-review');
fs.mkdirSync(outDir, { recursive: true });

const exported = buildQuestionBankExport();

const bankPdfPath = path.join(outDir, 'Learnbit-Complete-Question-Bank.pdf');
const bankPdfBuf = generateCompleteQuestionBankPdfBuffer(exported);
fs.writeFileSync(bankPdfPath, bankPdfBuf);

const keyPdfPath = path.join(outDir, 'Learnbit-Answer-Key.pdf');
const keyPdfBuf = generateQuickAnswerKeyPdfBuffer(exported);
fs.writeFileSync(keyPdfPath, keyPdfBuf);

console.log(
  `Generated private owner-review PDFs for ${exported.totalQuestions} questions across ${exported.totalModules} modules:`,
);
console.log(`- ${bankPdfPath} (${(bankPdfBuf.length / 1024).toFixed(1)} KB)`);
console.log(`- ${keyPdfPath} (${(keyPdfBuf.length / 1024).toFixed(1)} KB)`);
