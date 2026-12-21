import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CheckCircle2, Mail, RefreshCw, ArrowRight } from 'lucide-react';
import { useAuth, getFriendlyAuthError } from '../services/AuthContext';
import { AuthNotebookIllustration } from '../assets/AuthNotebookIllustration';

export const VerifyEmailPage: React.FC = () => {
  const { user, firebaseUser, emailVerified, loading, resendVerificationEmail, logout } = useAuth();
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'checking' | 'error'>('idle');
  const [message, setMessage] = useState('');

  if (!loading && !firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  const handleResend = async () => {
    setStatus('sending');
    setMessage('');
    try {
      await resendVerificationEmail();
      setStatus('sent');
      setMessage('A fresh verification email has been sent to your inbox.');
    } catch (err) {
      setStatus('error');
      setMessage(getFriendlyAuthError(err));
    }
  };

  const handleCheckStatus = async () => {
    if (!firebaseUser) return;
    setStatus('checking');
    setMessage('');
    try {
      await firebaseUser.reload();
      if (firebaseUser.emailVerified) {
        window.location.reload();
      } else {
        setStatus('idle');
        setMessage('Not verified yet. Click the link in your email inbox and check again.');
      }
    } catch (err) {
      setStatus('error');
      setMessage(getFriendlyAuthError(err));
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="hidden lg:block lg:col-span-6">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold mb-3">
              Account Verification
            </p>
            <h2 className="font-serif text-[34px] leading-[1.1] text-[#14213D] mb-4">
              Keep your progress safely connected.
            </h2>
            <p className="text-sm text-[#52615D] leading-relaxed mb-6">
              Verifying your email ensures you can recover your account and keep your saved experiments and lessons protected across devices.
            </p>
            <AuthNotebookIllustration className="w-full max-w-[360px] mx-auto" />
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white border border-[#DCE4DF] rounded-[20px] p-6 sm:p-8 shadow-[0_8px_28px_rgba(20,33,61,0.04)] space-y-5">
            <div className="w-12 h-12 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
              {emailVerified ? (
                <CheckCircle2 className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              ) : (
                <Mail className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              )}
            </div>

            {emailVerified ? (
              <>
                <div>
                  <h1 className="font-serif text-[32px] leading-[1.15] text-[#14213D]">
                    Email verified.
                  </h1>
                  <p className="mt-2 text-sm text-[#52615D] leading-relaxed">
                    Your account email <strong className="text-[#14213D]">{user?.email}</strong> is confirmed. You are ready to keep learning.
                  </p>
                </div>
                <Link
                  to="/"
                  className="inline-flex items-center justify-center gap-2 w-full min-h-[46px] rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <div>
                  <h1 className="font-serif text-[32px] leading-[1.15] text-[#14213D]">
                    Verify your email.
                  </h1>
                  <p className="mt-2 text-sm text-[#52615D] leading-relaxed">
                    We sent a verification link to{' '}
                    <strong className="text-[#14213D]">{user?.email || 'your email address'}</strong>. Open it to confirm your Learnbit account.
                  </p>
                </div>

                {message ? (
                  <div
                    role="status"
                    className={`rounded-[10px] border px-3.5 py-2.5 text-xs font-medium ${
                      status === 'error'
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                        : 'border-[#BCD2C7] bg-[#E8F6F0] text-[#086B57]'
                    }`}
                  >
                    {message}
                  </div>
                ) : null}

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleCheckStatus}
                    disabled={status === 'checking'}
                    className="inline-flex items-center justify-center gap-2 w-full min-h-[46px] rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${status === 'checking' ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{status === 'checking' ? 'Checking…' : 'I Have Verified My Email'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={status === 'sending'}
                    className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-[#14213D] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>{status === 'sending' ? 'Sending…' : 'Resend Verification Email'}</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-[#DCE4DF] flex items-center justify-between text-xs text-[#52615D]">
                  <Link to="/" className="font-semibold text-[#086B57] hover:underline">
                    Continue to Learnbit
                  </Link>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="font-semibold hover:text-[#14213D] cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
