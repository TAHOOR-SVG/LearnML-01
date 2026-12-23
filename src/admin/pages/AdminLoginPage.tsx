import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { BittyMascot } from '../../brand/BittyMascot';
import { useAuth } from '../../services/AuthContext';
import { useAdminAuth } from '../context/AdminAuthContext';

export function AdminLoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { authState, errorMessage, refreshSession, signOutAdmin } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fromPath =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from: string }).from.startsWith('/admin') &&
    (location.state as { from: string }).from !== '/admin/login'
      ? (location.state as { from: string }).from
      : '/admin/dashboard';

  useEffect(() => {
    if (authState === 'authorized') {
      navigate(fromPath, { replace: true });
    }
  }, [authState, fromPath, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('Please enter your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      await refreshSession();
    } catch {
      // Generic message prevents account enumeration
      setFormError('Unable to verify credentials. Please check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      await refreshSession();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setFormError('Google sign-in was cancelled.');
      } else {
        setFormError('Unable to complete Google sign-in right now.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeBanner =
    formError ||
    (authState === 'unauthorized' ||
    authState === 'email_unverified' ||
    authState === 'config_unavailable' ||
    authState === 'session_expired'
      ? errorMessage
      : null);

  return (
    <div className="min-h-screen bg-[#FCFAF6] text-[#141329] flex flex-col justify-between">
      {/* Subtle Top Bar */}
      <div className="max-w-6xl w-full mx-auto px-5 py-5 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <BittyMascot expression="happy" size={30} />
          <span className="font-bold text-lg tracking-tight text-[#141329]">Learnbit</span>
          <span className="text-[11px] font-mono font-semibold uppercase px-2 py-0.5 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]">
            Admin
          </span>
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5A76] hover:text-[#141329] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to site
        </Link>
      </div>

      {/* Main Card */}
      <div className="flex-1 flex items-center justify-center px-5 py-8">
        <div className="w-full max-w-md bg-white border border-[#E4E0F0] rounded-2xl p-7 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#522EE0] bg-[#F1EDFF] border border-[#CBC4E3] rounded-md px-2 py-0.5 mb-2.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Authorized Personnel Only
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#141329]">
                Admin Sign In
              </h1>
              <p className="text-sm text-[#5C5A76] mt-1">
                Sign in with your verified Learnbit administrator account.
              </p>
            </div>
          </div>

          {activeBanner && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239] leading-relaxed"
            >
              <p className="font-medium">{activeBanner}</p>
              {authState === 'unauthorized' && (
                <button
                  type="button"
                  onClick={() => void signOutAdmin()}
                  className="mt-2 font-semibold underline hover:no-underline cursor-pointer"
                >
                  Sign out of current account
                </button>
              )}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-[#363450] mb-1.5"
              >
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#5C5A76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329] placeholder:text-[#5C5A76]/70 focus:outline-none focus:border-[#6842FA] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[#363450] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#5C5A76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329] placeholder:text-[#5C5A76]/70 focus:outline-none focus:border-[#6842FA] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C5A76] hover:text-[#141329] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || authState === 'loading'}
              className="w-full py-2.5 px-4 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] active:bg-[#A6E328] disabled:opacity-60 border border-[#89C217] text-[#141329] text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Verifying access…' : 'Sign in to Control Panel'}
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E4E0F0]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-white text-[#5C5A76]">or continue with</span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting || authState === 'loading'}
            onClick={() => void handleGoogleLogin()}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F5F2FB] disabled:opacity-60 border border-[#CBC4E3] text-[#141329] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </button>

          <p className="mt-6 text-center text-xs text-[#5C5A76] leading-relaxed">
            No public sign-up is available. Administrator access is provisioned exclusively via server-side authorization.
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-5 text-center text-xs text-[#5C5A76]">
        Learnbit · Master it, bit by bit.
      </footer>
    </div>
  );
}
