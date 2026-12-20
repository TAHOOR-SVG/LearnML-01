import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LearnMLLogo } from '../assets/LearnMLLogo';

export const ScrollRestoration: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

export const Footer: React.FC = () => (
  <footer className="border-t border-[#DCE4DF] bg-white mt-8 md:mt-14 pb-20 md:pb-0 no-print">
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
      <div className="flex items-start gap-3">
        <LearnMLLogo className="w-6 h-6 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-extrabold text-[#14213D]">
            LearnML — How Machines Learn
          </p>
          <p className="mt-1 text-xs text-[#52615D]">
            Student Internship Project · AI &amp; Machine Learning Internship (InAmigos Foundation, Task 02) · Mulla Tahoor Irfan
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#334155]">
        <Link to="/" className="hover:text-[#086B57] transition-colors">
          Home
        </Link>
        <Link to="/learn" className="hover:text-[#086B57] transition-colors">
          Learn
        </Link>
        <Link to="/explore" className="hover:text-[#086B57] transition-colors">
          Explore
        </Link>
        <Link to="/studio" className="hover:text-[#086B57] transition-colors">
          Build
        </Link>
        <Link to="/progress" className="hover:text-[#086B57] transition-colors">
          My Progress
        </Link>
        <Link to="/about" className="hover:text-[#086B57] transition-colors">
          About
        </Link>
      </div>
    </div>
  </footer>
);
