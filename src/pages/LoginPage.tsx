import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { LearnMLLogo } from '../assets/LearnMLLogo';
import {
  ArrowRight,
  Lock,
  Mail,
  Sparkles,
  AlertCircle,
  Eye,
  EyeOff,
  UserCheck,
  BrainCircuit,
  Compass,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/progress';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Failed to sign in. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Google sign-in could not be completed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = () => {
    navigate(from, { replace: true });
  };

  return (
    <div className="max-w-[1080px] mx-auto py-6 sm:py-10">
      <div className="bg-white rounded-[28px] border border-[#DCE4DF] shadow-[0_16px_50px_rgba(20,33,61,0.06)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* Left ~50%: Educational SVG Illustration + Graph-paper background */}
        <div className="lg:col-span-5 bg-[#F4F9F6] border-b lg:border-b-0 lg:border-r border-[#DCE4DF] p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          {/* Subtle graph-paper grid */}
          <div
            className="absolute inset-0 opacity-40 pointer-events-none"
            style={{
              backgroundImage: `linear-gradient(to right, #BCD2C7 1px, transparent 1px), linear-gradient(to bottom, #BCD2C7 1px, transparent 1px)`,
              backgroundSize: '24px 24px',
            }}
          />

          <div className="relative z-10 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 font-extrabold text-[19px] tracking-tight text-[#14213D]">
              <LearnMLLogo className="w-8 h-8" />
              <span>LearnML</span>
            </Link>

            <div className="pt-4 space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider bg-[#E8F6F0] text-[#086B57]">
                <BrainCircuit className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Interactive Learning Academy</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tracking-tight">
                Welcome back.
              </h2>
              <p className="text-sm text-[#52615D] leading-relaxed">
                Continue your learning journey from where you left off.
              </p>
            </div>
          </div>

          {/* Interactive Educational SVG Visualisation */}
          <div className="relative z-10 my-8 py-4 flex items-center justify-center">
            <svg
              viewBox="0 0 280 180"
              className="w-full max-w-[260px] h-auto text-[#086B57] drop-shadow-sm select-none"
              aria-label="Interactive machine learning neural nodes illustration"
            >
              {/* Grid axes */}
              <line x1="30" y1="150" x2="260" y2="150" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />
              <line x1="30" y1="20" x2="30" y2="150" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />

              {/* Best fit regression curve */}
              <path
                d="M 35 135 C 90 120, 150 70, 250 35"
                fill="none"
                stroke="#086B57"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Data points */}
              <circle cx="50" cy="125" r="5" fill="#94C66A" className="animate-pulse" />
              <circle cx="90" cy="115" r="5" fill="#086B57" />
              <circle cx="130" cy="95" r="5" fill="#94C66A" />
              <circle cx="170" cy="70" r="5" fill="#086B57" className="animate-pulse" />
              <circle cx="210" cy="50" r="5" fill="#94C66A" />
              <circle cx="245" cy="40" r="5" fill="#086B57" />

              {/* Floating label badge */}
              <g transform="translate(140, 110)">
                <rect width="95" height="26" rx="6" fill="#FFFFFF" stroke="#BCD2C7" strokeWidth="1" />
                <text x="8" y="17" fontSize="10" fontFamily="monospace" fill="#086B57" fontWeight="bold">
                  loss: 0.042 ↓
                </text>
              </g>
            </svg>
          </div>

          <div className="relative z-10 text-xs text-[#52615D] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
            <span>Cross-device cloud synchronization enabled</span>
          </div>
        </div>

        {/* Right ~50%: Compact Authentication Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#14213D] tracking-tight">
              Sign In
            </h1>
            <p className="text-xs text-[#52615D]">
              Access your saved notes, quiz attempts, and coding progress.
            </p>
          </div>

          {error ? (
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {/* Continue with Google */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-[12px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] hover:bg-[#E8F6F0] hover:border-[#086B57] transition-colors shadow-xs disabled:opacity-50 min-h-[46px] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <span>Continue with Google</span>
          </button>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#DCE4DF]"></div>
            <span className="flex-shrink mx-3 text-[11px] font-mono text-[#52615D] uppercase tracking-wider">
              or with email
            </span>
            <div className="flex-grow border-t border-[#DCE4DF]"></div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#334155]">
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs font-semibold text-[#086B57] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#52615D]">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#52615D] hover:text-[#14213D] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] bg-[#086B57] text-white text-xs sm:text-sm font-bold hover:bg-[#065444] transition-colors shadow-sm disabled:opacity-50 min-h-[46px] cursor-pointer"
            >
              <span>{loading ? 'Signing in…' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs border-t border-[#DCE4DF]">
            <p className="text-[#52615D]">
              New to LearnML?{' '}
              <Link to="/signup" className="font-bold text-[#086B57] hover:underline">
                Create an account
              </Link>
            </p>

            <button
              type="button"
              onClick={handleGuest}
              className="inline-flex items-center gap-1.5 font-bold text-[#52615D] hover:text-[#14213D] cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
              <span>Continue as Guest</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
