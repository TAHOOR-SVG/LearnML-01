import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { sanitizeInternalRedirect } from '../utils/authRedirect';
import { LearnMLLogo } from '../assets/LearnMLLogo';

interface ProtectedRouteProps {
  children: React.ReactElement;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { firebaseUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="max-w-[1200px] mx-auto py-20 flex flex-col items-center justify-center gap-3 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="w-11 h-11 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center animate-pulse">
          <LearnMLLogo className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[#14213D]">Checking your student session…</p>
        <p className="text-xs font-mono text-[#52615D]">Preparing your workspace</p>
      </div>
    );
  }

  if (!firebaseUser) {
    const requestedPath = `${location.pathname}${location.search}${location.hash}`;
    const safeDestination = sanitizeInternalRedirect(requestedPath, '/');
    return <Navigate to="/login" replace state={{ from: safeDestination }} />;
  }

  return children;
};
