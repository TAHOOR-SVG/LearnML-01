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
  <footer className="border-t border-slate-200 bg-white mt-16">
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
      <div className="flex items-start gap-3">
        <LearnMLLogo className="w-7 h-7 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-[#0F172A]">
            LearnML — See It. Train It. Test It.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Student Internship Project · Task 02: How Machines Learn · Developed by Mulla Tahoor Irfan
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
        <Link to="/learn" className="hover:text-[#2563EB] transition-colors">
          Learn
        </Link>
        <Link to="/experiments" className="hover:text-[#2563EB] transition-colors">
          Experiments
        </Link>
        <Link to="/playground" className="hover:text-[#2563EB] transition-colors">
          Playground
        </Link>
        <Link to="/about" className="hover:text-[#2563EB] transition-colors">
          About
        </Link>
      </div>
    </div>
  </footer>
);
