import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Lock,
  MailWarning,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
} from 'lucide-react';
import { BittyMascot } from '../../brand/BittyMascot';

export function AdminLoadingScreen({ label = 'Verifying administrator session…' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[#FCFAF6] flex flex-col items-center justify-center px-6 text-center">
      <BittyMascot expression="happy" animation="blink" size={64} />
      <p className="mt-4 text-sm font-mono font-medium text-[#5C5A76]">{label}</p>
    </div>
  );
}

interface StateCardProps {
  icon: React.ReactNode;
  badge: string;
  badgeClass: string;
  title: string;
  description: string;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

function AdminStateShell({
  icon,
  badge,
  badgeClass,
  title,
  description,
  primaryAction,
  secondaryAction,
}: StateCardProps) {
  return (
    <div className="min-h-screen bg-[#FCFAF6] text-[#141329] flex items-center justify-center p-5">
      <div className="max-w-lg w-full bg-white border border-[#E4E0F0] rounded-2xl p-7 sm:p-9 shadow-sm">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-center justify-center shrink-0">
              {icon}
            </div>
            <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md border ${badgeClass}`}>
              {badge}
            </span>
          </div>
          <BittyMascot expression="thinking" size={44} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#141329] mb-2">{title}</h1>
        <p className="text-sm text-[#5C5A76] leading-relaxed mb-7">{description}</p>
        <div className="flex flex-wrap gap-3">
          {primaryAction}
          {secondaryAction}
        </div>
      </div>
    </div>
  );
}

export function AdminUnauthorizedScreen({
  message,
  onSignOut,
}: {
  message?: string | null;
  onSignOut: () => void;
}) {
  return (
    <AdminStateShell
      icon={<ShieldAlert className="w-5 h-5 text-[#B91C1C]" />}
      badge="403 Forbidden"
      badgeClass="bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]"
      title="Administrator access required"
      description={
        message ||
        'Your current account does not have permission to open the Learnbit Super Admin Control Panel. If you believe this is an error, contact the platform owner.'
      }
      primaryAction={
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Learnbit
        </Link>
      }
      secondaryAction={
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-[#363450] text-sm font-medium transition-colors cursor-pointer"
        >
          Sign out and switch account
        </button>
      }
    />
  );
}

export function AdminEmailUnverifiedScreen({
  message,
  onRefresh,
  onSignOut,
}: {
  message?: string | null;
  onRefresh: () => void;
  onSignOut: () => void;
}) {
  return (
    <AdminStateShell
      icon={<MailWarning className="w-5 h-5 text-[#B45309]" />}
      badge="Verification Required"
      badgeClass="bg-[#FFF7DA] text-[#B45309] border-[#F3D999]"
      title="Verify your email address"
      description={
        message ||
        'Administrator access requires a verified email address. Please verify your email in your inbox, then refresh your session.'
      }
      primaryAction={
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          I have verified, recheck
        </button>
      }
      secondaryAction={
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-[#363450] text-sm font-medium transition-colors cursor-pointer"
        >
          Sign out
        </button>
      }
    />
  );
}

export function AdminConfigUnavailableScreen({
  message,
  onRetry,
}: {
  message?: string | null;
  onRetry: () => void;
}) {
  return (
    <AdminStateShell
      icon={<ServerCrash className="w-5 h-5 text-[#B45309]" />}
      badge="Configuration Required"
      badgeClass="bg-[#FFF1E6] text-[#B45309] border-[#F4CFAF]"
      title="Admin backend not ready"
      description={
        message ||
        'The server-side administrator bootstrap configuration (LEARNBIT_SUPER_ADMIN_UID) is not configured in this environment yet. No elevated access is granted until server configuration is complete.'
      }
      primaryAction={
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6842FA] hover:bg-[#522EE0] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Retry connection
        </button>
      }
      secondaryAction={
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-[#363450] text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Learnbit
        </Link>
      }
    />
  );
}

export function AdminSessionExpiredScreen({ onRetry }: { onRetry?: () => void }) {
  return (
    <AdminStateShell
      icon={<Clock className="w-5 h-5 text-[#6842FA]" />}
      badge="Session Expired"
      badgeClass="bg-[#F1EDFF] text-[#522EE0] border-[#CBC4E3]"
      title="Please sign in again"
      description="Your administrator session expired or was revoked for security. Sign in again to continue managing Learnbit."
      primaryAction={
        <Link
          to="/admin/login"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold transition-colors"
        >
          <Lock className="w-4 h-4" />
          Sign in to Admin
        </Link>
      }
      secondaryAction={
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-[#363450] text-sm font-medium transition-colors"
        >
          Learnbit Home
        </Link>
      }
    />
  );
}

export function AdminNotFoundScreen() {
  return (
    <div className="py-12 px-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-white border border-[#E4E0F0] rounded-2xl p-8 text-center">
        <div className="flex justify-center mb-4">
          <BittyMascot expression="thinking" size={56} />
        </div>
        <span className="inline-block text-[11px] font-mono font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3] mb-3">
          404 Not Found
        </span>
        <h1 className="text-xl font-bold text-[#141329] mb-2">Admin page not found</h1>
        <p className="text-sm text-[#5C5A76] mb-6">
          This route does not exist in Phase 01 of the Learnbit Super Admin Control Panel.
        </p>
        <Link
          to="/admin/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
