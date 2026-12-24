import { Instagram } from "../seo/Answers";
import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LearnbitLogo } from '../brand/LearnbitLogo';
import { BRAND_CONFIG } from '../brand/BrandConfig';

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
    pathname.startsWith('/certificates/final-exam') ||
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
    <footer className="hidden md:block border-t border-[#E4E0F0] bg-white mt-14 no-print">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-6">
          {/* Left: Brand */}
          <div className="md:col-span-5 space-y-3">
            <Link to="/" aria-label="Learnbit Home" className="inline-flex items-center">
              <LearnbitLogo variant="horizontal" size="sm" />
            </Link>
            <p className="text-xs font-mono uppercase tracking-wider text-[#6842FA] font-semibold">
              {BRAND_CONFIG.tagline}
            </p>
            <p className="text-sm text-[#5C5A76] leading-relaxed max-w-sm">
              An independent, self-paced platform for mastering Machine Learning bit by bit through interactive lessons, visual experiments, and real Python projects.
            </p>
            <Instagram />
          </div>

          {/* Middle: Quick Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#5C5A76]">
              Quick Links
            </h3>
            <ul className="space-y-2 text-sm font-medium text-[#363450]">
              <li>
                <Link to="/" className="hover:text-[#6842FA] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/learn" className="hover:text-[#6842FA] transition-colors">
                  Learn
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-[#6842FA] transition-colors">
                  Explore
                </Link>
              </li>
              <li>
                <Link to="/studio" className="hover:text-[#6842FA] transition-colors">
                  Build
                </Link>
              </li>
              <li>
                <Link to="/progress" className="hover:text-[#6842FA] transition-colors">
                  My Progress
                </Link>
              </li>
            </ul>
          </div>

          {/* Right: Information */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#5C5A76]">
              Information
            </h3>
            <ul className="space-y-2 text-sm font-medium text-[#363450]">
              <li>
                <Link to="/about" className="hover:text-[#6842FA] transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#6842FA] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li><Link to="/refunds" className="hover:text-[#6842FA]">Refunds &amp; delivery</Link></li>
              <li><Link to="/contact" className="hover:text-[#6842FA]">Contact</Link></li>
              <li>
                <Link to="/terms" className="hover:text-[#6842FA] transition-colors">
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <Link to="/verify" className="hover:text-[#6842FA] transition-colors">
                  Verify Certificate
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-[#E4E0F0] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#5C5A76]">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#141329] font-semibold">
            Guides:
          </span>
          <Link to="/machine-learning" className="hover:text-[#6842FA] transition-colors">
            Machine Learning
          </Link>
          <Link to="/machine-learning-syllabus" className="hover:text-[#6842FA] transition-colors">
            Syllabus
          </Link>
          <Link to="/machine-learning-experiments" className="hover:text-[#6842FA] transition-colors">
            Experiments
          </Link>
          <Link to="/machine-learning-certification" className="hover:text-[#6842FA] transition-colors">
            Certification
          </Link>
          <Link to="/python-for-machine-learning" className="hover:text-[#6842FA] transition-colors">
            Python for ML
          </Link>
          <Link to="/ai-and-machine-learning" className="hover:text-[#6842FA] transition-colors">
            AI vs ML
          </Link>
        </div>

        <div className="mt-4 pt-4 border-t border-[#E4E0F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#5C5A76]">
          <p>© {year} Learnbit. Created by Tahoor Mulla.</p>
          <p className="font-mono text-[11px] text-[#5C5A76]">Independent educational project</p>
        </div>
      </div>
    </footer>
  );
};
