import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  Code2,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  Github,
  LineChart,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { usePageTitle } from '../hooks/usePageTitle';
import { getPlatformStats } from '../utils/platformStats';
import { AboutEcosystemIllustration } from '../assets/AboutEcosystemIllustration';
import { AuthNotebookIllustration } from '../assets/AuthNotebookIllustration';

const LIVE_URL = 'https://ml-learn.netlify.app/';
const GITHUB_PROFILE_URL = 'https://github.com/TAHOOR-SVG';
const GITHUB_REPO_URL = 'https://github.com/TAHOOR-SVG/LearnML-01';

const STAGE_LINKS = [
  {
    num: '01',
    label: 'LEARN',
    title: 'Clear concepts first',
    desc: 'Short, structured lessons built around plain language, analogies, and visual intuition.',
    to: '/learn',
    icon: BookOpen,
  },
  {
    num: '02',
    label: 'VISUALISE',
    title: 'Watch algorithms think',
    desc: 'Adjust learning rates, neighbors, boundaries, and gradients directly on interactive canvases.',
    to: '/visualise',
    icon: LineChart,
  },
  {
    num: '03',
    label: 'EXPERIMENT',
    title: 'Test real predictions',
    desc: 'Draw digits, inspect spam detection scores, and explore movie recommendations live.',
    to: '/experiments',
    icon: FlaskConical,
  },
  {
    num: '04',
    label: 'CODE',
    title: 'Practise in Python',
    desc: 'Run real Python exercises and guided notebooks right in your browser without setup.',
    to: '/build/python',
    icon: Code2,
  },
  {
    num: '05',
    label: 'BUILD',
    title: 'Train your own models',
    desc: 'Use ML Studio to upload a CSV, train, evaluate, compare, and inspect model behavior.',
    to: '/studio',
    icon: Cpu,
  },
];

export const AboutPage: React.FC = () => {
  usePageTitle(
    'About LearnML',
    'Making Machine Learning make sense. Discover the story, interactive ecosystem, and independent creator behind LearnML.',
  );

  const { firebaseUser } = useAuth();
  const navigate = useNavigate();
  const stats = useMemo(() => getPlatformStats(), []);

  const [activeStage, setActiveStage] = useState(3);
  const [replayCount, setReplayCount] = useState(0);
  const [techOpen, setTechOpen] = useState(false);
  const [datasetsOpen, setDatasetsOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrCodes, setQrCodes] = useState<{ live?: string; repo?: string }>({});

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

  useEffect(() => {
    if (!qrOpen || qrCodes.live) return;
    let active = true;
    Promise.all([
      QRCode.toDataURL(LIVE_URL, { width: 180, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } }),
      QRCode.toDataURL(GITHUB_REPO_URL, { width: 180, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } }),
    ])
      .then(([live, repo]) => {
        if (active) setQrCodes({ live, repo });
      })
      .catch(() => {
        // Ignore QR generation errors
      });
    return () => {
      active = false;
    };
  }, [qrOpen, qrCodes.live]);

  const handleStageNavigate = (targetRoute: string) => {
    if (firebaseUser) {
      navigate(targetRoute);
    } else {
      navigate('/login', { state: { from: targetRoute } });
    }
  };

  const showcaseFeatures = [
    {
      title: 'Structured ML Academy',
      detail: `${stats.modules} modules and ${stats.lessons} bite-sized lessons written for genuine clarity.`,
      icon: BookOpen,
    },
    {
      title: 'Interactive Visualisations',
      detail: `${stats.visualisers} algorithm sandboxes with live sliders, loss curves, and geometry.`,
      icon: LineChart,
    },
    {
      title: 'No-Code ML Studio',
      detail: 'Load sample data or your own CSV, train models in-browser, and compare results.',
      icon: Cpu,
    },
    {
      title: 'Python Coding Playground',
      detail: `${stats.codingExercises} interactive Python exercises powered by browser-side Pyodide.`,
      icon: Terminal,
    },
    {
      title: 'Guided Projects',
      detail: `${stats.guidedProjects} step-by-step ML projects from data preparation to evaluation.`,
      icon: Compass,
    },
    {
      title: 'Ask LearnML AI Tutor',
      detail: 'Context-aware tutor for English and Hinglish explanations, hints, and code help.',
      icon: MessageSquare,
    },
    {
      title: 'Intelligent Quizzes',
      detail: 'Curated concept checks plus optional AI-generated practice tailored by topic.',
      icon: Award,
    },
    {
      title: 'Mock Interview Practice',
      detail: 'Calm educational Q&A practice across ML fundamentals and college viva prep.',
      icon: Sparkles,
    },
    {
      title: 'Personal Progress Sync',
      detail: 'Track completed lessons, bookmarks, notes, and saved projects in your account.',
      icon: TrendingUp,
    },
  ];

  const differentiators = [
    {
      title: 'See it before you code it',
      desc: 'Build visual intuition with interactive charts and live predictions before diving into Python syntax or equations.',
      icon: LineChart,
    },
    {
      title: 'Learn by experimenting',
      desc: 'Every parameter slider, drawn digit, and dataset edit responds immediately so you discover cause and effect firsthand.',
      icon: FlaskConical,
    },
    {
      title: 'Beginner-friendly explanations',
      desc: 'Plain language, everyday analogies, and optional Hinglish explanations keep complex ideas approachable.',
      icon: BookOpen,
    },
    {
      title: 'Practical, hands-on workflows',
      desc: 'Move naturally from reading a concept to training a model in ML Studio or testing code inside guided notebooks.',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-20 sm:space-y-24 pb-8">
      {/* 1. Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-2 sm:pt-6">
        <div className="lg:col-span-6 space-y-5">
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            About LearnML
          </p>
          <h1 className="text-[40px] sm:text-[56px] lg:text-[64px] font-extrabold tracking-[-0.03em] text-[#14213D] leading-[1.04]">
            Making Machine Learning
            <br />
            <span className="editorial-accent font-normal text-[46px] sm:text-[64px] lg:text-[74px]">
              make sense.
            </span>
          </h1>
          <p className="text-[15px] sm:text-[17px] text-[#334155] leading-relaxed max-w-lg">
            An independent learning space built to turn abstract formulas and intimidating code into visual intuition, hands-on experiments, and practical confidence.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={firebaseUser ? '/learn' : '/signup'}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors"
            >
              <span>{firebaseUser ? 'Continue Learning' : 'Start Learning'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <a
              href="#our-approach"
              className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-sm font-semibold text-[#14213D] hover:text-[#086B57] transition-colors"
            >
              Discover Our Approach
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-2.5">
          <AboutEcosystemIllustration activeStage={activeStage} />
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-mono text-[#52615D]">
              Interactive workflow preview
            </p>
            <button
              type="button"
              onClick={() => setReplayCount((c) => c + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-mono font-semibold text-[#14213D] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3 text-[#086B57]" aria-hidden="true" />
              <span>Replay flow</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. The Story */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-t border-[#DCE4DF] pt-14 sm:pt-16">
        <div className="lg:col-span-7 space-y-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            The Story
          </p>
          <h2 className="font-serif text-[36px] sm:text-[44px] leading-[1.08] text-[#14213D]">
            Why I built LearnML.
          </h2>
          <div className="space-y-4 text-[15px] sm:text-[16px] text-[#334155] leading-relaxed max-w-2xl">
            <p>
              Learning Machine Learning often feels unnecessarily complicated. Beginners are surrounded by disconnected tutorials, intimidating mathematics, and complex setup steps before they ever understand how a model actually learns.
            </p>
            <p>
              LearnML was built to change that experience. Instead of forcing learners to memorise formulas first, it invites them to see patterns, interact with real models, experiment freely, practise Python, and gradually build genuine understanding.
            </p>
            <p>
              Every part of the platform is designed around one simple belief: when you can see an idea in motion, test it with your own hands, and ask questions along the way, Machine Learning stops feeling intimidating and starts making sense.
            </p>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-6">
            <AuthNotebookIllustration />
          </div>
        </div>
      </section>

      {/* 3. The Learning Experience (5 connected clickable stages) */}
      <section id="our-approach" className="space-y-7 border-t border-[#DCE4DF] pt-14 sm:pt-16 scroll-mt-24">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            The Learning Experience
          </p>
          <h2 className="font-serif text-[36px] sm:text-[44px] leading-[1.08] text-[#14213D]">
            From curiosity to creation.
          </h2>
          <p className="text-sm sm:text-base text-[#52615D]">
            Five connected stages guide you smoothly from understanding a single concept to building working Machine Learning workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {STAGE_LINKS.map((stage) => {
            const Icon = stage.icon;
            return (
              <button
                key={stage.num}
                type="button"
                onClick={() => handleStageNavigate(stage.to)}
                className="group text-left rounded-[16px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-[#086B57]">
                      {stage.num} · {stage.label}
                    </span>
                    <div className="w-8 h-8 rounded-[9px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
                      <Icon className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#14213D] group-hover:text-[#086B57] transition-colors">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-[#52615D] leading-relaxed">
                      {stage.desc}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#086B57]">
                  <span>{firebaseUser ? 'Open stage' : 'Sign in to explore'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Platform Showcase */}
      <section className="space-y-7 border-t border-[#DCE4DF] pt-14 sm:pt-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
              Platform Showcase
            </p>
            <h2 className="font-serif text-[36px] sm:text-[44px] leading-[1.08] text-[#14213D]">
              Everything you need to get started.
            </h2>
          </div>
          <p className="text-xs font-mono text-[#52615D]">
            {stats.lessons} lessons · {stats.visualisers} visualisers · {stats.glossaryTerms} glossary terms
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {showcaseFeatures.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 space-y-3"
              >
                <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#14213D]">{feat.title}</h3>
                  <p className="text-sm text-[#52615D] leading-relaxed">{feat.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. What Makes LearnML Different */}
      <section className="space-y-7 border-t border-[#DCE4DF] pt-14 sm:pt-16">
        <div className="space-y-2 max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            Our Philosophy
          </p>
          <h2 className="font-serif text-[36px] sm:text-[44px] leading-[1.08] text-[#14213D]">
            Built around how you learn.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {differentiators.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-[16px] border border-[#DCE4DF] bg-white p-6 flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-[12px] bg-[#F4F9F6] border border-[#BCD2C7] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#14213D]">{item.title}</h3>
                  <p className="text-sm text-[#52615D] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Meet the Developer */}
      <section className="space-y-7 border-t border-[#DCE4DF] pt-14 sm:pt-16">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            Independent Creator
          </p>
          <h2 className="font-serif text-[36px] sm:text-[44px] leading-[1.08] text-[#14213D]">
            Meet the developer.
          </h2>
        </div>

        <div className="rounded-[20px] border border-[#DCE4DF] bg-white p-6 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-8 items-start">
          {/* Illustrated TM Monogram (no fake photography) */}
          <div className="w-24 h-24 rounded-[18px] bg-[#14213D] border border-[#14213D] flex flex-col items-center justify-center shrink-0 shadow-[0_6px_18px_rgba(20,33,61,0.12)]">
            <span className="font-serif text-[38px] leading-none text-[#C4EF91]">TM</span>
          </div>

          <div className="space-y-4 flex-1 min-w-0">
            <div className="space-y-1">
              <h3 className="text-2xl font-extrabold text-[#14213D]">
                Mulla Tahoor Irfan
              </h3>
              <p className="text-sm font-semibold text-[#086B57]">
                Third Year – Electronics &amp; Computer Science
              </p>
              <p className="text-xs text-[#52615D]">
                Anjuman-I-Islam&apos;s Kalsekar Technical Campus · University of Mumbai
              </p>
            </div>

            <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed max-w-2xl">
              I am an Electronics and Computer Science student focused on building practical, well-designed software that makes technical learning more approachable. LearnML brings together interactive visualisation, browser-based Machine Learning, and clean product engineering to help fellow students understand complex ideas with confidence.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={GITHUB_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-xs font-semibold transition-colors"
              >
                <Github className="w-4 h-4" aria-hidden="true" />
                <span>GitHub Profile</span>
              </a>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-[#14213D] text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <span>Project Repository</span>
              </a>
              <button
                type="button"
                onClick={() => setQrOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] text-[#52615D] text-xs font-semibold cursor-pointer transition-colors"
              >
                <span>{qrOpen ? 'Hide QR codes' : 'Show QR codes'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${qrOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {qrOpen ? (
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                {qrCodes.live ? (
                  <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-center space-y-2">
                    <img src={qrCodes.live} alt="QR code for LearnML live site" className="w-28 h-28 mx-auto rounded-[6px]" />
                    <p className="text-[11px] font-mono text-[#52615D]">Live LearnML App</p>
                  </div>
                ) : null}
                {qrCodes.repo ? (
                  <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-center space-y-2">
                    <img src={qrCodes.repo} alt="QR code for LearnML GitHub repository" className="w-28 h-28 mx-auto rounded-[6px]" />
                    <p className="text-[11px] font-mono text-[#52615D]">GitHub Repository</p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 7. Project Origin */}
      <section className="space-y-4 border-t border-[#DCE4DF] pt-14 sm:pt-16">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
          Project Origin
        </p>
        <h2 className="font-serif text-[32px] sm:text-[38px] leading-[1.12] text-[#14213D]">
          Where it began.
        </h2>
        <p className="text-[15px] text-[#334155] leading-relaxed max-w-2xl">
          LearnML began as an educational Machine Learning project created during my internship journey with InAmigos Foundation. What started as a focused internship assignment has since evolved into an independent, continuously expanding learning platform designed for students who want to genuinely understand how Machine Learning works.
        </p>
      </section>

      {/* 8. Technology & Transparency */}
      <section className="space-y-5 border-t border-[#DCE4DF] pt-14 sm:pt-16">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            Technology &amp; Transparency
          </p>
          <h2 className="font-serif text-[32px] sm:text-[38px] leading-[1.12] text-[#14213D]">
            Behind the experience.
          </h2>
        </div>

        <div className="space-y-3">
          {/* Expandable Tech Stack */}
          <div className="rounded-[16px] border border-[#DCE4DF] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setTechOpen((v) => !v)}
              aria-expanded={techOpen}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F9FAF7] transition-colors"
            >
              <span className="inline-flex items-center gap-3 text-sm font-bold text-[#14213D]">
                <Code2 className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <span>Technical Stack</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#52615D] transition-transform ${techOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {techOpen ? (
              <div className="px-5 pb-5 pt-1 border-t border-[#DCE4DF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs text-[#334155]">
                <div>
                  <p className="font-mono font-bold uppercase tracking-wider text-[#086B57] mb-1">Interface</p>
                  <p>React 19, TypeScript, Vite 7, Tailwind CSS 4, Framer Motion, Lucide Icons</p>
                </div>
                <div>
                  <p className="font-mono font-bold uppercase tracking-wider text-[#086B57] mb-1">Visualisation &amp; Code</p>
                  <p>Three.js, Recharts, CodeMirror 6, PapaParse, SheetJS (xlsx), jsPDF, QRCode</p>
                </div>
                <div>
                  <p className="font-mono font-bold uppercase tracking-wider text-[#086B57] mb-1">Accounts &amp; AI</p>
                  <p>Firebase Authentication, Cloud Firestore, Express 5 / Netlify Functions, Google Gemini API</p>
                </div>
              </div>
            ) : null}
          </div>

          {/* Expandable Datasets & Citations */}
          <div className="rounded-[16px] border border-[#DCE4DF] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setDatasetsOpen((v) => !v)}
              aria-expanded={datasetsOpen}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F9FAF7] transition-colors"
            >
              <span className="inline-flex items-center gap-3 text-sm font-bold text-[#14213D]">
                <Database className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <span>Datasets, Citations &amp; Limitations</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#52615D] transition-transform ${datasetsOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {datasetsOpen ? (
              <div className="px-5 pb-5 pt-2 border-t border-[#DCE4DF] space-y-3 text-xs text-[#334155] leading-relaxed">
                <p>
                  <strong>MNIST Handwritten Digits</strong> — Used to power the Digit Recognition Lab and compact browser neural network model.
                </p>
                <p>
                  <strong>UCI SMS Spam Collection</strong> — Public benchmark corpus used for illustrating text classification and spam detection.
                </p>
                <p>
                  <strong>MovieLens</strong> — Referenced for demonstrating collaborative filtering and movie recommendation patterns.
                </p>
                <p>
                  <strong>Synthetic Educational Datasets</strong> — Clearly labeled small datasets generated specifically for interactive ML Studio experiments and algorithm visualisers.
                </p>
                <p className="text-[#52615D] pt-1">
                  <strong>Limitations:</strong> Browser-executed models prioritize speed and educational clarity over production scale. Optional Ask LearnML responses are generated by AI and should be treated as learning support rather than infallible authority.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 9. Final CTA Band */}
      <section
        className="rounded-[22px] border border-[#BCD2C7] bg-[#E8F6F0] px-6 py-12 sm:px-12 sm:py-14 text-center space-y-5"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(8,107,87,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(8,107,87,0.06) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        <h2 className="font-serif text-[36px] sm:text-[46px] leading-[1.08] text-[#14213D]">
          Ready to explore Machine Learning?
        </h2>
        <p className="text-sm sm:text-base text-[#334155] max-w-lg mx-auto">
          Start from the fundamentals, test algorithms visually, and build practical models at your own pace.
        </p>
        <div className="pt-1">
          <Link
            to={firebaseUser ? '/learn' : '/signup'}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-sm font-semibold transition-colors"
          >
            <span>{firebaseUser ? 'Continue Learning' : 'Create Your Account'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
};
