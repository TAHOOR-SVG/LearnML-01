import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  Layers,
  MoreHorizontal,
  RotateCcw,
  Search,
} from 'lucide-react';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  CURRICULUM_MODULES_META,
  resolveLegacyLessonRedirect,
  searchAcademyContent,
} from '../curriculum';
import { GLOSSARY_ENTRIES } from '../glossary/glossaryData';
import { useAcademyProgress } from '../hooks/useAcademyProgress';
import {
  generateDeterministicRoadmap,
  lessonCompositeKey,
} from '../services/curriculumStorage';
import { CumulativeFinalAssessment } from '../components/InteractiveExercises';
import type { ModuleMetadata } from '../types/curriculum';
import {
  ConfirmationDialog,
  ExperimentPanel,
  PageHeader,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
  Tabs,
} from '../../components/ui/DesignSystem';
import {
  ExperienceModeToggle,
  GuidedWalkthrough,
} from '../../components/ui/GuidedWalkthrough';
import { useExperienceMode } from '../../hooks/useExperienceMode';

const ACCENT_SURFACE: Record<ModuleMetadata['accent'], string> = {
  mint: 'bg-[#E8F6F0] border-[#BCD2C7] text-[#086B57]',
  peach: 'bg-[#FFF0E3] border-[#E8C5AB] text-[#9A3412]',
  lavender: 'bg-[#F0EBFF] border-[#CEC2EF] text-[#4C1D95]',
  blue: 'bg-[#EAF2FF] border-[#C5D8F5] text-[#1E3A8A]',
  yellow: 'bg-[#FFF6D9] border-[#E5CF8B] text-[#92400E]',
  rose: 'bg-[#FCEBF2] border-[#EABBC9] text-[#9F1239]',
};

const JOURNEY_PHASES: { title: string; subtitle: string; orders: number[] }[] = [
  {
    title: 'Stage 01 · Foundations',
    subtitle: 'AI concepts, Python intuition, Math basics, and understanding data.',
    orders: [1, 2, 3, 4],
  },
  {
    title: 'Stage 02 · Data & ML',
    subtitle: 'Cleaning data, core supervised & unsupervised models, and evaluation.',
    orders: [5, 6, 7, 8],
  },
  {
    title: 'Stage 03 · Advanced Concepts',
    subtitle: 'Ensembles, Neural Networks, Language (NLP), and Computer Vision.',
    orders: [9, 10, 11, 12],
  },
  {
    title: 'Stage 04 · Modern AI',
    subtitle: 'Generative AI, Reinforcement Learning, MLOps, and Responsible AI.',
    orders: [13, 14, 15, 16],
  },
];

function formatStudyTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export const LearnAcademyPage: React.FC = () => {
  usePageTitle(
    'Learning Academy',
    'Structured 16-module Machine Learning curriculum with interactive simulations, Python examples, and personalised roadmaps.',
  );

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Preserve Phase 01 ?lesson=... deep links cleanly
  useEffect(() => {
    const legacyId = searchParams.get('lesson');
    const redirectTarget = resolveLegacyLessonRedirect(legacyId);
    if (redirectTarget) {
      navigate(redirectTarget, { replace: true });
    }
  }, [searchParams, navigate]);

  const {
    progress,
    onboarding,
    bookmarks,
    notes,
    revisionQueue,
    dueRevisionCount,
    recordCheck,
    recordAssessment,
    resetCurriculum,
  } = useAcademyProgress();

  const { isGuided } = useExperienceMode();
  const [viewMode, setViewMode] = useState<'journey' | 'list'>('journey');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);
  const [showFullCurriculum, setShowFullCurriculum] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [mobileResourcesOpen, setMobileResourcesOpen] = useState(false);
  const [mobileStageOrder, setMobileStageOrder] = useState<number>(0);

  const roadmap = useMemo(
    () => generateDeterministicRoadmap(onboarding, CURRICULUM_MODULES_META),
    [onboarding],
  );

  const totalLessons = useMemo(
    () =>
      CURRICULUM_MODULES_META.reduce(
        (acc, m) => acc + m.lessonSummaries.length,
        0,
      ),
    [],
  );

  const completedSet = useMemo(
    () => new Set(progress.completedLessonKeys),
    [progress.completedLessonKeys],
  );
  const startedSet = useMemo(
    () => new Set(progress.startedLessonKeys),
    [progress.startedLessonKeys],
  );

  const dueLessonKeys = useMemo(() => {
    const now = Date.now();
    return new Set(
      revisionQueue
        .filter((r) => new Date(r.nextDueIso).getTime() <= now)
        .map((r) => lessonCompositeKey(r.moduleId, r.lessonId)),
    );
  }, [revisionQueue]);

  // Compute Continue Learning target
  const continueTarget = useMemo(() => {
    if (progress.lastVisited) {
      const mod = CURRICULUM_MODULES_META.find(
        (m) => m.id === progress.lastVisited?.moduleId,
      );
      const les = mod?.lessonSummaries.find(
        (l) => l.id === progress.lastVisited?.lessonId,
      );
      if (mod && les) {
        return {
          moduleId: mod.id,
          moduleTitle: `${mod.number} · ${mod.title}`,
          lessonId: les.id,
          lessonTitle: les.title,
          isResume: true,
        };
      }
    }
    const startMod =
      CURRICULUM_MODULES_META.find(
        (m) => m.id === roadmap.recommendedStartModuleId,
      ) ?? CURRICULUM_MODULES_META[0];
    const firstLes = startMod.lessonSummaries[0];
    return {
      moduleId: startMod.id,
      moduleTitle: `${startMod.number} · ${startMod.title}`,
      lessonId: firstLes.id,
      lessonTitle: firstLes.title,
      isResume: false,
    };
  }, [progress.lastVisited, roadmap]);

  const searchHits = useMemo(
    () => searchAcademyContent(searchQuery, GLOSSARY_ENTRIES),
    [searchQuery],
  );

  const getModuleStatus = (mod: ModuleMetadata) => {
    const keys = mod.lessonSummaries.map((l) =>
      lessonCompositeKey(mod.id, l.id),
    );
    const doneCount = keys.filter((k) => completedSet.has(k)).length;
    const anyStarted = keys.some((k) => startedSet.has(k));
    const hasRevisionDue = keys.some((k) => dueLessonKeys.has(k));

    if (doneCount === mod.lessonSummaries.length && mod.lessonSummaries.length > 0) {
      return { label: 'Completed', tone: 'bg-[#C4EF91] text-[#143A25] border-[#94C66A]', doneCount };
    }
    if (hasRevisionDue) {
      return { label: 'Needs Revision', tone: 'bg-[#FFF0E3] text-[#9A3412] border-[#E8C5AB]', doneCount };
    }
    if (doneCount > 0 || anyStarted) {
      return { label: 'In Progress', tone: 'bg-[#E8F6F0] text-[#075447] border-[#BCD2C7]', doneCount };
    }
    if (mod.id === roadmap.recommendedStartModuleId) {
      return { label: 'Recommended', tone: 'bg-[#C4EF91]/70 text-[#143A25] border-[#94C66A]', doneCount };
    }
    return { label: 'Available', tone: 'bg-[#F9FAF7] text-[#52615D] border-[#DCE4DF]', doneCount };
  };

  const renderModuleCard = (mod: ModuleMetadata) => {
    const status = getModuleStatus(mod);
    const isExpanded = expandedModuleId === mod.id;
    const nextLes =
      mod.lessonSummaries.find(
        (l) => !completedSet.has(lessonCompositeKey(mod.id, l.id)),
      ) ?? mod.lessonSummaries[0];

    return (
      <article
        key={mod.id}
        className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 space-y-3.5 shadow-[0_2px_10px_rgba(20,33,61,0.03)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-2.5 py-0.5 rounded-[7px] border font-mono text-xs font-bold ${ACCENT_SURFACE[mod.accent]}`}
            >
              Module {mod.number}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-[7px] border font-mono text-[11px] font-bold ${status.tone}`}
            >
              {status.label}
            </span>
          </div>
          <span className="text-xs font-mono text-[#52615D] tabular-nums">
            {status.doneCount}/{mod.lessonSummaries.length} lessons · ~{mod.estimatedMinutes}m
          </span>
        </div>

        <div className="space-y-1">
          <h3 className="text-lg font-extrabold text-[#14213D] leading-snug">
            <Link
              to={`/learn/${mod.id}/${nextLes.id}`}
              className="hover:text-[#086B57] transition-colors"
            >
              {mod.title}
            </Link>
          </h3>
          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
            {mod.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCE4DF]">
          <button
            type="button"
            onClick={() =>
              setExpandedModuleId((cur) => (cur === mod.id ? null : mod.id))
            }
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#52615D] hover:text-[#14213D] cursor-pointer min-h-[36px]"
          >
            <span>
              {isExpanded
                ? 'Hide lessons'
                : `View all ${mod.lessonSummaries.length} lessons`}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                isExpanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <Link
            to={`/learn/${mod.id}/${nextLes.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline"
          >
            <span>
              {status.doneCount > 0 ? 'Continue module' : 'Start module'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {isExpanded ? (
          <ul className="space-y-1.5 pt-2 border-t border-[#DCE4DF]">
            {mod.lessonSummaries.map((les) => {
              const done = completedSet.has(
                lessonCompositeKey(mod.id, les.id),
              );
              return (
                <li key={les.id}>
                  <Link
                    to={`/learn/${mod.id}/${les.id}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-[9px] hover:bg-[#F9FAF7] text-xs transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 font-mono text-[10px] font-bold ${
                          done
                            ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                            : 'bg-white border-[#DCE4DF] text-[#52615D]'
                        }`}
                      >
                        {done ? <Check className="w-3 h-3" /> : les.order}
                      </span>
                      <span className="font-semibold text-[#14213D] truncate">
                        {les.title}
                      </span>
                    </span>
                    <span className="font-mono text-[#52615D] shrink-0">
                      {les.durationMinutes}m
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </article>
    );
  };

  const overallPct =
    totalLessons > 0
      ? Math.round((progress.completedLessonKeys.length / totalLessons) * 100)
      : 0;

  return (
    <div className="anim-fade-lift">
      {/* MOBILE MY LEARNING APP VIEW */}
      <div className="md:hidden space-y-4 pb-2">
        {/* Compact progress + Resources button */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-[11.5px] font-mono font-bold text-[#086B57] tabular-nums">
              <span>{overallPct}% complete</span>
              <span className="text-[#52615D]">
                {progress.completedLessonKeys.length}/{totalLessons} lessons
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#E6ECE8] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#086B57] transition-all"
                style={{ width: `${Math.max(progress.completedLessonKeys.length > 0 ? 4 : 0, overallPct)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileResourcesOpen(true)}
            aria-label="Open learning resources"
            className="w-10 h-10 rounded-[11px] border border-[#DCE4DF] bg-white inline-flex items-center justify-center text-[#14213D] shrink-0 active:bg-[#F3F6F2] cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Prominent Continue Lesson Card */}
        <section className="rounded-[18px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-3">
          <div className="space-y-0.5">
            <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] text-[#086B57]">
              {continueTarget.isResume ? 'Continue Learning' : 'Recommended Start'}
            </p>
            <h2 className="text-[17px] font-extrabold text-[#14213D] leading-snug">
              {continueTarget.lessonTitle}
            </h2>
            <p className="text-[12px] text-[#334155] truncate">{continueTarget.moduleTitle}</p>
          </div>
          <Link
            to={`/learn/${continueTarget.moduleId}/${continueTarget.lessonId}`}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#14213D] active:bg-[#086B57] text-white text-sm font-bold transition-colors"
          >
            <span>{continueTarget.isResume ? 'Resume Lesson' : 'Start Lesson'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>

        {/* Compact Search */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#64736E] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search lessons or terms…"
            className="w-full min-h-[44px] rounded-[12px] border border-[#DCE4DF] bg-white pl-10 pr-4 text-sm text-[#14213D] placeholder:text-[#6E7D78] focus:outline-none focus:border-[#086B57]"
          />
        </div>

        {searchQuery.trim() ? (
          <div className="rounded-[16px] border border-[#DCE4DF] bg-white divide-y divide-[#EEF2EF] overflow-hidden">
            {searchHits.length > 0 ? (
              searchHits.slice(0, 12).map((hit) => (
                <Link
                  key={hit.id}
                  to={hit.route}
                  className="flex items-center justify-between gap-3 px-4 py-3 active:bg-[#F3F6F2]"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono font-bold uppercase text-[#086B57]">
                      {hit.badge}
                    </p>
                    <p className="text-[13.5px] font-bold text-[#14213D] truncate">{hit.title}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8A9893] shrink-0" aria-hidden="true" />
                </Link>
              ))
            ) : (
              <p className="p-4 text-xs text-[#52615D] text-center">
                No lessons match &ldquo;{searchQuery}&rdquo;.
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Stage Chips (one active stage at a time so phone never shows 136 lessons) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {JOURNEY_PHASES.map((phase, idx) => (
                <button
                  key={phase.title}
                  type="button"
                  onClick={() => {
                    setMobileStageOrder(idx);
                    setExpandedModuleId(null);
                  }}
                  className={`px-3.5 min-h-[36px] rounded-full text-[12px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    mobileStageOrder === idx
                      ? 'bg-[#086B57] text-white border-[#086B57]'
                      : 'bg-white text-[#52615D] border-[#DCE4DF]'
                  }`}
                >
                  Stage {idx + 1}
                </button>
              ))}
            </div>

            {/* Accordion Modules for active stage */}
            <div className="space-y-2.5">
              <div className="px-0.5">
                <h2 className="text-[14px] font-extrabold text-[#14213D]">
                  {JOURNEY_PHASES[mobileStageOrder].title}
                </h2>
                <p className="text-[12px] text-[#52615D]">
                  {JOURNEY_PHASES[mobileStageOrder].subtitle}
                </p>
              </div>

              <div className="rounded-[16px] border border-[#DCE4DF] bg-white divide-y divide-[#EEF2EF] overflow-hidden">
                {CURRICULUM_MODULES_META.filter((m) =>
                  JOURNEY_PHASES[mobileStageOrder].orders.includes(m.order),
                ).map((mod) => {
                  const status = getModuleStatus(mod);
                  const isOpen = expandedModuleId === mod.id;
                  return (
                    <div key={mod.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedModuleId((cur) => (cur === mod.id ? null : mod.id))}
                        aria-expanded={isOpen}
                        className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[#F3F6F2] cursor-pointer"
                      >
                        <div className={`w-9 h-9 rounded-[10px] border flex items-center justify-center font-mono text-xs font-bold shrink-0 ${ACCENT_SURFACE[mod.accent]}`}>
                          {mod.number}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-bold text-[#14213D] leading-snug truncate">
                            {mod.title}
                          </p>
                          <p className="text-[11.5px] font-mono text-[#52615D] tabular-nums">
                            {status.doneCount}/{mod.lessonSummaries.length} lessons · ~{mod.estimatedMinutes}m
                          </p>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#6E7D78] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180 text-[#086B57]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isOpen && (
                        <ul className="bg-[#F9FAF7] px-3 pb-3 pt-1 space-y-1 border-t border-[#EEF2EF]">
                          {mod.lessonSummaries.map((les) => {
                            const done = completedSet.has(lessonCompositeKey(mod.id, les.id));
                            return (
                              <li key={les.id}>
                                <Link
                                  to={`/learn/${mod.id}/${les.id}`}
                                  className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-white border border-[#E5ECE8] active:border-[#086B57]"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 font-mono text-[10px] font-bold ${
                                        done
                                          ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                                          : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#52615D]'
                                      }`}
                                    >
                                      {done ? <Check className="w-3 h-3" /> : les.order}
                                    </span>
                                    <span className="text-[13px] font-semibold text-[#14213D] truncate">
                                      {les.title}
                                    </span>
                                  </span>
                                  <ChevronRight className="w-3.5 h-3.5 text-[#8A9893] shrink-0" aria-hidden="true" />
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Mobile Resources BottomSheet */}
      <BottomSheet
        open={mobileResourcesOpen}
        onClose={() => setMobileResourcesOpen(false)}
        title="Learning Resources"
        subtitle="Tools and saved study items"
      >
        <div className="space-y-2">
          {[
            { to: '/learn/glossary', label: `ML Glossary (${GLOSSARY_ENTRIES.length})`, sub: 'Plain-language definitions', icon: BookOpen },
            { to: '/learn/revision', label: `Revision Queue (${dueRevisionCount} due)`, sub: 'Quick memory refreshers', icon: Clock },
            { to: '/learn/bookmarks', label: `Bookmarks (${bookmarks.length})`, sub: 'Saved lessons & formulas', icon: Bookmark },
            { to: '/learn/notes', label: `Saved Notes (${notes.length})`, sub: 'Your personal study notes', icon: FileText },
            { to: '/onboarding', label: 'Personalise Learning Path', sub: 'Update goals & level', icon: Compass },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileResourcesOpen(false)}
                className="flex items-center gap-3.5 p-3.5 rounded-[14px] border border-[#E5ECE8] bg-[#F9FAF7] active:bg-[#E8F6F0]"
              >
                <div className="w-9 h-9 rounded-[10px] bg-white border border-[#DCE4DF] flex items-center justify-center text-[#086B57] shrink-0">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#14213D]">{item.label}</p>
                  <p className="text-xs text-[#52615D]">{item.sub}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8A9893] shrink-0" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </BottomSheet>

      {/* DESKTOP ACADEMY (preserved intact) */}
      <div className="hidden md:block space-y-8">
      <PageHeader
        kicker="Learn Academy · 4 Guided Stages"
        titleBefore="Your learning"
        titleAccent="journey"
        subtitle="Pick up where you left off, or browse all 16 modules whenever you want to explore ahead."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <GuidedWalkthrough
              id="learn-academy"
              heading="Learn Academy"
              steps={[
                {
                  title: 'Follow one lesson at a time',
                  body: 'Tap Resume Lesson (or Start Lesson) to jump straight into your current topic with plain-language explanations and analogies.',
                },
                {
                  title: 'Four progressive stages',
                  body: 'All 16 modules are grouped into Stage 01 Foundations, Stage 02 Data & ML, Stage 03 Advanced Concepts, and Stage 04 Modern AI.',
                },
                {
                  title: 'Optional math & code',
                  body: 'In Guided Mode, formulas and Python snippets stay tucked neatly behind expandable toggles so beginners never feel overwhelmed.',
                },
              ]}
            />
            <ExperienceModeToggle compact />
          </div>
        }
      />

      {/* Continue Learning & Live Study Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <ResultPanel
          tone="mint"
          className="lg:col-span-7 flex flex-col justify-between gap-4"
        >
          <div className="space-y-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              {continueTarget.isResume
                ? 'Continue Learning'
                : 'Recommended Starting Lesson'}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#14213D]">
              {continueTarget.lessonTitle}
            </h2>
            <p className="text-sm text-[#334155]">
              {continueTarget.moduleTitle} · {roadmap.revisionFrequencyLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryLinkButton
              to={`/learn/${continueTarget.moduleId}/${continueTarget.lessonId}`}
              size="md"
            >
              <span>
                {continueTarget.isResume ? 'Resume Lesson' : 'Start Lesson'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
            {progress.completedLessonKeys.length > 0 ? (
              <SecondaryButton
                size="sm"
                onClick={() => setConfirmResetOpen(true)}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Academy Progress</span>
              </SecondaryButton>
            ) : null}
          </div>
        </ResultPanel>

        <ExperimentPanel className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3">
              <p className="text-[11px] font-mono text-[#52615D]">LESSONS DONE</p>
              <p className="text-xl font-extrabold font-mono text-[#14213D] tabular-nums">
                {progress.completedLessonKeys.length}/{totalLessons}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3">
              <p className="text-[11px] font-mono text-[#52615D]">ACTIVE STUDY</p>
              <p className="text-xl font-extrabold font-mono text-[#086B57] tabular-nums">
                {formatStudyTime(progress.activeLearningSeconds)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <Link
              to="/learn/glossary"
              className="rounded-[11px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-2.5 flex items-center gap-2 font-semibold text-[#14213D]"
            >
              <BookOpen className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
              <span>Glossary ({GLOSSARY_ENTRIES.length})</span>
            </Link>
            <Link
              to="/learn/revision"
              className="rounded-[11px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-2.5 flex items-center gap-2 font-semibold text-[#14213D]"
            >
              <Clock className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
              <span>Revision ({dueRevisionCount} due)</span>
            </Link>
            <Link
              to="/learn/bookmarks"
              className="rounded-[11px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-2.5 flex items-center gap-2 font-semibold text-[#14213D]"
            >
              <Bookmark className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
              <span>Bookmarks ({bookmarks.length})</span>
            </Link>
            <Link
              to="/learn/notes"
              className="rounded-[11px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-2.5 flex items-center gap-2 font-semibold text-[#14213D]"
            >
              <FileText className="w-4 h-4 text-[#086B57] shrink-0" aria-hidden="true" />
              <span>Notes ({notes.length})</span>
            </Link>
          </div>
        </ExperimentPanel>
      </div>

      {/* Unified Instant Academy Search */}
      <ExperimentPanel className="space-y-3 py-4 sm:py-5">
        <label className="block space-y-1.5">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            Instant Search Across Modules, Lessons, Glossary &amp; Labs
          </span>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#52615D] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search e.g. confusion matrix, TF-IDF, overfitting, gradient descent, RAG…"
              className="w-full rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] focus:bg-white pl-10 pr-4 py-2.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] min-h-[44px]"
            />
          </div>
        </label>

        {searchQuery.trim() ? (
          searchHits.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {searchHits.map((hit) => (
                <Link
                  key={hit.id}
                  to={hit.route}
                  className="rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-3 flex items-start justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-bold uppercase text-[#086B57]">
                      {hit.badge}
                    </span>
                    <p className="text-sm font-bold text-[#14213D] truncate">
                      {hit.title}
                    </p>
                    <p className="text-xs text-[#52615D] line-clamp-1">
                      {hit.subtitle}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#52615D] shrink-0 mt-1" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#52615D] pt-1">
              No matching lessons or glossary terms for "{searchQuery}".
            </p>
          )
        ) : null}
      </ExperimentPanel>

      {/* Curriculum Roadmap Section (progressive disclosure in Guided Mode) */}
      <section aria-labelledby="roadmap-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="roadmap-heading"
              className="text-[22px] sm:text-[28px] font-extrabold tracking-[-0.02em] text-[#14213D]"
            >
              Full curriculum <span className="editorial-accent">roadmap</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#334155]">
              4 stages · 16 modules · {totalLessons} short lessons.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isGuided ? (
              <SecondaryButton
                size="sm"
                onClick={() => setShowFullCurriculum((v) => !v)}
                aria-expanded={showFullCurriculum}
              >
                <span>{showFullCurriculum ? 'Hide all modules' : 'Browse all 16 modules'}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showFullCurriculum ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </SecondaryButton>
            ) : (
              <Tabs
                items={[
                  { id: 'journey', label: 'Stage View' },
                  { id: 'list', label: 'List View' },
                ]}
                activeId={viewMode}
                onChange={(id) => setViewMode(id as 'journey' | 'list')}
              />
            )}
          </div>
        </div>

        {/* Compact stage overview strip always visible */}
        {isGuided && !showFullCurriculum ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {JOURNEY_PHASES.map((phase) => {
              const mods = CURRICULUM_MODULES_META.filter((m) =>
                phase.orders.includes(m.order),
              );
              const doneInStage = mods.reduce(
                (acc, m) =>
                  acc +
                  m.lessonSummaries.filter((l) =>
                    completedSet.has(lessonCompositeKey(m.id, l.id)),
                  ).length,
                0,
              );
              const totalInStage = mods.reduce(
                (acc, m) => acc + m.lessonSummaries.length,
                0,
              );
              const firstMod = mods[0];
              return (
                <button
                  key={phase.title}
                  type="button"
                  onClick={() => setShowFullCurriculum(true)}
                  className="text-left rounded-[14px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-4 space-y-1.5 transition-colors cursor-pointer"
                >
                  <p className="text-[11px] font-mono font-semibold text-[#086B57] tabular-nums">
                    {doneInStage}/{totalInStage} lessons
                  </p>
                  <h3 className="text-sm font-extrabold text-[#14213D]">
                    {phase.title}
                  </h3>
                  <p className="text-xs text-[#52615D] leading-relaxed">
                    {phase.subtitle}
                  </p>
                  {firstMod ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#086B57] pt-1">
                      <span>Explore stage</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : viewMode === 'journey' ? (
          <div className="space-y-8">
            {JOURNEY_PHASES.map((phase) => {
              const mods = CURRICULUM_MODULES_META.filter((m) =>
                phase.orders.includes(m.order),
              );
              return (
                <div key={phase.title} className="space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-[#DCE4DF] pb-2">
                    <Layers className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#14213D]">
                        {phase.title}
                      </h3>
                      <p className="text-xs text-[#52615D]">{phase.subtitle}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {mods.map((mod) => renderModuleCard(mod))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CURRICULUM_MODULES_META.map((mod) => renderModuleCard(mod))}
          </div>
        )}
      </section>

      {/* Cumulative 16-Module Mastery Challenge (collapsed in Guided Mode) */}
      {isGuided ? (
        <details className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5">
          <summary className="cursor-pointer font-bold text-sm text-[#14213D] flex items-center justify-between gap-2 list-none min-h-[40px]">
            <span>Optional: Cumulative 16-Module Mastery Challenge</span>
            <ChevronDown className="w-4 h-4 text-[#52615D] shrink-0" aria-hidden="true" />
          </summary>
          <div className="pt-4">
            <CumulativeFinalAssessment
              onRecordCheck={recordCheck}
              onSaveAttempt={recordAssessment}
            />
          </div>
        </details>
      ) : (
        <CumulativeFinalAssessment
          onRecordCheck={recordCheck}
          onSaveAttempt={recordAssessment}
        />
      )}

      </div>

      <ConfirmationDialog
        open={confirmResetOpen}
        title="Reset Academy Lesson Progress?"
        message="This resets completed lessons, quiz mastery flags, and study timer inside the 16-module academy while keeping your saved notes, bookmarks, and experiment history."
        confirmLabel="Reset Progress"
        onConfirm={() => {
          resetCurriculum();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
