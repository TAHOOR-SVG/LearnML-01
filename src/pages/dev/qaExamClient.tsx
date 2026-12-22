import React, { useState } from 'react';
import { ExamResultPage, type ExamResultTransport } from '../certificates/ExamResultPage';
import { FinalExamPage, type FinalExamTransport } from '../certificates/FinalExamPage';
import type {
  ActiveExamPayload,
  EligibilityCheckResponse,
  ExamResultSummary,
  NameConfirmationResponse,
  StudentCertificateRecord,
} from '../../shared/certificationTypes';
import type { ExamAnswerPatch } from '../../services/certificationApi';
import { DevPdfPreviewModal, type DevPdfPreviewTarget } from './DevPdfPreviewModal';
import { fetchValidatedPdfBytes, triggerPdfBlobDownload } from './devPdfUtils';

async function devJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Dev QA request failed (${res.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export const QA_FINAL_EXAM_TRANSPORT: FinalExamTransport = {
  fetchEligibility: async () =>
    devJson<EligibilityCheckResponse>('/__dev/owner-review/qa/eligibility'),

  confirmCertificateName: async (fullName: string) =>
    devJson<NameConfirmationResponse>('/__dev/owner-review/qa/confirm-name', {
      method: 'POST',
      body: JSON.stringify({ fullName }),
    }),

  resumeFinalExam: async () => {
    const res = await fetch('/__dev/owner-review/qa/resume', {
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return null;
    if (!res.ok) return null;
    return (await res.json()) as { exam: ActiveExamPayload };
  },

  startFinalExam: async (honourPledgeAccepted: boolean, _courseId?: string, confirmedName?: string) =>
    devJson<{ resumed: boolean; exam: ActiveExamPayload }>('/__dev/owner-review/qa/start', {
      method: 'POST',
      body: JSON.stringify({ honourPledgeAccepted, confirmedName }),
    }),

  saveExamAnswersBatch: async (payload: { attemptId: string; updates: ExamAnswerPatch[] }) =>
    devJson('/__dev/owner-review/qa/save-answers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitFinalExam: async (attemptId: string, finalUpdates?: ExamAnswerPatch[]) =>
    devJson<{ alreadySubmitted: boolean; result: ExamResultSummary }>(
      '/__dev/owner-review/qa/submit',
      {
        method: 'POST',
        body: JSON.stringify({ attemptId, finalUpdates }),
      },
    ),
};

export const QA_EXAM_RESULT_TRANSPORT: ExamResultTransport = {
  fetchExamResult: async (attemptId: string) =>
    devJson<{ result: ExamResultSummary }>(
      `/__dev/owner-review/qa/result?attemptId=${encodeURIComponent(attemptId)}`,
    ),

  issueCertificate: async (payload: {
    attemptId: string;
    confirmedName: string;
    showScorePublicly: boolean;
  }) =>
    devJson<{ alreadyIssued: boolean; certificate: StudentCertificateRecord }>(
      '/__dev/owner-review/qa/issue',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  downloadCertificatePdfFile: async (certificateId: string, fallbackFilename: string) => {
    const result = await fetchValidatedPdfBytes(
      `/__dev/owner-review/qa/certificate/${encodeURIComponent(certificateId)}/pdf`,
      fallbackFilename,
    );
    triggerPdfBlobDownload(result.bytes, result.filename);
  },
};

export const QaFinalExamPage: React.FC = () => {
  const [previewTarget, setPreviewTarget] = useState<DevPdfPreviewTarget | null>(null);
  const [keyError, setKeyError] = useState('');

  const handleDownloadAttemptKey = async (attemptId: string) => {
    setKeyError('');
    try {
      const result = await fetchValidatedPdfBytes(
        `/__dev/owner-review/qa/attempt/${encodeURIComponent(attemptId)}/answer-key.pdf`,
        'Learnbit-QA-Exam-Answer-Key.pdf',
      );
      triggerPdfBlobDownload(result.bytes, result.filename);
    } catch (err) {
      setKeyError(
        err instanceof Error ? err.message : 'Unable to download QA Exam Answer Key PDF.',
      );
    }
  };

  return (
    <>
      {keyError && (
        <div className="max-w-[1200px] mx-auto px-4 pt-3">
          <div className="rounded-[12px] border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 flex items-center justify-between gap-2">
            <span>{keyError}</span>
            <button
              type="button"
              onClick={() => setKeyError('')}
              className="font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <FinalExamPage
        transport={QA_FINAL_EXAM_TRANSPORT}
        resultRouteForAttempt={(attemptId) => `/owner-review/qa-results/${attemptId}`}
        backToHubPath="/owner-review"
        auxiliaryActions={[
          {
            id: 'preview-qa-key',
            label: 'Preview QA Key PDF',
            onClick: (attemptId) =>
              setPreviewTarget({
                title: 'QA Examination Answer Key',
                url: `/__dev/owner-review/qa/attempt/${encodeURIComponent(attemptId)}/answer-key.pdf?inline=1`,
                filename: 'Learnbit-QA-Exam-Answer-Key.pdf',
              }),
          },
          {
            id: 'download-qa-key',
            label: 'Download QA Key PDF',
            onClick: (attemptId) => {
              void handleDownloadAttemptKey(attemptId);
            },
          },
        ]}
        qaModeLabel="QA Examination · Isolated Dev Session"
      />

      <DevPdfPreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </>
  );
};

export const QaExamResultPage: React.FC = () => (
  <ExamResultPage
    transport={QA_EXAM_RESULT_TRANSPORT}
    backToHubPath="/owner-review"
    qaModeLabel="Isolated QA Examination Result (Development Only — Student Accounts & DB Untouched)"
  />
);
