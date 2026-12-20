import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Cpu,
  HelpCircle,
  History,
  Sliders,
} from 'lucide-react';
import { labs } from '../components/Studio';
import {
  DigitExperimentSvg,
  MovieExperimentSvg,
  SpamExperimentSvg,
} from '../assets/ExperimentIllustrations';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { ActivityCard, PageHeader } from '../components/ui/DesignSystem';

const labStepIds = ['digits', 'spam', 'movies'] as const;
const labAccents = [
  {
    bg: 'bg-[#E8F6F0]',
    border: 'border-[#BCD2C7]',
    tag: 'text-[#086B57]',
  },
  {
    bg: 'bg-[#FFF0E3]',
    border: 'border-[#E8C5AB]',
    tag: 'text-[#B45309]',
  },
  {
    bg: 'bg-[#F0EBFF]',
    border: 'border-[#CEC2EF]',
    tag: 'text-[#5B21B6]',
  },
];

const EXPERIMENT_TITLES = [
  'Can AI read your handwriting?',
  'Can a machine spot spam?',
  'What should you watch next?',
] as const;

export function ExperimentsPage() {
  usePageTitle(
    'Choose your experiment',
    'Discover how machines understand images, messages and preferences.',
  );

  const { journey } = useUnifiedProgress();

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Hands-On Labs"
        titleBefore="Choose your"
        titleAccent="experiment."
        subtitle="Discover how machines understand images, messages and preferences."
      />

      {/* Three Balanced Lab Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {labs.map(([path, name, _title, desc, algo], i) => {
          const Art = [
            DigitExperimentSvg,
            SpamExperimentSvg,
            MovieExperimentSvg,
          ][i];
          const done = journey.completedStepIds.includes(labStepIds[i]);
          const accent = labAccents[i];
          const cardTitle = EXPERIMENT_TITLES[i];

          return (
            <Link
              key={path}
              to={`/experiments/${path}`}
              className="group rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 hover:-translate-y-0.5 hover:border-[#086B57] transition-all flex flex-col justify-between gap-4 shadow-[0_2px_10px_rgba(20,33,61,0.03)]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-[8px] border text-xs font-mono font-bold ${accent.bg} ${accent.border} ${accent.tag}`}
                  >
                    0{i + 1} · {name}
                  </span>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#087F5B]">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Done
                    </span>
                  ) : null}
                </div>

                <Art className="w-full h-auto" />

                <div className="space-y-1.5">
                  <h2 className="text-lg font-extrabold text-[#14213D] group-hover:text-[#086B57] transition-colors">
                    {cardTitle}
                  </h2>
                  <p className="text-sm text-[#334155] leading-relaxed">
                    {desc}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#DCE4DF] flex items-center justify-between text-xs font-mono font-semibold">
                <span className="text-[#52615D]">{algo}</span>
                <span className="inline-flex items-center gap-1 text-[#086B57] group-hover:translate-x-0.5 transition-transform">
                  <span>{done ? 'Revisit lab' : 'Open lab'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Supporting Sandboxes & Learning Tools */}
      <section aria-label="Additional learning labs" className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#14213D]">
          More ways to <span className="editorial-accent">experiment</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ActivityCard
            to="/playground"
            meta="Sandbox · K-Nearest Neighbors"
            title="Interactive KNN Playground"
            description="Place red and blue points, toggle K=1 to 9, and run interactive challenges."
            accent="blue"
            icon={<Sliders className="w-5 h-5" aria-hidden="true" />}
            done={journey.completedStepIds.includes('classifier')}
          />
          <ActivityCard
            to="/train"
            meta="Sandbox · Custom Classifier"
            title="Train Your First Model"
            description="Collect fruit examples, watch gradient descent epochs learn a boundary, and test mislabeling."
            accent="yellow"
            icon={<Cpu className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn"
            meta="Lessons · Visual Guide"
            title="Understand the Basics"
            description="Walk through training data, splits, overfitting, and accuracy vs precision."
            accent="mint"
            icon={<BookOpen className="w-5 h-5" aria-hidden="true" />}
            done={journey.completedStepIds.includes('basics')}
          />
          <ActivityCard
            to="/quiz"
            meta="Assessment · Quick 5 / Full 10"
            title="Test Your Knowledge"
            description="Check your intuition on real ML concepts with instant feedback."
            accent="pink"
            icon={<HelpCircle className="w-5 h-5" aria-hidden="true" />}
            done={journey.completedStepIds.includes('quiz')}
          />
        </div>
        <div>
          <ActivityCard
            to="/history"
            meta="Notebook · Saved Runs & PDF"
            title="Experiment History & Learning Report"
            description="Inspect saved predictions from every lab, compare runs side by side, or export your PDF report."
            accent="mint"
            icon={<History className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>
    </div>
  );
}
