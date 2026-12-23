import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth, getFriendlyAuthError } from '../services/AuthContext';
import { sanitizeInternalRedirect } from '../utils/authRedirect';
import { AUTH_REVOKED_NOTICE_KEY } from '../services/sessionCleanup';
import { AuthNotebookIllustration } from '../assets/AuthNotebookIllustration';
import { BrandIcon } from '../brand/BrandIcon';
import { usePageTitle } from '../hooks/usePageTitle';
import { PublicRecoveryModal } from '../components/PublicRecoveryModal';

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export const LoginPage: React.FC = () => {
  usePageTitle('Sign In', 'Sign in to your Learnbit student account to continue learning.');

  const {
    login,
    loginWithGoogle,
    firebaseUser,
    loading,
    persistenceMode,
    setPersistenceMode,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = (location.state as { from?: string } | null)?.from;
  const destination = sanitizeInternalRedirect(rawFrom, '/');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [revokedNotice, setRevokedNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    try {
      const notice = sessionStorage.getItem(AUTH_REVOKED_NOTICE_KEY);
      if (notice) {
        setRevokedNotice(notice);
        sessionStorage.removeItem(AUTH_REVOKED_NOTICE_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  if (!loading && firebaseUser) {
    return <Navigate to={destination} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1060px] mx-auto py-2 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Editorial Artwork */}
        <div className="hidden lg:block lg:col-span-6">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-8 space-y-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
              Learnbit Student Space
            </p>
            <h2 className="font-serif text-[36px] leading-[1.08] text-[#141329]">
              See it clearly. Build it yourself.
            </h2>
            <p className="text-sm text-[#52615D] leading-relaxed">
              Your lessons, interactive visualisers, Python notebooks, and saved ML Studio experiments wait right where you left off.
            </p>
            <AuthNotebookIllustration className="w-full max-w-[380px] mx-auto pt-2" />
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-6">
          <div className="bg-white md:border md:border-[#DCE4DF] rounded-[20px] p-5 sm:p-8 border border-[#E5ECE8] md:shadow-[0_8px_28px_rgba(20,33,61,0.04)] space-y-5 sm:space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 lg:hidden mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-[#F1EDFF] border border-[#D2C6FC] flex items-center justify-center">
                  <BrandIcon className="w-5 h-5" />
                </div>
                <span className="text-sm font-extrabold tracking-tight text-[#141329]">Learnbit</span>
              </div>
              <h1 className="font-serif text-[32px] sm:text-[38px] leading-[1.1] text-[#141329]">
                Welcome back.
              </h1>
              <p className="text-sm text-[#52615D]">
                Continue learning from where you left off.
              </p>
            </div>

            {revokedNotice ? (
              <div
                role="status"
                className="rounded-[10px] border border-[#F59E0B]/40 bg-[#FFF7ED] px-3.5 py-2.5 text-xs font-medium text-[#9A3412]"
              >
                {revokedNotice}
              </div>
            ) : null}

            {rawFrom && destination !== '/' ? (
              <div className="rounded-[10px] border border-[#BCD2C7] bg-[#F4F9F6] px-3.5 py-2.5 text-xs text-[#086B57] font-medium">
                Sign in to open <span className="font-mono">{destination}</span>.
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
              >
                {error}
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleSubmitting || submitting}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-sm font-semibold text-[#14213D] transition-colors cursor-pointer disabled:opacity-60"
            >
              <GoogleIcon />
              <span>{googleSubmitting ? 'Signing in with Google…' : 'Continue with Google'}</span>
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#DCE4DF]" />
              </div>
              <div className="relative flex justify-center text-[11px] font-mono uppercase tracking-wider">
                <span className="bg-white px-3 text-[#64748B]">Or sign in with email</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-semibold text-[#14213D]">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#14213D]">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#086B57] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 pr-11 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#52615D] hover:text-[#14213D] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#52615D] cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={persistenceMode === 'session'}
                  onChange={(e) => void setPersistenceMode(e.target.checked ? 'session' : 'local')}
                  className="mt-0.5 rounded border-[#BCD2C7] text-[#086B57] focus:ring-[#086B57]"
                />
                <span>
                  This is a shared device (sign out when tab closes)
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? 'Signing in…' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="pt-4 border-t border-[#DCE4DF] space-y-2 text-center text-sm text-[#52615D]">
              <div>
                New to Learnbit?{' '}
                <Link
                  to="/signup"
                  state={rawFrom ? { from: destination } : undefined}
                  className="font-semibold text-[#6842FA] hover:underline"
                >
                  Create an Account
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="text-xs font-medium text-[#5C5A76] hover:text-[#6842FA] hover:underline cursor-pointer"
              >
                Need help signing in?
              </button>
            </div>
          </div>
        </div>
      </div>
      <PublicRecoveryModal open={helpOpen} onClose={() => setHelpOpen(false)} defaultEmail={email} />
    </div>
  );
};
