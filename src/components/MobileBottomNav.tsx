import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  FlaskConical,
  HelpCircle,
  Home,
  Info,
  MoreHorizontal,
  Sliders,
} from 'lucide-react';
import { AccessibleDialog } from './AccessibleDialog';

export const MobileBottomNav: React.FC = () => {
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  const isMoreActive =
    location.pathname.startsWith('/quiz') ||
    location.pathname.startsWith('/about');

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? 'text-[#2563EB]'
        : 'text-slate-600 hover:text-[#0F172A]'
    }`;

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-sm safe-bottom-pad"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-5 items-center h-14 px-1">
          <NavLink to="/" end className={navLinkClass}>
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>Home</span>
          </NavLink>
          <NavLink to="/learn" className={navLinkClass}>
            <BookOpen className="w-5 h-5" aria-hidden="true" />
            <span>Learn</span>
          </NavLink>
          <NavLink to="/experiments" className={navLinkClass}>
            <FlaskConical className="w-5 h-5" aria-hidden="true" />
            <span>Labs</span>
          </NavLink>
          <NavLink to="/playground" className={navLinkClass}>
            <Sliders className="w-5 h-5" aria-hidden="true" />
            <span>Playground</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              isMoreActive
                ? 'text-[#2563EB]'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
            aria-expanded={moreOpen}
            aria-label="More navigation links"
          >
            <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <AccessibleDialog
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More Sections"
      >
        <div className="flex flex-col gap-2">
          <Link
            to="/quiz"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#0F172A] min-h-[44px]"
          >
            <HelpCircle className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
            <div>
              <p>Knowledge Quiz</p>
              <p className="text-xs text-slate-500 font-normal">
                Check your understanding of ML foundations
              </p>
            </div>
          </Link>
          <Link
            to="/about"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#0F172A] min-h-[44px]"
          >
            <Info className="w-5 h-5 text-[#0D9488]" aria-hidden="true" />
            <div>
              <p>About Project</p>
              <p className="text-xs text-slate-500 font-normal">
                Project details and data sources
              </p>
            </div>
          </Link>
        </div>
      </AccessibleDialog>
    </>
  );
};
