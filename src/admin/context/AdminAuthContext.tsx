import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth';
import { auth } from '../../services/firebase';
import {
  AdminApiError,
  fetchAdminSession,
  updateAdminPreferences as apiUpdatePreferences,
} from '../services/adminApi';
import type {
  AdminPreferences,
  AdminRole,
  AdminSessionResponse,
} from '../../server/admin/adminTypes';

export type AdminAuthState =
  | 'loading'
  | 'unauthenticated'
  | 'unauthorized'
  | 'email_unverified'
  | 'config_unavailable'
  | 'session_expired'
  | 'authorized';

export interface AdminUserSession {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: string[];
  isSuperAdmin: boolean;
  assignedAt?: string;
  storagePersistenceMode: string;
}

interface AdminAuthContextValue {
  authState: AdminAuthState;
  adminUser: AdminUserSession | null;
  preferences: AdminPreferences;
  errorMessage: string | null;
  errorCode: string | null;
  inactivityWarning: boolean;
  inactivityLocked: boolean;
  hasPermission: (permission: string) => boolean;
  refreshSession: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  updatePreferences: (
    updates: Partial<
      Pick<AdminPreferences, 'sidebarCollapsed' | 'defaultDateRange' | 'defaultPageSize' | 'compactTables'>
    >,
  ) => Promise<void>;
  acknowledgeInactivity: () => void;
}

const SIGN_OUT_SYNC_KEY = 'learnbit_auth_signout_ts';
const INACTIVITY_WARNING_MS = 25 * 60 * 1000; // 25 minutes
const INACTIVITY_LOCK_MS = 30 * 60 * 1000; // 30 minutes

const DEFAULT_PREFERENCES: AdminPreferences = {
  sidebarCollapsed: false,
  defaultDateRange: '7d',
  defaultPageSize: 25,
  compactTables: false,
  updatedAt: new Date().toISOString(),
};

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [authState, setAuthState] = useState<AdminAuthState>('loading');
  const [adminUser, setAdminUser] = useState<AdminUserSession | null>(null);
  const [preferences, setPreferences] = useState<AdminPreferences>(DEFAULT_PREFERENCES);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [inactivityWarning, setInactivityWarning] = useState(false);
  const [inactivityLocked, setInactivityLocked] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const verifyingRef = useRef(false);

  const clearAdminState = useCallback((nextState: AdminAuthState, message?: string, code?: string) => {
    setAdminUser(null);
    setAuthState(nextState);
    setErrorMessage(message || null);
    setErrorCode(code || null);
    setInactivityWarning(false);
    setInactivityLocked(false);
  }, []);

  const verifyCurrentUser = useCallback(async () => {
    if (!auth?.currentUser) {
      clearAdminState('unauthenticated');
      return;
    }
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setAuthState((prev) => (prev === 'authorized' ? 'authorized' : 'loading'));
    setErrorMessage(null);
    setErrorCode(null);

    try {
      const session: AdminSessionResponse = await fetchAdminSession();
      if (!session.isAdmin || !session.authenticated) {
        clearAdminState(
          'unauthorized',
          'Your account does not have administrator access to the Learnbit Control Panel.',
          'admin_forbidden',
        );
        return;
      }

      setAdminUser({
        uid: session.uid,
        email: session.email,
        displayName: session.displayName || 'Administrator',
        role: session.role,
        permissions: session.permissions || [],
        isSuperAdmin: Boolean(session.isSuperAdmin),
        assignedAt: session.assignedAt,
        storagePersistenceMode: session.storagePersistenceMode,
      });
      if (session.preferences) {
        setPreferences(session.preferences);
      }
      lastActivityRef.current = Date.now();
      setAuthState('authorized');
    } catch (err) {
      if (err instanceof AdminApiError) {
        if (err.status === 401) {
          if (err.code === 'token_expired' || err.code === 'token_revoked') {
            clearAdminState('session_expired', err.message, err.code);
          } else {
            clearAdminState('unauthenticated', err.message, err.code);
          }
          return;
        }
        if (err.status === 403 && err.code === 'email_not_verified') {
          clearAdminState('email_unverified', err.message, err.code);
          return;
        }
        if (err.status === 503 && err.code === 'admin_config_unavailable') {
          clearAdminState('config_unavailable', err.message, err.code);
          return;
        }
        if (err.status === 403) {
          clearAdminState('unauthorized', err.message, err.code);
          return;
        }
        clearAdminState('config_unavailable', err.message, err.code);
      } else {
        clearAdminState(
          'config_unavailable',
          'Unable to verify administrator session. Check network connectivity and try again.',
          'network_error',
        );
      }
    } finally {
      verifyingRef.current = false;
    }
  }, [clearAdminState]);

  // Subscribe to Firebase Auth changes once
  useEffect(() => {
    if (!auth) {
      clearAdminState(
        'config_unavailable',
        'Authentication service is not initialized in this environment.',
        'auth_unconfigured',
      );
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        clearAdminState('unauthenticated');
      } else {
        void verifyCurrentUser();
      }
    });

    return () => unsubscribe();
  }, [clearAdminState, verifyCurrentUser]);

  // Cross-tab sign-out sync matching student AuthContext
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SIGN_OUT_SYNC_KEY && e.newValue) {
        clearAdminState('unauthenticated');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [clearAdminState]);

  // Inactivity warning and session lock when authorized
  useEffect(() => {
    if (authState !== 'authorized') return;

    const recordActivity = () => {
      if (inactivityLocked) return;
      lastActivityRef.current = Date.now();
      if (inactivityWarning) setInactivityWarning(false);
    };

    const events = ['pointerdown', 'keydown', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }

    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= INACTIVITY_LOCK_MS) {
        setInactivityLocked(true);
        setInactivityWarning(false);
      } else if (idleMs >= INACTIVITY_WARNING_MS) {
        setInactivityWarning(true);
      }
    }, 30_000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      window.clearInterval(interval);
    };
  }, [authState, inactivityLocked, inactivityWarning]);

  const acknowledgeInactivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setInactivityWarning(false);
    setInactivityLocked(false);
    void verifyCurrentUser();
  }, [verifyCurrentUser]);

  const signOutAdmin = useCallback(async () => {
    try {
      localStorage.setItem(SIGN_OUT_SYNC_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures
    }
    if (auth) {
      await fbSignOut(auth).catch(() => undefined);
    }
    clearAdminState('unauthenticated');
  }, [clearAdminState]);

  const hasPermission = useCallback(
    (permission: string): boolean => {
      if (!adminUser) return false;
      if (adminUser.isSuperAdmin || adminUser.role === 'SUPER_ADMIN') return true;
      if (permission === '*') return false;
      return adminUser.permissions.includes(permission);
    },
    [adminUser],
  );

  const updatePreferences = useCallback(
    async (
      updates: Partial<
        Pick<AdminPreferences, 'sidebarCollapsed' | 'defaultDateRange' | 'defaultPageSize' | 'compactTables'>
      >,
    ) => {
      const previous = preferences;
      setPreferences((curr) => ({ ...curr, ...updates }));
      try {
        const res = await apiUpdatePreferences(updates);
        if (res.preferences) {
          setPreferences(res.preferences);
        }
      } catch (err) {
        setPreferences(previous);
        throw err;
      }
    },
    [preferences],
  );

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      authState,
      adminUser,
      preferences,
      errorMessage,
      errorCode,
      inactivityWarning,
      inactivityLocked,
      hasPermission,
      refreshSession: verifyCurrentUser,
      signOutAdmin,
      updatePreferences,
      acknowledgeInactivity,
    }),
    [
      authState,
      adminUser,
      preferences,
      errorMessage,
      errorCode,
      inactivityWarning,
      inactivityLocked,
      hasPermission,
      verifyCurrentUser,
      signOutAdmin,
      updatePreferences,
      acknowledgeInactivity,
    ],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
