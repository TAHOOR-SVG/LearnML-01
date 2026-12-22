import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  FileText,
  FlaskConical,
  Globe2,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { CURRICULUM_MODULES_META, loadCurriculumModule } from '../curriculum';
import { GLOSSARY_MAP } from '../glossary/glossaryData';
import {
  useAcademyProgress,
  useActiveStudyTimer,
} from '../hooks/useAcademyProgress';
import {
  lessonCompositeKey,
  pushRecentGlossaryTerm,
  saveStudyNote,
} from '../services/curriculumStorage';
import { getLessonTranslation } from '../translations/hinglish';
import type {
  CurriculumModule,
  GlossaryEntry,
} from '../types/curriculum';
import {
  ConceptExplanationBlock,
  CodeExampleBlock,
  FormulaExplainer,
  GlossaryTermPopover,
  HowItWorksSteps,
  KeyTakeawaySummary,
  LearningObjectiveBanner,
  LessonCompletionPanel,
  LessonPrevNextNav,
  LessonReferencesList,
  MisconceptionWarning,
  WorkedExampleCard,
  AnalogyBox,
} from '../components/LearningBlocks';
import {
  ExerciseRenderer,
  KnowledgeCheckQuestion,
  ModuleAssessmentRunner,
} from '../components/InteractiveExercises';
import { CurriculumSimulationBox } from '../components/CurriculumSimulations';
import {
  ErrorState,
  LoadingState,
  PrimaryButton,
  PrimaryLinkButton,
  SecondaryButton,
  ToastBanner,
} from '../../components/ui/DesignSystem';
import { getVisualisersForLesson } from '../../visualisation/registry/catalog';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import { useAskLearnML } from '../../services/AskLearnMLContext';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { useMobileUI } from '../../components/mobile/MobileUIContext';

export const LessonReaderPage: React.FC = () => {
  const { moduleId, lessonId } = useParams<{
    moduleId: string;
    lessonId?: string;
  }>();
  const navigate = useNavigate();

  const [mod, setMod] = useState<CurriculumModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const { isGuided } = useExperienceMode();
  const { updateTutorContext, openWithPrompt } = useAskLearnML();
  const { setHeaderTitleOverride, setHeaderBackOverride } = useMobileUI();
  const [inspectedTerm, setInspectedTerm] = useState<GlossaryEntry | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState<string | null>(null);
  const [mobileLessonsOpen, setMobileLessonsOpen] = useState(false);
  const [largeReadingText, setLargeReadingText] = useState(false);

  const {
    progress,
    bookmarks,
    notes,
    setLanguage,
    startLesson,
    toggleLessonComplete,
    completeExercise,
    recordCheck,
    recordAssessment,
    toggleSavedBookmark,
  } = useAcademyProgress();

  // Active study timer runs ONLY when lesson is loaded and visible
  useActiveStudyTimer(Boolean(mod && !loading && !notFound));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    if (!moduleId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    void loadCurriculumModule(moduleId).then((loaded) => {
      if (cancelled) return;
      if (!loaded) {
        setNotFound(true);
      } else {
        setMod(loaded);
        if (!lessonId && loaded.lessons[0]) {
          navigate(`/learn/${loaded.id}/${loaded.lessons[0].id}`, {
            replace: true,
          });
        }
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [moduleId, lessonId, navigate]);

  const activeLesson = useMemo(() => {
    if (!mod) return null;
    return (
      mod.lessons.find((l) => l.id === lessonId) ?? mod.lessons[0] ?? null
    );
  }, [mod, lessonId]);

  useEffect(() => {
    if (mod && activeLesson) {
      startLesson(mod.id, activeLesson.id);
      updateTutorContext({
        pageType: 'lesson',
        route: `/learn/${mod.id}/${activeLesson.id}`,
        moduleId: mod.id,
        moduleTitle: mod.title,
        lessonId: activeLesson.id,
        lessonTitle: activeLesson.title,
        algorithm: undefined,
        learningObjective: activeLesson.objective,
        parameters: undefined,
        metrics: undefined,
      });
      const idx = mod.lessons.findIndex((l) => l.id === activeLesson.id);
      setHeaderTitleOverride(`Lesson ${idx + 1} of ${mod.lessons.length}`);
      setHeaderBackOverride('/learn');
    }
  }, [
    mod?.id,
    activeLesson?.id,
    startLesson,
    mod,
    activeLesson,
    updateTutorContext,
    setHeaderTitleOverride,
    setHeaderBackOverride,
  ]);

  usePageTitle(
    activeLesson
      ? `${activeLesson.title} · ${mod?.shortTitle ?? 'Learnbit'}`
      : 'Lesson Reader',
    activeLesson?.objective ?? 'Interactive ML lesson reader.',
  );

  if (loading) {
    return <LoadingState message="Loading interactive lesson module…" />;
  }

  if (notFound || !mod || !activeLesson) {
    return (
      <ErrorState
        message="We couldn’t find that module or lesson."
        onRetry={() => navigate('/learn')}
      />
    );
  }

  const lessonIdx = mod.lessons.findIndex((l) => l.id === activeLesson.id);
  const prevInMod = lessonIdx > 0 ? mod.lessons[lessonIdx - 1] : null;
  const nextInMod =
    lessonIdx >= 0 && lessonIdx < mod.lessons.length - 1
      ? mod.lessons[lessonIdx + 1]
      : null;

  const nextModMeta = mod.nextModuleId
    ? CURRICULUM_MODULES_META.find((m) => m.id === mod.nextModuleId)
    : null;

  const prevTarget = prevInMod
    ? { moduleId: mod.id, lessonId: prevInMod.id, title: prevInMod.title }
    : null;

  const nextTarget = nextInMod
    ? { moduleId: mod.id, lessonId: nextInMod.id, title: nextInMod.title }
    : nextModMeta && nextModMeta.lessonSummaries[0]
      ? {
          moduleId: nextModMeta.id,
          lessonId: nextModMeta.lessonSummaries[0].id,
          title: `Module ${nextModMeta.number}: ${nextModMeta.lessonSummaries[0].title}`,
        }
      : null;

  const isCompleted = progress.completedLessonKeys.includes(
    lessonCompositeKey(mod.id, activeLesson.id),
  );
  const lessonBookmarkId = `lesson:${mod.id}:${activeLesson.id}`;
  const isLessonBookmarked = bookmarks.some((b) => b.id === lessonBookmarkId);

  const formulaBookmarkId = `formula:${mod.id}:${activeLesson.id}`;
  const isFormulaBookmarked = bookmarks.some(
    (b) => b.id === formulaBookmarkId,
  );

  const hinglishInfo = getLessonTranslation(mod.id, activeLesson.id);
  const useHinglish =
    progress.language === 'hinglish' &&
    hinglishInfo.hasHinglish &&
    hinglishInfo.translation !== null;

  const displayTitle = useHinglish && hinglishInfo.translation?.title
    ? hinglishInfo.translation.title
    : activeLesson.title;
  const displayOpeningQuestion = useHinglish
    ? hinglishInfo.translation!.openingQuestion
    : activeLesson.openingQuestion;
  const displayExplanation = useHinglish
    ? hinglishInfo.translation!.explanation
    : activeLesson.explanation;
  const displayAnalogy =
    useHinglish && hinglishInfo.translation?.analogy
      ? hinglishInfo.translation.analogy
      : activeLesson.analogy;
  const displaySteps =
    useHinglish && hinglishInfo.translation?.howItWorksSteps
      ? hinglishInfo.translation.howItWorksSteps
      : activeLesson.howItWorksSteps;
  const displayMistake =
    useHinglish && hinglishInfo.translation?.commonMistake
      ? hinglishInfo.translation.commonMistake
      : activeLesson.commonMistake;
  const displayTakeaway = useHinglish
    ? hinglishInfo.translation!.keyTakeaway
    : activeLesson.keyTakeaway;

  const lessonNotes = notes.filter(
    (n) => n.moduleId === mod.id && n.lessonId === activeLesson.id,
  );

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    saveStudyNote({
      moduleId: mod.id,
      moduleTitle: `${mod.number} · ${mod.title}`,
      lessonId: activeLesson.id,
      lessonTitle: activeLesson.title,
      content: noteDraft,
    });
    setNoteDraft('');
    setNoteSavedToast('Study note saved to local notebook.');
    window.setTimeout(() => setNoteSavedToast(null), 2400);
  };

  const handleInspectTerm = (entry: GlossaryEntry) => {
    pushRecentGlossaryTerm(entry.id);
    setInspectedTerm(entry);
  };

  const modCompletedCount = mod.lessons.filter((l) =>
    progress.completedLessonKeys.includes(lessonCompositeKey(mod.id, l.id)),
  ).length;

  const relatedVisualisers = getVisualisersForLesson(mod.id, activeLesson.id).slice(0, 2);

  return (
    <div className={`space-y-5 md:space-y-6 pb-24 md:pb-0 anim-fade-lift ${largeReadingText ? 'text-[17px]' : ''}`}>
      {/* Mobile Compact Reading Toolbar */}
      <div className="md:hidden flex items-center justify-between gap-2 pb-2.5 border-b border-[#DCE4DF]">
        <div className="inline-flex items-center rounded-[9px] border border-[#DCE4DF] bg-white p-0.5 text-[11.5px]">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-2.5 py-1 rounded-[7px] font-bold cursor-pointer ${
              progress.language === 'en' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLanguage('hinglish')}
            className={`px-2.5 py-1 rounded-[7px] font-bold cursor-pointer ${
              progress.language === 'hinglish' ? 'bg-[#086B57] text-white' : 'text-[#52615D]'
            }`}
          >
            Hinglish
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLargeReadingText((v) => !v)}
            aria-pressed={largeReadingText}
            aria-label="Toggle reading text size"
            className={`px-2.5 min-h-[34px] rounded-[9px] border text-[11.5px] font-bold cursor-pointer ${
              largeReadingText
                ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                : 'border-[#DCE4DF] bg-white text-[#14213D]'
            }`}
          >
            {largeReadingText ? 'A-' : 'A+'}
          </button>
          <button
            type="button"
            onClick={() =>
              toggleSavedBookmark({
                id: lessonBookmarkId,
                kind: 'lesson',
                title: activeLesson.title,
                subtitle: `Module ${mod.number} · ${mod.shortTitle}`,
                route: `/learn/${mod.id}/${activeLesson.id}`,
              })
            }
            aria-label={isLessonBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
            className="w-9 h-[34px] rounded-[9px] border border-[#DCE4DF] bg-white inline-flex items-center justify-center text-[#14213D] cursor-pointer"
          >
            <Bookmark
              className={`w-4 h-4 ${isLessonBookmarked ? 'fill-[#086B57] text-[#086B57]' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileLessonsOpen(true)}
            aria-label="Open module outline"
            className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-[9px] border border-[#DCE4DF] bg-white text-[11.5px] font-bold text-[#14213D] cursor-pointer"
          >
            <ListChecks className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            <span>Outline</span>
          </button>
        </div>
      </div>

      {/* Mobile Lesson Outline BottomSheet */}
      <BottomSheet
        open={mobileLessonsOpen}
        onClose={() => setMobileLessonsOpen(false)}
        title={`Module ${mod.number}: ${mod.shortTitle}`}
        subtitle={`${modCompletedCount} of ${mod.lessons.length} completed`}
      >
        <ul className="space-y-1.5">
          {mod.lessons.map((l) => {
            const active = l.id === activeLesson.id;
            const done = progress.completedLessonKeys.includes(
              lessonCompositeKey(mod.id, l.id),
            );
            return (
              <li key={l.id}>
                <Link
                  to={`/learn/${mod.id}/${l.id}`}
                  onClick={() => setMobileLessonsOpen(false)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-[12px] text-[13.5px] font-semibold ${
                    active
                      ? 'bg-[#E8F6F0] text-[#075447] font-bold border border-[#BCD2C7]'
                      : 'text-[#14213D] bg-[#F9FAF7] border border-[#E5ECE8]'
                  }`}
                >
                  <span className="truncate">
                    {l.order}. {l.title}
                  </span>
                  {done ? <Check className="w-4 h-4 text-[#086B57] shrink-0" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </BottomSheet>

      {/* Desktop Top Breadcrumb + Controls (preserved intact) */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DCE4DF]">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <Link
            to="/learn"
            className="inline-flex items-center gap-1.5 text-[#52615D] hover:text-[#086B57]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Academy</span>
          </Link>
          <span className="text-[#DCE4DF]">/</span>
          <span className="font-mono text-[#086B57]">
            Module {mod.number} · {mod.shortTitle}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language switcher */}
          <div
            role="group"
            aria-label="Lesson reading language"
            className="inline-flex items-center rounded-[10px] border border-[#DCE4DF] bg-white p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={progress.language === 'en'}
              className={`px-2.5 py-1 rounded-[8px] font-semibold cursor-pointer ${
                progress.language === 'en'
                  ? 'bg-[#086B57] text-white'
                  : 'text-[#334155] hover:text-[#14213D]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hinglish')}
              aria-pressed={progress.language === 'hinglish'}
              className={`px-2.5 py-1 rounded-[8px] font-semibold cursor-pointer ${
                progress.language === 'hinglish'
                  ? 'bg-[#086B57] text-white'
                  : 'text-[#334155] hover:text-[#14213D]'
              }`}
            >
              Hinglish
            </button>
          </div>

          <SecondaryButton
            size="sm"
            onClick={() =>
              toggleSavedBookmark({
                id: lessonBookmarkId,
                kind: 'lesson',
                title: activeLesson.title,
                subtitle: `Module ${mod.number} · ${mod.shortTitle}`,
                route: `/learn/${mod.id}/${activeLesson.id}`,
              })
            }
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${
                isLessonBookmarked ? 'fill-[#086B57] text-[#086B57]' : ''
              }`}
              aria-hidden="true"
            />
            <span>{isLessonBookmarked ? 'Saved' : 'Bookmark'}</span>
          </SecondaryButton>

          <button
            type="button"
            onClick={() =>
              openWithPrompt(
                progress.language === 'hinglish'
                  ? `"${activeLesson.title}" lesson ko simple analogy aur example ke saath samjhao.`
                  : `Explain "${activeLesson.title}" simply with an everyday analogy and one check question.`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#086B57]/30 bg-[#E8F6F0] hover:bg-[#D5ECE1] text-xs font-bold text-[#086B57] min-h-[38px] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask Tutor</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileLessonsOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#14213D] min-h-[38px]"
          >
            <ListChecks className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
            <span>Lessons ({lessonIdx + 1}/{mod.lessons.length})</span>
          </button>
        </div>
      </div>

      {/* Responsive 3-Zone Desktop Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Zone 1: Left Module Outline Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-3">
            <div>
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                Module {mod.number}
              </p>
              <h2 className="text-sm font-extrabold text-[#14213D] mt-0.5">
                {mod.title}
              </h2>
              <p className="text-[11px] font-mono text-[#52615D] mt-1 tabular-nums">
                {modCompletedCount} of {mod.lessons.length} completed
              </p>
            </div>

            <ul className="space-y-1">
              {mod.lessons.map((l) => {
                const active = l.id === activeLesson.id;
                const done = progress.completedLessonKeys.includes(
                  lessonCompositeKey(mod.id, l.id),
                );
                return (
                  <li key={l.id}>
                    <Link
                      to={`/learn/${mod.id}/${l.id}`}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[9px] text-xs transition-colors ${
                        active
                          ? 'bg-[#E8F6F0] text-[#075447] font-bold border border-[#BCD2C7]'
                          : 'text-[#334155] hover:bg-[#F9FAF7] border border-transparent'
                      }`}
                    >
                      <span className="truncate">
                        {l.order}. {l.title}
                      </span>
                      {done ? (
                        <Check
                          className="w-3.5 h-3.5 text-[#086B57] shrink-0"
                          aria-hidden="true"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <a
              href="#module-assessment"
              className="block w-full text-center px-3 py-2 rounded-[10px] border border-[#BCD2C7] bg-[#F3F6F2] hover:bg-[#E8F6F0] text-xs font-bold text-[#086B57]"
            >
              Jump to Module Quiz ↓
            </a>
          </div>
        </aside>

        {/* Zone 2: Main Structured Lesson Content */}
        <article className="lg:col-span-6 space-y-5 min-w-0">
          {progress.language === 'hinglish' && !hinglishInfo.hasHinglish ? (
            <div className="rounded-[12px] border border-[#E8C5AB] bg-[#FFF0E3]/65 px-4 py-2.5 flex items-center gap-2 text-xs text-[#9A3412]">
              <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Hinglish translation is still being authored for this lesson—showing the clear English edition so nothing gets mistranslated.
              </span>
            </div>
          ) : null}

          <header className="space-y-2">
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Lesson {activeLesson.order} of {mod.lessons.length}
            </p>
            <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.02em] text-[#14213D] leading-[1.12]">
              {displayTitle}
            </h1>
          </header>

          <LearningObjectiveBanner
            objective={activeLesson.objective}
            durationMinutes={activeLesson.durationMinutes}
            difficulty={activeLesson.difficulty}
          />

          {/* Opening Hook Question */}
          <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 space-y-1.5">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Think About This First
            </p>
            <p className="text-base font-bold text-[#14213D] leading-snug">
              {displayOpeningQuestion}
            </p>
          </div>

          <ConceptExplanationBlock
            paragraphs={displayExplanation}
            glossaryTermIds={activeLesson.glossaryTerms}
            onInspectTerm={handleInspectTerm}
          />

          <AnalogyBox
            title={displayAnalogy.title}
            scenario={displayAnalogy.scenario}
          />

          <HowItWorksSteps steps={displaySteps} />

          <CurriculumSimulationBox simulationKey={activeLesson.simulationKey} />

          {activeLesson.workedExample ? (
            <WorkedExampleCard
              title={activeLesson.workedExample.title}
              steps={activeLesson.workedExample.steps}
              conclusion={activeLesson.workedExample.conclusion}
            />
          ) : null}

          {activeLesson.formula ? (
            isGuided ? (
              <details className="rounded-[14px] border border-[#DCE4DF] bg-white p-4">
                <summary className="cursor-pointer text-xs sm:text-sm font-bold text-[#086B57] min-h-[36px] flex items-center">
                  Show optional math formula ({activeLesson.formula.title})
                </summary>
                <div className="pt-3">
                  <FormulaExplainer
                    formula={activeLesson.formula}
                    isBookmarked={isFormulaBookmarked}
                    onToggleBookmark={() =>
                      toggleSavedBookmark({
                        id: formulaBookmarkId,
                        kind: 'formula',
                        title: activeLesson.formula!.title,
                        subtitle: `Module ${mod.number} · ${activeLesson.title}`,
                        route: `/learn/${mod.id}/${activeLesson.id}`,
                        formulaExpression: activeLesson.formula!.expression,
                      })
                    }
                  />
                </div>
              </details>
            ) : (
              <FormulaExplainer
                formula={activeLesson.formula}
                isBookmarked={isFormulaBookmarked}
                onToggleBookmark={() =>
                  toggleSavedBookmark({
                    id: formulaBookmarkId,
                    kind: 'formula',
                    title: activeLesson.formula!.title,
                    subtitle: `Module ${mod.number} · ${activeLesson.title}`,
                    route: `/learn/${mod.id}/${activeLesson.id}`,
                    formulaExpression: activeLesson.formula!.expression,
                  })
                }
              />
            )
          ) : null}

          {activeLesson.pythonExample ? (
            isGuided ? (
              <details className="rounded-[14px] border border-[#DCE4DF] bg-white p-4">
                <summary className="cursor-pointer text-xs sm:text-sm font-bold text-[#086B57] min-h-[36px] flex items-center">
                  Show optional Python example
                </summary>
                <div className="pt-3">
                  <CodeExampleBlock python={activeLesson.pythonExample} />
                </div>
              </details>
            ) : (
              <CodeExampleBlock python={activeLesson.pythonExample} />
            )
          ) : null}

          <MisconceptionWarning
            title={displayMistake.title}
            mistake={displayMistake.mistake}
            correction={displayMistake.correction}
          />

          {activeLesson.exercise ? (
            <ExerciseRenderer
              exercise={activeLesson.exercise}
              alreadyDone={progress.completedExerciseIds.includes(
                activeLesson.exercise.id,
              )}
              onComplete={completeExercise}
            />
          ) : null}

          {/* Lesson Knowledge Checks */}
          <section aria-label="Knowledge checks" className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Quick Knowledge Checks</span>
            </div>
            {activeLesson.knowledgeChecks.map((qc, idx) => (
              <KnowledgeCheckQuestion
                key={qc.id}
                item={qc}
                indexNumber={idx + 1}
                previousCorrect={progress.answeredCheckResults[qc.id]?.correct}
                onAnswered={(item, ok) =>
                  recordCheck({
                    questionId: item.id,
                    concept: item.concept,
                    moduleId: item.lessonRef.moduleId,
                    lessonId: item.lessonRef.lessonId,
                    correct: ok,
                  })
                }
              />
            ))}
          </section>

          <KeyTakeawaySummary text={displayTakeaway} />

          {/* Lab Experiment Bridge (preserves learner position via ?from=) */}
          {activeLesson.experimentLink ? (
            <div className="rounded-[18px] border border-[#C5D8F5] bg-[#EAF2FF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#1E3A8A]">
                  <FlaskConical className="w-4 h-4" aria-hidden="true" />
                  <span>Apply in Interactive Lab</span>
                </div>
                <p className="text-base font-extrabold text-[#14213D]">
                  {activeLesson.experimentLink.title}
                </p>
                <p className="text-xs sm:text-sm text-[#334155]">
                  {activeLesson.experimentLink.description}
                </p>
              </div>
              <PrimaryLinkButton
                to={`${activeLesson.experimentLink.route}?from=${encodeURIComponent(
                  `/learn/${mod.id}/${activeLesson.id}`,
                )}`}
                size="md"
              >
                <span>{activeLesson.experimentLink.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </PrimaryLinkButton>
            </div>
          ) : null}

          {/* Visualisation Studio Two-Way Bridge */}
          {relatedVisualisers.length > 0 ? (
            <div className="rounded-[18px] border border-[#94C66A] bg-[#E8F6F0]/75 p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>See This Algorithm in Action</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {relatedVisualisers.map((vis) => (
                  <div
                    key={vis.slug}
                    className="rounded-[12px] border border-[#BCD2C7] bg-white p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#14213D]">{vis.name}</p>
                      <p className="text-xs text-[#334155] mt-0.5">{vis.oneLineExplanation}</p>
                    </div>
                    <PrimaryLinkButton
                      to={`${vis.route}?from=${encodeURIComponent(
                        `/learn/${mod.id}/${activeLesson.id}`,
                      )}`}
                      size="sm"
                    >
                      <span>Explore in Visualise</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </PrimaryLinkButton>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <LessonCompletionPanel
            completed={isCompleted}
            lessonTitle={activeLesson.title}
            onToggleComplete={() =>
              toggleLessonComplete(mod.id, activeLesson.id)
            }
          />

          <LessonReferencesList references={activeLesson.references} />

          <LessonPrevNextNav
            prevTarget={prevTarget}
            nextTarget={nextTarget}
            isLastInModule={!nextInMod}
            onOpenModuleQuiz={() => {
              document
                .getElementById('module-assessment')
                ?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <ModuleAssessmentRunner
            moduleId={mod.id}
            moduleTitle={mod.shortTitle}
            questions={mod.moduleAssessment}
            answeredResults={progress.answeredCheckResults}
            onRecordCheck={recordCheck}
            onSaveAttempt={recordAssessment}
          />
        </article>

        {/* Zone 3: Right Study Companion Sidebar (Glossary Quick Links + Quick Notes) */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 space-y-4">
          <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quick Study Note</span>
              </div>
              <Link
                to="/learn/notes"
                className="text-[11px] font-bold text-[#086B57] hover:underline"
              >
                All Notes ({notes.length})
              </Link>
            </div>

            <form onSubmit={handleSaveQuickNote} className="space-y-2.5">
              <textarea
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write an insight, formula reminder, or doubt to save locally…"
                className="w-full rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] focus:bg-white p-2.5 text-xs text-[#14213D] focus:outline-none focus:border-[#086B57]"
              />
              <PrimaryButton
                type="submit"
                size="sm"
                className="w-full"
                disabled={!noteDraft.trim()}
              >
                Save Note to Device
              </PrimaryButton>
            </form>

            <ToastBanner message={noteSavedToast} />

            {lessonNotes.length > 0 ? (
              <div className="pt-2 border-t border-[#DCE4DF] space-y-2">
                <p className="text-[11px] font-mono font-semibold text-[#52615D]">
                  Saved notes on this lesson ({lessonNotes.length})
                </p>
                {lessonNotes.slice(0, 2).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 text-xs text-[#334155]"
                  >
                    {n.content}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chapter Vocabulary</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeLesson.glossaryTerms.map((id) => {
                const entry = GLOSSARY_MAP.get(id);
                if (!entry) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleInspectTerm(entry)}
                    className="px-2.5 py-1 rounded-[7px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] text-xs font-semibold text-[#14213D] cursor-pointer"
                  >
                    {entry.term}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      <GlossaryTermPopover
        entry={inspectedTerm}
        isBookmarked={
          inspectedTerm
            ? bookmarks.some((b) => b.id === `glossary:${inspectedTerm.id}`)
            : false
        }
        onToggleBookmark={(entry) =>
          toggleSavedBookmark({
            id: `glossary:${entry.id}`,
            kind: 'glossary',
            title: entry.term,
            subtitle: entry.category,
            route: `/learn/glossary?term=${encodeURIComponent(entry.id)}`,
            formulaExpression: entry.formula,
          })
        }
        onSelectRelated={(rel) => handleInspectTerm(rel)}
        onClose={() => setInspectedTerm(null)}
      />

      {/* Sticky Mobile Lesson Action Bar (global bottom nav is hidden on lesson routes — zero double bars!) */}
      <div
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#DCE4DF] bg-white/97 backdrop-blur-md px-4 pt-2.5 safe-bottom-pad shadow-[0_-4px_16px_rgba(20,33,61,0.06)] no-print"
        data-testid="lesson-sticky-bar"
      >
        <div className="flex items-center gap-2.5">
          {prevTarget ? (
            <Link
              to={`/learn/${prevTarget.moduleId}/${prevTarget.lessonId}`}
              className="min-h-[44px] px-4 rounded-[12px] border border-[#DCE4DF] bg-white inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#14213D] shrink-0 active:bg-[#F3F6F2]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </Link>
          ) : (
            <Link
              to="/learn"
              className="min-h-[44px] px-4 rounded-[12px] border border-[#DCE4DF] bg-white inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#52615D] shrink-0 active:bg-[#F3F6F2]"
            >
              <span>Modules</span>
            </Link>
          )}

          {nextTarget ? (
            <Link
              to={`/learn/${nextTarget.moduleId}/${nextTarget.lessonId}`}
              onClick={() => {
                if (!isCompleted) toggleLessonComplete(mod.id, activeLesson.id);
              }}
              className="flex-1 min-h-[44px] px-4 rounded-[12px] bg-[#14213D] active:bg-[#086B57] inline-flex items-center justify-center gap-1.5 text-xs font-bold text-white transition-colors"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!isCompleted) toggleLessonComplete(mod.id, activeLesson.id);
                document.getElementById('module-assessment')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex-1 min-h-[44px] px-4 rounded-[12px] bg-[#086B57] text-white inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <span>Take Module Quiz</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
