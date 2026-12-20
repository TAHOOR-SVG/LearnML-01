import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  FileText,
  History,
  Info,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import { LearnMLLogo } from '../assets/LearnMLLogo';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { ProgressIndicator } from './ui/DesignSystem';
import { LearningReportModal } from './LearningReportModal';

export function Navbar() {
  const { completedCount, totalSteps } = useUnifiedProgress();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  const primaryLinks = [
    ['/', 'Home'],
    ['/learn', 'Learn'],
    ['/experiments', 'Activities'],
    ['/playground', 'Playground'],
    ['/train', 'Train'],
    ['/quiz', 'Practice'],
  ] as const;

  const isMoreRoute =
    location.pathname.startsWith('/history') ||
    location.pathname.startsWith('/about') ||
    location.pathname.startsWith('/recap');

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
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          {/* Left: Open-book logo + LearnML wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-extrabold text-[19px] tracking-tight text-[#14213D] whitespace-nowrap shrink-0"
          >
            <LearnMLLogo className="w-7 h-7 shrink-0" />
            <span>LearnML</span>
          </Link>

          {/* Center: Single-line primary navigation */}
          <nav
            className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-semibold text-[#334155]"
            aria-label="Main menu"
          >
            {primaryLinks.map(([path, label]) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
                className={({ isActive }) =>
                  `py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    isActive
                      ? 'text-[#086B57] border-[#086B57] font-bold'
                      : 'border-transparent hover:text-[#14213D]'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Progress Indicator + Compact More menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            <ProgressIndicator
              completed={completedCount}
              total={totalSteps}
              to="/recap"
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
                  aria-label="Additional tools and information"
                  className="absolute right-0 mt-2 w-56 rounded-[14px] border border-[#DCE4DF] bg-white p-1.5 shadow-[0_10px_28px_rgba(20,33,61,0.08)] z-50 space-y-0.5"
                >
                  <Link
                    to="/history"
                    role="menuitem"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                  >
                    <History className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                    <span>Experiment History</span>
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
                  <Link
                    to="/recap"
                    role="menuitem"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                  >
                    <Sparkles className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                    <span>Progress Recap</span>
                  </Link>
                  <div className="my-1 border-t border-[#DCE4DF]" />
                  <Link
                    to="/about"
                    role="menuitem"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] hover:text-[#086B57]"
                  >
                    <Info className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                    <span>About &amp; Datasets</span>
                  </Link>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] text-[#14213D] cursor-pointer"
              aria-label="Toggle navigation menu"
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
          <div className="md:hidden border-t border-[#DCE4DF] bg-white px-4 py-3 space-y-1">
            {[
              ...primaryLinks,
              ['/history', 'Experiment History'] as const,
              ['/recap', 'Progress Recap'] as const,
              ['/about', 'About & Datasets'] as const,
            ].map(([path, label]) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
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
          </div>
        ) : null}
      </header>

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}
