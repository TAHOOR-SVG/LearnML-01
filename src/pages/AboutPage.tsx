import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  Code2,
  Database,
  FlaskConical,
  LineChart,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { usePageTitle } from '../hooks/usePageTitle';
import { AboutEcosystemIllustration } from '../assets/AboutEcosystemIllustration';
import { CreatorSignature } from '../assets/CreatorSignature';
import { CertificatePreviewCard } from './certificates/CertificatePreviewCard';
import { BittyMascot } from '../brand/BittyMascot';

const FLOW_STAGES = [
  {
    num: '01',
    title: 'Examples',
    desc: 'Begin with everyday scenarios—handwritten digits, spam messages, and small spreadsheets—before introducing notation.',
    icon: Database,
    to: '/learn',
  },
  {
    num: '02',
    title: 'Learning',
    desc: 'Adjust sliders, trace gradients, and step through Python notebooks directly in the browser without local setup.',
    icon: BookOpen,
    to: '/visualise',
  },
  {
    num: '03',
    title: 'Patterns',
    desc: 'Discover how weights, decision boundaries, and loss curves emerge naturally as models inspect training data.',
    icon: LineChart,
    to: '/studio',
  },
  {
    num: '04',
    title: 'Predictions',
    desc: 'Evaluate accuracy, inspect mistakes transparently, and test genuine predictions on unseen inputs.',
    icon: FlaskConical,
    to: '/experiments',
  },
];

const DIFFERENTIATORS = [
  {
    title: 'See it before you code it',
    desc: 'Visual intuition comes first. Explore interactive geometry and live data points before writing a single line of Python.',
    icon: LineChart,
  },
  {
    title: 'Learn by experimenting',
    desc: 'Every parameter slider, handwritten stroke, and studio experiment updates immediately so cause and effect stay clear.',
    icon: FlaskConical,
  },
  {
    title: 'Beginner-friendly explanations',
    desc: 'Plain English concepts, thoughtful analogies, and optional Hinglish tutoring keep difficult topics welcoming.',
    icon: BookOpen,
  },
  {
    title: 'Browser-native practice',
    desc: 'Run Python via Pyodide and train real models inside ML Studio without terminal configuration or server delays.',
    icon: Code2,
  },
];

export const AboutPage: React.FC = () => {
  usePageTitle(
    'About Learnbit',
    'Making Machine Learning easier to understand. Learn about the philosophy, workflow, certification model, and creator behind Learnbit.',
  );

  const { firebaseUser } = useAuth();
  const [activeStage, setActiveStage] = useState(3);
  const [replayCount, setReplayCount] = useState(0);
  const [datasetsOpen, setDatasetsOpen] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setActiveStage(3);
      return;
    }
    setActiveStage(0);
    const t1 = window.setTimeout(() => setActiveStage(1), 450);
    const t2 = window.setTimeout(() => setActiveStage(2), 950);
    const t3 = window.setTimeout(() => setActiveStage(3), 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [replayCount]);

  return (
    <div className="space-y-12 md:space-y-20 pb-6 md:pb-10">
      {/* 1. Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-1 sm:pt-6">
        <div className="lg:col-span-6 space-y-5">
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            About Learnbit
          </p>
          <h1 className="text-[32px] sm:text-[50px] lg:text-[58px] font-extrabold tracking-[-0.03em] text-[#141329] leading-[1.08]">
            Meet Learnbit.
            <br />
            <span className="editorial-accent font-normal text-[36px] sm:text-[52px] lg:text-[60px] text-[#6842FA]">
              Master it, bit by bit.
            </span>
          </h1>
          <p className="text-[14.5px] sm:text-[17px] text-[#334155] leading-relaxed max-w-lg">
            Learning something new doesn&apos;t have to feel overwhelming. Learnbit breaks complex concepts into small, interactive experiences that you can explore at your own pace.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
            <Link
              to={firebaseUser ? '/learn' : '/signup'}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-[12px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <span>{firebaseUser ? 'Continue Learning' : 'Start Learning'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <a
              href="#our-story"
              className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#6842FA] text-sm font-semibold text-[#141329] hover:text-[#6842FA] transition-colors"
            >
              Read the Story
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-2.5 max-w-[460px] w-full mx-auto lg:max-w-none">
          <AboutEcosystemIllustration activeStage={activeStage} />
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-[11px] sm:text-xs font-mono text-[#52615D]">
              Interactive learning loop
            </p>
            <button
              type="button"
              onClick={() => setReplayCount((c) => c + 1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#DCE4DF] bg-white hover:border-[#6842FA] text-[11px] sm:text-xs font-mono font-semibold text-[#141329] cursor-pointer transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3 text-[#6842FA]" aria-hidden="true" />
              <span>Replay flow</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Meet Bitty, your learning buddy */}
      <section className="rounded-[22px] border border-[#E4E0F0] bg-[#F1EDFF]/60 p-6 sm:p-8 flex flex-col md:flex-row items-center gap-6 sm:gap-8 shadow-sm">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[20px] bg-white border border-[#D2C6FC] flex items-center justify-center p-3 shrink-0 shadow-sm">
          <BittyMascot expression="happy" size="lg" className="w-full h-full object-contain" />
        </div>
        <div className="space-y-2 text-center md:text-left flex-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            Official Learning Companion
          </p>
          <h2 className="font-serif text-[26px] sm:text-[32px] leading-tight text-[#141329]">
            Meet Bitty, your learning buddy.
          </h2>
          <p className="text-sm sm:text-[15px] text-[#363450] leading-relaxed max-w-xl">
            Bitty turns every lesson into approachable bites. Whether you need a gentle hint on a Python snippet, a visual walkthrough of gradient descent, or encouragement during practice questions, Bitty is always there to guide you patiently.
          </p>
        </div>
      </section>

      {/* 3. The Story */}
      <section
        id="our-story"
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-t border-[#DCE4DF] pt-12 sm:pt-16 scroll-mt-24"
      >
        <div className="lg:col-span-7 space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            The Story
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] leading-[1.1] text-[#141329]">
            It started with a simple question.
          </h2>
          <div className="space-y-4 text-[15px] sm:text-[16px] text-[#334155] leading-relaxed max-w-2xl">
            <p>
              Why does learning Machine Learning so often feel harder than the ideas themselves? Most beginners are handed dense notation or scattered tutorials long before they get to watch how a model actually finds patterns.
            </p>
            <p>
              Learnbit is designed to reverse that order. By starting with intuition, letting you manipulate algorithms directly, and bringing Python and model training together inside one clean browser workspace, concepts click faster and stay with you.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5">
          <figure className="rounded-[20px] border border-[#E4E0F0] bg-[#FCFAF6] p-6 sm:p-8 space-y-3">
            <blockquote className="font-serif text-xl sm:text-2xl leading-snug text-[#141329]">
              “When you can see a model adapt right in front of you, Machine Learning stops feeling mysterious and starts making sense.”
            </blockquote>
            <figcaption className="text-xs font-mono text-[#6842FA] font-semibold">
              — Design principle behind Learnbit
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 3. 4-Stage Learning Flow Timeline */}
      <section className="space-y-7 border-t border-[#DCE7E2] pt-12 sm:pt-16">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B5B] font-semibold">
            How It Connects
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] leading-[1.1] text-[#14213D]">
            From examples to predictions.
          </h2>
          <p className="text-sm sm:text-base text-[#52615D]">
            Four connected stages carry you naturally from exploring concrete examples to testing predictions yourself.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FLOW_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <Link
                key={stage.num}
                to={firebaseUser ? stage.to : '/login'}
                className="group rounded-[18px] border border-[#DCE7E2] bg-white hover:border-[#086B5B] p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#086B5B]">
                      {stage.num}. {stage.title}
                    </span>
                    <div className="w-8 h-8 rounded-[9px] bg-[#EDF7F2] border border-[#DCE7E2] flex items-center justify-center">
                      <Icon className="w-4 h-4 text-[#086B5B]" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-[#52615D] leading-relaxed">{stage.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#086B5B]">
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Open Assessment & Certification Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-t border-[#DCE4DF] pt-12 sm:pt-16">
        <div className="lg:col-span-6 space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            Open Certification
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] leading-[1.1] text-[#141329]">
            Learn anywhere. Prove it here.
          </h2>
          <p className="text-sm sm:text-base text-[#334155] leading-relaxed max-w-lg">
            Understanding matters more than where you learned it. Study through the full Learnbit curriculum at your own pace, or jump straight into the final assessment whenever you are ready.
          </p>
          <p className="text-xs sm:text-sm text-[#52615D] leading-relaxed max-w-lg">
            Learners who score 80% or higher on the timed assessment earn a minimalist, verifiable Learnbit certificate.
          </p>
          <div className="pt-1">
            <Link
              to="/certificates"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#6842FA] text-sm font-semibold text-[#141329] hover:text-[#6842FA] transition-colors"
            >
              <Award className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
              <span>Explore Certifications</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-[#FCFAF6] p-4 sm:p-6 shadow-sm">
            <CertificatePreviewCard
              recipientName="Mulla Tahoor Irfan"
              courseTitle="Machine Learning Foundations and Applications"
              issuedAt="2026-12-21T00:00:00.000Z"
              scorePercent={94}
              isSample={true}
              showQr={false}
            />
          </div>
        </div>
      </section>

      {/* 5. What Makes Learnbit Different */}
      <section className="space-y-7 border-t border-[#DCE4DF] pt-12 sm:pt-16">
        <div className="space-y-2 max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            What Sets It Apart
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] leading-[1.1] text-[#141329]">
            Built around genuine comprehension.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DIFFERENTIATORS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-[18px] border border-[#DCE4DF] bg-white p-6 flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-[12px] bg-[#F1EDFF] border border-[#D2C6FC] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#141329]">{item.title}</h3>
                  <p className="text-sm text-[#52615D] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Meet the Creator */}
      <section className="space-y-7 border-t border-[#DCE4DF] pt-12 sm:pt-16">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            Independent Creator
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] leading-[1.1] text-[#141329]">
            Meet the creator.
          </h2>
        </div>

        <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-6 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-8 items-start">
          <div className="w-20 h-20 rounded-[16px] bg-[#F1EDFF] border border-[#D2C6FC] flex items-center justify-center shrink-0">
            <span className="font-serif text-[32px] leading-none text-[#6842FA]">MTI</span>
          </div>

          <div className="space-y-4 flex-1 min-w-0">
            <div className="space-y-1">
              <h3 className="text-2xl font-extrabold text-[#141329]">Mulla Tahoor Irfan</h3>
              <p className="text-sm font-semibold text-[#6842FA]">
                Creator &amp; Developer of Learnbit
              </p>
              <p className="text-xs text-[#52615D]">
                Electronics &amp; Computer Science Student · University of Mumbai
              </p>
            </div>

            <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed max-w-2xl">
              Learnbit is independently built and maintained to help learners develop genuine intuition for Machine Learning—combining clear pedagogy, visual math labs, in-browser Python practice, and privacy-respecting assessment design.
            </p>

            <div className="pt-1 space-y-1">
              <CreatorSignature className="h-9 w-auto" strokeColor="#141329" />
              <p className="text-[11px] font-mono text-[#52615D]">Creator &amp; Developer, Learnbit</p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Final CTA + Collapsible Datasets & Model Limitations */}
      <section className="space-y-6 border-t border-[#DCE4DF] pt-12 sm:pt-16">
        <div className="rounded-[22px] border border-[#DCE4DF] bg-[#FCFAF6] px-6 py-10 sm:px-12 sm:py-12 text-center space-y-4">
          <h2 className="font-serif text-[32px] sm:text-[42px] leading-[1.1] text-[#141329]">
            The best way to understand it is to try it.
          </h2>
          <p className="text-sm sm:text-base text-[#334155] max-w-lg mx-auto">
            Step into a visual sandbox, run a Python notebook, or test your knowledge whenever you feel ready.
          </p>
          <div className="pt-1">
            <Link
              to={firebaseUser ? '/learn' : '/signup'}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-[12px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <span>{firebaseUser ? 'Open Learning Workspace' : 'Start Learning Free'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="rounded-[16px] border border-[#DCE4DF] bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setDatasetsOpen((v) => !v)}
            aria-expanded={datasetsOpen}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#FCFAF6] transition-colors"
          >
            <span className="inline-flex items-center gap-3 text-sm font-bold text-[#141329]">
              <ShieldCheck className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
              <span>Datasets &amp; Model Limitations</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#52615D] transition-transform ${datasetsOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {datasetsOpen && (
            <div className="px-5 pb-5 pt-2 border-t border-[#DCE4DF] space-y-2.5 text-xs text-[#334155] leading-relaxed">
              <p>
                <strong>MNIST Handwritten Digits</strong> — Used to power the Digit Recognition Lab and compact browser neural network model.
              </p>
              <p>
                <strong>UCI SMS Spam Collection</strong> — Public benchmark corpus used for illustrating text classification and spam detection.
              </p>
              <p>
                <strong>MovieLens</strong> — Referenced for demonstrating content-based cosine similarity over genre vectors in the interactive movie recommender.
              </p>
              <p>
                <strong>Synthetic Educational Datasets</strong> — Small labeled datasets designed specifically for interactive ML Studio experiments and visualisers.
              </p>
              <p className="text-[#52615D] pt-1">
                <strong>Limitations:</strong> Browser-executed models prioritize speed and clarity over production scale. Optional Ask Bitty responses support study and should always be verified against tests and concepts.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
