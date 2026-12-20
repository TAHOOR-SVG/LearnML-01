import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Download, Printer, X } from 'lucide-react';
import { LEARN_LESSONS } from '../content/learnContent';
import {
  formatExperimentTypeLabel,
  readHistoryRecords,
} from '../services/historyDb';
import {
  GUIDED_STEPS,
  readGuidedJourney,
  readLearningProgress,
  readQuizResults,
  STORAGE_KEYS,
} from '../services/storage';
import type { ExperimentHistoryRecord } from '../types';
import {
  buildPersonalTakeaways,
  downloadLearningReportPdf,
  type LearningReportData,
} from '../utilities/reportGenerator';
import { InputField, PrimaryButton, SecondaryButton } from './ui/DesignSystem';

interface LearningReportModalProps {
  open: boolean;
  onClose: () => void;
}

export const LearningReportModal: React.FC<LearningReportModalProps> = ({
  open,
  onClose,
}) => {
  const [studentName, setStudentName] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.studentName) || '';
    } catch {
      return '';
    }
  });
  const [historyRecords, setHistoryRecords] = useState<
    ExperimentHistoryRecord[]
  >([]);

  useEffect(() => {
    if (!open) return;
    readHistoryRecords().then(setHistoryRecords);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const journey = readGuidedJourney();
  const learningProgress = readLearningProgress();
  const quizAttempts = readQuizResults();

  const reportData: LearningReportData = {
    studentName,
    generatedAtIso: new Date().toISOString(),
    completedStepIds: journey.completedStepIds,
    learningProgress,
    totalLessons: LEARN_LESSONS.length,
    historyRecords,
    quizAttempts,
  };

  const takeaways = buildPersonalTakeaways(reportData);

  const handleNameChange = (val: string) => {
    setStudentName(val);
    try {
      window.localStorage.setItem(STORAGE_KEYS.studentName, val);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/35 backdrop-blur-[2px] p-4 overflow-y-auto print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Personal Learning Report Preview"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-[20px] border border-[#DCE4DF] bg-white shadow-xl overflow-hidden max-h-[92vh] flex flex-col print:max-h-none print:shadow-none print:border-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Light Editorial Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#E8F6F0] border-b border-[#BCD2C7] print:bg-white print:border-[#DCE4DF]">
          <div>
            <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57]">
              Personal Learning Report
            </p>
            <h2 className="text-lg font-extrabold text-[#14213D]">
              LearnML Activity &amp; Assessment Summary
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report preview"
            className="w-10 h-10 rounded-[10px] border border-[#BCD2C7] bg-white text-[#14213D] hover:border-[#086B57] flex items-center justify-center print:hidden cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Preview Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-[#14213D]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end print:hidden">
            <InputField
              label="Learner Name (optional, included on PDF)"
              type="text"
              value={studentName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Tahoor Mulla"
            />
            <div className="flex flex-wrap sm:justify-end gap-2">
              <PrimaryButton
                size="sm"
                onClick={() => downloadLearningReportPdf(reportData)}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download PDF</span>
              </PrimaryButton>
              <SecondaryButton size="sm" onClick={() => window.print()}>
                <Printer className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <span>Print Report</span>
              </SecondaryButton>
            </div>
          </div>

          <div className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 space-y-1.5">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-[#334155]">
              <span>
                <strong className="text-[#14213D]">Learner:</strong>{' '}
                {studentName.trim() || 'Independent Learner'}
              </span>
              <span>
                <strong className="text-[#14213D]">Date:</strong>{' '}
                {new Date(reportData.generatedAtIso).toLocaleDateString()}
              </span>
            </div>
            <p className="text-xs text-[#52615D]">
              Project: LearnML · Developed by Mulla Tahoor Irfan (InAmigos Foundation AI &amp; ML Internship — Task 02)
            </p>
          </div>

          {/* Guided Steps */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#086B57]">
              Guided Journey ({journey.completedStepIds.length}/{GUIDED_STEPS.length} steps)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GUIDED_STEPS.map((step) => {
                const done = journey.completedStepIds.includes(step.id);
                return (
                  <div
                    key={step.id}
                    className={`flex items-center gap-2 rounded-[10px] border px-3 py-2 text-xs ${
                      done
                        ? 'border-[#BCD2C7] bg-[#E8F6F0] text-[#14213D]'
                        : 'border-[#DCE4DF] bg-white text-[#52615D]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2
                        className="w-4 h-4 text-[#086B57] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-4 h-4 text-[#BCD2C7] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-semibold">
                      {step.number} — {step.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quiz Attempts */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#086B57]">
              Quiz Results ({quizAttempts.length} recorded)
            </h3>
            {quizAttempts.length === 0 ? (
              <p className="text-xs text-[#52615D]">
                No quiz attempts recorded yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {quizAttempts.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-[10px] border border-[#DCE4DF] px-3 py-2 text-xs"
                  >
                    <span className="text-[#334155]">
                      {new Date(a.completedAtIso).toLocaleString()}
                      {a.mode ? ` · ${a.mode}` : ''}
                    </span>
                    <span className="font-mono font-bold text-[#14213D] tabular-nums">
                      {a.correctCount}/{a.totalQuestions} (
                      {Math.round((a.correctCount / a.totalQuestions) * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Experiment Runs */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#086B57]">
              Saved Experiment Runs ({historyRecords.length})
            </h3>
            {historyRecords.length === 0 ? (
              <p className="text-xs text-[#52615D]">
                No saved experiment runs yet.
              </p>
            ) : (
              <div className="space-y-2">
                {historyRecords.slice(0, 6).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center gap-3 rounded-[10px] border border-[#DCE4DF] p-2.5 text-xs"
                  >
                    {rec.imageDataUrl ? (
                      <img
                        src={rec.imageDataUrl}
                        alt="Saved digit thumbnail"
                        className="w-10 h-10 object-contain rounded-[8px] border border-[#DCE4DF] bg-white shrink-0"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#14213D]">
                        {formatExperimentTypeLabel(rec.type)} · {rec.prediction}
                      </p>
                      <p className="text-[#52615D] truncate">
                        {rec.inputSummary}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Summary Takeaways */}
          <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-1.5">
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Key Takeaways
            </p>
            <ul className="space-y-1 text-xs text-[#14213D]">
              {takeaways.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
