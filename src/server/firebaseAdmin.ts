import fs from 'node:fs';
import path from 'node:path';
import type { App } from 'firebase-admin/app';
import type { Auth } from 'firebase-admin/auth';
import bundledAppletConfig from '../../firebase-applet-config.json';

export interface AppletFirebaseConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
  authDomain?: string;
}

let cachedConfig: AppletFirebaseConfig | null | undefined;
let projectAppInitialized = false;
let projectApp: App | null = null;
let cachedAuth: Auth | null = null;
let lastInitErrorCode: string | null = null;

function isUsableValue(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !value.includes('remixed-project-id') &&
    !value.includes('ExampleKey')
  );
}

/**
 * Loads the public Firebase web config reliably in BOTH local Node/Express
 * and bundled Netlify Functions (`esbuild`). Uses static JSON import first so
 * config never depends on `process.cwd()` finding loose files on disk.
 */
export function readFirebaseProjectConfig(): AppletFirebaseConfig {
  if (cachedConfig !== undefined) return cachedConfig || {};

  const merged: AppletFirebaseConfig = {};
  const bundled = bundledAppletConfig as AppletFirebaseConfig | undefined;
  if (bundled && typeof bundled === 'object') {
    if (isUsableValue(bundled.projectId)) merged.projectId = bundled.projectId.trim();
    if (isUsableValue(bundled.apiKey)) merged.apiKey = bundled.apiKey.trim();
    if (isUsableValue(bundled.firestoreDatabaseId)) {
      merged.firestoreDatabaseId = bundled.firestoreDatabaseId.trim();
    }
    if (isUsableValue(bundled.authDomain)) merged.authDomain = bundled.authDomain.trim();
  }

  // Secondary disk fallback strictly in case static bundle was overridden in tests
  if (!merged.projectId || !merged.apiKey) {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as AppletFirebaseConfig;
        if (!merged.projectId && isUsableValue(parsed.projectId)) {
          merged.projectId = parsed.projectId.trim();
        }
        if (!merged.apiKey && isUsableValue(parsed.apiKey)) {
          merged.apiKey = parsed.apiKey.trim();
        }
        if (!merged.firestoreDatabaseId && isUsableValue(parsed.firestoreDatabaseId)) {
          merged.firestoreDatabaseId = parsed.firestoreDatabaseId.trim();
        }
        if (!merged.authDomain && isUsableValue(parsed.authDomain)) {
          merged.authDomain = parsed.authDomain.trim();
        }
      }
    } catch {
      // Ignore malformed loose file when bundled config is already present
    }
  }

  cachedConfig = merged;
  return merged;
}

export function getFirebaseProjectId(): string {
  const fromEnv =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';
  if (isUsableValue(fromEnv)) return fromEnv.trim();
  const cfg = readFirebaseProjectConfig();
  return isUsableValue(cfg.projectId) ? cfg.projectId.trim() : '';
}

export function getFirebaseConfigApiKey(): string | null {
  const fromEnv =
    process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || '';
  if (isUsableValue(fromEnv) && fromEnv.trim().length > 10) return fromEnv.trim();
  const cfg = readFirebaseProjectConfig();
  if (isUsableValue(cfg.apiKey) && cfg.apiKey.trim().length > 10) {
    return cfg.apiKey.trim();
  }
  return null;
}

/**
 * Initializes Firebase Admin App strictly with `projectId` (zero IAM, zero service-account keys)
 * solely for cryptographic Firebase ID token verification (`verifyIdToken(token)`).
 */
export async function ensureProjectFirebaseApp(): Promise<App | null> {
  if (projectAppInitialized && projectApp) {
    return projectApp;
  }
  projectAppInitialized = true;

  const projectId = getFirebaseProjectId();
  if (!projectId) {
    lastInitErrorCode = 'missing_project_id';
    projectApp = null;
    return null;
  }

  try {
    const { getApps, getApp, initializeApp } = await import('firebase-admin/app');
    projectApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
    lastInitErrorCode = null;
  } catch (err) {
    const code = (err as { code?: string })?.code || 'init_failed';
    lastInitErrorCode = code;
    console.error('[firebaseAdmin] Failed to initialize project app:', code);
    projectApp = null;
  }

  return projectApp;
}

/**
 * Returns Firebase Auth instance for project-scoped ID token signature verification.
 * Requires no IAM credentials or service account JSON.
 */
export async function getProjectAuth(): Promise<Auth | null> {
  // Lambda can disable require(ESM) even on Node 24. The pinned Admin SDK
  // loads jwks-rsa (CJS), which requires jose (ESM). Avoid importing that
  // chain on incompatible runtimes. authVerify still requires successful
  // server-side Firebase accounts:lookup when the SDK is unavailable.
  if (process.features.require_module === false) {
    lastInitErrorCode = 'require_esm_disabled';
    return null;
  }
  const app = await ensureProjectFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    try {
      const { getAuth } = await import('firebase-admin/auth');
      cachedAuth = getAuth(app);
      lastInitErrorCode = null;
    } catch (err) {
      const code = (err as { code?: string })?.code || 'get_auth_failed';
      lastInitErrorCode = code;
      console.error('[firebaseAdmin] Failed to obtain Auth instance:', code);
      return null;
    }
  }
  return cachedAuth;
}

/**
 * Safe non-secret diagnostic summary for server health/logging.
 * Never returns API keys, tokens, or credentials.
 */
export function getFirebaseAdminDiagnostic() {
  const projectId = getFirebaseProjectId();
  const hasApiKey = Boolean(getFirebaseConfigApiKey());
  return {
    hasProjectId: Boolean(projectId),
    projectId: projectId || null,
    hasApiKey,
    appInitialized: Boolean(projectApp),
    initErrorCode: lastInitErrorCode,
  };
}
