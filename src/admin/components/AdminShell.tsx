import { Outlet } from 'react-router-dom';
import { AdminAuthProvider } from '../context/AdminAuthContext';
import { AdminErrorBoundary } from './AdminErrorBoundary';

export function AdminShell() {
  return (
    <AdminErrorBoundary>
      <AdminAuthProvider>
        <Outlet />
      </AdminAuthProvider>
    </AdminErrorBoundary>
  );
}
