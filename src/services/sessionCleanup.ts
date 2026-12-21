import {
  ALL_USER_LOCAL_STORAGE_KEYS,
  LEGACY_LOCAL_USER_KEY,
  clearMigrationDismissalsForSession,
} from './anonMarker';

export const AUTH_REVOKED_NOTICE_KEY = 'learnml_auth_revoked_notice_v1';

/**
 * Clears transient auth/session markers on logout without destroying local study
 * records that a learner explicitly chose to keep on device.
 */
export function clearTransientSessionCaches(options?: { preserveRevokedNotice?: boolean }): void {
  try {
    localStorage.removeItem(LEGACY_LOCAL_USER_KEY);
  } catch {
    // Ignore storage errors
  }

  clearMigrationDismissalsForSession();

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (!key) continue;
      if (options?.preserveRevokedNotice && key === AUTH_REVOKED_NOTICE_KEY) continue;
      if (key.startsWith('learnml_') || key.startsWith('lm.')) {
        keysToRemove.push(key);
      }
    }
    for (const k of keysToRemove) {
      sessionStorage.removeItem(k);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

/**
 * Full browser storage purge executed after permanent account deletion.
 */
export function purgeAllLocalAccountData(): void {
  clearTransientSessionCaches();
  try {
    for (const key of ALL_USER_LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
    const extraKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('learnml_') || k.startsWith('lm.'))) {
        extraKeys.push(k);
      }
    }
    for (const k of extraKeys) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}
