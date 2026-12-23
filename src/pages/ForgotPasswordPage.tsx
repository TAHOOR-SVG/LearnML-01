import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { useAuth, getFriendlyAuthError } from '../services/AuthContext';
import { firebaseConfig } from '../services/firebase';
import { AuthNotebookIllustration } from '../assets/AuthNotebookIllustration';
import { usePageTitle } from '../hooks/usePageTitle';
import { PublicRecoveryModal } from '../components/PublicRecoveryModal';

export const ForgotPasswordPage: React.FC = () => {
  usePageTitle('Reset Password', 'Request a password reset link for your Learnbit student account.');

  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="hidden lg:block lg:col-span-6">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-8 space-y-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
              Account Recovery
            </p>
            <h2 className="font-serif text-[36px] leading-[1.08] text-[#14213D]">
              We&apos;ll help you get back in.
            </h2>
            <p className="text-sm text-[#52615D] leading-relaxed">
              Enter your registered email address and we&apos;ll send a secure link to choose a new password.
            </p>
            <AuthNotebookIllustration className="w-full max-w-[360px] mx-auto" />
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white border border-[#DCE4DF] rounded-[20px] p-6 sm:p-8 shadow-[0_8px_28px_rgba(20,33,61,0.04)] space-y-5">
            <div className="w-12 h-12 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
              {sent ? (
                <CheckCircle2 className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              ) : (
                <Mail className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              )}
            </div>

            {sent ? (
              <div className="space-y-4">
                <h1 className="font-serif text-[32px] leading-[1.12] text-[#14213D]">
                  Check your inbox.
                </h1>
                <p className="text-sm text-[#52615D] leading-relaxed">
                  If an account exists for <strong className="text-[#14213D]">{email}</strong>, a password reset link is on its way. Check your spam folder if you don&apos;t see it within a few minutes.
                </p>
                <p className="text-sm">Use only the newest email. Expand the latest message if your inbox groups emails together.</p>
                <details className="text-sm">
                  <summary className="cursor-pointer">Having trouble opening the link?</summary>
                  <p className="mt-2">Copy the reset link from your newest email and paste it here to open it in Learnbit. Never share this link.</p>
                  <form onSubmit={event => {
                    event.preventDefault();
                    try {
                      const link = new URL(String(new FormData(event.currentTarget).get('link')).trim());
                      const code = link.searchParams.get('oobCode');
                      if (link.protocol !== 'https:' ||
                        ![firebaseConfig.authDomain, window.location.host].includes(link.host) ||
                        link.searchParams.get('mode') !== 'resetPassword' || !code) throw new Error();
                      window.location.replace('/reset-password#' + new URLSearchParams({oobCode: code}));
                    } catch {
                      setError('Paste the complete Learnbit password reset link from your email.');
                    }
                  }}>
                    <input type="password" name="link" aria-label="Password reset link" autoComplete="off" required className="border rounded p-2 w-full my-2"/>
                    {error && <p role="alert">{error}</p>}
                    <button type="submit" className="font-bold underline">Open securely</button>
                  </form>
                </details>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 w-full min-h-[46px] rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors"
                >
                  Return to Sign In
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <h1 className="font-serif text-[32px] leading-[1.12] text-[#14213D]">
                    Forgot password?
                  </h1>
                  <p className="text-sm text-[#52615D]">
                    Enter your email address and we&apos;ll send you a reset link.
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

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-[#14213D]">
                      Email Address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] inline-flex items-center justify-center rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Sending reset link…' : 'Send Reset Link'}
                  </button>
                </form>

                <div className="pt-4 border-t border-[#DCE4DF] flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#086B57] hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to Sign In</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className="text-xs font-medium text-[#5C5A76] hover:text-[#6842FA] hover:underline cursor-pointer"
                  >
                    Need Help?
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <PublicRecoveryModal open={helpOpen} onClose={() => setHelpOpen(false)} defaultEmail={email} />
    </div>
  );
};
