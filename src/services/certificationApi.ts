import { auth } from './firebase';
import { fetchWithAuthRetry, waitForAuthUser } from './authFetch';
import type {
  ActiveExamPayload,
  EligibilityCheckResponse,
  ExamHistoryEntry,
  ExamResultSummary,
  NameConfirmationResponse,
  PublicVerificationResponse,
  StudentCertificateRecord,
  StudentCorrectionRequestRecord,
} from '../shared/certificationTypes';

export type CertificationApiErrorKind =
  | 'unauthorized'
  | 'offline'
  | 'html_response'
  | 'malformed_json'
  | 'invalid_shape'
  | 'service_unavailable'
  | 'http_error';

export class CertificationApiError extends Error {
  readonly kind: CertificationApiErrorKind;
  readonly status?: number;
  readonly payload?: unknown;

  constructor(
    message: string,
    kind: CertificationApiErrorKind,
    options?: { status?: number; payload?: unknown },
  ) {
    super(message);
    this.name = 'CertificationApiError';
    this.kind = kind;
    this.status = options?.status;
    this.payload = options?.payload;
  }
}

export const DEFAULT_COURSE_ID = 'ml-foundations-and-applications';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function looksLikeHtml(text: string): boolean {
  const trimmed = text.trimStart().slice(0, 128).toLowerCase();
  return (
    trimmed.startsWith('<!doctype html') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<body')
  );
}

async function safeAuthFetch(
  input: string,
  init: RequestInit,
  options?: { includeJsonContentType?: boolean; accept?: string },
): Promise<Response> {
  const user = await waitForAuthUser(auth);
  if (!user) {
    throw new CertificationApiError(
      'Please sign in to access certification features.',
      'unauthorized',
      { status: 401 },
    );
  }
  try {
    const { response } = await fetchWithAuthRetry(input, init, {
      user,
      includeJsonContentType: options?.includeJsonContentType ?? true,
      accept: options?.accept ?? 'application/json',
    });
    return response;
  } catch {
    throw new CertificationApiError(
      'Unable to reach the certification service. Check your connection and try again.',
      'offline',
    );
  }
}

export async function parseJsonOrThrow<T>(
  res: Response,
  validator?: (value: unknown) => value is T,
): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text();
  let data: unknown = null;
  let parsedOk = false;

  if (text.trim().length > 0) {
    try {
      data = JSON.parse(text);
      parsedOk = true;
    } catch {
      data = null;
      parsedOk = false;
    }
  }

  if (!res.ok) {
    if (
      res.status === 401 &&
      isRecord(data) &&
      (data.code === 'token_revoked' || data.revoked === true) &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new Event('learnml:token-revoked'));
    }
    const serverMessage =
      isRecord(data) && typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : null;
    if (res.status === 401 || res.status === 403) {
      throw new CertificationApiError(
        serverMessage || 'Your session expired. Please sign in again.',
        'unauthorized',
        { status: res.status, payload: data },
      );
    }
    if (res.status >= 500) {
      throw new CertificationApiError(
        serverMessage || 'The certification service is temporarily unavailable. Please try again shortly.',
        'service_unavailable',
        { status: res.status, payload: data },
      );
    }
    throw new CertificationApiError(
      serverMessage || `Request failed (${res.status}).`,
      'http_error',
      { status: res.status, payload: data },
    );
  }

  if (contentType.includes('text/html') || looksLikeHtml(text)) {
    throw new CertificationApiError(
      'Certification service returned an unexpected web page instead of data. Please retry in a moment.',
      'html_response',
      { status: res.status },
    );
  }

  if (!parsedOk || data === null) {
    throw new CertificationApiError(
      'Certification service returned an unreadable response. Please retry.',
      'malformed_json',
      { status: res.status },
    );
  }

  if (validator && !validator(data)) {
    throw new CertificationApiError(
      'Certification service returned incomplete data. Please retry.',
      'invalid_shape',
      { status: res.status, payload: data },
    );
  }

  return data as T;
}

function isHistoryResponse(value: unknown): value is { history: ExamHistoryEntry[] } {
  return isRecord(value) && Array.isArray(value.history);
}

function isCertificatesResponse(
  value: unknown,
): value is { certificates: StudentCertificateRecord[] } {
  return isRecord(value) && Array.isArray(value.certificates);
}

function isEligibilityResponse(value: unknown): value is EligibilityCheckResponse {
  return isRecord(value) && isRecord(value.program) && typeof value.eligible === 'boolean';
}

export async function fetchEligibility(courseId = DEFAULT_COURSE_ID): Promise<EligibilityCheckResponse> {
  const res = await safeAuthFetch(`/api/exam/eligibility?courseId=${encodeURIComponent(courseId)}`, {
    method: 'GET',
  });
  return parseJsonOrThrow<EligibilityCheckResponse>(res, isEligibilityResponse);
}

export async function recordCompletionEvents(payload: {
  courseId?: string;
  lessonKeys?: string[];
  activityIds?: string[];
  source?: 'event' | 'legacy_checkpoint';
}): Promise<{ eligibility: EligibilityCheckResponse }> {
  const res = await safeAuthFetch('/api/exam/record-completion', {
    method: 'POST',
    body: JSON.stringify({
      courseId: payload.courseId || DEFAULT_COURSE_ID,
      lessonKeys: payload.lessonKeys || [],
      activityIds: payload.activityIds || [],
      source: payload.source || 'event',
    }),
  });
  return parseJsonOrThrow<{ eligibility: EligibilityCheckResponse }>(
    res,
    (v): v is { eligibility: EligibilityCheckResponse } =>
      isRecord(v) && isEligibilityResponse(v.eligibility),
  );
}

export async function confirmCertificateName(
  fullName: string,
  courseId = DEFAULT_COURSE_ID,
): Promise<NameConfirmationResponse> {
  const res = await safeAuthFetch('/api/exam/confirm-name', {
    method: 'POST',
    body: JSON.stringify({ courseId, fullName }),
  });
  return parseJsonOrThrow<NameConfirmationResponse>(res);
}

export async function startFinalExam(
  honourPledgeAccepted: boolean,
  courseId = DEFAULT_COURSE_ID,
  confirmedName?: string,
): Promise<{ resumed: boolean; exam: ActiveExamPayload }> {
  const res = await safeAuthFetch('/api/exam/start', {
    method: 'POST',
    body: JSON.stringify({
      courseId,
      honourPledgeAccepted,
      ...(confirmedName ? { confirmedName } : {}),
    }),
  });
  return parseJsonOrThrow<{ resumed: boolean; exam: ActiveExamPayload }>(
    res,
    (v): v is { resumed: boolean; exam: ActiveExamPayload } =>
      isRecord(v) && isRecord(v.exam) && typeof v.exam.attemptId === 'string',
  );
}

export async function resumeFinalExam(
  courseId = DEFAULT_COURSE_ID,
): Promise<{ exam: ActiveExamPayload } | null> {
  const res = await safeAuthFetch(`/api/exam/resume?courseId=${encodeURIComponent(courseId)}`, {
    method: 'GET',
  });
  if (res.status === 404) return null;
  return parseJsonOrThrow<{ exam: ActiveExamPayload }>(
    res,
    (v): v is { exam: ActiveExamPayload } =>
      isRecord(v) && isRecord(v.exam) && typeof v.exam.attemptId === 'string',
  );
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
  const res = await safeAuthFetch('/api/exam/save-answer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.status === 409) {
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      if (isRecord(data)) return data as {
        saved: boolean;
        expired: boolean;
        answeredCount?: number;
        serverNow?: string;
        expiresAt?: string;
        result?: ExamResultSummary;
      };
    } catch {
      // Fall through to error handling below
    }
    throw new CertificationApiError(
      'Unable to confirm exam save response. Please check your connection.',
      'malformed_json',
      { status: 409 },
    );
  }
  return parseJsonOrThrow(res);
}

export interface ExamAnswerPatch {
  questionId: string;
  selectedIndex: number | null;
  flagged?: boolean;
}

export async function saveExamAnswersBatch(payload: {
  attemptId: string;
  updates: ExamAnswerPatch[];
}): Promise<{
  saved: boolean;
  expired: boolean;
  answeredCount?: number;
  serverNow?: string;
  expiresAt?: string;
  result?: ExamResultSummary;
}> {
  const res = await safeAuthFetch('/api/exam/save-answers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.status === 409) {
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      if (isRecord(data)) return data as {
        saved: boolean;
        expired: boolean;
        answeredCount?: number;
        serverNow?: string;
        expiresAt?: string;
        result?: ExamResultSummary;
      };
    } catch {
      // Fall through to error handling below
    }
    throw new CertificationApiError(
      'Unable to confirm exam save response. Please check your connection.',
      'malformed_json',
      { status: 409 },
    );
  }
  return parseJsonOrThrow(res);
}

export async function submitFinalExam(
  attemptId: string,
  finalUpdates?: ExamAnswerPatch[],
): Promise<{ alreadySubmitted: boolean; result: ExamResultSummary }> {
  const res = await safeAuthFetch('/api/exam/submit', {
    method: 'POST',
    body: JSON.stringify({
      attemptId,
      ...(Array.isArray(finalUpdates) && finalUpdates.length > 0 ? { finalUpdates } : {}),
    }),
  });
  return parseJsonOrThrow(
    res,
    (v): v is { alreadySubmitted: boolean; result: ExamResultSummary } =>
      isRecord(v) && isRecord(v.result) && typeof v.result.attemptId === 'string',
  );
}

export async function fetchExamResult(attemptId: string): Promise<{ result: ExamResultSummary }> {
  const res = await safeAuthFetch(`/api/exam/result?attemptId=${encodeURIComponent(attemptId)}`, {
    method: 'GET',
  });
  return parseJsonOrThrow(
    res,
    (v): v is { result: ExamResultSummary } =>
      isRecord(v) && isRecord(v.result) && typeof v.result.attemptId === 'string',
  );
}

export async function fetchExamHistory(
  courseId = DEFAULT_COURSE_ID,
): Promise<{ history: ExamHistoryEntry[] }> {
  const res = await safeAuthFetch(`/api/exam/history?courseId=${encodeURIComponent(courseId)}`, {
    method: 'GET',
  });
  return parseJsonOrThrow(res, isHistoryResponse);
}

export async function fetchMyCertificates(): Promise<{ certificates: StudentCertificateRecord[] }> {
  const res = await safeAuthFetch('/api/certificates/mine', {
    method: 'GET',
  });
  return parseJsonOrThrow(res, isCertificatesResponse);
}

export async function issueCertificate(payload: {
  attemptId: string;
  confirmedName: string;
  showScorePublicly: boolean;
}): Promise<{ alreadyIssued: boolean; certificate: StudentCertificateRecord }> {
  const res = await safeAuthFetch('/api/certificates/issue', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(
    res,
    (v): v is { alreadyIssued: boolean; certificate: StudentCertificateRecord } =>
      isRecord(v) && isRecord(v.certificate) && typeof v.certificate.certificateId === 'string',
  );
}

export async function updateCertificateScoreVisibility(
  certificateId: string,
  showScorePublicly: boolean,
): Promise<{ certificate: StudentCertificateRecord }> {
  const res = await safeAuthFetch(`/api/certificates/${encodeURIComponent(certificateId)}/visibility`, {
    method: 'POST',
    body: JSON.stringify({ showScorePublicly }),
  });
  return parseJsonOrThrow(
    res,
    (v): v is { certificate: StudentCertificateRecord } =>
      isRecord(v) && isRecord(v.certificate) && typeof v.certificate.certificateId === 'string',
  );
}

export async function requestCertificateCorrection(
  certificateId: string,
  requestedName: string,
  reason: string,
): Promise<void> {
  const res = await safeAuthFetch(
    `/api/certificates/${encodeURIComponent(certificateId)}/correction-request`,
    {
      method: 'POST',
      body: JSON.stringify({ requestedName, reason }),
    },
  );
  await parseJsonOrThrow(res);
}

export async function fetchMyCorrectionRequests(): Promise<{ requests: StudentCorrectionRequestRecord[] }> {
  const res = await safeAuthFetch('/api/certificates/corrections', { method: 'GET' });
  return parseJsonOrThrow<{ requests: StudentCorrectionRequestRecord[] }>(
    res,
    (v): v is { requests: StudentCorrectionRequestRecord[] } =>
      isRecord(v) && Array.isArray(v.requests),
  );
}

export async function replyToMyCorrectionRequest(requestId: string, message: string): Promise<void> {
  const res = await safeAuthFetch(
    `/api/certificates/corrections/${encodeURIComponent(requestId)}/reply`,
    { method: 'POST', body: JSON.stringify({ message }) },
  );
  await parseJsonOrThrow(res);
}

export async function withdrawMyCorrectionRequest(requestId: string): Promise<void> {
  const res = await safeAuthFetch(
    `/api/certificates/corrections/${encodeURIComponent(requestId)}/withdraw`,
    { method: 'POST' },
  );
  await parseJsonOrThrow(res);
}

export async function downloadCertificatePdfFile(
  certificateId: string,
  fallbackFilename: string,
): Promise<void> {
  const {blob, filename} = await fetchCertificatePdf(certificateId, fallbackFilename);
  saveCertificate(blob, filename);
}

export async function fetchCertificatePdf(
  certificateId: string,
  fallbackFilename: string,
) {
  const res = await safeAuthFetch(
    `/api/certificates/${encodeURIComponent(certificateId)}/pdf`,
    { method: 'GET' },
    { includeJsonContentType: false, accept: 'application/pdf' },
  );
  if (!res.ok) {
    throw new CertificationApiError('Could not download certificate PDF.', 'http_error', {
      status: res.status,
    });
  }
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/pdf')) {
    throw new CertificationApiError(
      'Certificate PDF service returned an unexpected response. Please try again.',
      'invalid_shape',
      { status: res.status },
    );
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : fallbackFilename;

  return {blob, filename};
}

export function saveCertificate(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const VALID_VERIFICATION_STATES = new Set(['valid', 'revoked', 'superseded', 'invalid', 'unavailable', 'sample']);

/**
 * Pure parser for public verification responses so tests can verify HTML/null/404/503 handling.
 */
export async function parsePublicVerificationResponse(res: Response): Promise<PublicVerificationResponse> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text();
  if (contentType.includes('text/html') || looksLikeHtml(text)) {
    return {
      state: 'unavailable',
      verified: false,
      message: 'Verification registry is temporarily unavailable. Please try again shortly.',
    };
  }
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (
    !isRecord(data) ||
    typeof data.state !== 'string' ||
    !VALID_VERIFICATION_STATES.has(data.state) ||
    typeof data.verified !== 'boolean' ||
    typeof data.message !== 'string'
  ) {
    return {
      state: 'unavailable',
      verified: false,
      message: 'Verification registry returned an unexpected response. Please try again shortly.',
    };
  }
  const parsed = data as unknown as PublicVerificationResponse;
  if (parsed.state === 'sample') {
    return { ...parsed, verified: false };
  }
  return parsed;
}

/**
 * Intentional PUBLIC verification lookup — requires NO Firebase session.
 */
export async function verifyCertificatePublic(
  verificationId: string,
  sigToken?: string | null,
): Promise<PublicVerificationResponse> {
  const cleaned = verificationId.trim();
  if (!cleaned) {
    return {
      state: 'invalid',
      verified: false,
      message: 'Please enter a valid Verification ID.',
    };
  }
  const qs = sigToken && sigToken.trim() ? `?sig=${encodeURIComponent(sigToken.trim())}` : '';
  let res: Response;
  try {
    res = await fetch(`/api/verify/${encodeURIComponent(cleaned)}${qs}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    return {
      state: 'unavailable',
      verified: false,
      message: 'Unable to reach the verification registry. Check your internet connection and try again.',
    };
  }
  return parsePublicVerificationResponse(res);
}
