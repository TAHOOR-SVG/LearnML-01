import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, type Firestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type AuthPersistenceMode = 'local' | 'session';
const PERSISTENCE_MODE_KEY = 'learnml_auth_persistence_mode_v1';

export function getStoredAuthPersistenceMode(): AuthPersistenceMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(PERSISTENCE_MODE_KEY) === 'session' ? 'session' : 'local';
    }
  } catch {
    // Ignore storage failures
  }
  return 'local';
}

export async function applyAuthPersistenceMode(mode: AuthPersistenceMode): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PERSISTENCE_MODE_KEY, mode);
    }
  } catch {
    // Ignore storage failures
  }
  if (!auth) return;
  try {
    await setPersistence(
      auth,
      mode === 'session' ? browserSessionPersistence : browserLocalPersistence,
    );
  } catch {
    // Non-blocking fallback when persistence API is restricted in private mode
  }
}

const viteEnv: Record<string, string | undefined> =
  typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env
    ? ((import.meta as { env?: Record<string, string | undefined> }).env ?? {})
    : {};

const firebaseConfig = {
  apiKey: viteEnv.VITE_FIREBASE_API_KEY || appletConfig.apiKey || '',
  authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain || '',
  projectId: viteEnv.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId || '',
  storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket || '',
  messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId || '',
  appId: viteEnv.VITE_FIREBASE_APP_ID || appletConfig.appId || '',
  firestoreDatabaseId:
    viteEnv.VITE_FIREBASE_DATABASE_ID ||
    appletConfig.firestoreDatabaseId ||
    '(default)',
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

const hasConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

if (hasConfig && getApps().length === 0) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  } catch (err) {
    console.error('Firebase initialization error:', err);
  }
} else if (hasConfig && getApps().length > 0) {
  app = getApps()[0];
  auth = getAuth(app);
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

// Configure default persistence cleanly in browser environments and expose readiness promise
// so AuthContext never subscribes before persistence restoration settles.
export const authPersistenceReady: Promise<void> =
  auth && typeof window !== 'undefined'
    ? setPersistence(
        auth,
        getStoredAuthPersistenceMode() === 'session'
          ? browserSessionPersistence
          : browserLocalPersistence,
      ).catch(() => undefined)
    : Promise.resolve();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection verification (browser only)
if (db && typeof window !== 'undefined') {
  getDocFromServer(doc(db, 'test', 'connection'))
    .then(() => {})
    .catch((err) => {
      if (err instanceof Error && err.message.includes('the client is offline')) {
        console.warn('Firebase Firestore is operating in offline or local mode.');
      }
    });
}

export { app, auth, db, hasConfig, firebaseConfig };
