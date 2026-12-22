import React, { useEffect, useState } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { auth, hasConfig } from '../services/firebase';
import { getFriendlyAuthError } from '../services/AuthContext';
import { AuthNotebookIllustration } from '../assets/AuthNotebookIllustration';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {hash} = useLocation();
  const oobCode = searchParams.get('oobCode') || new URLSearchParams(hash.slice(1)).get('oobCode') || '';

  const [checking, setChecking] = useState(Boolean(oobCode));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setError('');
    setDone(false);
    setChecking(true);
    if (!oobCode) {
      setError('This reset link is missing a verification code. Request a new password reset email below.');
      setChecking(false);
      return;
    }
    if (!auth || !hasConfig) {
      setError('Authentication service is currently unavailable.');
      setChecking(false);
      return;
    }
    let active = true;
    verifyPasswordResetCode(auth, oobCode)
      .then((verifiedEmail) => {
        if (!active) return;
        setEmail(verifiedEmail);
        setChecking(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(getFriendlyAuthError(err));
        setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !email) return;
    setError('');
    if (password.length < 6) {
      setError('Your new password should be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter them.');
      return;
    }
    if (!auth || !hasConfig || !oobCode) {
      setError('Invalid or expired password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      window.history.replaceState(window.history.state, '', '/reset-password');
      setDone(true);
    } catch (err) {
      const code = (err as {code?: string}).code;
      if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') setEmail('');
      setError(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="hidden lg:block lg:col-span-6">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold mb-3">
              Password Reset
            </p>
            <h2 className="font-serif text-[34px] leading-[1.1] text-[#14213D] mb-4">
              Choose a fresh password.
            </h2>
            <p className="text-sm text-[#52615D] leading-relaxed mb-6">
              Once saved, you can sign straight back into your lessons, visual experiments, and saved Python projects.
            </p>
            <AuthNotebookIllustration className="w-full max-w-[360px] mx-auto" />
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white border border-[#DCE4DF] rounded-[20px] p-6 sm:p-8 shadow-[0_8px_28px_rgba(20,33,61,0.04)] space-y-5">
            <div className="w-12 h-12 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
              {done ? (
                <CheckCircle2 className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              ) : (
                <KeyRound className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
              )}
            </div>

            {checking ? (
              <p className="text-sm text-[#52615D]">Validating your reset link…</p>
            ) : done ? (
              <>
                <div>
                  <h1 className="font-serif text-[32px] leading-[1.15] text-[#14213D]">
                    Password updated.
                  </h1>
                  <p className="mt-2 text-sm text-[#52615D] leading-relaxed">
                    Your password has been reset successfully. You can now sign in with your new password.
                  </p>
                </div>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center w-full min-h-[46px] rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors"
                >
                  Sign In
                </Link>
              </>
            ) : (
              <>
                <div>
                  <h1 className="font-serif text-[32px] leading-[1.15] text-[#14213D]">
                    Reset your password.
                  </h1>
                  {email ? (
                    <p className="mt-2 text-sm text-[#52615D]">
                      Updating password for <strong className="text-[#14213D]">{email}</strong>.
                    </p>
                  ) : null}
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                  >
                    {error}
                  </div>
                ) : null}

                {email ? (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="new-password" className="block text-xs font-semibold text-[#14213D]">
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="new-password"
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 pr-11 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#52615D] hover:text-[#14213D] cursor-pointer"
                        >
                          {showPass ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="confirm-password" className="block text-xs font-semibold text-[#14213D]">
                        Confirm New Password
                      </label>
                      <input
                        id="confirm-password"
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="w-full min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center w-full min-h-[46px] rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? 'Updating password…' : 'Save New Password'}
                    </button>
                  </form>
                ) : (
                  <Link
                    to="/forgot-password"
                    className="inline-flex items-center justify-center w-full min-h-[46px] rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors"
                  >
                    Request a New Reset Link
                  </Link>
                )}

                <div className="pt-4 border-t border-[#DCE4DF] text-xs text-[#52615D]">
                  <Link to="/login" className="font-semibold text-[#086B57] hover:underline">
                    Back to Sign In
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
