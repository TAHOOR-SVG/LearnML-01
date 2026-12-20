import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { NotFoundIllustrationSvg } from '../assets/ExperimentIllustrations';
import { ExperimentPanel, PrimaryLinkButton } from '../components/ui/DesignSystem';
import { usePageTitle } from '../hooks/usePageTitle';

export const NotFoundPage: React.FC = () => {
  usePageTitle('Page Not Found', 'The requested LearnML page could not be found.');

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-10 px-4">
      <ExperimentPanel className="max-w-md w-full text-center flex flex-col items-center space-y-4">
        <NotFoundIllustrationSvg />
        <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
          HTTP 404
        </p>
        <h1 className="text-2xl font-extrabold text-[#14213D]">
          Page <span className="editorial-accent">not found.</span>
        </h1>
        <p className="text-sm text-[#334155] leading-relaxed">
          That route does not exist in LearnML. Return to the homepage or jump
          straight into an interactive experiment.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <PrimaryLinkButton to="/">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back Home</span>
          </PrimaryLinkButton>
          <Link
            to="/experiments"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-sm font-bold text-[#14213D] hover:border-[#086B57] transition-colors min-h-[44px]"
          >
            <Compass className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <span>Explore Experiments</span>
          </Link>
        </div>
      </ExperimentPanel>
    </div>
  );
};
