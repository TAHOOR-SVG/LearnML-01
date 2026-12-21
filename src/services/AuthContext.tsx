import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  deleteUser as fbDeleteUser,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db, hasConfig } from './firebase';
import { readLearningProgress, readQuizResults, readGuidedJourney } from './storage';

export interface LearnMLUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'local';

interface AuthContextType {
  user: LearnMLUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  emailVerified: boolean;
  syncStatus: SyncStatus;
  login: (email: string, pass: string) => Promise<void>;
  signup: (email: string, pass: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  migrationModalOpen: boolean;
  setMigrationModalOpen: (open: boolean) => void;
  confirmMigration: () => void;
  dismissMigration: () => void;
  hasLocalProgressToMigrate: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LEGACY_LOCAL_USER_KEY = 'learnml_guest_user_v1';

function detectLocalProgress(): boolean {
  try {
    const lp = readLearningProgress();
    const qr = readQuizResults();
    const gj = readGuidedJourney();
    return Boolean(
      (lp.completedLessonIds && lp.completedLessonIds.length > 0) ||
        (qr && qr.length > 0) ||
        (gj.completedStepIds && gj.completedStepIds.length > 0),
    );
  } catch {
    return false;
  }
}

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
      return 'Google sign-in was cancelled. You can try again anytime.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and retry.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before completing this action.';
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(hasConfig ? 'offline' : 'local');
  const [migrationModalOpen, setMigrationModalOpen] = useState<boolean>(false);
  const [hasLocalProgressToMigrate, setHasLocalProgressToMigrate] = useState<boolean>(() =>
    detectLocalProgress(),
  );

  useEffect(() => {
    const hasProgress = detectLocalProgress();
    setHasLocalProgressToMigrate(hasProgress);

    if (!auth || !hasConfig) {
      setFirebaseUser(null);
      setLoading(false);
      setSyncStatus('local');
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        setSyncStatus('synced');
        if (db) {
          try {
            const userDocRef = doc(db, 'users', fbUser.uid);
            const userSnap = await getDoc(userDocRef);
            if (!userSnap.exists()) {
              await setDoc(userDocRef, {
                uid: fbUser.uid,
                email: fbUser.email,
                displayName: fbUser.displayName || 'LearnML Student',
                photoURL: fbUser.photoURL || '',
                createdAt: new Date().toISOString(),
              });
            }
          } catch {
            // Non-blocking profile sync failure
          }
        }
        const legacyRaw = (() => {
          try {
            return localStorage.getItem(LEGACY_LOCAL_USER_KEY);
          } catch {
            return null;
          }
        })();
        const currentProgress = detectLocalProgress();
        setHasLocalProgressToMigrate(currentProgress);
        if (legacyRaw || currentProgress) {
          setMigrationModalOpen(true);
        }
      } else {
        setSyncStatus(hasConfig ? 'offline' : 'local');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const activeUser: LearnMLUser | null = firebaseUser
    ? {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName || 'LearnML Student',
        photoURL: firebaseUser.photoURL || null,
        emailVerified: Boolean(firebaseUser.emailVerified),
        createdAt: firebaseUser.metadata.creationTime || new Date().toISOString(),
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

  const login = async (email: string, pass: string) => {
    const fbAuth = ensureAuthReady();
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
    setSyncStatus('syncing');
    try {
      const cleanName = name.trim().slice(0, 80) || 'LearnML Student';
      const cred = await createUserWithEmailAndPassword(fbAuth, email.trim(), pass);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: cleanName });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking: user can resend verification later from Profile or Verify Email page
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
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('offline');
      throw err;
    }
  };

  const loginWithGoogle = async () => {
    const fbAuth = ensureAuthReady();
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

  const logout = async () => {
    if (auth && hasConfig) {
      await fbSignOut(auth);
    }
    setFirebaseUser(null);
    setMigrationModalOpen(false);
    setSyncStatus(hasConfig ? 'offline' : 'local');
  };

  const sendPasswordReset = async (email: string) => {
    const fbAuth = ensureAuthReady();
    await sendPasswordResetEmail(fbAuth, email.trim());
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
          { displayName: cleanName },
          { merge: true },
        );
      } catch {
        // Non-blocking Firestore update
      }
    }
    setFirebaseUser({ ...fbAuth.currentUser } as FirebaseUser);
  };

  const deleteAccount = async () => {
    const fbAuth = ensureAuthReady();
    if (!fbAuth.currentUser) {
      throw new Error('No signed-in account found.');
    }
    const uid = fbAuth.currentUser.uid;
    if (db) {
      try {
        await deleteDoc(doc(db, 'users', uid));
      } catch {
        // Proceed with deleting auth account even if profile doc cleanup fails
      }
    }
    await fbDeleteUser(fbAuth.currentUser);
    try {
      localStorage.removeItem(LEGACY_LOCAL_USER_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const confirmMigration = () => {
    setMigrationModalOpen(false);
    try {
      localStorage.removeItem(LEGACY_LOCAL_USER_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const dismissMigration = () => {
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
        login,
        signup,
        loginWithGoogle,
        logout,
        sendPasswordReset,
        resendVerificationEmail,
        updateDisplayName,
        deleteAccount,
        migrationModalOpen,
        setMigrationModalOpen,
        confirmMigration,
        dismissMigration,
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
