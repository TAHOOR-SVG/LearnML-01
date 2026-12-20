import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Cpu,
  Film,
  FlaskConical,
  MessageSquareWarning,
  PenTool,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  ActivityCard,
  PageHeader,
  PrimaryLinkButton,
} from '../components/ui/DesignSystem';
import {
  ExperienceModeToggle,
  GuidedWalkthrough,
} from '../components/ui/GuidedWalkthrough';
import { useExperienceMode } from '../hooks/useExperienceMode';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';

export function ExploreHubPage() {
  const { isGuided } = useExperienceMode();
  const { journey } = useUnifiedProgress();
  const doneSet = new Set(journey.completedStepIds);

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Explore Interactive Labs"
        titleBefore="See Machine Learning"
        titleAccent="in action"
        subtitle="Try real-life experiments, step through algorithm visualisations, or shape decision boundaries directly in your browser."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <GuidedWalkthrough
              id="explore-hub"
              heading="Explore Hub"
              steps={[
                {
                  title: 'Start with a real-life example',
                  body: 'If you are new to Machine Learning, open Handwritten Digits first. Draw a number and watch a real neural network score it.',
                  tip: 'No coding or math background is needed to understand the experiments.',
                },
                {
                  title: 'Step through visualisations',
                  body: 'Open Algorithm Visualisers to watch concepts like Linear Regression, KNN, and Neural Networks move one step at a time.',
                },
                {
                  title: 'Switch modes anytime',
                  body: 'Guided Mode keeps screens calm and beginner-friendly. Switch to Free Exploration whenever you want every slider, formula, and advanced control.',
                },
              ]}
            />
            <ExperienceModeToggle compact />
          </div>
        }
      />

      {/* Recommended Beginner Start */}
      <section className="rounded-[18px] border border-[#BCD2C7] bg-[#F4F9F6] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57]">
            Recommended starting point
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#14213D]">
            New to ML? Start with Handwritten Digits
          </h2>
          <p className="text-sm text-[#334155] leading-relaxed">
            Draw a digit from 0 to 9 and see how a trained network converts pixels into predictions in under a minute.
          </p>
        </div>
        <PrimaryLinkButton to="/experiments/digit-recognition" size="md">
          <span>Try Digit Lab</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </PrimaryLinkButton>
      </section>

      {/* Group 1: Real-Life Experiments */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#14213D]">
              Real-Life Experiments
            </h2>
            <p className="text-sm text-[#52615D]">
              Hands-on models running directly on your device.
            </p>
          </div>
          <Link
            to="/experiments"
            className="text-xs font-semibold text-[#086B57] hover:underline whitespace-nowrap inline-flex items-center gap-1"
          >
            <span>All experiments</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ActivityCard
            to="/experiments/digit-recognition"
            meta="Neural Network"
            title="Handwritten Digits"
            description="Draw a number and watch a real network classify your 28×28 strokes."
            accent="peach"
            done={doneSet.has('digits')}
            recommended={!doneSet.has('digits')}
            icon={<PenTool className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/experiments/spam-detection"
            meta="Naive Bayes"
            title="SMS Spam Detector"
            description="Test messages and see which words push the spam probability up or down."
            accent="lavender"
            done={doneSet.has('spam')}
            icon={<MessageSquareWarning className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/experiments/movie-recommendation"
            meta="Cosine Similarity"
            title="Movie Recommender"
            description="Pick a film and explore how genre similarity surfaces close matches."
            accent="yellow"
            done={doneSet.has('movies')}
            icon={<Film className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>

      {/* Group 2: Visualisers & Math Lab */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#14213D]">
            Algorithm Visualisers &amp; Mathematics
          </h2>
          <p className="text-sm text-[#52615D]">
            Interactive animations showing how algorithms actually think and learn.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ActivityCard
            to="/visualise"
            meta="15 Visualisers"
            title="Algorithm Visualisation Studio"
            description="Step through Linear Regression, KNN, Decision Trees, Neural Networks, Attention, and more."
            accent="mint"
            icon={<Sparkles className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/visualise/mathematics"
            meta="Interactive Math"
            title="Mathematics Lab"
            description="See vectors, slopes, gradients, matrices, and probability visually without dense theory."
            accent="blue"
            icon={<Calculator className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>

      {/* Group 3: Playgrounds & Practice */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#14213D]">
            Playgrounds &amp; First Classifier
          </h2>
          <p className="text-sm text-[#52615D]">
            Place data points yourself and watch model predictions change immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ActivityCard
            to="/playground"
            meta="Interactive Canvas"
            title="KNN Playground"
            description="Add points, change the number of neighbours (K), and watch the boundary shift live."
            accent="pink"
            done={doneSet.has('classifier')}
            icon={<Sliders className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/train"
            meta="Beginner Trainer"
            title="Train Your First Model"
            description="Label apples and oranges by weight and colour to train a simple classifier."
            accent="mint"
            icon={<Cpu className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>

      {/* Subtle shortcut strip in Free Exploration or ready-to-build learners */}
      <section className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] text-[#086B57] flex items-center justify-center shrink-0">
            <FlaskConical className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#14213D]">
              Ready to build with your own data?
            </p>
            <p className="text-xs text-[#52615D]">
              {isGuided
                ? 'Jump into Build to follow a calm 5-step workflow using an example dataset or your own CSV.'
                : 'Open the full No-Code ML Studio to compare 14 algorithms, tune pipelines, and export predictions.'}
            </p>
          </div>
        </div>
        <Link
          to="/studio"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] text-xs font-bold text-[#14213D] min-h-[44px] whitespace-nowrap shrink-0"
        >
          <span>Go to Build</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
