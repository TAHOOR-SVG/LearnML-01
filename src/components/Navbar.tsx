import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  Compass,
  Cpu,
  FileText,
  Info,
  LogOut,
  Menu,
  Sparkles,
  User,
  Settings,
  X,
} from 'lucide-react';
import { LearnMLLogo } from '../assets/LearnMLLogo';
import { useAuth } from '../services/AuthContext';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { useExperienceMode } from '../hooks/useExperienceMode';
import { ProgressIndicator } from './ui/DesignSystem';
import { ExperienceModeToggle } from './ui/GuidedWalkthrough';
import { LearningReportModal } from './LearningReportModal';

export function Navbar() {
  const { user, logout } = useAuth();
  const { completedCount, totalSteps } = useUnifiedProgress();
  const { isGuided, toggleMode } = useExperienceMode();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const p = location.pathname;

  const isExploreActive =
    p.startsWith('/explore') ||
    p.startsWith('/experiments') ||
    p.startsWith('/visualise') ||
    p.startsWith('/playground') ||
    p.startsWith('/train');

  const isBuildActive = p.startsWith('/studio') || p.startsWith('/build');

  const isProgressActive =
    p.startsWith('/progress') ||
    p.startsWith('/history') ||
    p.startsWith('/quiz') ||
    p.startsWith('/recap') ||
    p.startsWith('/learn/bookmarks') ||
    p.startsWith('/learn/notes') ||
    p.startsWith('/learn/revision');

  const isLearnActive =
    p.startsWith('/learn') &&
    !p.startsWith('/learn/bookmarks') &&
    !p.startsWith('/learn/notes') &&
    !p.startsWith('/learn/revision');

  const isMoreRoute =
    p.startsWith('/about') ||
    p.startsWith('/onboarding') ||
    p.startsWith('/learn/glossary') ||
    p.startsWith('/profile') ||
    p.startsWith('/settings');

  const primaryItems = user
    ? [
        { path: '/', label: 'Home', active: p === '/' },
        { path: '/learn', label: 'Learn', active: isLearnActive },
        { path: '/explore', label: 'Explore', active: isExploreActive },
        { path: '/studio', label: 'Build', active: isBuildActive },
        { path: '/progress', label: 'My Progress', active: isProgressActive },
      ]
    : [
        { path: '/', label: 'Home', active: p === '/' },
        { path: '/about', label: 'About', active: p === '/about' },
      ];

  const handleSignOut = async () => {
    setMoreOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [moreOpen]);

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b border-[#DCE4DF] bg-white/95 backdrop-blur-xs no-print"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setMobileOpen(false);
            setMoreOpen(false);
          }
        }}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[68px] sm:h-[72px] flex items-center justify-between gap-4">
          {/* Left: Logo + Wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-extrabold text-[19px] tracking-tight text-[#14213D] whitespace-nowrap shrink-0"
          >
            <LearnMLLogo className="w-7 h-7 shrink-0" />
            <span>LearnML</span>
          </Link>

          {/* Center: Visitor (2 links) vs Authenticated (5 links) */}
          <nav
            className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-semibold text-[#334155]"
            aria-label="Main menu"
          >
            {primaryItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  item.active
                    ? 'text-[#086B57] border-[#086B57] font-bold'
                    : 'border-transparent hover:text-[#14213D]'
                }`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Visitor CTAs vs Authenticated progress + More menu */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <ProgressIndicator
                  completed={completedCount}
                  total={totalSteps}
                  to="/progress"
                />

                <div ref={moreRef} className="relative hidden md:block">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((o) => !o)}
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                      isMoreRoute || moreOpen
                        ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                        : 'border-[#DCE4DF] bg-white text-[#334155] hover:border-[#086B57] hover:text-[#14213D]'
                    }`}
                  >
                    <span>More</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        moreOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {moreOpen ? (
                    <div
                      role="menu"
                      aria-label="Mode, tools, and account"
                      className="absolute right-0 mt-2 w-64 rounded-[14px] border border-[#DCE4DF] bg-white p-2 shadow-[0_10px_28px_rgba(20,33,61,0.08)] z-50 space-y-1"
                    >
                      <div className="px-2 pt-1 pb-2 border-b border-[#DCE4DF]">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-[#52615D] font-semibold mb-1.5">
                          Experience Mode
                        </p>
                        <ExperienceModeToggle compact className="w-full justify-between" />
                      </div>

                      <Link
                        to="/train"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                      >
                        <Cpu className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>Train Your First Model</span>
                      </Link>
                      <Link
                        to="/learn/glossary"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                      >
                        <BookOpen className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>ML Glossary</span>
                      </Link>
                      <Link
                        to="/onboarding"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                      >
                        <Compass className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>Personalise Roadmap</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setReportOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57] text-left cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>Learning Report (PDF)</span>
                      </button>
                      <div className="my-1 border-t border-[#DCE4DF]" />
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                      >
                        <User className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>Student Profile</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                      >
                        <Settings className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>Account Settings</span>
                      </Link>
                      <Link
                        to="/about"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                      >
                        <Info className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                        <span>About LearnML</span>
                      </Link>
                      <div className="my-1 border-t border-[#DCE4DF]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="hidden md:flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-[10px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#14213D] hover:border-[#086B57] hover:text-[#086B57] transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-[10px] bg-[#14213D] text-white text-sm font-semibold hover:bg-[#086B57] transition-colors whitespace-nowrap"
                >
                  Get Started
                </Link>
              </div>
            )}

            <button
              type="button"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] text-[#14213D] cursor-pointer"
              aria-label={user ? 'Open menu and settings' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div className="md:hidden border-t border-[#DCE4DF] bg-white px-4 py-3.5 space-y-3 shadow-[0_8px_24px_rgba(20,33,61,0.08)]">
            {user ? (
              <>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#52615D] font-semibold">
                    Experience Mode
                  </p>
                  <button
                    type="button"
                    onClick={toggleMode}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] min-h-[44px] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      {isGuided ? (
                        <Compass className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                      )}
                      <span>{isGuided ? 'Guided Mode (Recommended)' : 'Free Exploration'}</span>
                    </span>
                    <span className="text-[#086B57] font-semibold">Switch</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1 border-t border-[#DCE4DF] pt-2">
                  {[
                    ['/profile', 'Student Profile'],
                    ['/settings', 'Account Settings'],
                    ['/learn/glossary', 'ML Glossary'],
                    ['/train', 'Train Your First Model'],
                    ['/onboarding', 'Personalise Roadmap'],
                    ['/about', 'About LearnML'],
                  ].map(([path, label]) => (
                    <NavLink
                      key={path}
                      to={path}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center px-3 py-2.5 rounded-[10px] text-sm font-semibold min-h-[44px] ${
                          isActive
                            ? 'bg-[#E8F6F0] text-[#086B57]'
                            : 'text-[#14213D] hover:bg-[#F9FAF7]'
                        }`
                      }
                    >
                      {label}
                    </NavLink>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setReportOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-[10px] text-sm font-semibold text-[#086B57] bg-[#E8F6F0]/60 min-h-[44px] text-left cursor-pointer"
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>Learning Report (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-[10px] text-sm font-semibold text-[#991B1B] hover:bg-[#FEF2F2] min-h-[44px] text-left cursor-pointer mt-1"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <NavLink
                  to="/"
                  end
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center px-3 py-2.5 rounded-[10px] text-sm font-semibold min-h-[44px] ${
                      isActive ? 'bg-[#E8F6F0] text-[#086B57]' : 'text-[#14213D] hover:bg-[#F9FAF7]'
                    }`
                  }
                >
                  Home
                </NavLink>
                <NavLink
                  to="/about"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center px-3 py-2.5 rounded-[10px] text-sm font-semibold min-h-[44px] ${
                      isActive ? 'bg-[#E8F6F0] text-[#086B57]' : 'text-[#14213D] hover:bg-[#F9FAF7]'
                    }`
                  }
                >
                  About
                </NavLink>
                <div className="pt-2 border-t border-[#DCE4DF] grid grid-cols-2 gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center min-h-[44px] rounded-[10px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#14213D]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center min-h-[44px] rounded-[10px] bg-[#14213D] text-white text-sm font-semibold"
                  >
                    Get Started
                  </Link>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </header>

      {user ? (
        <LearningReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </>
  );
}
