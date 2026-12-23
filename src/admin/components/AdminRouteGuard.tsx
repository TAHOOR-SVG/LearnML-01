import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  AdminConfigUnavailableScreen,
  AdminEmailUnverifiedScreen,
  AdminLoadingScreen,
  AdminSessionExpiredScreen,
  AdminUnauthorizedScreen,
} from './AdminStateScreens';

interface AdminRouteGuardProps {
  children: React.ReactNode;
  requiredPermission?: string;
}

export function AdminRouteGuard({ children, requiredPermission }: AdminRouteGuardProps) {
  const { authState, errorMessage, hasPermission, refreshSession, signOutAdmin } = useAdminAuth();
  const location = useLocation();

  if (authState === 'loading') {
    return <AdminLoadingScreen />;
  }

  if (authState === 'unauthenticated') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  if (authState === 'session_expired') {
    return <AdminSessionExpiredScreen onRetry={() => void signOutAdmin()} />;
  }

  if (authState === 'email_unverified') {
    return (
      <AdminEmailUnverifiedScreen
        message={errorMessage}
        onRefresh={() => void refreshSession()}
        onSignOut={() => void signOutAdmin()}
      />
    );
  }

  if (authState === 'config_unavailable') {
    return (
      <AdminConfigUnavailableScreen
        message={errorMessage}
        onRetry={() => void refreshSession()}
      />
    );
  }

  if (authState === 'unauthorized') {
    return (
      <AdminUnauthorizedScreen
        message={errorMessage}
        onSignOut={() => void signOutAdmin()}
      />
    );
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-8 max-w-lg mx-auto my-8 text-center">
        <span className="inline-block text-[11px] font-mono font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#FDECF3] text-[#B91C1C] border border-[#F5C6D6] mb-3">
          Permission Required
        </span>
        <h2 className="text-lg font-bold text-[#141329] mb-2">Insufficient privileges</h2>
        <p className="text-sm text-[#5C5A76]">
          Your administrator role does not include the <code className="font-mono text-xs bg-[#F5F2FB] px-1.5 py-0.5 rounded">{requiredPermission}</code> permission required for this section.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
