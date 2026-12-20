import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { LearnMLLogo } from '../assets/LearnMLLogo';
import {
  ArrowRight,
  Lock,
  Mail,
  User,
  Sparkles,
  AlertCircle,
  Eye,
  EyeOff,
  BrainCircuit,
  Compass,
} from 'lucide-react';

export const SignupPage: React.FC = () => {
  const { signup, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name || !email || !password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (!agreed) {
      setError('Please accept the privacy terms to continue.');
      return;
    }
    setLoading(true);
    try {
      await signup(email, password, name);
      navigate('/progress', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate('/progress', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Google sign-up could not be completed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1080px] mx-auto py-6 sm:py-10">
      <div className="bg-white rounded-[28px] border border-[#DCE4DF] shadow-[0_16px_50px_rgba(20,33,61,0.06)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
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
                <span>Student Cloud Account</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tracking-tight">
                Start your learning journey.
              </h2>
              <p className="text-sm text-[#52615D] leading-relaxed">
                Build practical machine learning understanding with interactive experiments, streaks, and cross-device sync.
              </p>
            </div>
          </div>

          {/* Educational SVG Illustration: KNN / Decision Boundary */}
          <div className="relative z-10 my-8 py-4 flex items-center justify-center">
            <svg
              viewBox="0 0 280 180"
              className="w-full max-w-[260px] h-auto text-[#086B57] drop-shadow-sm select-none"
              aria-label="Interactive classification clusters illustration"
            >
              {/* Decision region partition */}
              <rect x="25" y="25" width="115" height="130" rx="8" fill="#E8F6F0" opacity="0.6" />
              <rect x="145" y="25" width="115" height="130" rx="8" fill="#F4F9F6" opacity="0.6" />
              <line x1="140" y1="25" x2="140" y2="155" stroke="#086B57" strokeWidth="2" strokeDasharray="4 4" />

              {/* Class A: Mint green points */}
              <circle cx="60" cy="55" r="5.5" fill="#086B57" />
              <circle cx="85" cy="85" r="5.5" fill="#086B57" className="animate-pulse" />
              <circle cx="105" cy="45" r="5.5" fill="#086B57" />
              <circle cx="70" cy="115" r="5.5" fill="#086B57" />

              {/* Class B: Lime yellow points */}
              <circle cx="175" cy="75" r="5.5" fill="#94C66A" />
              <circle cx="215" cy="50" r="5.5" fill="#94C66A" className="animate-pulse" />
              <circle cx="190" cy="115" r="5.5" fill="#94C66A" />
              <circle cx="225" cy="100" r="5.5" fill="#94C66A" />

              {/* Boundary indicator */}
              <g transform="translate(95, 145)">
                <rect width="90" height="22" rx="5" fill="#FFFFFF" stroke="#BCD2C7" strokeWidth="1" />
                <text x="7" y="15" fontSize="9.5" fontFamily="monospace" fill="#086B57" fontWeight="bold">
                  boundary: 99.4%
                </text>
              </g>
            </svg>
          </div>

          <div className="relative z-10 text-xs text-[#52615D] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
            <span>Private by default · No third-party ad tracking</span>
          </div>
        </div>

        {/* Right ~50%: Compact Registration Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-5">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#14213D] tracking-tight">
              Create Your Account
            </h1>
            <p className="text-xs text-[#52615D]">
              Save learning progress, quiz attempts, and Python code across devices.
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
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-[12px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] hover:bg-[#E8F6F0] hover:border-[#086B57] transition-colors shadow-xs disabled:opacity-50 min-h-[44px] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <span>Sign up with Google</span>
          </button>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#DCE4DF]"></div>
            <span className="flex-shrink mx-3 text-[11px] font-mono text-[#52615D] uppercase tracking-wider">
              or register with email
            </span>
            <div className="flex-grow border-t border-[#DCE4DF]"></div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                Full Name
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#52615D]">
                  <User className="w-4 h-4" aria-hidden="true" />
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="w-full pl-10 pr-4 py-2 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>
            </div>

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
                  className="w-full pl-10 pr-4 py-2 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#52615D]">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 chars"
                    className="w-full pl-10 pr-9 py-2 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#52615D] hover:text-[#14213D] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                  Confirm Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#52615D]">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full pl-10 pr-4 py-2 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium placeholder-[#52615D]/60 focus:outline-none focus:border-[#086B57] focus:bg-white transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Terms and Privacy acknowledgment */}
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 rounded border-[#BCD2C7] text-[#086B57] focus:ring-[#086B57]"
              />
              <span className="text-[11px] text-[#52615D] leading-normal">
                I agree to the LearnML educational terms and acknowledge that learning data is stored securely.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] bg-[#086B57] text-white text-xs sm:text-sm font-bold hover:bg-[#065444] transition-colors shadow-sm disabled:opacity-50 min-h-[46px] cursor-pointer"
            >
              <span>{loading ? 'Creating account…' : 'Create Free Account'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <p className="pt-2 text-center text-xs text-[#52615D] border-t border-[#DCE4DF]">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#086B57] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
