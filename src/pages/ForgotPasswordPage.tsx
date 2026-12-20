import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { LearnMLLogo } from '../assets/LearnMLLogo';
import { ArrowLeft, Mail, CheckCircle2, AlertCircle } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4">
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-10 shadow-[0_12px_40px_rgba(20,33,61,0.08)] space-y-8">
        <div className="text-center space-y-3">
          <Link to="/" className="inline-flex items-center justify-center w-12 h-12 rounded-[16px] bg-[#E8F6F0] text-[#086B57] mb-2">
            <LearnMLLogo className="w-7 h-7" />
          </Link>
          <h1 className="text-2xl font-extrabold text-[#14213D] tracking-tight">
            Reset Your Password
          </h1>
          <p className="text-sm text-[#52615D]">
            Enter your email and we'll send you instructions to reset your password.
          </p>
        </div>

        {submitted ? (
          <div className="space-y-6">
            <div className="flex items-start gap-3 p-4 rounded-[14px] bg-[#E8F6F0] border border-[#BCD2C7] text-[#086B57] text-xs font-semibold leading-relaxed">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-[#086B57]" aria-hidden="true" />
              <span>Password reset instructions have been sent to <strong>{email}</strong>. Check your inbox and spam folder.</span>
            </div>
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#086B57] text-white text-sm font-bold hover:bg-[#065444] transition-colors shadow-sm min-h-[48px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Return to Sign In</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error ? (
              <div className="flex items-start gap-3 p-4 rounded-[14px] bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#52615D]">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#086B57] text-white text-sm font-bold hover:bg-[#065444] transition-colors shadow-sm disabled:opacity-50 min-h-[48px] cursor-pointer"
            >
              <span>{loading ? 'Sending instructions…' : 'Send Reset Link'}</span>
            </button>

            <div className="text-center pt-2">
              <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline">
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
