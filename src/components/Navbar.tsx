import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Compass,
  Cpu,
  FileText,
  Info,
  LifeBuoy,
  LogOut,
  Settings,
  User,
} from 'lucide-react';
import { LearnbitLogo } from '../brand/LearnbitLogo';
import { BittyMascot } from '../brand/BittyMascot';
import { useAuth } from '../services/AuthContext';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { useAskLearnML } from '../services/AskLearnMLContext';
import { ProgressIndicator } from './ui/DesignSystem';
import { ExperienceModeToggle } from './ui/GuidedWalkthrough';
import { LearningReportModal } from './LearningReportModal';
import { StudentNotificationBell } from './StudentNotificationBell';
import { getMobileHeaderMeta } from './mobile/mobileRoutes';
import { useMobileUI } from './mobile/MobileUIContext';

export function Navbar() {
  const { user, firebaseUser, logout } = useAuth();
  const { completedCount, totalSteps } = useUnifiedProgress();
  const { setIsOpen: setTutorOpen, setIsMinimized: setTutorMinimized } = useAskLearnML();
  const {
    headerTitleOverride,
    headerBackOverride,
    headerRightAction,
    hideGlobalMobileHeader,
  } = useMobileUI();
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const p = location.pathname;
  const mobileMeta = getMobileHeaderMeta(p, Boolean(user));
  const displayMobileTitle = headerTitleOverride || mobileMeta.title;
  const displayMobileBack = headerBackOverride || mobileMeta.backTo;

  const isFormalExamRoute = p.startsWith('/certificates/final-exam');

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

  const userInitial = (
    user?.displayName ||
    firebaseUser?.displayName ||
    firebaseUser?.email ||
    'S'
  )
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleSignOut = async () => {
    setMoreOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  useEffect(() => {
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

  if (isFormalExamRoute) {
    return null;
  }

  return (
    <>
      <header
        className={`${hideGlobalMobileHeader ? 'hidden md:block' : ''} sticky top-0 z-40 border-b border-[#E4E0F0] bg-[#FCFAF6]/95 backdrop-blur-sm safe-top-pad no-print`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setMoreOpen(false);
        }}
      >
        {/* MOBILE COMPACT APP BAR (56px) */}
        <div className="md:hidden h-14 px-3.5 flex items-center justify-between gap-2">
          {mobileMeta.mode === 'brand' ? (
            <>
              <Link
                to="/"
                aria-label="Learnbit Home"
                className="inline-flex items-center shrink-0 min-h-[44px]"
              >
                <LearnbitLogo variant="horizontal" size="xs" />
              </Link>

              {user ? (
                <div className="flex items-center gap-2 shrink-0">
                  <StudentNotificationBell />
                  <ProgressIndicator
                    completed={completedCount}
                    total={totalSteps}
                    to="/progress"
                  />
                  <Link
                    to="/profile"
                    aria-label="Open student profile"
                    className="w-9 h-9 rounded-full bg-[#141329] text-white text-xs font-bold inline-flex items-center justify-center shrink-0 ring-2 ring-[#F1EDFF] active:scale-95 transition-transform"
                  >
                    {userInitial}
                  </Link>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center px-3.5 min-h-[38px] rounded-[10px] border border-[#E4E0F0] bg-white text-[13px] font-semibold text-[#141329] active:bg-[#F5F2FB] whitespace-nowrap shrink-0"
                >
                  Sign In
                </Link>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => navigate(displayMobileBack)}
                  aria-label="Go back"
                  className="w-10 h-10 -ml-1.5 rounded-full inline-flex items-center justify-center text-[#141329] active:bg-[#F1EDFF] transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <span className="text-[15px] font-bold tracking-tight text-[#141329] truncate">
                  {displayMobileTitle}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {headerRightAction}
                {user && mobileMeta.showAskButton ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTutorMinimized(false);
                      setTutorOpen(true);
                    }}
                    aria-label="Ask Bitty"
                    title="Ask Bitty"
                    className="w-9 h-9 rounded-full bg-[#F1EDFF] text-[#6842FA] border border-[#D2C6FC] inline-flex items-center justify-center active:scale-95 transition-transform shrink-0 cursor-pointer"
                  >
                    <BittyMascot expression="happy" size={22} showSparkles={false} />
                  </button>
                ) : null}
                {!user && p !== '/login' && p !== '/signup' && p !== '/forgot-password' && p !== '/verify-email' && p !== '/reset-password' ? (
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-3 min-h-[36px] rounded-[9px] border border-[#E4E0F0] bg-white text-xs font-semibold text-[#141329] whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                ) : null}
              </div>
            </>
          )}
        </div>

        {/* DESKTOP NAVIGATION BAR */}
        <div className="hidden md:flex max-w-[1200px] mx-auto px-6 h-[72px] items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="Learnbit Home"
            className="inline-flex items-center shrink-0"
          >
            <LearnbitLogo variant="horizontal" size="sm" />
          </Link>

          <nav
            className="flex items-center gap-5 lg:gap-7 text-sm font-semibold text-[#363450]"
            aria-label="Main menu"
          >
            {primaryItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  item.active
                    ? 'text-[#6842FA] border-[#6842FA] font-bold'
                    : 'border-transparent hover:text-[#141329]'
                }`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <StudentNotificationBell />
                <ProgressIndicator
                  completed={completedCount}
                  total={totalSteps}
                  to="/progress"
                />

                <div ref={moreRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((o) => !o)}
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                      isMoreRoute || moreOpen
                        ? 'border-[#6842FA] bg-[#F1EDFF] text-[#6842FA]'
                        : 'border-[#E4E0F0] bg-white text-[#363450] hover:border-[#6842FA] hover:text-[#141329]'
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
                      className="absolute right-0 mt-2 w-64 rounded-[14px] border border-[#E4E0F0] bg-white p-2 shadow-[0_10px_28px_rgba(20,19,41,0.08)] z-50 space-y-1"
                    >
                      <div className="px-2 pt-1 pb-2 border-b border-[#E4E0F0]">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-[#5C5A76] font-semibold mb-1.5">
                          Experience Mode
                        </p>
                        <ExperienceModeToggle compact className="w-full justify-between" />
                      </div>

                      <Link
                        to="/train"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <Cpu className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>Train Your First Model</span>
                      </Link>
                      <Link
                        to="/learn/glossary"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <BookOpen className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>ML Glossary</span>
                      </Link>
                      <Link
                        to="/onboarding"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <Compass className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>Personalise Roadmap</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreOpen(false);
                          setReportOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA] text-left cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>Learning Report (PDF)</span>
                      </button>
                      <div className="my-1 border-t border-[#E4E0F0]" />
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <User className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>Student Profile</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <Settings className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>Account Settings</span>
                      </Link>
                      <Link
                        to="/support"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <LifeBuoy className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>Help &amp; Support</span>
                      </Link>
                      <Link
                        to="/about"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#141329] hover:bg-[#F1EDFF] hover:text-[#6842FA]"
                      >
                        <Info className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
                        <span>About Learnbit</span>
                      </Link>
                      <div className="my-1 border-t border-[#E4E0F0]" />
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
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-[10px] border border-[#E4E0F0] bg-white text-sm font-semibold text-[#141329] hover:border-[#6842FA] hover:text-[#6842FA] transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-[10px] bg-[#6842FA] text-white text-sm font-semibold hover:bg-[#522EE0] transition-colors whitespace-nowrap"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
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
