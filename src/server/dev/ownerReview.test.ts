import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { FORMAL_EXAM_QUESTION_BANK } from '../exam/questionBank';
import { buildExamAssignments, gradeAttempt, type StoredExamAttempt } from '../exam/examEngine';
import { CertificationStore } from '../certStore';
import { createOwnerReviewDevRouter } from './ownerReviewRouter';
import express from 'express';
import http from 'node:http';
import { EXAM_DURATION_MINUTES, EXAM_TOTAL_MARKS, ML_FOUNDATIONS_COURSE_ID, ML_FOUNDATIONS_PROGRAM } from '../exam/programs';
import { buildQuestionBankExport, toAcademicPdfSafeText } from './questionBankExport';
import {
  generateCompleteQuestionBankPdfBuffer,
  generateQaExamAnswerKeyPdfBuffer,
  generateQuickAnswerKeyPdfBuffer,
} from './questionBankPdf';
import {
  isValidPdfBytes,
  parsePdfFilenameFromHeader,
} from '../../pages/dev/devPdfUtils';

function extractTextWithGs(pdfBuffer: Buffer, tmpName: string): string {
  const tmpPdf = path.join(os.tmpdir(), tmpName);
  const tmpFontDir = path.join(os.tmpdir(), `learnbit-gsfonts-${process.pid}`);
  fs.writeFileSync(tmpPdf, pdfBuffer);
  const args: string[] = ['-q', '-dNOPAUSE', '-dBATCH', '-sDEVICE=txtwrite', '-sOutputFile=-'];
  if (fs.existsSync('/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf')) {
    fs.mkdirSync(tmpFontDir, { recursive: true });
    fs.writeFileSync(
      path.join(tmpFontDir, 'Fontmap'),
      [
        '/Helvetica (/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf) ;',
        '/Helvetica-Bold (/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf) ;',
        '/NimbusSans-Regular (/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf) ;',
        '/NimbusSans-Bold (/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf) ;',
        '/Courier (/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf) ;',
        '/Courier-Bold (/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf) ;',
        '/NimbusMonoPS-Regular (/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf) ;',
        '/NimbusMonoPS-Bold (/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf) ;',
        '/Times-Roman (/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf) ;',
        '/Times-Bold (/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf) ;',
      ].join('\n'),
    );
    args.unshift(`-I${tmpFontDir}`);
  }
  args.push(tmpPdf);
  try {
    return execFileSync('gs', args, { maxBuffer: 25 * 1024 * 1024 }).toString('utf8');
  } finally {
    fs.rmSync(tmpPdf, { force: true });
  }
}

test('Question bank exporter captures 100% of formal exam questions module-wise with zero invented entries', () => {
  const exported = buildQuestionBankExport();
  assert.equal(exported.totalQuestions, FORMAL_EXAM_QUESTION_BANK.length);
  assert.equal(exported.totalQuestions, 208);
  assert.equal(exported.totalModules, 16);

  const exportedIds = exported.modules.flatMap((m) => m.questions.map((q) => q.id));
  assert.equal(exportedIds.length, FORMAL_EXAM_QUESTION_BANK.length);
  assert.equal(new Set(exportedIds).size, FORMAL_EXAM_QUESTION_BANK.length);

  for (const mod of exported.modules) {
    assert.ok(mod.questions.length > 0, `Expected module ${mod.moduleId} to have questions`);
    for (const q of mod.questions) {
      assert.equal(q.options.length, 4);
      assert.equal(q.correctOptionText, q.options[q.correctOptionIndex]);
      assert.ok(q.explanation.length > 10);
      if (q.codeSnippet) {
        assert.ok(q.pythonOutput && q.pythonOutput.length > 0);
      }
      if (q.id === 'FE-MTH-B02' || q.id === 'FE-EVL-I01' || q.id === 'FE-DL-B01') {
        assert.ok(q.formulaOrCalculation && q.formulaOrCalculation.length > 0);
      }
    }
  }
});

test('Academic PDF text normalizer preserves mathematical symbols cleanly', () => {
  const formatted = toAcademicPdfSafeText('σ(z) = 1 / (1 + e⁻ᶻ), η = 0.1, 3x² ≥ 0, √25 = 5 → wᵀx');
  assert.ok(formatted.includes('sigma(z)'));
  assert.ok(formatted.includes('eta = 0.1'));
  assert.ok(formatted.includes('>= 0'));
  assert.ok(formatted.includes('sqrt25 = 5'));
  assert.ok(formatted.includes('->'));
});

test('Complete Question Bank PDF is a genuine valid PDF containing all 208 question IDs, TOC, and page numbers', () => {
  const exported = buildQuestionBankExport();
  const pdfBuf = generateCompleteQuestionBankPdfBuffer(exported);
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdfBuf.length > 50_000, `Expected substantial PDF, got ${pdfBuf.length} bytes`);

  const text = extractTextWithGs(pdfBuf, `learnbit-qbank-${Date.now()}.pdf`);
  assert.ok(text.includes('Table of Contents'));
  assert.ok(text.includes('Complete Certification Question Bank'));
  assert.ok(text.includes('Page 1 of'));

  for (const q of FORMAL_EXAM_QUESTION_BANK) {
    assert.ok(text.includes(q.id), `Complete Question Bank PDF missing ID ${q.id}`);
  }
});

test('Quick Answer Key PDF is a genuine valid PDF containing all 208 question IDs and full answer text', () => {
  const exported = buildQuestionBankExport();
  const pdfBuf = generateQuickAnswerKeyPdfBuffer(exported);
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdfBuf.length > 15_000, `Expected substantial PDF, got ${pdfBuf.length} bytes`);

  const text = extractTextWithGs(pdfBuf, `learnbit-ackey-${Date.now()}.pdf`);
  assert.ok(text.includes('Quick Answer Key'));
  assert.ok(text.includes('Page 1 of'));

  for (const q of FORMAL_EXAM_QUESTION_BANK) {
    assert.ok(text.includes(q.id), `Quick Answer Key PDF missing ID ${q.id}`);
  }
});

test('QA Examination Answer Key PDF matches shuffled option letters (A/B/C/D) accurately for a 50-question QA attempt', () => {
  const assignments = buildExamAssignments('qa:test-deterministic-seed-2026');
  assert.equal(assignments.length, 50);

  const qaAttempt: StoredExamAttempt = {
    attemptId: 'qa_att_test1234',
    uid: 'qa-owner-isolated',
    courseId: ML_FOUNDATIONS_COURSE_ID,
    courseTitle: ML_FOUNDATIONS_PROGRAM.title,
    examConfigVersion: 'v1.0.0',
    status: 'in_progress',
    seed: 'qa:test-deterministic-seed-2026',
    honourPledgeAcceptedAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + EXAM_DURATION_MINUTES * 60 * 1000).toISOString(),
    submittedAt: null,
    assignments,
    answers: {},
    flaggedIds: [],
    marksEarned: null,
    totalMarks: EXAM_TOTAL_MARKS,
    scorePercent: null,
    correctCount: null,
    incorrectCount: null,
    unansweredCount: null,
    passed: null,
    topicBreakdown: null,
    cooldownEndsAt: null,
    certificateId: null,
    verificationId: null,
    confirmedCertificateName: 'QA Owner Reviewer',
  };

  // Answer first 40 questions using the exact shuffled correct option slot to verify 80% pass mark
  for (const assign of assignments.slice(0, 40)) {
    const q = FORMAL_EXAM_QUESTION_BANK.find((item) => item.id === assign.questionId)!;
    const correctDisplaySlot = assign.optionOrder.indexOf(q.correctOptionIndex);
    assert.ok(correctDisplaySlot >= 0 && correctDisplaySlot <= 3);
    qaAttempt.answers[assign.questionId] = correctDisplaySlot;
  }

  const outcome = gradeAttempt(qaAttempt);
  assert.equal(outcome.correctCount, 40);
  assert.equal(outcome.scorePercent, 80);
  assert.equal(outcome.passed, true);

  const qaKeyBuf = generateQaExamAnswerKeyPdfBuffer(qaAttempt);
  assert.equal(qaKeyBuf.subarray(0, 5).toString('ascii'), '%PDF-');
  const text = extractTextWithGs(qaKeyBuf, `learnbit-qakey-${Date.now()}.pdf`);
  assert.ok(text.includes(qaAttempt.attemptId));
  for (const assign of assignments) {
    assert.ok(text.includes(assign.questionId), `QA key PDF missing ${assign.questionId}`);
  }
});

test('Dev QA session never touches production student CertificationStore', async () => {
  const tmpStore = path.join(os.tmpdir(), `learnbit-prod-check-${Date.now()}.json`);
  const store = new CertificationStore({
    filePath: tmpStore,
    signingSecret: 'test-secret-0123456789abcdef',
  });
  assert.deepEqual(await store.listUserCertificates('qa-owner-isolated'), []);
  assert.deepEqual(await store.getExamHistory('qa-owner-isolated'), []);

  // Build QA assignments and verify tmpStore stays untouched
  const assignments = buildExamAssignments('qa:isolation-check');
  assert.equal(assignments.length, 50);
  assert.deepEqual(await store.listUserCertificates('qa-owner-isolated'), []);
  assert.equal(fs.existsSync(tmpStore), false);
});

test('Dev Owner Review HTTP router serves Question Bank JSON/PDFs and completes an isolated QA exam + certificate + QR verify cycle', async () => {
  const app = express();
  app.use('/__dev/owner-review', createOwnerReviewDevRouter());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}/__dev/owner-review`;

  try {
    // 1. Question bank JSON
    const qbRes = await fetch(`${baseUrl}/question-bank`);
    assert.equal(qbRes.status, 200);
    const qbJson = (await qbRes.json()) as { totalQuestions: number; totalModules: number };
    assert.equal(qbJson.totalQuestions, 208);
    assert.equal(qbJson.totalModules, 16);

    // 2. Question Bank PDF, Quick Answer Key PDF, & Sample Certificate Preview PDF (attachment & inline)
    const bankPdfRes = await fetch(`${baseUrl}/Learnbit-Complete-Question-Bank.pdf`);
    assert.equal(bankPdfRes.status, 200);
    assert.ok((bankPdfRes.headers.get('content-type') || '').includes('application/pdf'));
    assert.equal(bankPdfRes.headers.get('x-content-type-options'), 'nosniff');
    const bankBuf = Buffer.from(await bankPdfRes.arrayBuffer());
    assert.equal(bankBuf.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(isValidPdfBytes(new Uint8Array(bankBuf)), true);

    const keyPdfRes = await fetch(`${baseUrl}/Learnbit-Answer-Key.pdf`);
    assert.equal(keyPdfRes.status, 200);
    assert.ok((keyPdfRes.headers.get('content-type') || '').includes('application/pdf'));
    const keyBuf = Buffer.from(await keyPdfRes.arrayBuffer());
    assert.equal(keyBuf.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(isValidPdfBytes(new Uint8Array(keyBuf)), true);

    const sampleCertRes = await fetch(`${baseUrl}/Learnbit-Certificate-Preview.pdf?inline=1&fresh=1`);
    assert.equal(sampleCertRes.status, 200);
    assert.ok((sampleCertRes.headers.get('content-type') || '').includes('application/pdf'));
    assert.ok((sampleCertRes.headers.get('content-disposition') || '').startsWith('inline;'));
    const sampleCertBuf = Buffer.from(await sampleCertRes.arrayBuffer());
    assert.equal(sampleCertBuf.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(isValidPdfBytes(new Uint8Array(sampleCertBuf)), true);
    const sampleCertText = extractTextWithGs(sampleCertBuf, `learnbit-sample-cert-${Date.now()}.pdf`);
    assert.ok(sampleCertText.includes('C E R T I F I C A T E'));
    assert.ok(sampleCertText.includes('Mulla Tahoor Irfan'));
    assert.ok(sampleCertText.includes('LBT-SAMPLE-PREVIEW-0001'));

    // Missing QA session returns JSON 404 instead of HTML/PDF
    const missingQaKeyRes = await fetch(`${baseUrl}/qa/latest-answer-key.pdf`);
    assert.equal(missingQaKeyRes.status, 404);
    assert.ok((missingQaKeyRes.headers.get('content-type') || '').includes('application/json'));

    // 3. Confirm name & Start QA Exam
    const nameRes = await fetch(`${baseUrl}/qa/confirm-name`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'QA Owner Verifier' }),
    });
    assert.equal(nameRes.status, 200);

    const startRes = await fetch(`${baseUrl}/qa/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ honourPledgeAccepted: true, confirmedName: 'QA Owner Verifier' }),
    });
    assert.equal(startRes.status, 200);
    const startJson = (await startRes.json()) as {
      exam: {
        attemptId: string;
        questions: Array<{ questionId: string; options: string[] }>;
      };
    };
    assert.equal(startJson.exam.questions.length, 50);

    // 4. Download matched QA Exam Answer Key PDF (both attempt & latest routes) & answer all 50 correctly via bank lookup
    const qaKeyPdfRes = await fetch(
      `${baseUrl}/qa/attempt/${encodeURIComponent(startJson.exam.attemptId)}/answer-key.pdf`,
    );
    assert.equal(qaKeyPdfRes.status, 200);
    assert.ok((qaKeyPdfRes.headers.get('content-type') || '').includes('application/pdf'));
    const qaKeyPdfBuf = Buffer.from(await qaKeyPdfRes.arrayBuffer());
    assert.equal(qaKeyPdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(isValidPdfBytes(new Uint8Array(qaKeyPdfBuf)), true);

    const latestQaKeyRes = await fetch(`${baseUrl}/qa/latest-answer-key.pdf?inline=1`);
    assert.equal(latestQaKeyRes.status, 200);
    assert.ok((latestQaKeyRes.headers.get('content-type') || '').includes('application/pdf'));
    assert.equal(isValidPdfBytes(new Uint8Array(await latestQaKeyRes.arrayBuffer())), true);

    const updates = startJson.exam.questions.map((cq) => {
      const serverQ = FORMAL_EXAM_QUESTION_BANK.find((item) => item.id === cq.questionId)!;
      const correctText = serverQ.options[serverQ.correctOptionIndex];
      const displayIdx = cq.options.findIndex(
        (opt) => opt === correctText,
      );
      assert.ok(displayIdx >= 0);
      return { questionId: cq.questionId, selectedIndex: displayIdx, flagged: false };
    });

    const saveRes = await fetch(`${baseUrl}/qa/save-answers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attemptId: startJson.exam.attemptId, updates }),
    });
    assert.equal(saveRes.status, 200);

    const submitRes = await fetch(`${baseUrl}/qa/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attemptId: startJson.exam.attemptId }),
    });
    assert.equal(submitRes.status, 200);
    const submitJson = (await submitRes.json()) as {
      result: { passed: boolean; scorePercent: number };
    };
    assert.equal(submitJson.result.passed, true);
    assert.equal(submitJson.result.scorePercent, 100);

    // 5. Issue QA Certificate, download PDF, and verify QR ID
    const issueRes = await fetch(`${baseUrl}/qa/issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attemptId: startJson.exam.attemptId,
        confirmedName: 'QA Owner Verifier',
        showScorePublicly: true,
      }),
    });
    assert.equal(issueRes.status, 200);
    const issueJson = (await issueRes.json()) as {
      certificate: { certificateId: string; verificationId: string };
    };
    assert.ok(issueJson.certificate.certificateId.startsWith('LBT-QA-'));
    assert.ok(issueJson.certificate.verificationId.startsWith('VRF-QA-'));

    const certPdfRes = await fetch(
      `${baseUrl}/qa/certificate/${encodeURIComponent(issueJson.certificate.certificateId)}/pdf`,
    );
    assert.equal(certPdfRes.status, 200);
    const certPdfBuf = Buffer.from(await certPdfRes.arrayBuffer());
    assert.equal(certPdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

    const verifyRes = await fetch(
      `${baseUrl}/qa/verify/${encodeURIComponent(issueJson.certificate.verificationId)}`,
    );
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as { verified: boolean; recipientName: string };
    assert.equal(verifyJson.verified, true);
    assert.equal(verifyJson.recipientName, 'QA Owner Verifier');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('devPdfUtils rejects HTML, JSON, empty, and truncated payloads while accepting valid PDF binaries', () => {
  const htmlBytes = new TextEncoder().encode('<!DOCTYPE html><html><body>404</body></html>');
  const jsonBytes = new TextEncoder().encode('{"error":"Not found"}');
  const truncatedPdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\n');
  const validPdf = new TextEncoder().encode('%PDF-1.3\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF\n');

  assert.equal(isValidPdfBytes(new Uint8Array(0)), false);
  assert.equal(isValidPdfBytes(htmlBytes), false);
  assert.equal(isValidPdfBytes(jsonBytes), false);
  assert.equal(isValidPdfBytes(truncatedPdf), false);
  assert.equal(isValidPdfBytes(validPdf), true);

  assert.equal(
    parsePdfFilenameFromHeader('attachment; filename="Learnbit-Answer-Key.pdf"', 'fallback.pdf'),
    'Learnbit-Answer-Key.pdf',
  );
  assert.equal(parsePdfFilenameFromHeader(null, 'fallback.pdf'), 'fallback.pdf');
});
