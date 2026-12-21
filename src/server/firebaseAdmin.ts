import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

let cachedConfig: AppletFirebaseConfig | null | undefined;
let projectAppInitialized = false;
let projectApp: App | null = null;
let cachedAuth: Auth | null = null;

export function readFirebaseProjectConfig(): AppletFirebaseConfig {
  if (cachedConfig !== undefined) return cachedConfig || {};
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as AppletFirebaseConfig;
      cachedConfig = parsed;
      return parsed;
    }
  } catch {
    // Ignore malformed file
  }
  cachedConfig = {};
  return {};
}

/**
 * Initializes Firebase Admin App strictly with `projectId` (zero IAM, zero service-account keys)
 * solely for cryptographic Firebase ID token verification (`verifyIdToken(token)`).
 */
export function ensureProjectFirebaseApp(): App | null {
  if (projectAppInitialized) {
    return projectApp;
  }
  projectAppInitialized = true;

  const cfg = readFirebaseProjectConfig();
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    cfg.projectId ||
    '';

  if (!projectId) {
    projectApp = null;
    return null;
  }

  try {
    projectApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  } catch {
    projectApp = null;
  }

  return projectApp;
}

/**
 * Returns Firebase Auth instance for project-scoped ID token signature verification.
 * Requires no IAM credentials or service account JSON.
 */
export function getProjectAuth(): Auth | null {
  const app = ensureProjectFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}
