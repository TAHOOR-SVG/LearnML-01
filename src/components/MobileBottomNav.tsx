import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Cpu,
  FileText,
  FlaskConical,
  HelpCircle,
  History,
  Home,
  Info,
  MoreHorizontal,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { AccessibleDialog } from './AccessibleDialog';
import { LearningReportModal } from './LearningReportModal';

export const MobileBottomNav: React.FC = () => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const location = useLocation();

  const isMoreActive =
    location.pathname.startsWith('/playground') ||
    location.pathname.startsWith('/train') ||
    location.pathname.startsWith('/history') ||
    location.pathname.startsWith('/about') ||
    location.pathname.startsWith('/recap');

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? 'text-[#086B57]'
        : 'text-[#52615D] hover:text-[#14213D]'
    }`;

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#DCE4DF] bg-white/95 backdrop-blur-sm safe-bottom-pad no-print"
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
          <NavLink to="/quiz" className={navLinkClass}>
            <HelpCircle className="w-5 h-5" aria-hidden="true" />
            <span>Practice</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isMoreActive
                ? 'text-[#086B57]'
                : 'text-[#52615D] hover:text-[#14213D]'
            }`}
            aria-expanded={moreOpen}
            aria-label="More sections"
          >
            <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <AccessibleDialog
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More in LearnML"
      >
        <div className="flex flex-col gap-2">
          <Link
            to="/playground"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#DCE4DF] hover:bg-[#E8F6F0] text-sm font-semibold text-[#14213D] min-h-[44px]"
          >
            <Sliders className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <p>KNN Playground</p>
              <p className="text-xs text-[#52615D] font-normal">
                Drop red &amp; blue dots and watch decision boundaries shift
              </p>
            </div>
          </Link>
          <Link
            to="/train"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#DCE4DF] hover:bg-[#E8F6F0] text-sm font-semibold text-[#14213D] min-h-[44px]"
          >
            <Cpu className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <p>Train Your First Model</p>
              <p className="text-xs text-[#52615D] font-normal">
                Classify apples and oranges with live decision lines
              </p>
            </div>
          </Link>
          <Link
            to="/history"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#DCE4DF] hover:bg-[#E8F6F0] text-sm font-semibold text-[#14213D] min-h-[44px]"
          >
            <History className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <p>Experiment History</p>
              <p className="text-xs text-[#52615D] font-normal">
                Compare saved runs and export CSV logs
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setReportOpen(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 hover:bg-[#E8F6F0] text-sm font-semibold text-[#14213D] min-h-[44px] text-left cursor-pointer"
          >
            <FileText className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <p>Learning Report (PDF)</p>
              <p className="text-xs text-[#52615D] font-normal">
                Download or print your personal learning summary
              </p>
            </div>
          </button>
          <Link
            to="/recap"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#DCE4DF] hover:bg-[#E8F6F0] text-sm font-semibold text-[#14213D] min-h-[44px]"
          >
            <Sparkles className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <p>Progress Recap</p>
              <p className="text-xs text-[#52615D] font-normal">
                Overview of completed steps across all labs
              </p>
            </div>
          </Link>
          <Link
            to="/about"
            onClick={() => setMoreOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-[12px] border border-[#DCE4DF] hover:bg-[#E8F6F0] text-sm font-semibold text-[#14213D] min-h-[44px]"
          >
            <Info className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            <div>
              <p>About &amp; Datasets</p>
              <p className="text-xs text-[#52615D] font-normal">
                Project credits, datasets, and QR links
              </p>
            </div>
          </Link>
        </div>
      </AccessibleDialog>

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
};
