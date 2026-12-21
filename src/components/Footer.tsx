import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { LearnMLLogo } from '../assets/LearnMLLogo';

export const ScrollRestoration: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

function isFocusedWorkspace(pathname: string): boolean {
  return (
    pathname.startsWith('/studio/workspace') ||
    pathname.startsWith('/build/python') ||
    pathname.startsWith('/build/notebook') ||
    (pathname.startsWith('/visualise/') && pathname !== '/visualise')
  );
}

export const Footer: React.FC = () => {
  const { pathname } = useLocation();
  const year = new Date().getFullYear();

  if (isFocusedWorkspace(pathname)) {
    return null;
  }

  return (
    <footer className="border-t border-[#DCE4DF] bg-white mt-8 md:mt-14 pb-20 md:pb-0 no-print">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-6">
          {/* Left: Brand */}
          <div className="md:col-span-5 space-y-2.5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <LearnMLLogo className="w-6 h-6 shrink-0" />
              <span className="text-base font-extrabold tracking-tight text-[#14213D]">
                LearnML
              </span>
            </Link>
            <p className="text-xs font-mono uppercase tracking-wider text-[#086B57] font-semibold">
              See It. Understand It. Build It.
            </p>
            <p className="text-sm text-[#52615D] leading-relaxed max-w-sm">
              An independent, self-paced platform for exploring Machine Learning through interactive lessons, visual experiments, and real Python projects.
            </p>
          </div>

          {/* Middle: Quick Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#52615D]">
              Quick Links
            </h3>
            <ul className="space-y-2 text-sm font-medium text-[#334155]">
              <li>
                <Link to="/" className="hover:text-[#086B57] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/learn" className="hover:text-[#086B57] transition-colors">
                  Learn
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-[#086B57] transition-colors">
                  Explore
                </Link>
              </li>
              <li>
                <Link to="/studio" className="hover:text-[#086B57] transition-colors">
                  Build
                </Link>
              </li>
              <li>
                <Link to="/progress" className="hover:text-[#086B57] transition-colors">
                  My Progress
                </Link>
              </li>
            </ul>
          </div>

          {/* Right: Information */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#52615D]">
              Information
            </h3>
            <ul className="space-y-2 text-sm font-medium text-[#334155]">
              <li>
                <Link to="/about" className="hover:text-[#086B57] transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#086B57] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#086B57] transition-colors">
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/TAHOOR-SVG/LearnML-01"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#086B57] transition-colors"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-[#DCE4DF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#52615D]">
          <p>© {year} LearnML. Created by Tahoor Mulla.</p>
          <p className="font-mono text-[11px] text-[#64748B]">Independent educational project</p>
        </div>
      </div>
    </footer>
  );
};
