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
  <footer className="border-t border-[#DCE4DF] bg-white mt-14 no-print">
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
        <Link to="/experiments" className="hover:text-[#086B57] transition-colors">
          Activities
        </Link>
        <Link to="/playground" className="hover:text-[#086B57] transition-colors">
          Playground
        </Link>
        <Link to="/train" className="hover:text-[#086B57] transition-colors">
          Train
        </Link>
        <Link to="/learn" className="hover:text-[#086B57] transition-colors">
          Learn
        </Link>
        <Link to="/quiz" className="hover:text-[#086B57] transition-colors">
          Practice
        </Link>
        <Link to="/history" className="hover:text-[#086B57] transition-colors">
          History
        </Link>
        <Link to="/about" className="hover:text-[#086B57] transition-colors">
          About
        </Link>
      </div>
    </div>
  </footer>
);
