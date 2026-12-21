import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth, getFriendlyAuthError } from '../services/AuthContext';
import { sanitizeInternalRedirect } from '../utils/authRedirect';
import { AuthNotebookIllustration } from '../assets/AuthNotebookIllustration';
import { LearnMLLogo } from '../assets/LearnMLLogo';
import { usePageTitle } from '../hooks/usePageTitle';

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

export const SignupPage: React.FC = () => {
  usePageTitle('Create Account', 'Create your personal LearnML student account and start exploring Machine Learning.');

  const { signup, loginWithGoogle, firebaseUser, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = (location.state as { from?: string } | null)?.from;
  const destination = rawFrom ? sanitizeInternalRedirect(rawFrom, '/onboarding') : '/onboarding';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  if (!loading && firebaseUser) {
    return <Navigate to={destination} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please double-check and try again.');
      return;
    }
    if (!agreedTerms) {
      setError('Please agree to the Terms & Conditions and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);
    try {
      await signup(email, password, fullName);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    if (!agreedTerms) {
      setError('Please agree to the Terms & Conditions and Privacy Policy before continuing with Google.');
      return;
    }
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
    <div className="max-w-[1060px] mx-auto py-2 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Editorial Artwork */}
        <div className="hidden lg:block lg:col-span-6">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-8 space-y-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
              Independent Learning
            </p>
            <h2 className="font-serif text-[36px] leading-[1.08] text-[#14213D]">
              Learn Machine Learning at your own pace.
            </h2>
            <p className="text-sm text-[#52615D] leading-relaxed">
              One personal account unlocks structured lessons, visual algorithm labs, browser-based Python projects, ML Studio, quizzes, and Ask LearnML.
            </p>
            <AuthNotebookIllustration className="w-full max-w-[380px] mx-auto pt-2" />
          </div>
        </div>

        {/* Right Signup Form */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-[#E5ECE8] md:border-[#DCE4DF] rounded-[20px] p-5 sm:p-8 md:shadow-[0_8px_28px_rgba(20,33,61,0.04)] space-y-4 sm:space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 lg:hidden mb-2">
                <div className="w-8 h-8 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
                  <LearnMLLogo className="w-5 h-5" />
                </div>
                <span className="text-sm font-extrabold tracking-tight text-[#14213D]">LearnML</span>
              </div>
              <h1 className="font-serif text-[31px] sm:text-[38px] leading-[1.1] text-[#14213D]">
                Let&apos;s start learning.
              </h1>
              <p className="text-sm text-[#52615D]">
                Create your account and explore Machine Learning at your own pace.
              </p>
            </div>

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
              <span>{googleSubmitting ? 'Creating account with Google…' : 'Continue with Google'}</span>
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#DCE4DF]" />
              </div>
              <div className="relative flex justify-center text-[11px] font-mono uppercase tracking-wider">
                <span className="bg-white px-3 text-[#64748B]">Or register with email</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label htmlFor="signup-name" className="block text-xs font-semibold text-[#14213D]">
                  Full Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="signup-email" className="block text-xs font-semibold text-[#14213D]">
                  Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="signup-password" className="block text-xs font-semibold text-[#14213D]">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 pr-10 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#52615D] hover:text-[#14213D] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="signup-confirm" className="block text-xs font-semibold text-[#14213D]">
                    Confirm Password
                  </label>
                  <input
                    id="signup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 text-xs text-[#52615D] leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(e) => setAgreedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#BCD2C7] accent-[#086B57] shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <Link to="/terms" className="font-semibold text-[#086B57] hover:underline">
                    Terms &amp; Conditions
                  </Link>{' '}
                  and{' '}
                  <Link to="/privacy" className="font-semibold text-[#086B57] hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? 'Creating Account…' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="pt-4 border-t border-[#DCE4DF] text-center text-sm text-[#52615D]">
              Already have an account?{' '}
              <Link
                to="/login"
                state={rawFrom ? { from: sanitizeInternalRedirect(rawFrom, '/') } : undefined}
                className="font-semibold text-[#086B57] hover:underline"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
