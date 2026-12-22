import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileCheck2,
  FileImage,
  FileText,
  FlaskConical,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { CertificatePreviewCard } from '../certificates/CertificatePreviewCard';
import { DevPdfPreviewModal, type DevPdfPreviewTarget } from './DevPdfPreviewModal';
import { fetchValidatedPdfBytes, triggerPdfBlobDownload } from './devPdfUtils';

interface QuestionBankItem {
  questionNumber: number;
  id: string;
  moduleId: string;
  moduleNumber: string;
  moduleTitle: string;
  topicId: string;
  topicLabel: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  type: 'mcq' | 'scenario' | 'numerical' | 'predict-output';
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

interface QuestionBankModuleGroup {
  moduleId: string;
  moduleNumber: string;
  moduleTitle: string;
  questionCount: number;
  startQuestionNumber: number;
  endQuestionNumber: number;
  questions: QuestionBankItem[];
}

interface QuestionBankResponse {
  generatedAt: string;
  totalQuestions: number;
  totalModules: number;
  byDifficulty: Record<string, number>;
  byType: Record<string, number>;
  modules: QuestionBankModuleGroup[];
}

interface LatestQaSessionInfo {
  attemptId: string;
  status: string;
  candidateName: string;
  startedAt: string;
  totalQuestions: number;
  answeredCount: number;
}

export const OwnerReviewPage: React.FC = () => {
  const navigate = useNavigate();

  const [bankData, setBankData] = useState<QuestionBankResponse | null>(null);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankError, setBankError] = useState('');
  const [viewerOpen, setViewerOpen] = useState(false);

  const [selectedModuleId, setSelectedModuleId] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [latestQa, setLatestQa] = useState<LatestQaSessionInfo | null>(null);
  const [qaNotice, setQaNotice] = useState('');
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [pdfPreviewTarget, setPdfPreviewTarget] = useState<DevPdfPreviewTarget | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    if (!sampleModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSampleModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sampleModalOpen]);

  const loadQuestionBank = async () => {
    if (bankData || bankLoading) return;
    setBankLoading(true);
    setBankError('');
    try {
      const res = await fetch('/__dev/owner-review/question-bank', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as QuestionBankResponse;
      setBankData(json);
    } catch (err) {
      setBankError(
        err instanceof Error ? err.message : 'Unable to load question bank in dev mode.',
      );
    } finally {
      setBankLoading(false);
    }
  };

  useEffect(() => {
    void loadQuestionBank();
    void fetch('/__dev/owner-review/qa/latest-session', {
      headers: { Accept: 'application/json' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { activeAttempt?: LatestQaSessionInfo | null } | null) => {
        if (d?.activeAttempt) setLatestQa(d.activeAttempt);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredModules = useMemo(() => {
    if (!bankData) return [];
    const qLower = searchQuery.trim().toLowerCase();
    return bankData.modules
      .filter((m) => selectedModuleId === 'all' || m.moduleId === selectedModuleId)
      .map((m) => ({
        ...m,
        questions: m.questions.filter((q) => {
          if (selectedDifficulty !== 'all' && q.difficulty !== selectedDifficulty) return false;
          if (selectedType !== 'all' && q.type !== selectedType) return false;
          if (!qLower) return true;
          return (
            q.id.toLowerCase().includes(qLower) ||
            q.prompt.toLowerCase().includes(qLower) ||
            q.topicLabel.toLowerCase().includes(qLower) ||
            q.correctOptionText.toLowerCase().includes(qLower) ||
            q.explanation.toLowerCase().includes(qLower)
          );
        }),
      }))
      .filter((m) => m.questions.length > 0);
  }, [bankData, selectedModuleId, selectedDifficulty, selectedType, searchQuery]);

  const filteredCount = useMemo(
    () => filteredModules.reduce((acc, m) => acc + m.questions.length, 0),
    [filteredModules],
  );

  const handleOpenQuestionBank = () => {
    setViewerOpen(true);
    void loadQuestionBank();
    setTimeout(() => {
      document.getElementById('question-bank-viewer')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleDownloadValidatedPdf = async (
    key: string,
    url: string,
    fallbackFilename: string,
  ) => {
    setPdfError('');
    setDownloadingKey(key);
    try {
      const result = await fetchValidatedPdfBytes(url, fallbackFilename);
      triggerPdfBlobDownload(result.bytes, result.filename);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : `Unable to download ${fallbackFilename}.`);
    } finally {
      setDownloadingKey((curr) => (curr === key ? null : curr));
    }
  };

  const resolveLatestQaSession = async (): Promise<LatestQaSessionInfo | null> => {
    if (latestQa) return latestQa;
    try {
      const res = await fetch('/__dev/owner-review/qa/latest-session', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const d = (await res.json()) as { activeAttempt?: LatestQaSessionInfo | null };
      if (d?.activeAttempt) {
        setLatestQa(d.activeAttempt);
        return d.activeAttempt;
      }
    } catch {
      // Ignore network lookup failure; notice shown below
    }
    return null;
  };

  const handlePreviewQaAnswerKey = async () => {
    setPdfError('');
    const session = await resolveLatestQaSession();
    if (!session) {
      setQaNotice(
        'No QA Examination session has been generated yet. Click "Start QA Examination" first to generate a 50-question randomized attempt and matching Answer Key.',
      );
      return;
    }
    setQaNotice('');
    setPdfPreviewTarget({
      title: 'QA Examination Answer Key',
      url: `/__dev/owner-review/qa/attempt/${encodeURIComponent(session.attemptId)}/answer-key.pdf?inline=1`,
      filename: 'Learnbit-QA-Exam-Answer-Key.pdf',
    });
  };

  const handleDownloadQaAnswerKey = async () => {
    setPdfError('');
    const session = await resolveLatestQaSession();
    if (!session) {
      setQaNotice(
        'No QA Examination session has been generated yet. Click "Start QA Examination" first to generate a 50-question randomized attempt and matching Answer Key.',
      );
      return;
    }
    setQaNotice('');
    await handleDownloadValidatedPdf(
      'qa-answer-key',
      `/__dev/owner-review/qa/attempt/${encodeURIComponent(session.attemptId)}/answer-key.pdf`,
      'Learnbit-QA-Exam-Answer-Key.pdf',
    );
  };

  return (
    <div className="max-w-[1060px] mx-auto py-6 sm:py-10 px-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6842FA] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Learnbit</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-mono text-[11px] font-bold uppercase tracking-wider">
          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Development Only · Excluded From Production</span>
        </span>
      </div>

      {/* Hero Overview */}
      <section className="bg-white rounded-[24px] border border-[#E4E0F0] p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6842FA] font-bold">
              Learnbit Private Owner Review Package
            </p>
            <h1 className="font-serif text-3xl sm:text-[38px] leading-[1.1] text-[#141329]">
              Question Bank, Answer Keys &amp; QA Exam Suite
            </h1>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Review all {bankData?.totalQuestions ?? 208} formal certification questions module-wise, download full academic review PDFs, inspect the sample certificate, or run an isolated end-to-end QA examination without affecting student accounts or production data.
            </p>
          </div>

          {bankData && (
            <div className="grid grid-cols-2 gap-2.5 shrink-0 min-w-[230px]">
              <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E4E0F0] p-3">
                <p className="font-mono text-[10px] uppercase text-[#666380]">Questions</p>
                <p className="text-xl font-extrabold text-[#141329] tabular-nums">
                  {bankData.totalQuestions}
                </p>
              </div>
              <div className="rounded-[14px] bg-[#FCFAF6] border border-[#E4E0F0] p-3">
                <p className="font-mono text-[10px] uppercase text-[#666380]">Modules</p>
                <p className="text-xl font-extrabold text-[#6842FA] tabular-nums">
                  {bankData.totalModules}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Primary 7 Owner Actions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
          {/* 1. View Complete Question Bank */}
          <button
            type="button"
            onClick={handleOpenQuestionBank}
            className="text-left rounded-[16px] border border-[#DCD5F4] bg-[#F8F6FF] hover:border-[#6842FA] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#6842FA] text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">
                  View Complete Question Bank
                </p>
                <p className="text-xs text-[#4B4962]">
                  Browse all {bankData?.totalQuestions ?? 208} questions module-wise with green answer highlights &amp; explanations.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-[10px] bg-white border border-[#DCD5F4] text-xs font-bold text-[#6842FA] shrink-0">
              {viewerOpen ? 'Viewing' : 'Open'}
            </span>
          </button>

          {/* 2. Complete Question Bank PDF — Preview + Download */}
          <div className="rounded-[16px] border border-[#E4E0F0] bg-[#FCFAF6] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#141329] text-[#C1FA48] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">
                  Complete Question Bank PDF
                </p>
                <p className="text-xs text-[#4B4962]">
                  <span className="font-mono">Learnbit-Complete-Question-Bank.pdf</span> with TOC, formulas &amp; Python outputs.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setPdfPreviewTarget({
                    title: 'Complete Certification Question Bank',
                    url: '/__dev/owner-review/Learnbit-Complete-Question-Bank.pdf?inline=1',
                    filename: 'Learnbit-Complete-Question-Bank.pdf',
                  })
                }
                aria-label="Preview Question Bank PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#DCD5F4] bg-white text-xs font-bold text-[#6842FA] hover:border-[#6842FA] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                disabled={downloadingKey === 'question-bank'}
                onClick={() =>
                  void handleDownloadValidatedPdf(
                    'question-bank',
                    '/__dev/owner-review/Learnbit-Complete-Question-Bank.pdf',
                    'Learnbit-Complete-Question-Bank.pdf',
                  )
                }
                aria-label="Download Question Bank PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#6842FA] text-white text-xs font-bold hover:bg-[#522EE0] disabled:opacity-60 cursor-pointer"
              >
                {downloadingKey === 'question-bank' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{downloadingKey === 'question-bank' ? 'Downloading…' : 'Download PDF'}</span>
              </button>
            </div>
          </div>

          {/* 3. Quick Answer Key PDF — Preview + Download */}
          <div className="rounded-[16px] border border-[#E4E0F0] bg-[#FCFAF6] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] text-[#086B57] flex items-center justify-center shrink-0">
                <FileCheck2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">
                  Quick Answer Key PDF
                </p>
                <p className="text-xs text-[#4B4962]">
                  <span className="font-mono">Learnbit-Answer-Key.pdf</span> — IDs, topics, summaries &amp; full answer text.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setPdfPreviewTarget({
                    title: 'Quick Certification Answer Key',
                    url: '/__dev/owner-review/Learnbit-Answer-Key.pdf?inline=1',
                    filename: 'Learnbit-Answer-Key.pdf',
                  })
                }
                aria-label="Preview Quick Answer Key PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#BCD2C7] bg-white text-xs font-bold text-[#086B57] hover:border-[#086B57] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                disabled={downloadingKey === 'answer-key'}
                onClick={() =>
                  void handleDownloadValidatedPdf(
                    'answer-key',
                    '/__dev/owner-review/Learnbit-Answer-Key.pdf',
                    'Learnbit-Answer-Key.pdf',
                  )
                }
                aria-label="Download Quick Answer Key PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065243] disabled:opacity-60 cursor-pointer"
              >
                {downloadingKey === 'answer-key' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{downloadingKey === 'answer-key' ? 'Downloading…' : 'Download PDF'}</span>
              </button>
            </div>
          </div>

          {/* 4. Start QA Examination */}
          <button
            type="button"
            onClick={() => navigate('/owner-review/qa-exam')}
            className="text-left rounded-[16px] border border-[#C1FA48] bg-[#F8FEEB] hover:border-[#141329] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#141329] text-white flex items-center justify-center shrink-0">
                <FlaskConical className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">Start QA Examination</p>
                <p className="text-xs text-[#4B4962]">
                  Run an isolated 50-question manual exam (60m timer, 80% pass, QA cert &amp; QR test).
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-[#141329] text-[#C1FA48] text-xs font-bold shrink-0">
              <span>Launch</span>
            </span>
          </button>

          {/* 5. QA Examination Answer Key — Preview + Download */}
          <div className="rounded-[16px] border border-[#E4E0F0] bg-[#FCFAF6] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">
                  QA Examination Answer Key
                </p>
                <p className="text-xs text-[#4B4962]">
                  {latestQa
                    ? `Matched A/B/C/D key for session ${latestQa.attemptId.slice(0, 14)}…`
                    : 'Start a QA exam first to generate its exact shuffled Q1–Q50 key.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handlePreviewQaAnswerKey()}
                aria-label="Preview QA Examination Answer Key PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#D8D4E8] bg-white text-xs font-bold text-[#141329] hover:border-[#6842FA] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                disabled={downloadingKey === 'qa-answer-key'}
                onClick={() => void handleDownloadQaAnswerKey()}
                aria-label="Download QA Examination Answer Key PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#141329] text-[#C1FA48] text-xs font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {downloadingKey === 'qa-answer-key' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{downloadingKey === 'qa-answer-key' ? 'Downloading…' : 'Download PDF'}</span>
              </button>
            </div>
          </div>

          {/* 6. Preview Sample Certificate (UI Card + QR Flow) */}
          <button
            type="button"
            onClick={() => setSampleModalOpen(true)}
            className="text-left rounded-[16px] border border-[#E4E0F0] bg-[#FCFAF6] hover:border-[#6842FA] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#F5F2FF] border border-[#DCD5F4] text-[#6842FA] flex items-center justify-center shrink-0">
                <Eye className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">
                  Preview Sample Certificate Card
                </p>
                <p className="text-xs text-[#4B4962]">
                  Inspect live CertificatePreviewCard, raster PNG, and sample QR verification flow.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-[10px] border border-[#DCD5F4] bg-white text-[#6842FA] text-xs font-bold shrink-0">
              Preview
            </span>
          </button>

          {/* 7. Sample Certificate PDF — Preview + Download */}
          <div className="md:col-span-2 rounded-[16px] border border-[#E4E0F0] bg-[#FCFAF6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#F5F2FF] border border-[#DCD5F4] text-[#6842FA] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#141329]">
                  Sample Certificate PDF
                </p>
                <p className="text-xs text-[#4B4962]">
                  Official A4 Landscape vector PDF preview (<span className="font-mono">Learnbit-Certificate-Preview.pdf</span>) stored outside <span className="font-mono">dist/</span>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setPdfPreviewTarget({
                    title: 'Learnbit Sample Certificate PDF',
                    url: '/__dev/owner-review/Learnbit-Certificate-Preview.pdf?inline=1',
                    filename: 'Learnbit-Certificate-Preview.pdf',
                  })
                }
                aria-label="Preview Sample Certificate PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#DCD5F4] bg-white text-xs font-bold text-[#6842FA] hover:border-[#6842FA] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                disabled={downloadingKey === 'sample-cert'}
                onClick={() =>
                  void handleDownloadValidatedPdf(
                    'sample-cert',
                    '/__dev/owner-review/Learnbit-Certificate-Preview.pdf',
                    'Learnbit-Certificate-Preview.pdf',
                  )
                }
                aria-label="Download Sample Certificate PDF"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#6842FA] text-white text-xs font-bold hover:bg-[#522EE0] disabled:opacity-60 cursor-pointer"
              >
                {downloadingKey === 'sample-cert' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{downloadingKey === 'sample-cert' ? 'Downloading…' : 'Download PDF'}</span>
              </button>
            </div>
          </div>
        </div>

        {pdfError && (
          <div className="rounded-[14px] border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 flex flex-wrap items-center justify-between gap-2">
            <span>{pdfError}</span>
            <button
              type="button"
              onClick={() => setPdfError('')}
              className="px-3 py-1 rounded-[8px] border border-red-200 bg-white text-red-700 text-xs font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {qaNotice && (
          <div className="rounded-[14px] border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span>{qaNotice}</span>
            <button
              type="button"
              onClick={() => navigate('/owner-review/qa-exam')}
              className="px-3 py-1.5 rounded-[8px] bg-[#141329] text-white text-xs font-bold cursor-pointer"
            >
              Start QA Examination Now
            </button>
          </div>
        )}
      </section>

      {/* Secondary Raster/Archive Owner Assets */}
      <section className="bg-white rounded-[20px] border border-[#E4E0F0] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#4B4962]">
          <strong className="text-[#141329]">Additional Preview Archives:</strong> Raster PNG (2339×1654) and combined review bundle
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/__dev/owner-review/Learnbit-Certificate-Preview.png"
            download="Learnbit-Certificate-Preview.png"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#E4E0F0] bg-[#FCFAF6] text-xs font-semibold text-[#141329] hover:border-[#6842FA]"
          >
            <FileImage className="w-3.5 h-3.5 text-[#6842FA]" />
            <span>Sample PNG</span>
          </a>
          <a
            href="/__dev/owner-review/Learnbit-Owner-Review.zip"
            download="Learnbit-Owner-Review.zip"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#E4E0F0] bg-[#FCFAF6] text-xs font-semibold text-[#141329] hover:border-[#6842FA]"
          >
            <FileArchive className="w-3.5 h-3.5 text-[#6842FA]" />
            <span>Owner Review ZIP</span>
          </a>
        </div>
      </section>

      {/* Complete In-App Question Bank Viewer */}
      {viewerOpen && (
        <section
          id="question-bank-viewer"
          className="bg-white rounded-[24px] border border-[#E4E0F0] p-5 sm:p-7 space-y-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECE8F4]">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6842FA] font-bold">
                Module-Wise Question Review
              </p>
              <h2 className="font-serif text-2xl text-[#141329]">
                Complete Certification Question Bank ({filteredCount} of {bankData?.totalQuestions ?? 0})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setViewerOpen(false)}
              className="px-3 py-1.5 rounded-[10px] border border-[#E4E0F0] text-xs font-semibold text-[#4B4962] hover:text-[#141329] cursor-pointer"
            >
              Collapse Viewer
            </button>
          </div>

          {bankLoading && (
            <p className="text-sm text-[#4B4962] py-8 text-center">
              Loading all modules and questions…
            </p>
          )}
          {bankError && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-[12px] p-3">
              {bankError}
            </p>
          )}

          {bankData && (
            <>
              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#6E6C84] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ID, prompt, answer…"
                    aria-label="Search question bank"
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-[10px] border border-[#D8D4E8] bg-[#FCFAF6] text-xs text-[#141329] focus:outline-none focus:border-[#6842FA]"
                  />
                </div>

                <select
                  value={selectedModuleId}
                  onChange={(e) => setSelectedModuleId(e.target.value)}
                  aria-label="Filter by module"
                  className="min-h-[40px] px-3 rounded-[10px] border border-[#D8D4E8] bg-[#FCFAF6] text-xs font-medium text-[#141329]"
                >
                  <option value="all">All 16 Modules ({bankData.totalQuestions} Qs)</option>
                  {bankData.modules.map((m) => (
                    <option key={m.moduleId} value={m.moduleId}>
                      Module {m.moduleNumber}: {m.moduleTitle} ({m.questionCount})
                    </option>
                  ))}
                </select>

                <select
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value)}
                  aria-label="Filter by difficulty"
                  className="min-h-[40px] px-3 rounded-[10px] border border-[#D8D4E8] bg-[#FCFAF6] text-xs font-medium text-[#141329]"
                >
                  <option value="all">All Difficulties</option>
                  <option value="Beginner">Beginner ({bankData.byDifficulty.Beginner || 0})</option>
                  <option value="Intermediate">
                    Intermediate ({bankData.byDifficulty.Intermediate || 0})
                  </option>
                  <option value="Advanced">Advanced ({bankData.byDifficulty.Advanced || 0})</option>
                </select>

                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  aria-label="Filter by question type"
                  className="min-h-[40px] px-3 rounded-[10px] border border-[#D8D4E8] bg-[#FCFAF6] text-xs font-medium text-[#141329]"
                >
                  <option value="all">All Types</option>
                  <option value="mcq">Multiple Choice ({bankData.byType.mcq || 0})</option>
                  <option value="scenario">Scenario ({bankData.byType.scenario || 0})</option>
                  <option value="numerical">Numerical ({bankData.byType.numerical || 0})</option>
                  <option value="predict-output">
                    Python Output ({bankData.byType['predict-output'] || 0})
                  </option>
                </select>
              </div>

              {/* Module Groups */}
              <div className="space-y-6">
                {filteredModules.map((mod) => (
                  <div key={mod.moduleId} className="space-y-3">
                    <div className="rounded-[14px] bg-[#141329] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#C1FA48] font-bold">
                          Module {mod.moduleNumber} · {mod.moduleId}
                        </p>
                        <h3 className="text-base font-extrabold">{mod.moduleTitle}</h3>
                      </div>
                      <span className="font-mono text-xs text-[#DCD5F4]">
                        {mod.questions.length} question(s)
                      </span>
                    </div>

                    <div className="space-y-3.5">
                      {mod.questions.map((q) => (
                        <article
                          key={q.id}
                          className="rounded-[16px] border border-[#E4E0F0] bg-[#FCFAF6] p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                              <span className="px-2 py-0.5 rounded bg-[#141329] text-[#C1FA48] font-bold">
                                Q{q.questionNumber}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#F5F2FF] text-[#6842FA] font-bold">
                                {q.id}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white border border-[#E4E0F0] text-[#4B4962]">
                                {q.topicLabel}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#4B4962] font-semibold">
                              {q.difficulty} · {q.typeLabel}
                            </span>
                          </div>

                          <h4 className="text-sm sm:text-base font-bold text-[#141329] leading-snug">
                            {q.prompt}
                          </h4>

                          {q.codeSnippet && (
                            <pre className="rounded-[12px] bg-[#141329] text-[#E6F1ED] p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
                              <code>{q.codeSnippet}</code>
                            </pre>
                          )}

                          {q.pythonOutput && (
                            <div className="rounded-[10px] border border-[#108260]/40 bg-[#E8F6F0] px-3 py-2 text-xs font-mono text-[#065F46] flex items-center gap-2">
                              <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                <strong>Python Output:</strong> {q.pythonOutput}
                              </span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 gap-2">
                            {q.options.map((opt, idx) => {
                              const isCorrect = idx === q.correctOptionIndex;
                              const letter = ['A', 'B', 'C', 'D'][idx];
                              return (
                                <div
                                  key={idx}
                                  className={`rounded-[12px] border px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs sm:text-sm ${
                                    isCorrect
                                      ? 'border-[#108260] bg-[#E8F6F0] text-[#065F46] font-semibold'
                                      : 'border-[#E4E0F0] bg-white text-[#141329]'
                                  }`}
                                >
                                  <div className="flex items-start gap-2.5">
                                    <span
                                      className={`w-5 h-5 rounded-full flex items-center justify-center font-mono text-[11px] font-bold shrink-0 mt-0.5 ${
                                        isCorrect
                                          ? 'bg-[#065F46] text-white'
                                          : 'bg-[#F4F2FA] text-[#4B4962]'
                                      }`}
                                    >
                                      {letter}
                                    </span>
                                    <span>{opt}</span>
                                  </div>
                                  {isCorrect && (
                                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase font-bold text-[#065F46] shrink-0 mt-0.5">
                                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Correct</span>
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <div className="pt-1 space-y-1.5 text-xs">
                            <p className="text-[#065F46] font-bold">
                              Correct Answer: Option {q.correctOptionLetter} — {q.correctOptionText}
                            </p>
                            <p className="text-[#4B4962] leading-relaxed">
                              <strong className="text-[#141329]">Explanation:</strong>{' '}
                              {q.explanation}
                            </p>
                            {q.formulaOrCalculation && (
                              <div className="rounded-[10px] border border-[#D4CAF6] bg-[#F5F2FF] px-3 py-2 font-mono text-[11.5px] text-[#141329] flex items-start gap-2">
                                <Sparkles
                                  className="w-3.5 h-3.5 text-[#6842FA] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  <strong>Formula / Calculation:</strong> {q.formulaOrCalculation}
                                </span>
                              </div>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                ))}

                {filteredModules.length === 0 && (
                  <p className="text-sm text-[#4B4962] text-center py-8">
                    No questions match the current filter criteria.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* Sample Certificate Modal Preview */}
      {sampleModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141329]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Sample Certificate Preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSampleModalOpen(false);
          }}
        >
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[24px] bg-white border border-[#E4E0F0] p-5 sm:p-7 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#6842FA] font-bold">
                  Sample Preview · v3.0.0
                </p>
                <h2 className="font-serif text-2xl text-[#141329]">
                  Learnbit Certificate of Achievement
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSampleModalOpen(false)}
                aria-label="Close preview"
                className="w-9 h-9 rounded-full border border-[#E4E0F0] flex items-center justify-center text-[#4B4962] hover:text-[#141329] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <CertificatePreviewCard
              recipientName="Aarav Sharma"
              courseTitle="Machine Learning Foundations and Applications"
              issuedAt="2026-04-17T00:00:00.000Z"
              scorePercent={94}
              certificateId="LBT-2026-SAMPLE01"
              verificationId="VRF-SAMPLE-PREVIEW-01"
              isSample
              showQr
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ECE8F4]">
              <Link
                to="/verify/VRF-SAMPLE-PREVIEW-01"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6842FA] hover:underline"
              >
                <span>Open Sample QR Verification (/verify/VRF-SAMPLE-PREVIEW-01)</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSampleModalOpen(false);
                    setPdfPreviewTarget({
                      title: 'Learnbit Sample Certificate PDF',
                      url: '/__dev/owner-review/Learnbit-Certificate-Preview.pdf?inline=1',
                      filename: 'Learnbit-Certificate-Preview.pdf',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCD5F4] bg-white text-[#6842FA] text-xs font-bold hover:border-[#6842FA] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Preview PDF</span>
                </button>
                <button
                  type="button"
                  disabled={downloadingKey === 'sample-cert-modal'}
                  onClick={() =>
                    void handleDownloadValidatedPdf(
                      'sample-cert-modal',
                      '/__dev/owner-review/Learnbit-Certificate-Preview.pdf',
                      'Learnbit-Certificate-Preview.pdf',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#6842FA] text-white text-xs font-bold hover:bg-[#522EE0] disabled:opacity-60 cursor-pointer"
                >
                  {downloadingKey === 'sample-cert-modal' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {downloadingKey === 'sample-cert-modal' ? 'Downloading…' : 'Download PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DevPdfPreviewModal target={pdfPreviewTarget} onClose={() => setPdfPreviewTarget(null)} />
    </div>
  );
};
