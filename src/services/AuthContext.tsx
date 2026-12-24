import { watchRevisions } from './liveRefresh';
import { fetchWithAuthRetry } from './authFetch';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser as fbDeleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import {
  applyAuthPersistenceMode,
  auth,
  authPersistenceReady,
  db,
  getStoredAuthPersistenceMode,
  hasConfig,
  type AuthPersistenceMode,
} from './firebase';
import { purgeOwnerFirestoreRecords } from './cloudProgressSync';
import {
  commitCloudMerge,
  commitDecideLater,
  commitKeepLocal,
  evaluateMigrationPrompt,
  type LocalProgressSnapshot,
} from './migrationManager';
import { inspectLocalProgress } from './anonMarker';
import {
  AUTH_REVOKED_NOTICE_KEY,
  clearTransientSessionCaches,
  purgeAllLocalAccountData,
} from './sessionCleanup';

export interface LearnMLUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  createdAt: string;
  providerIds: string[];
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'local';

interface AuthContextType {
  user: LearnMLUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  emailVerified: boolean;
  syncStatus: SyncStatus;
  persistenceMode: AuthPersistenceMode;
  setPersistenceMode: (mode: AuthPersistenceMode) => Promise<void>;
  login: (email: string, pass: string) => Promise<void>;
  signup: (email: string, pass: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  revokeAllSessions: () => Promise<{ mode: 'local_and_process' | 'client_only' }>;
  sendPasswordReset: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  deleteAccount: (options?: { currentPassword?: string; useGoogleReauth?: boolean }) => Promise<void>;
  migrationModalOpen: boolean;
  migrationBusy: boolean;
  migrationError: string;
  migrationSnapshot: LocalProgressSnapshot;
  setMigrationModalOpen: (open: boolean) => void;
  confirmMigration: () => Promise<void>;
  dismissMigration: () => void;
  deferMigration: () => void;
  hasLocalProgressToMigrate: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function getFriendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google verification was cancelled. You can try again anytime.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and retry.';
    case 'auth/requires-recent-login':
      return 'For your security, please verify your password or sign in again before completing this action.';
    case 'auth/expired-action-code':
      return 'This password reset link has expired. Please request a new one.';
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used. Please request a new link.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'Unable to complete authentication right now. Please try again.';
  }
}

// Share one in-flight request between Settings and Forgot Password.
let recentReset: { email: string; until: number; promise: Promise<void> } | undefined;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  useEffect(() => firebaseUser?.uid ? watchRevisions(firebaseUser.uid) : undefined, [firebaseUser?.uid]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(hasConfig ? 'offline' : 'local');
  const [persistenceMode, setPersistenceModeState] = useState<AuthPersistenceMode>(() =>
    getStoredAuthPersistenceMode(),
  );
  const [migrationModalOpen, setMigrationModalOpen] = useState<boolean>(false);
  const [migrationBusy, setMigrationBusy] = useState<boolean>(false);
  const [migrationError, setMigrationError] = useState<string>('');
  const [migrationSnapshot, setMigrationSnapshot] = useState<LocalProgressSnapshot>(() =>
    inspectLocalProgress(),
  );

  const hasLocalProgressToMigrate = migrationSnapshot.totalItems > 0;

  const lastSyncedSessionKeyRef = useRef<string | null>(null);
  const signupInFlightRef = useRef<boolean>(false);

  const syncAccountSession = useCallback(
    async (fbUser: FirebaseUser, options?: { force?: boolean; refreshToken?: boolean }) => {
      const signature = [
        fbUser.uid,
        fbUser.email || '',
        fbUser.emailVerified ? '1' : '0',
        fbUser.displayName || '',
        fbUser.photoURL || '',
      ].join('|');
      if (!options?.force && lastSyncedSessionKeyRef.current === signature) {
        return;
      }
      lastSyncedSessionKeyRef.current = signature;
      try {
        if (options?.refreshToken) {
          await fbUser.getIdToken(true).catch(() => undefined);
        }
        await fetchWithAuthRetry('/api/account/session', { method: 'POST' }, { user: fbUser });
      } catch {
        // Allow retry on next auth/profile transition if session tracking temporarily fails
        if (lastSyncedSessionKeyRef.current === signature) {
          lastSyncedSessionKeyRef.current = null;
        }
      }
    },
    [],
  );

  useEffect(() => {
    setMigrationSnapshot(inspectLocalProgress());

    if (!auth || !hasConfig) {
      setFirebaseUser(null);
      setLoading(false);
      setSyncStatus('local');
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void authPersistenceReady.then(() => {
      if (cancelled || !auth) return;
      unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
        if (cancelled) return;
        setFirebaseUser(fbUser);
        if (fbUser) {
          setSyncStatus('synced');
          // Wait for signup() to finish updateProfile before posting initial session snapshot
          if (!signupInFlightRef.current) {
            // No user fields in the request body. The server resolves the verified identity.
            void syncAccountSession(fbUser);
          }
          if (db) {
            try {
              const userDocRef = doc(db, 'users', fbUser.uid);
              const userSnap = await getDoc(userDocRef);
              if (!userSnap.exists()) {
                await setDoc(userDocRef, {
                  uid: fbUser.uid,
                  email: fbUser.email || '',
                  displayName: fbUser.displayName || 'Learnbit Student',
                  photoURL: fbUser.photoURL || '',
                  createdAt: new Date().toISOString(),
                });
              }
            } catch {
              // Non-blocking profile initialization
            }
          }

          const evaluation = evaluateMigrationPrompt({ uid: fbUser.uid });
          setMigrationSnapshot(evaluation.snapshot);
          setMigrationModalOpen(evaluation.shouldPrompt);
        } else {
          lastSyncedSessionKeyRef.current = null;
          setMigrationModalOpen(false);
          setSyncStatus(hasConfig ? 'offline' : 'local');
        }
        setLoading(false);
      });
    });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [syncAccountSession]);

  const logout = useCallback(async () => {
    if (auth && hasConfig) {
      await fbSignOut(auth);
    }
    setFirebaseUser(null);
    setMigrationModalOpen(false);
    clearTransientSessionCaches();
    setSyncStatus(hasConfig ? 'offline' : 'local');
    try {
      window.localStorage.setItem('learnbit_auth_signout_ts', String(Date.now()));
    } catch {
      // Non-blocking cross-tab signal
    }
  }, []);

  // Synchronize sign-out across parallel tabs on the same browser
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'learnbit_auth_signout_ts' && event.newValue) {
        if (auth && hasConfig && auth.currentUser) {
          void fbSignOut(auth).catch(() => undefined);
        }
        setFirebaseUser(null);
        setMigrationModalOpen(false);
        clearTransientSessionCaches();
        setSyncStatus(hasConfig ? 'offline' : 'local');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Automatically log out and surface notice if backend flags token revocation
  useEffect(() => {
    const onTokenRevoked = () => {
      try {
        sessionStorage.setItem(
          AUTH_REVOKED_NOTICE_KEY,
          'Your session was signed out from all devices. Please sign in again.',
        );
      } catch {
        // Ignore storage failures
      }
      if (auth && hasConfig) {
        void fbSignOut(auth).finally(() => {
          setFirebaseUser(null);
          setMigrationModalOpen(false);
          clearTransientSessionCaches({ preserveRevokedNotice: true });
          setSyncStatus(hasConfig ? 'offline' : 'local');
        });
      }
    };
    window.addEventListener('learnml:token-revoked', onTokenRevoked);
    return () => window.removeEventListener('learnml:token-revoked', onTokenRevoked);
  }, []);

  const activeUser: LearnMLUser | null = firebaseUser
    ? {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName || 'Learnbit Student',
        photoURL: firebaseUser.photoURL || null,
        emailVerified: Boolean(firebaseUser.emailVerified),
        createdAt: firebaseUser.metadata.creationTime || new Date().toISOString(),
        providerIds: (firebaseUser.providerData || [])
          .map((p) => p.providerId)
          .filter((id): id is string => Boolean(id)),
      }
    : null;

  const ensureAuthReady = () => {
    if (!auth || !hasConfig) {
      throw new Error(
        'Authentication service is currently unavailable. Please verify your Firebase configuration.',
      );
    }
    return auth;
  };

  const setPersistenceMode = async (mode: AuthPersistenceMode) => {
    setPersistenceModeState(mode);
    await applyAuthPersistenceMode(mode);
  };

  const login = async (email: string, pass: string) => {
    const fbAuth = ensureAuthReady();
    await applyAuthPersistenceMode(persistenceMode);
    setSyncStatus('syncing');
    try {
      await signInWithEmailAndPassword(fbAuth, email.trim(), pass);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('offline');
      throw err;
    }
  };

  const signup = async (email: string, pass: string, name: string) => {
    const fbAuth = ensureAuthReady();
    await applyAuthPersistenceMode(persistenceMode);
    setSyncStatus('syncing');
    signupInFlightRef.current = true;
    try {
      const cleanName = name.trim().slice(0, 80) || 'Learnbit Student';
      const cred = await createUserWithEmailAndPassword(fbAuth, email.trim(), pass);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: cleanName });
        await cred.user.reload().catch(() => undefined);
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking: user can verify anytime if desired
        }
        if (db) {
          try {
            await setDoc(doc(db, 'users', cred.user.uid), {
              uid: cred.user.uid,
              email: email.trim(),
              displayName: cleanName,
              photoURL: '',
              createdAt: new Date().toISOString(),
            });
          } catch {
            // Non-blocking Firestore profile initialization
          }
        }
        setFirebaseUser({ ...cred.user } as FirebaseUser);
        void syncAccountSession(cred.user, { force: true, refreshToken: true });
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('offline');
      throw err;
    } finally {
      signupInFlightRef.current = false;
    }
  };

  const loginWithGoogle = async () => {
    const fbAuth = ensureAuthReady();
    await applyAuthPersistenceMode(persistenceMode);
    setSyncStatus('syncing');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(fbAuth, provider);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('offline');
      throw err;
    }
  };

  const revokeAllSessions = async (): Promise<{ mode: 'local_and_process' | 'client_only' }> => {
    const fbAuth = ensureAuthReady();
    let mode: 'local_and_process' | 'client_only' = 'client_only';
    if (fbAuth.currentUser) {
      try {
        const token = await fbAuth.currentUser.getIdToken();
        const res = await fetch('/api/auth/revoke-sessions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.ok) {
          const data = (await res.json().catch(() => null)) as { mode?: string } | null;
          if (data?.mode === 'local_and_process') {
            mode = 'local_and_process';
          }
        }
      } catch {
        // Proceed with local sign-out even if server call fails offline
      }
    }
    await logout();
    return { mode };
  };

  const sendPasswordReset = async (email: string) => {
    const fbAuth = ensureAuthReady();
    const address = email.trim();
    const key = address.toLowerCase();
    if (recentReset?.email === key && recentReset.until > Date.now()) return recentReset.promise;
    const request = sendPasswordResetEmail(fbAuth, address);
    recentReset = {email: key, until: Date.now() + 60000, promise: request};
    try {
      await request;
    } catch (error) {
      if (recentReset?.promise === request) recentReset = undefined;
      throw error;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const fbAuth = ensureAuthReady();
    const currentUser = fbAuth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error('Password changes are only available for email/password accounts.');
    }
    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
  };

  const resendVerificationEmail = async () => {
    const fbAuth = ensureAuthReady();
    if (!fbAuth.currentUser) {
      throw new Error('Please sign in to send a verification email.');
    }
    await sendEmailVerification(fbAuth.currentUser);
  };

  const updateDisplayName = async (name: string) => {
    const fbAuth = ensureAuthReady();
    if (!fbAuth.currentUser) {
      throw new Error('Please sign in to update your profile.');
    }
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) {
      throw new Error('Please enter a valid display name.');
    }
    await updateProfile(fbAuth.currentUser, { displayName: cleanName });
    if (db) {
      try {
        await setDoc(
          doc(db, 'users', fbAuth.currentUser.uid),
          { displayName: cleanName, updatedAt: new Date().toISOString() },
          { merge: true },
        );
      } catch {
        // Non-blocking Firestore update
      }
    }
    setFirebaseUser({ ...fbAuth.currentUser } as FirebaseUser);
    void syncAccountSession(fbAuth.currentUser, { force: true, refreshToken: true });
  };

  const deleteAccount = async (options?: {
    currentPassword?: string;
    useGoogleReauth?: boolean;
  }) => {
    const fbAuth = ensureAuthReady();
    const currentUser = fbAuth.currentUser;
    if (!currentUser) {
      throw new Error('No signed-in account found.');
    }

    const providers = currentUser.providerData.map((p) => p.providerId);
    const hasPasswordProvider = providers.includes('password');
    const hasGoogleProvider = providers.includes('google.com');

    if (options?.useGoogleReauth || (!hasPasswordProvider && hasGoogleProvider)) {
      await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
    } else if (hasPasswordProvider && currentUser.email) {
      if (!options?.currentPassword) {
        throw new Error('Please enter your current password to confirm account deletion.');
      }
      const cred = EmailAuthProvider.credential(currentUser.email, options.currentPassword);
      await reauthenticateWithCredential(currentUser, cred);
    }

    const uid = currentUser.uid;

    // Best-effort purge of server-side user progress / exam session state
    try {
      const token = await currentUser.getIdToken();
      await fetch('/api/auth/delete-user-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Proceed even if backend cleanup call fails
    }

    // Best-effort purge of client-owned Firestore subcollections and profile doc
    await purgeOwnerFirestoreRecords(uid);
    if (db) {
      try {
        await deleteDoc(doc(db, 'users', uid));
      } catch {
        // Non-blocking
      }
    }

    await fbDeleteUser(currentUser);
    purgeAllLocalAccountData();
    setFirebaseUser(null);
    setMigrationModalOpen(false);
    setSyncStatus(hasConfig ? 'offline' : 'local');
  };

  const confirmMigration = async () => {
    if (!firebaseUser) {
      setMigrationModalOpen(false);
      return;
    }
    setMigrationBusy(true);
    setMigrationError('');
    try {
      setSyncStatus('syncing');
      const result = await commitCloudMerge(firebaseUser.uid);
      setMigrationSnapshot(result.snapshot);
      setSyncStatus('synced');
      setMigrationModalOpen(false);
    } catch (err) {
      setSyncStatus('offline');
      setMigrationError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not upload local progress right now. Please try again.',
      );
    } finally {
      setMigrationBusy(false);
    }
  };

  const dismissMigration = () => {
    if (firebaseUser) {
      const snapshot = commitKeepLocal(firebaseUser.uid);
      setMigrationSnapshot(snapshot);
    }
    setMigrationModalOpen(false);
  };

  const deferMigration = () => {
    if (firebaseUser) {
      commitDecideLater(firebaseUser.uid);
    }
    setMigrationModalOpen(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        firebaseUser,
        loading,
        emailVerified: Boolean(firebaseUser?.emailVerified),
        syncStatus,
        persistenceMode,
        setPersistenceMode,
        login,
        signup,
        loginWithGoogle,
        logout,
        revokeAllSessions,
        sendPasswordReset,
        changePassword,
        resendVerificationEmail,
        updateDisplayName,
        deleteAccount,
        migrationModalOpen,
        migrationBusy,
        migrationError,
        migrationSnapshot,
        setMigrationModalOpen,
        confirmMigration,
        dismissMigration,
        deferMigration,
        hasLocalProgressToMigrate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
