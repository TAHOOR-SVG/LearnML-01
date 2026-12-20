import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

export const NotFoundPage: React.FC = () => {
  usePageTitle('Page Not Found', 'The requested LearnML page could not be found.');

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12">
      <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-6 sm:p-8 text-center">
        <p className="text-xs font-mono text-[#2563EB]">
          HTTP 404
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#0F172A]">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          That route does not exist in LearnML. Return to the homepage or jump straight into an interactive experiment.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back Home</span>
          </Link>
          <Link
            to="/experiments"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Explore Experiments</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
