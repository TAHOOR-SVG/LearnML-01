import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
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
  isGuest: boolean;
  createdAt: string;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'local';

interface AuthContextType {
  user: LearnMLUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isGuest: boolean;
  syncStatus: SyncStatus;
  login: (email: string, pass: string) => Promise<void>;
  signup: (email: string, pass: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  migrationModalOpen: boolean;
  setMigrationModalOpen: (open: boolean) => void;
  confirmMigration: () => void;
  dismissMigration: () => void;
  hasLocalProgressToMigrate: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const GUEST_KEY = 'learnml_guest_user_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [guestUser, setGuestUser] = useState<LearnMLUser | null>(() => {
    try {
      const raw = localStorage.getItem(GUEST_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(hasConfig ? 'offline' : 'local');
  const [migrationModalOpen, setMigrationModalOpen] = useState<boolean>(false);
  const [hasLocalProgressToMigrate, setHasLocalProgressToMigrate] = useState<boolean>(false);

  // Check if guest has meaningful local progress
  const checkLocalProgress = () => {
    try {
      const lp = readLearningProgress();
      const qr = readQuizResults();
      const gj = readGuidedJourney();
      const hasProgress =
        (lp.completedLessonIds && lp.completedLessonIds.length > 0) ||
        (qr && qr.length > 0) ||
        (gj.completedStepIds && gj.completedStepIds.length > 0);
      setHasLocalProgressToMigrate(Boolean(hasProgress));
    } catch {
      setHasLocalProgressToMigrate(false);
    }
  };

  useEffect(() => {
    checkLocalProgress();
    if (!auth || !hasConfig) {
      setLoading(false);
      setSyncStatus('local');
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        setSyncStatus('synced');
        // Check if user document exists in firestore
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
          } catch (e) {
            console.error('Error syncing user profile to Firestore:', e);
          }
        }
        // If there was a guest user or local progress, prompt migration
        const localRaw = localStorage.getItem(GUEST_KEY);
        if (localRaw || hasLocalProgressToMigrate) {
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
        isGuest: false,
        createdAt: firebaseUser.metadata.creationTime || new Date().toISOString(),
      }
    : guestUser;

  const login = async (email: string, pass: string) => {
    if (!auth || !hasConfig) {
      // Fallback guest login simulation
      const mockUser: LearnMLUser = {
        uid: 'guest_' + Date.now(),
        email,
        displayName: email.split('@')[0],
        photoURL: null,
        isGuest: false,
        createdAt: new Date().toISOString(),
      };
      setGuestUser(mockUser);
      localStorage.setItem(GUEST_KEY, JSON.stringify(mockUser));
      checkLocalProgress();
      return;
    }
    setSyncStatus('syncing');
    await signInWithEmailAndPassword(auth, email, pass);
    setSyncStatus('synced');
  };

  const signup = async (email: string, pass: string, name: string) => {
    if (!auth || !hasConfig) {
      const mockUser: LearnMLUser = {
        uid: 'guest_' + Date.now(),
        email,
        displayName: name || email.split('@')[0],
        photoURL: null,
        isGuest: false,
        createdAt: new Date().toISOString(),
      };
      setGuestUser(mockUser);
      localStorage.setItem(GUEST_KEY, JSON.stringify(mockUser));
      checkLocalProgress();
      return;
    }
    setSyncStatus('syncing');
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    if (cred.user) {
      await updateProfile(cred.user, { displayName: name });
      if (db) {
        await setDoc(doc(db, 'users', cred.user.uid), {
          uid: cred.user.uid,
          email,
          displayName: name,
          photoURL: '',
          createdAt: new Date().toISOString(),
        });
      }
    }
    setSyncStatus('synced');
  };

  const loginWithGoogle = async () => {
    if (!auth || !hasConfig) {
      const mockUser: LearnMLUser = {
        uid: 'google_guest_' + Date.now(),
        email: 'student@gmail.com',
        displayName: 'Google Student',
        photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
        isGuest: false,
        createdAt: new Date().toISOString(),
      };
      setGuestUser(mockUser);
      localStorage.setItem(GUEST_KEY, JSON.stringify(mockUser));
      checkLocalProgress();
      return;
    }
    setSyncStatus('syncing');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    setSyncStatus('synced');
  };

  const logout = async () => {
    if (auth && hasConfig) {
      await fbSignOut(auth);
    }
    setGuestUser(null);
    localStorage.removeItem(GUEST_KEY);
    setSyncStatus(hasConfig ? 'offline' : 'local');
  };

  const sendPasswordReset = async (email: string) => {
    if (!auth || !hasConfig) {
      alert(`Password reset instructions sent to ${email} (Demo mode)`);
      return;
    }
    await sendPasswordResetEmail(auth, email);
  };

  const deleteAccount = async () => {
    if (auth && auth.currentUser && hasConfig) {
      if (db) {
        try {
          await deleteDoc(doc(db, 'users', auth.currentUser.uid));
        } catch {}
      }
      await fbDeleteUser(auth.currentUser);
    }
    setGuestUser(null);
    localStorage.removeItem(GUEST_KEY);
  };

  const confirmMigration = () => {
    // Local progress is already kept in localStorage and synced or merged
    setMigrationModalOpen(false);
    localStorage.removeItem(GUEST_KEY);
    setGuestUser(null);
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
        isGuest: !activeUser || (guestUser !== null && !firebaseUser),
        syncStatus,
        login,
        signup,
        loginWithGoogle,
        logout,
        sendPasswordReset,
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
