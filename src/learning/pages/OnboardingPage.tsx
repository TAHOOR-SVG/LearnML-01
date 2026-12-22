import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Compass,
  Globe2,
  Sparkles,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { CURRICULUM_MODULES_META } from '../curriculum';
import { useAcademyProgress } from '../hooks/useAcademyProgress';
import { generateDeterministicRoadmap } from '../services/curriculumStorage';
import type {
  ExperienceLevel,
  LearningLanguage,
  LearningObjectiveGoal,
  LearningPreferenceStyle,
  OnboardingPreferences,
} from '../types/curriculum';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  ResultPanel,
  SecondaryButton,
} from '../../components/ui/DesignSystem';

const EXPERIENCE_OPTIONS: {
  id: ExperienceLevel;
  title: string;
  desc: string;
}[] = [
  {
    id: 'beginner',
    title: 'Complete beginner',
    desc: 'Zero coding or ML background—start from plain-English intuition and visuals.',
  },
  {
    id: 'familiar',
    title: 'Know basic ML concepts',
    desc: 'Heard of supervised learning or accuracy—ready for math intuition and data pipelines.',
  },
  {
    id: 'python-data',
    title: 'Know Python & basic data',
    desc: 'Comfortable reading loops and arrays—jump straight into data splits, preprocessing & algorithms.',
  },
  {
    id: 'practitioner',
    title: 'Student / practitioner brushing up',
    desc: 'Already know basics—focus on evaluation traps, deep learning, NLP/Vision, GenAI, RL, and MLOps.',
  },
];

const OBJECTIVE_OPTIONS: {
  id: LearningObjectiveGoal;
  title: string;
  desc: string;
}[] = [
  {
    id: 'understand-ml',
    title: 'Understand how ML & AI actually work',
    desc: 'Curious learner wanting crystal-clear mental models without hype.',
  },
  {
    id: 'college-exams',
    title: 'Prepare for college exams & coursework',
    desc: 'Focus on definitions, formulas, worked numbers, and evaluation metrics.',
  },
  {
    id: 'internships-interviews',
    title: 'Prepare for internships & ML interviews',
    desc: 'Emphasis on precision/recall trade-offs, leakage, drift, and architecture accuracy.',
  },
  {
    id: 'build-projects',
    title: 'Build practical ML projects',
    desc: 'Hands-on training studio, preprocessing hygiene, and deployment workflows.',
  },
  {
    id: 'data-scientist',
    title: 'Transition toward Data Science & Analytics',
    desc: 'Tabular datasets, statistical metrics, feature cleaning, and clustering.',
  },
  {
    id: 'improve-skills',
    title: 'Sharpen modern Deep Learning, NLP & GenAI fluency',
    desc: 'Bridge classical ML cleanly to Transformers, RAG, Vision, and RL.',
  },
];

const STYLE_OPTIONS: { id: LearningPreferenceStyle; label: string }[] = [
  { id: 'visual', label: 'Visual simulations & diagrams' },
  { id: 'practical', label: 'Hands-on browser labs' },
  { id: 'math', label: 'Math & formulas explained step by step' },
  { id: 'coding', label: 'Python snippets with output traces' },
  { id: 'balanced', label: 'Balanced mix of all styles' },
];

export const OnboardingPage: React.FC = () => {
  usePageTitle(
    'Personalise Your Learning Path',
    'Optional 6-step setup to customise your starting module, study pace, language, and interactive roadmap.',
  );

  const navigate = useNavigate();
  const { onboarding, saveOnboarding } = useAcademyProgress();

  const [step, setStep] = useState(1);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    onboarding.experienceLevel,
  );
  const [objective, setObjective] = useState<LearningObjectiveGoal>(
    onboarding.objective,
  );
  const [dailyMinutes, setDailyMinutes] = useState<number>(
    onboarding.dailyMinutes || 20,
  );
  const [language, setLanguage] = useState<LearningLanguage>(
    onboarding.language,
  );
  const [styles, setStyles] = useState<LearningPreferenceStyle[]>(
    onboarding.styles.length > 0 ? onboarding.styles : ['balanced'],
  );

  const draftPrefs: OnboardingPreferences = useMemo(
    () => ({
      completed: false,
      skipped: false,
      experienceLevel,
      objective,
      dailyMinutes,
      language,
      styles,
      updatedAtIso: '',
    }),
    [experienceLevel, objective, dailyMinutes, language, styles],
  );

  const roadmap = useMemo(
    () => generateDeterministicRoadmap(draftPrefs, CURRICULUM_MODULES_META),
    [draftPrefs],
  );

  const toggleStyle = (styleId: LearningPreferenceStyle) => {
    setStyles((prev) => {
      if (styleId === 'balanced') return ['balanced'];
      const filtered = prev.filter((s) => s !== 'balanced');
      if (filtered.includes(styleId)) {
        const next = filtered.filter((s) => s !== styleId);
        return next.length > 0 ? next : ['balanced'];
      }
      return [...filtered, styleId];
    });
  };

  const handleSkip = () => {
    saveOnboarding({
      ...draftPrefs,
      completed: false,
      skipped: true,
    });
    navigate('/learn');
  };

  const handleBeginJourney = () => {
    saveOnboarding({
      ...draftPrefs,
      completed: true,
      skipped: false,
    });
    navigate(`/learn/${roadmap.recommendedStartModuleId}/${roadmap.firstLessonId}`);
  };

  const handleSaveToHub = () => {
    saveOnboarding({
      ...draftPrefs,
      completed: true,
      skipped: false,
    });
    navigate('/learn');
  };

  const startMeta = CURRICULUM_MODULES_META.find(
    (m) => m.id === roadmap.recommendedStartModuleId,
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6 anim-fade-lift">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/learn"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Learning Academy</span>
        </Link>
        <button
          type="button"
          onClick={handleSkip}
          className="text-xs font-semibold text-[#52615D] hover:text-[#14213D] underline cursor-pointer"
        >
          Skip setup &amp; explore all 16 modules →
        </button>
      </div>

      <PageHeader
        kicker={`Step ${step} of 6 · Optional Learning Setup`}
        titleBefore="Build your personal"
        titleAccent="roadmap"
        subtitle="Answer a few quick questions so Learnbit highlights the best starting module, weekly pace, and labs for you."
      />

      {/* Step progress strip */}
      <div className="grid grid-cols-6 gap-1.5" aria-label={`Onboarding step ${step} of 6`}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setStep(n)}
            aria-label={`Jump to step ${n}`}
            className={`h-2 rounded-full transition-colors cursor-pointer ${
              n <= step ? 'bg-[#086B57]' : 'bg-[#DCE4DF]'
            }`}
          />
        ))}
      </div>

      <ExperimentPanel className="space-y-5">
        {step === 1 ? (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-[#14213D]">
              1. How familiar are you with Machine Learning right now?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {EXPERIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExperienceLevel(opt.id)}
                  className={`text-left p-4 rounded-[14px] border transition-colors cursor-pointer space-y-1 ${
                    experienceLevel === opt.id
                      ? 'border-[#086B57] bg-[#E8F6F0]/75 ring-1 ring-[#086B57]/25'
                      : 'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57]'
                  }`}
                >
                  <p className="text-sm font-bold text-[#14213D]">{opt.title}</p>
                  <p className="text-xs text-[#334155] leading-relaxed">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-[#14213D]">
              2. What brings you to Learnbit?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OBJECTIVE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setObjective(opt.id)}
                  className={`text-left p-4 rounded-[14px] border transition-colors cursor-pointer space-y-1 ${
                    objective === opt.id
                      ? 'border-[#086B57] bg-[#E8F6F0]/75 ring-1 ring-[#086B57]/25'
                      : 'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57]'
                  }`}
                >
                  <p className="text-sm font-bold text-[#14213D]">{opt.title}</p>
                  <p className="text-xs text-[#334155] leading-relaxed">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-[#14213D]">
              3. How many minutes a day feels comfortable?
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[10, 20, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDailyMinutes(mins)}
                  className={`p-3.5 rounded-[12px] border text-center cursor-pointer transition-colors ${
                    dailyMinutes === mins
                      ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25] font-extrabold'
                      : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
                  }`}
                >
                  <Clock className="w-4 h-4 mx-auto mb-1 text-[#086B57]" aria-hidden="true" />
                  <p className="font-mono text-base font-bold tabular-nums">{mins}m</p>
                  <p className="text-[11px] text-[#52615D]">per day</p>
                </button>
              ))}
            </div>
            <p className="text-xs text-[#334155]">
              At {dailyMinutes} min/day (~{dailyMinutes * 7} min/week), you can complete the full{' '}
              {CURRICULUM_MODULES_META.length}-module curriculum in roughly{' '}
              <strong className="text-[#14213D]">{roadmap.estimatedWeeks} weeks</strong>.
            </p>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-[#14213D]">
              4. Choose your reading language
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`text-left p-4 rounded-[14px] border cursor-pointer space-y-1 ${
                  language === 'en'
                    ? 'border-[#086B57] bg-[#E8F6F0]/75'
                    : 'border-[#DCE4DF] bg-[#F9FAF7]'
                }`}
              >
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#14213D]">
                  <Globe2 className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                  <span>Clear English</span>
                </div>
                <p className="text-xs text-[#334155]">
                  Complete curriculum written in crisp, beginner-friendly English.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setLanguage('hinglish')}
                className={`text-left p-4 rounded-[14px] border cursor-pointer space-y-1 ${
                  language === 'hinglish'
                    ? 'border-[#086B57] bg-[#E8F6F0]/75'
                    : 'border-[#DCE4DF] bg-[#F9FAF7]'
                }`}
              >
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#14213D]">
                  <Globe2 className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                  <span>Hinglish (Roman Hindi + English ML terms)</span>
                </div>
                <p className="text-xs text-[#334155]">
                  Warm conversational Hinglish explanations on core chapters, with automatic English fallback everywhere else.
                </p>
              </button>
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-[#14213D]">
              5. How do you learn best? (Select one or more)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STYLE_OPTIONS.map((opt) => {
                const active = styles.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleStyle(opt.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-between gap-2 px-4 py-3 rounded-[12px] border text-xs sm:text-sm font-semibold cursor-pointer ${
                      active
                        ? 'border-[#086B57] bg-[#E8F6F0] text-[#075447]'
                        : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {step === 6 ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Your Personalised Roadmap Ready</span>
            </div>

            <ResultPanel tone="mint" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#086B57] font-bold">
                    Recommended Starting Module
                  </p>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#14213D]">
                    {startMeta?.number} · {startMeta?.title}
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-[8px] border border-[#BCD2C7] bg-white font-mono text-xs font-bold text-[#14213D]">
                  ~{roadmap.estimatedWeeks} weeks · {roadmap.weeklyMinutes} min/wk
                </span>
              </div>

              <ul className="space-y-1.5 text-xs sm:text-sm text-[#14213D]">
                {roadmap.rationale.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Compass className="w-4 h-4 text-[#086B57] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 border-t border-[#BCD2C7] space-y-2">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                  Paired Hands-On Labs &amp; Revision Plan
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {roadmap.practicalActivities.map((act) => (
                    <div key={act.route} className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5 text-xs">
                      <p className="font-bold text-[#14213D]">{act.title}</p>
                      <p className="text-[#52615D] mt-0.5">{act.reason}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs font-mono text-[#075447]">
                  Revision cadence: {roadmap.revisionFrequencyLabel}
                </p>
              </div>
            </ResultPanel>

            <div className="flex flex-wrap items-center gap-3">
              <PrimaryButton size="lg" onClick={handleBeginJourney}>
                <span>Begin My Journey</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </PrimaryButton>
              <SecondaryButton size="lg" onClick={handleSaveToHub}>
                View Full 16-Module Hub
              </SecondaryButton>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between pt-3 border-t border-[#DCE4DF]">
          <SecondaryButton
            size="sm"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </SecondaryButton>
          {step < 6 ? (
            <PrimaryButton size="sm" onClick={() => setStep((s) => Math.min(6, s + 1))}>
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </PrimaryButton>
          ) : null}
        </div>
      </ExperimentPanel>
    </div>
  );
};
