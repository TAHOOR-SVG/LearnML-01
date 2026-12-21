import { auth } from './firebase';
import type {
  ActiveExamPayload,
  EligibilityCheckResponse,
  ExamHistoryEntry,
  ExamResultSummary,
  NameConfirmationResponse,
  PublicVerificationResponse,
  StudentCertificateRecord,
} from '../shared/certificationTypes';

export const DEFAULT_COURSE_ID = 'ml-foundations-and-applications';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Please sign in to access certification features.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    if (
      res.status === 401 &&
      data &&
      typeof data === 'object' &&
      ((data as { code?: unknown }).code === 'token_revoked' ||
        (data as { revoked?: unknown }).revoked === true) &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new Event('learnml:token-revoked'));
    }
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status}).`;
    const err = new Error(message) as Error & { status?: number; payload?: unknown };
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export async function fetchEligibility(courseId = DEFAULT_COURSE_ID): Promise<EligibilityCheckResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/exam/eligibility?courseId=${encodeURIComponent(courseId)}`, {
    method: 'GET',
    headers,
  });
  return parseJsonOrThrow<EligibilityCheckResponse>(res);
}

export async function recordCompletionEvents(payload: {
  courseId?: string;
  lessonKeys?: string[];
  activityIds?: string[];
  source?: 'event' | 'legacy_checkpoint';
}): Promise<{ eligibility: EligibilityCheckResponse }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/exam/record-completion', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      courseId: payload.courseId || DEFAULT_COURSE_ID,
      lessonKeys: payload.lessonKeys || [],
      activityIds: payload.activityIds || [],
      source: payload.source || 'event',
    }),
  });
  return parseJsonOrThrow<{ eligibility: EligibilityCheckResponse }>(res);
}

export async function confirmCertificateName(
  fullName: string,
  courseId = DEFAULT_COURSE_ID,
): Promise<NameConfirmationResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/exam/confirm-name', {
    method: 'POST',
    headers,
    body: JSON.stringify({ courseId, fullName }),
  });
  return parseJsonOrThrow<NameConfirmationResponse>(res);
}

export async function startFinalExam(
  honourPledgeAccepted: boolean,
  courseId = DEFAULT_COURSE_ID,
): Promise<{ resumed: boolean; exam: ActiveExamPayload }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/exam/start', {
    method: 'POST',
    headers,
    body: JSON.stringify({ courseId, honourPledgeAccepted }),
  });
  return parseJsonOrThrow<{ resumed: boolean; exam: ActiveExamPayload }>(res);
}

export async function resumeFinalExam(
  courseId = DEFAULT_COURSE_ID,
): Promise<{ exam: ActiveExamPayload } | null> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/exam/resume?courseId=${encodeURIComponent(courseId)}`, {
    method: 'GET',
    headers,
  });
  if (res.status === 404) return null;
  return parseJsonOrThrow<{ exam: ActiveExamPayload }>(res);
}

export async function saveExamAnswer(payload: {
  attemptId: string;
  questionId: string;
  selectedIndex: number | null;
  flagged?: boolean;
}): Promise<{
  saved: boolean;
  expired: boolean;
  answeredCount?: number;
  serverNow?: string;
  expiresAt?: string;
  result?: ExamResultSummary;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/exam/save-answer', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (res.status === 409) {
    const data = await res.json();
    return data;
  }
  return parseJsonOrThrow(res);
}

export async function submitFinalExam(
  attemptId: string,
): Promise<{ alreadySubmitted: boolean; result: ExamResultSummary }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/exam/submit', {
    method: 'POST',
    headers,
    body: JSON.stringify({ attemptId }),
  });
  return parseJsonOrThrow(res);
}

export async function fetchExamResult(attemptId: string): Promise<{ result: ExamResultSummary }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/exam/result?attemptId=${encodeURIComponent(attemptId)}`, {
    method: 'GET',
    headers,
  });
  return parseJsonOrThrow(res);
}

export async function fetchExamHistory(
  courseId = DEFAULT_COURSE_ID,
): Promise<{ history: ExamHistoryEntry[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/exam/history?courseId=${encodeURIComponent(courseId)}`, {
    method: 'GET',
    headers,
  });
  return parseJsonOrThrow(res);
}

export async function fetchMyCertificates(): Promise<{ certificates: StudentCertificateRecord[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/certificates/mine', {
    method: 'GET',
    headers,
  });
  return parseJsonOrThrow(res);
}

export async function issueCertificate(payload: {
  attemptId: string;
  confirmedName: string;
  showScorePublicly: boolean;
}): Promise<{ alreadyIssued: boolean; certificate: StudentCertificateRecord }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/certificates/issue', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function updateCertificateScoreVisibility(
  certificateId: string,
  showScorePublicly: boolean,
): Promise<{ certificate: StudentCertificateRecord }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/certificates/${encodeURIComponent(certificateId)}/visibility`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ showScorePublicly }),
  });
  return parseJsonOrThrow(res);
}

export async function requestCertificateCorrection(
  certificateId: string,
  requestedName: string,
  reason: string,
): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `/api/certificates/${encodeURIComponent(certificateId)}/correction-request`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ requestedName, reason }),
    },
  );
  await parseJsonOrThrow(res);
}

export async function downloadCertificatePdfFile(
  certificateId: string,
  fallbackFilename: string,
): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/certificates/${encodeURIComponent(certificateId)}/pdf`, {
    method: 'GET',
    headers: { Authorization: headers.Authorization },
  });
  if (!res.ok) {
    throw new Error('Could not download certificate PDF.');
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Intentional PUBLIC verification lookup — requires NO Firebase session.
 */
export async function verifyCertificatePublic(
  verificationId: string,
): Promise<PublicVerificationResponse> {
  const cleaned = verificationId.trim();
  if (!cleaned) {
    return {
      state: 'invalid',
      verified: false,
      message: 'Please enter a valid Verification ID.',
    };
  }
  const res = await fetch(`/api/verify/${encodeURIComponent(cleaned)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = (await res.json().catch(() => null)) as PublicVerificationResponse | null;
  if (!data) {
    return {
      state: 'unavailable',
      verified: false,
      message: 'Verification registry is temporarily unavailable.',
    };
  }
  return data;
}
