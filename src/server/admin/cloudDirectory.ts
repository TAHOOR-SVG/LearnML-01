import crypto from 'node:crypto';
import fs from 'node:fs';
import { getFirebaseProjectId, readFirebaseProjectConfig } from '../firebaseAdmin';
import type { RegisteredUserRecord } from './adminStore';

export type CloudErrorCode =
  | 'not_configured'
  | 'malformed_credentials'
  | 'project_mismatch'
  | 'missing_named_database'
  | 'permission_denied'
  | 'unavailable';

export class CloudDirectoryError extends Error {
  readonly code: CloudErrorCode;
  readonly httpStatus?: number;

  constructor(code: CloudErrorCode, message?: string, httpStatus?: number) {
    super(message || code);
    this.name = 'CloudDirectoryError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export function classifyCloudError(err: unknown): { code: CloudErrorCode; detail: string } {
  if (err instanceof CloudDirectoryError) {
    return { code: err.code, detail: err.message };
  }
  const msg = err instanceof Error ? err.message : String(err || 'unknown');
  if (
    msg === 'not_configured' ||
    msg === 'malformed_credentials' ||
    msg === 'project_mismatch' ||
    msg === 'missing_named_database' ||
    msg === 'permission_denied' ||
    msg === 'unavailable'
  ) {
    return { code: msg, detail: msg };
  }
  if (msg === 'google_http_401' || msg === 'google_http_403') {
    return { code: 'permission_denied', detail: msg };
  }
  if (msg.startsWith('google_http_400')) {
    return { code: 'malformed_credentials', detail: msg };
  }
  if (msg.startsWith('google_http_404')) {
    return { code: 'missing_named_database', detail: msg };
  }
  return { code: 'unavailable', detail: msg };
}

interface ParsedServiceAccount {
  type: 'service_account';
  project_id: string;
  client_email: string;
  private_key: string;
}

interface CachedTokenEntry {
  fingerprint: string;
  accessToken: string;
  expiresAtMs: number;
}

let cachedServiceToken: CachedTokenEntry | null = null;
let lastSignalDiagnostic: {
  status: 'ok' | 'permission_denied' | 'unavailable' | 'not_configured' | 'not_tested';
  at: string | null;
  detail?: string;
} = {
  status: 'not_tested',
  at: null,
};

export function resetCloudDirectoryCacheForTests(): void {
  cachedServiceToken = null;
  lastSignalDiagnostic = { status: 'not_tested', at: null };
}

export function getCloudSignalDiagnostic() {
  return { ...lastSignalDiagnostic };
}

export function cloudEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    !env.NODE_TEST_CONTEXT &&
    Boolean(
      env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
        env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
        env.LEARNBIT_USE_ADC === 'true',
    )
  );
}

function getCredentialFingerprint(env: NodeJS.ProcessEnv = process.env): string {
  const projectId = getFirebaseProjectId();
  const saRaw = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || '';
  const gac = env.GOOGLE_APPLICATION_CREDENTIALS?.trim() || '';
  const adc = env.LEARNBIT_USE_ADC === 'true' ? '1' : '0';
  return crypto.createHash('sha256').update(`${projectId}|${saRaw}|${gac}|${adc}`).digest('hex');
}

function validateServiceAccountObject(parsed: unknown): ParsedServiceAccount {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CloudDirectoryError('malformed_credentials', 'Service account payload is not an object.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.type !== 'service_account') {
    throw new CloudDirectoryError('malformed_credentials', 'Credential type must be service_account.');
  }
  const expectedProject = getFirebaseProjectId();
  const projectId = typeof obj.project_id === 'string' ? obj.project_id.trim() : '';
  if (!projectId) {
    throw new CloudDirectoryError('malformed_credentials', 'Service account project_id is missing.');
  }
  if (expectedProject && projectId !== expectedProject) {
    throw new CloudDirectoryError(
      'project_mismatch',
      `Service account project_id "${projectId}" does not match configured Firebase project "${expectedProject}".`,
    );
  }
  const clientEmail = typeof obj.client_email === 'string' ? obj.client_email.trim() : '';
  const privateKey = typeof obj.private_key === 'string' ? obj.private_key.replace(/\\n/g, '\n') : '';
  if (!clientEmail || !clientEmail.includes('@') || !privateKey.includes('PRIVATE KEY')) {
    throw new CloudDirectoryError(
      'malformed_credentials',
      'Service account client_email or private_key is malformed.',
    );
  }
  return {
    type: 'service_account',
    project_id: projectId,
    client_email: clientEmail,
    private_key: privateKey,
  };
}

function loadServiceAccountFromEnv(env: NodeJS.ProcessEnv = process.env): ParsedServiceAccount | null {
  const inlineRaw = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineRaw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(inlineRaw);
    } catch {
      throw new CloudDirectoryError(
        'malformed_credentials',
        'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.',
      );
    }
    return validateServiceAccountObject(parsed);
  }

  const gacPath = env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (gacPath && fs.existsSync(gacPath)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(gacPath, 'utf8'));
    } catch {
      throw new CloudDirectoryError(
        'malformed_credentials',
        'GOOGLE_APPLICATION_CREDENTIALS file could not be parsed as JSON.',
      );
    }
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed as Record<string, unknown>).type === 'service_account'
    ) {
      return validateServiceAccountObject(parsed);
    }
  }

  return null;
}

async function mintServiceAccountAccessToken(sa: ParsedServiceAccount): Promise<{
  accessToken: string;
  expiresAtMs: number;
}> {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      sub: sa.client_email,
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
      scope: [
        'https://www.googleapis.com/auth/cloud-platform',
        'https://www.googleapis.com/auth/identitytoolkit',
        'https://www.googleapis.com/auth/datastore',
      ].join(' '),
    }),
  ).toString('base64url');
  const signingInput = `${header}.${claim}`;
  let signatureB64: string;
  try {
    signatureB64 = crypto
      .createSign('RSA-SHA256')
      .update(signingInput)
      .sign(sa.private_key, 'base64url');
  } catch {
    throw new CloudDirectoryError(
      'malformed_credentials',
      'Service account private key could not sign RS256 OAuth assertion.',
    );
  }

  const assertion = `${signingInput}.${signatureB64}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    signal: AbortSignal.timeout(4500),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!res.ok) {
    if (res.status === 400 || res.status === 401) {
      throw new CloudDirectoryError(
        'malformed_credentials',
        `OAuth token exchange rejected (${res.status}).`,
        res.status,
      );
    }
    throw new CloudDirectoryError('unavailable', `OAuth token endpoint error (${res.status}).`, res.status);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new CloudDirectoryError('unavailable', 'OAuth token response missing access_token.');
  }
  const expiresInMs = Math.max(60, Number(data.expires_in) || 3500) * 1000;
  return {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + expiresInMs - 60_000,
  };
}

async function resolveAccessToken(env: NodeJS.ProcessEnv = process.env): Promise<string> {
  if (!cloudEnabled(env)) {
    throw new CloudDirectoryError('not_configured', 'Firebase Admin service credentials are not configured.');
  }
  const fingerprint = getCredentialFingerprint(env);
  if (cachedServiceToken && cachedServiceToken.fingerprint === fingerprint && cachedServiceToken.expiresAtMs > Date.now()) {
    return cachedServiceToken.accessToken;
  }

  const sa = loadServiceAccountFromEnv(env);
  if (sa) {
    const minted = await mintServiceAccountAccessToken(sa);
    cachedServiceToken = {
      fingerprint,
      accessToken: minted.accessToken,
      expiresAtMs: minted.expiresAtMs,
    };
    return minted.accessToken;
  }

  // Fallback to Application Default Credentials only when explicit JSON service account isn't present
  try {
    const { applicationDefault } = await import('firebase-admin/app');
    const token = await applicationDefault().getAccessToken();
    if (!token?.access_token) {
      throw new CloudDirectoryError('unavailable', 'ADC returned empty access token.');
    }
    const expiresAtMs = Date.now() + Math.max(60, Number(token.expires_in) || 3000) * 1000 - 60_000;
    cachedServiceToken = { fingerprint, accessToken: token.access_token, expiresAtMs };
    return token.access_token;
  } catch (err) {
    if (err instanceof CloudDirectoryError) throw err;
    throw new CloudDirectoryError(
      'unavailable',
      err instanceof Error ? err.message : 'Unable to resolve Application Default Credentials.',
    );
  }
}

export async function googleRequest(url: URL, init: RequestInit = {}) {
  const accessToken = await resolveAccessToken();
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(4500),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  } catch (err) {
    throw new CloudDirectoryError(
      'unavailable',
      err instanceof Error ? err.message : 'Google API network request failed.',
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new CloudDirectoryError(
        'permission_denied',
        `Google API permission denied (HTTP ${response.status}).`,
        response.status,
      );
    }
    if (response.status === 404) {
      throw new CloudDirectoryError(
        'missing_named_database',
        `Google API resource or named database not found (HTTP 404).`,
        404,
      );
    }
    if (response.status === 400) {
      throw new CloudDirectoryError(
        'malformed_credentials',
        `Google API rejected request parameters (HTTP 400).`,
        400,
      );
    }
    throw new CloudDirectoryError(
      'unavailable',
      `Google API temporary failure (HTTP ${response.status}).`,
      response.status,
    );
  }
  return response.json();
}

export function documentsUrl(docPath: string): URL {
  const database = readFirebaseProjectConfig().firestoreDatabaseId;
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new CloudDirectoryError('not_configured', 'Firebase projectId is missing.');
  }
  if (!database || database === '(default)') {
    throw new CloudDirectoryError(
      'missing_named_database',
      'Named Firestore database ID is required and "(default)" is forbidden.',
    );
  }
  const cleanPath = docPath.replace(/^\/+/, '');
  return new URL(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(database)}/documents/${cleanPath}`,
  );
}

interface Account {
  localId: string;
  email?: string;
  displayName?: string;
  disabled?: boolean;
  emailVerified?: boolean;
  createdAt?: string;
  lastLoginAt?: string;
  providerUserInfo?: Array<{ providerId?: string }>;
}

function timestamp(raw?: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return '';
  const d = new Date(num);
  return Number.isFinite(d.getTime()) ? d.toISOString() : '';
}

export function accountRecord(
  row: Account,
  options?: { includeSensitive?: boolean },
): RegisteredUserRecord {
  const providerIds = options?.includeSensitive
    ? Array.from(
        new Set(
          (row.providerUserInfo || [])
            .map((p) => (typeof p?.providerId === 'string' ? p.providerId.trim() : ''))
            .filter(Boolean),
        ),
      )
    : undefined;

  return {
    uid: row.localId,
    email: row.email || '',
    displayName: row.displayName || '',
    ...(options?.includeSensitive ? { emailVerified: Boolean(row.emailVerified), providerIds } : {}),
    role: 'student',
    status: row.disabled ? 'suspended' : 'active',
    createdAt: timestamp(row.createdAt),
    lastActiveAt: timestamp(row.lastLoginAt),
  };
}

// Restrict the Identity Toolkit projection itself. Never request passwordHash, salt, tokens, or OAuth secrets.
const BASE_AUTH_FIELDS = 'users(localId,email,displayName,disabled,createdAt,lastLoginAt)';
const SENSITIVE_AUTH_FIELDS =
  'users(localId,email,emailVerified,displayName,disabled,createdAt,lastLoginAt,providerUserInfo(providerId))';

function authUrl(operation: string): URL {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new CloudDirectoryError('not_configured', 'Firebase projectId is missing.');
  }
  return new URL(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:${operation}`,
  );
}

export type GoogleRequestFn = (url: URL, init?: RequestInit) => Promise<unknown>;

export async function authPage(
  token = '',
  limit = 1000,
  request: GoogleRequestFn = googleRequest,
  includeSensitive = false,
): Promise<{ users: RegisteredUserRecord[]; next: string }> {
  const url = authUrl('batchGet');
  url.searchParams.set('fields', `nextPageToken,${includeSensitive ? SENSITIVE_AUTH_FIELDS : BASE_AUTH_FIELDS}`);
  url.searchParams.set('maxResults', String(Math.max(1, Math.min(1000, limit))));
  if (token) url.searchParams.set('nextPageToken', token);
  const data = (await request(url)) as { users?: Account[]; nextPageToken?: string };
  return {
    users: (data.users || []).map((row) => accountRecord(row, { includeSensitive })),
    next: String(data.nextPageToken || ''),
  };
}

export async function lookupAccount(
  uid: string,
  options?: { includeSensitive?: boolean; request?: GoogleRequestFn },
): Promise<RegisteredUserRecord | undefined> {
  const reqFn = options?.request || googleRequest;
  if (!options?.request && !cloudEnabled()) return undefined;
  const includeSensitive = options?.includeSensitive ?? true;
  const url = authUrl('lookup');
  url.searchParams.set('fields', includeSensitive ? SENSITIVE_AUTH_FIELDS : BASE_AUTH_FIELDS);
  const data = (await reqFn(url, {
    method: 'POST',
    body: JSON.stringify({ localId: [uid] }),
  })) as { users?: Account[] };
  if (data.users?.[0]?.localId === uid) {
    return accountRecord(data.users[0], { includeSensitive });
  }
  return undefined;
}

export async function readAccounts(
  optionsOrPage?:
    | typeof authPage
    | {
        pageFn?: (
          token: string,
          limit: number,
          includeSensitive: boolean,
        ) => Promise<{ users: RegisteredUserRecord[]; next: string }>;
        startPageToken?: string;
        maxPages?: number;
        pageSize?: number;
        includeSensitive?: boolean;
      },
): Promise<{
  accounts: RegisteredUserRecord[];
  complete: boolean;
  nextPageToken: string | null;
  pagesRead: number;
}> {
  const opts =
    typeof optionsOrPage === 'function'
      ? {
          pageFn: (tok: string, lim: number, inc: boolean) =>
            optionsOrPage(tok, lim, googleRequest, inc),
        }
      : optionsOrPage || {};

  const pageFn =
    opts.pageFn ||
    ((tok: string, lim: number, inc: boolean) => authPage(tok, lim, googleRequest, inc));
  const maxPages = Math.max(1, Math.min(20, opts.maxPages ?? 5));
  const pageSize = Math.max(1, Math.min(1000, opts.pageSize ?? 1000));
  const includeSensitive = Boolean(opts.includeSensitive);

  const accounts: RegisteredUserRecord[] = [];
  let token = (opts.startPageToken || '').trim();
  let pagesRead = 0;

  for (let i = 0; i < maxPages; i += 1) {
    const result = await pageFn(token, pageSize, includeSensitive);
    pagesRead += 1;
    accounts.push(...result.users);
    token = result.next;
    if (!token) break;
  }

  return {
    accounts,
    complete: !token,
    nextPageToken: token || null,
    pagesRead,
  };
}

type FirestoreFieldValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
};

function decodeStringField(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  const val = fields?.[key];
  if (!val) return '';
  if (typeof val.stringValue === 'string') return val.stringValue;
  if (typeof val.timestampValue === 'string') return val.timestampValue;
  return '';
}

function decodeNumberField(fields: Record<string, FirestoreFieldValue> | undefined, key: string): number | undefined {
  const val = fields?.[key];
  if (!val) return undefined;
  if (typeof val.integerValue === 'string') {
    const n = Number.parseInt(val.integerValue, 10);
    return Number.isFinite(n) ? n : undefined;
  }
  if (typeof val.doubleValue === 'number' && Number.isFinite(val.doubleValue)) {
    return val.doubleValue;
  }
  return undefined;
}

export async function readFirestoreUsers(options?: {
  maxPages?: number;
  pageSize?: number;
  request?: GoogleRequestFn;
}): Promise<{
  profiles: RegisteredUserRecord[];
  complete: boolean;
  nextPageToken: string | null;
}> {
  const reqFn = options?.request || googleRequest;
  const maxPages = Math.max(1, Math.min(20, options?.maxPages ?? 5));
  const pageSize = Math.max(1, Math.min(300, options?.pageSize ?? 200));
  const profiles: RegisteredUserRecord[] = [];
  let pageToken = '';

  const maskFields = [
    'uid',
    'email',
    'displayName',
    'photoURL',
    'institution',
    'course',
    'yearOfStudy',
    'learningObjective',
    'experienceLevel',
    'preferredLanguage',
    'dailyLearningGoal',
    'createdAt',
    'updatedAt',
  ];

  for (let i = 0; i < maxPages; i += 1) {
    const url = documentsUrl('users');
    url.searchParams.set('pageSize', String(pageSize));
    for (const f of maskFields) {
      url.searchParams.append('mask.fieldPaths', f);
    }
    if (pageToken) {
      url.searchParams.set('pageToken', pageToken);
    }
    const data = (await reqFn(url)) as {
      documents?: Array<{
        name: string;
        fields?: Record<string, FirestoreFieldValue>;
        createTime?: string;
        updateTime?: string;
      }>;
      nextPageToken?: string;
    };

    for (const doc of data.documents || []) {
      const docId = doc.name?.split('/').pop() || '';
      const fields = doc.fields;
      const uid = decodeStringField(fields, 'uid') || docId;
      if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) continue;

      profiles.push({
        uid,
        email: decodeStringField(fields, 'email'),
        displayName: decodeStringField(fields, 'displayName') || 'Learner',
        photoURL: decodeStringField(fields, 'photoURL') || undefined,
        institution: decodeStringField(fields, 'institution') || undefined,
        course: decodeStringField(fields, 'course') || undefined,
        yearOfStudy: decodeStringField(fields, 'yearOfStudy') || undefined,
        learningObjective: decodeStringField(fields, 'learningObjective') || undefined,
        experienceLevel: decodeStringField(fields, 'experienceLevel') || undefined,
        preferredLanguage: decodeStringField(fields, 'preferredLanguage') || undefined,
        dailyLearningGoal: decodeNumberField(fields, 'dailyLearningGoal'),
        createdAt: decodeStringField(fields, 'createdAt') || doc.createTime || '',
        lastActiveAt: decodeStringField(fields, 'updatedAt') || doc.updateTime || '',
        role: 'student',
        status: 'active',
      });
    }

    pageToken = String(data.nextPageToken || '');
    if (!pageToken) break;
  }

  return {
    profiles,
    complete: !pageToken,
    nextPageToken: pageToken || null,
  };
}

export async function lookupFirestoreUser(
  uid: string,
  request: GoogleRequestFn = googleRequest,
): Promise<RegisteredUserRecord | undefined> {
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return undefined;
  if (!cloudEnabled() && request === googleRequest) return undefined;
  try {
    const url = documentsUrl(`users/${encodeURIComponent(uid)}`);
    const doc = (await request(url)) as {
      name?: string;
      fields?: Record<string, FirestoreFieldValue>;
      createTime?: string;
      updateTime?: string;
    };
    if (!doc?.fields) return undefined;
    const fields = doc.fields;
    return {
      uid: decodeStringField(fields, 'uid') || uid,
      email: decodeStringField(fields, 'email'),
      displayName: decodeStringField(fields, 'displayName') || 'Learner',
      photoURL: decodeStringField(fields, 'photoURL') || undefined,
      institution: decodeStringField(fields, 'institution') || undefined,
      course: decodeStringField(fields, 'course') || undefined,
      yearOfStudy: decodeStringField(fields, 'yearOfStudy') || undefined,
      learningObjective: decodeStringField(fields, 'learningObjective') || undefined,
      experienceLevel: decodeStringField(fields, 'experienceLevel') || undefined,
      preferredLanguage: decodeStringField(fields, 'preferredLanguage') || undefined,
      dailyLearningGoal: decodeNumberField(fields, 'dailyLearningGoal'),
      createdAt: decodeStringField(fields, 'createdAt') || doc.createTime || '',
      lastActiveAt: decodeStringField(fields, 'updatedAt') || doc.updateTime || '',
      role: 'student',
      status: 'active',
    };
  } catch (err) {
    if (
      (err instanceof CloudDirectoryError && err.httpStatus === 404) ||
      (err as { status?: number })?.status === 404
    ) {
      return undefined;
    }
    throw err;
  }
}

export async function readFirestoreUserProgress(
  uid: string,
  request: GoogleRequestFn = googleRequest,
): Promise<{
  completedLessonIds: string[];
  quizAttemptsCount: number;
  status: 'ok' | 'permission_denied' | 'unavailable' | 'not_configured';
}> {
  if (!cloudEnabled() && request === googleRequest) {
    return { completedLessonIds: [], quizAttemptsCount: 0, status: 'not_configured' };
  }
  try {
    const lessonUrl = documentsUrl(`users/${encodeURIComponent(uid)}/lessonProgress`);
    lessonUrl.searchParams.set('pageSize', '300');
    lessonUrl.searchParams.append('mask.fieldPaths', 'lessonId');
    lessonUrl.searchParams.append('mask.fieldPaths', 'completed');

    const quizUrl = documentsUrl(`users/${encodeURIComponent(uid)}/quizAttempts`);
    quizUrl.searchParams.set('pageSize', '100');
    quizUrl.searchParams.append('mask.fieldPaths', 'attemptId');

    const [lessonData, quizData] = await Promise.all([
      request(lessonUrl) as Promise<{ documents?: Array<{ name: string; fields?: Record<string, FirestoreFieldValue> }> }>,
      request(quizUrl) as Promise<{ documents?: Array<{ name: string }> }>,
    ]);

    const completedLessonIds: string[] = [];
    for (const d of lessonData.documents || []) {
      const completed = d.fields?.completed?.booleanValue;
      const lessonId = decodeStringField(d.fields, 'lessonId') || d.name?.split('/').pop() || '';
      if (completed && lessonId) {
        completedLessonIds.push(lessonId);
      }
    }
    return {
      completedLessonIds: Array.from(new Set(completedLessonIds)),
      quizAttemptsCount: (quizData.documents || []).length,
      status: 'ok',
    };
  } catch (err) {
    const classified = classifyCloudError(err);
    return {
      completedLessonIds: [],
      quizAttemptsCount: 0,
      status: classified.code === 'permission_denied' ? 'permission_denied' : 'unavailable',
    };
  }
}

export interface CloudProbeResult {
  configured: boolean;
  auth: boolean;
  authErrorCode?: CloudErrorCode;
  authDetail?: string;
  firestore: boolean;
  firestoreErrorCode?: CloudErrorCode;
  firestoreDetail?: string;
  firestoreWriteStatus: 'ok' | 'permission_denied' | 'unavailable' | 'not_configured' | 'not_tested';
  firestoreWriteAt: string | null;
}

export async function probeCloud(request: GoogleRequestFn = googleRequest): Promise<CloudProbeResult> {
  const signalDiag = getCloudSignalDiagnostic();
  const enabled = cloudEnabled() || request !== googleRequest;
  if (!enabled) {
    return {
      configured: false,
      auth: false,
      authErrorCode: 'not_configured',
      firestore: false,
      firestoreErrorCode: 'not_configured',
      firestoreWriteStatus: 'not_configured',
      firestoreWriteAt: null,
    };
  }

  const [authRes, firestoreRes] = await Promise.allSettled([
    authPage('', 1, request, false),
    (async () => {
      const url = documentsUrl('users');
      url.searchParams.set('pageSize', '1');
      url.searchParams.set('mask.fieldPaths', 'uid');
      await request(url);
    })(),
  ]);

  const authErr = authRes.status === 'rejected' ? classifyCloudError(authRes.reason) : null;
  const fsErr = firestoreRes.status === 'rejected' ? classifyCloudError(firestoreRes.reason) : null;

  return {
    configured: true,
    auth: authRes.status === 'fulfilled',
    authErrorCode: authErr?.code,
    authDetail: authErr?.detail,
    firestore: firestoreRes.status === 'fulfilled',
    firestoreErrorCode: fsErr?.code,
    firestoreDetail: fsErr?.detail,
    firestoreWriteStatus: signalDiag.status,
    firestoreWriteAt: signalDiag.at,
  };
}

// Revisions carry no student details. Clients reload through their normal authorized APIs.
export async function signalChange(
  uids: string[],
  topic: string,
  broadcast = false,
  request: GoogleRequestFn = googleRequest,
) {
  const useCustomRequest = request !== googleRequest;
  if (!useCustomRequest && !cloudEnabled()) {
    lastSignalDiagnostic = { status: 'not_configured', at: new Date().toISOString() };
    return;
  }
  const isProdContext =
    process.env.CONTEXT === 'production' ||
    (process.env.NODE_ENV === 'production' &&
      process.env.CONTEXT !== 'deploy-preview' &&
      process.env.CONTEXT !== 'branch-deploy' &&
      !process.env.NODE_TEST_CONTEXT);

  if (!useCustomRequest && !isProdContext) {
    return;
  }

  const ids = [...new Set(uids)].filter((uid) => /^[a-zA-Z0-9_-]{1,128}$/.test(uid));
  const revision = {
    fields: {
      time: { integerValue: String(Date.now()) },
      topic: { stringValue: topic },
      revision: { stringValue: crypto.randomUUID() },
    },
  };
  const paths = broadcast ? ['learnbitBroadcast/current'] : ids.map((id) => `learnbitLive/${id}`);
  if (paths.length === 0) return;

  const results = await Promise.allSettled(
    paths.map((p) =>
      request(documentsUrl(p), {
        method: 'PATCH',
        body: JSON.stringify(revision),
      }),
    ),
  );

  const anyFulfilled = results.some((r) => r.status === 'fulfilled');
  const firstError = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (anyFulfilled) {
    lastSignalDiagnostic = {
      status: 'ok',
      at: new Date().toISOString(),
    };
  } else if (firstError) {
    const classified = classifyCloudError(firstError.reason);
    lastSignalDiagnostic = {
      status: classified.code === 'permission_denied' ? 'permission_denied' : 'unavailable',
      at: new Date().toISOString(),
      detail: classified.detail,
    };
  }
}

export interface CloudDirectoryAdapter {
  isEnabled: () => boolean;
  readAccounts: (options?: {
    startPageToken?: string;
    maxPages?: number;
    includeSensitive?: boolean;
  }) => Promise<{
    accounts: RegisteredUserRecord[];
    complete: boolean;
    nextPageToken: string | null;
    pagesRead: number;
  }>;
  lookupAccount: (uid: string, includeSensitive?: boolean) => Promise<RegisteredUserRecord | undefined>;
  readFirestoreUsers: (options?: { maxPages?: number }) => Promise<{
    profiles: RegisteredUserRecord[];
    complete: boolean;
    nextPageToken: string | null;
  }>;
  lookupFirestoreUser?: (uid: string) => Promise<RegisteredUserRecord | undefined>;
  readFirestoreUserProgress: (uid: string) => Promise<{
    completedLessonIds: string[];
    quizAttemptsCount: number;
    status: 'ok' | 'permission_denied' | 'unavailable' | 'not_configured';
  }>;
  probeCloud: () => Promise<CloudProbeResult>;
  signalChange: (uids: string[], topic: string, broadcast?: boolean) => Promise<void>;
}

export function createDefaultCloudAdapter(): CloudDirectoryAdapter {
  return {
    isEnabled: () => cloudEnabled(),
    readAccounts: (options) =>
      readAccounts({
        startPageToken: options?.startPageToken,
        maxPages: options?.maxPages ?? 5,
        includeSensitive: Boolean(options?.includeSensitive),
      }),
    lookupAccount: (uid, includeSensitive = true) =>
      lookupAccount(uid, { includeSensitive }),
    readFirestoreUsers: (options) => readFirestoreUsers({ maxPages: options?.maxPages ?? 5 }),
    lookupFirestoreUser: (uid) => lookupFirestoreUser(uid),
    readFirestoreUserProgress: (uid) => readFirestoreUserProgress(uid),
    probeCloud: () => probeCloud(),
    signalChange: (uids, topic, broadcast) => signalChange(uids, topic, broadcast),
  };
}
