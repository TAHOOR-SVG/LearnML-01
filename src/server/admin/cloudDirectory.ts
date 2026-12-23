import { getFirebaseProjectId, readFirebaseProjectConfig } from '../firebaseAdmin';
import type { RegisteredUserRecord } from './adminStore';
import type { Credential } from 'firebase-admin/app';

let credential: Credential | undefined;
export function cloudEnabled() {
  return !process.env.NODE_TEST_CONTEXT && Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.LEARNBIT_USE_ADC === 'true');
}

export async function googleRequest(url: URL, init: RequestInit = {}) {
  if (!cloudEnabled()) throw new Error('not_configured');
  if (!credential) {
    const { cert, applicationDefault } = await import('firebase-admin/app');
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (raw) {
      const key = JSON.parse(raw);
      if (key.project_id !== getFirebaseProjectId() || key.type !== 'service_account') throw new Error('project_mismatch');
      credential = cert({ projectId: key.project_id, clientEmail: key.client_email, privateKey: key.private_key });
    } else credential = applicationDefault();
  }
  const token = await credential.getAccessToken();
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(4500),
    headers: { Authorization: 'Bearer ' + token.access_token, 'Content-Type': 'application/json' } });
  if (!response.ok) throw new Error('google_http_' + response.status);
  return response.json();
}

export function documentsUrl(path: string) {
  const database = readFirebaseProjectConfig().firestoreDatabaseId;
  if (!database || database === '(default)') throw new Error('missing_named_database');
  return new URL('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(getFirebaseProjectId()) +
    '/databases/' + encodeURIComponent(database) + '/documents/' + path);
}

interface Account {
  localId: string; email?: string; displayName?: string; disabled?: boolean;
  emailVerified?: boolean; createdAt?: string; lastLoginAt?: string;
}
function timestamp(raw?: string) {
  const d = new Date(Number(raw));
  return Number.isFinite(d.getTime()) ? d.toISOString() : '';
}
export function accountRecord(row: Account): RegisteredUserRecord {
  return { uid: row.localId, email: row.email || '', displayName: row.displayName || '',
    emailVerified: !!row.emailVerified, role: 'student', status: row.disabled ? 'suspended' : 'active',
    createdAt: timestamp(row.createdAt), lastActiveAt: timestamp(row.lastLoginAt) };
}

// Restrict the provider response itself. Never request passwords, hashes or provider tokens.
const fields = 'users(localId,email,emailVerified,displayName,disabled,createdAt,lastLoginAt)';
function authUrl(operation: string) {
  return new URL('https://identitytoolkit.googleapis.com/v1/projects/' + encodeURIComponent(getFirebaseProjectId()) + '/accounts:' + operation);
}
export async function authPage(token = '', limit = 1000, request = googleRequest) {
  const url = authUrl('batchGet');
  url.searchParams.set('fields', 'nextPageToken,' + fields);
  url.searchParams.set('maxResults', String(limit));
  if (token) url.searchParams.set('nextPageToken', token);
  const data = await request(url);
  return { users: ((data.users || []) as Account[]).map(accountRecord), next: String(data.nextPageToken || '') };
}
export async function lookupAccount(uid: string) {
  if (!cloudEnabled()) return;
  const url = authUrl('lookup');
  url.searchParams.set('fields',fields);
  const { users } = await googleRequest(url, {method:'POST', body:JSON.stringify({localId:[uid]})});
  if (users?.[0]?.localId === uid) return accountRecord(users[0]);
}

export async function readAccounts(page = authPage) {
  const accounts: RegisteredUserRecord[] = [];
  let token = '';
  // Bound the merged search snapshot per request. Explicitly label incomplete coverage.
  for (let i=0; i<5; i++) {
    const result = await page(token);
    accounts.push(...result.users);
    token = result.next;
    if (!token) break;
  }
  return { accounts, complete: !token };
}

export async function probeCloud() {
  if (!cloudEnabled()) return { auth: false, firestore: false };
  const [auth, firestore] = await Promise.allSettled([
    authPage('',1),
    (async () => {
      const url = documentsUrl('users');
      url.searchParams.set('pageSize','1');
      url.searchParams.set('mask.fieldPaths','uid');
      await googleRequest(url);
    })(),
  ]);
  return {auth: auth.status === 'fulfilled', firestore: firestore.status === 'fulfilled'};
}

// Revisions carry no student details. Clients reload through their normal authorized APIs.
export async function signalChange(uids: string[], topic: string, broadcast=false) {
  if (!cloudEnabled()) return;
  if (process.env.CONTEXT !== "production") return;
  const ids = [...new Set(uids)].filter(uid=>/^[a-zA-Z0-9_-]{1,128}$/.test(uid));
  const revision = { fields: { time: { integerValue: String(Date.now()) }, topic: { stringValue: topic }, revision: { stringValue: crypto.randomUUID() } } };
  const paths = broadcast ? ['learnbitBroadcast/current'] : ids.map(id=>'learnbitLive/'+id);
  await Promise.allSettled(paths.map(path=>googleRequest(documentsUrl(path),{
    method:'PATCH', body:JSON.stringify(revision)
  })));
}
