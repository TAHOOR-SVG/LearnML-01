import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  FileText,
  FlaskConical,
  Globe2,
  ListChecks,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useAuth } from '../../services/AuthContext';
import { CURRICULUM_MODULES_META, loadCurriculumModule } from '../curriculum';
import { GLOSSARY_MAP } from '../glossary/glossaryData';
import {
  useAcademyProgress,
  useActiveStudyTimer,
} from '../hooks/useAcademyProgress';
import {
  deleteStudyNoteWithStatus,
  lessonCompositeKey,
  pushRecentGlossaryTerm,
  readReaderPreferences,
  readStudyNotes,
  resetReaderPreferences,
  saveStudyNoteWithStatus,
  writeReaderPreferences,
  type ReaderPreferences,
} from '../services/curriculumStorage';
import { getLessonTranslation } from '../translations/hinglish';
import type {
  CurriculumModule,
  GlossaryEntry,
  StudyNote,
} from '../types/curriculum';
import {
  AnalogyBox,
  CodeExampleBlock,
  ConceptExplanationBlock,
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
  PrimaryLinkButton,
} from '../../components/ui/DesignSystem';
import {
  FullCurriculumOutline,
  ReaderNotesPanel,
  ReaderPreferencesControls,
} from '../components/ReaderPanels';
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

  const { user } = useAuth();
  const activeUid = user?.uid ?? null;
  const { isGuided } = useExperienceMode();
  const { updateTutorContext, openWithPrompt } = useAskLearnML();
  const { setHeaderTitleOverride, setHeaderBackOverride } = useMobileUI();
  const [inspectedTerm, setInspectedTerm] = useState<GlossaryEntry | null>(null);

  // Persistent reading preferences (survive lesson changes and refreshes)
  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(() =>
    readReaderPreferences(),
  );
  const [outlineOpen, setOutlineOpen] = useState(() => !readReaderPreferences().focusMode);
  const [notesSheetOpen, setNotesSheetOpen] = useState(false);
  const [mobileLessonsOpen, setMobileLessonsOpen] = useState(false);
  const [mobilePrefsOpen, setMobilePrefsOpen] = useState(false);

  // UID-isolated notes CRUD + autosave state
  const [scopedNotes, setScopedNotes] = useState<StudyNote[]>(() =>
    readStudyNotes(undefined, null),
  );
  const [noteDraft, setNoteDraft] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteSaveStatus, setNoteSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [noteSaveError, setNoteSaveError] = useState('');
  const autosaveTimerRef = useRef<number | null>(null);

  const {
    progress,
    bookmarks,
    setLanguage,
    startLesson,
    toggleLessonComplete,
    completeExercise,
    recordCheck,
    recordAssessment,
    toggleSavedBookmark,
  } = useAcademyProgress();

  // Keep notes strictly isolated per signed-in account UID
  useEffect(() => {
    setScopedNotes(readStudyNotes(undefined, activeUid));
    setEditingNoteId(null);
    setNoteDraft('');
    setNoteSaveStatus('idle');
    setNoteSaveError('');
  }, [activeUid]);

  const updateReaderPrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    setReaderPrefs((prev) => {
      const next = { ...prev, ...patch };
      writeReaderPreferences(next);
      if (patch.focusMode === true) setOutlineOpen(false);
      if (patch.focusMode === false) setOutlineOpen(true);
      return next;
    });
  }, []);

  const handleResetReaderPrefs = useCallback(() => {
    const reset = resetReaderPreferences();
    setReaderPrefs(reset);
    setOutlineOpen(true);
  }, []);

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

  // Debounced autosave while editing an existing note (never discards draft on error)
  useEffect(() => {
    if (!editingNoteId || !mod || !activeLesson || !noteDraft.trim()) return;
    setNoteSaveStatus('saving');
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      const res = saveStudyNoteWithStatus(
        {
          id: editingNoteId,
          moduleId: mod.id,
          moduleTitle: `${mod.number} · ${mod.title}`,
          lessonId: activeLesson.id,
          lessonTitle: activeLesson.title,
          content: noteDraft,
        },
        undefined,
        activeUid,
      );
      if (res.ok) {
        setScopedNotes(res.notes);
        setNoteSaveStatus('saved');
        setNoteSaveError('');
      } else {
        setNoteSaveStatus('error');
        setNoteSaveError('Device storage is full or blocked. Your draft is still here — copy or export it before leaving.');
      }
    }, 650);
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [editingNoteId, noteDraft, mod, activeLesson, activeUid]);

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

  const lessonNotes = scopedNotes.filter(
    (n) => n.moduleId === mod.id && n.lessonId === activeLesson.id,
  );

  const handleSaveQuickNote = () => {
    if (!noteDraft.trim()) return;
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    setNoteSaveStatus('saving');
    const res = saveStudyNoteWithStatus(
      {
        id: editingNoteId || undefined,
        moduleId: mod.id,
        moduleTitle: `${mod.number} · ${mod.title}`,
        lessonId: activeLesson.id,
        lessonTitle: activeLesson.title,
        content: noteDraft,
      },
      undefined,
      activeUid,
    );
    if (res.ok) {
      setScopedNotes(res.notes);
      setNoteSaveStatus('saved');
      setNoteSaveError('');
      setEditingNoteId(null);
      setNoteDraft('');
    } else {
      setNoteSaveStatus('error');
      setNoteSaveError(
        'Could not save note to device storage (storage full or restricted). Your draft is preserved.',
      );
    }
  };

  const handleEditNote = (note: StudyNote) => {
    setEditingNoteId(note.id);
    setNoteDraft(note.content);
    setNoteSaveStatus('idle');
    setNoteSaveError('');
  };

  const handleDeleteNote = (id: string) => {
    const res = deleteStudyNoteWithStatus(id, undefined, activeUid);
    if (res.ok) {
      setScopedNotes(res.notes);
      if (editingNoteId === id) {
        setEditingNoteId(null);
        setNoteDraft('');
        setNoteSaveStatus('idle');
      }
    } else {
      setNoteSaveStatus('error');
      setNoteSaveError('Could not remove note from device storage.');
    }
  };

  const handleInspectTerm = (entry: GlossaryEntry) => {
    pushRecentGlossaryTerm(entry.id);
    setInspectedTerm(entry);
  };

  const handleToggleFocus = () => {
    updateReaderPrefs({ focusMode: !readerPrefs.focusMode });
  };

  const modCompletedCount = mod.lessons.filter((l) =>
    progress.completedLessonKeys.includes(lessonCompositeKey(mod.id, l.id)),
  ).length;
  const moduleProgressPercent =
    mod.lessons.length > 0
      ? Math.round((Math.max(modCompletedCount, lessonIdx + 1) / mod.lessons.length) * 100)
      : 0;

  const relatedVisualisers = getVisualisersForLesson(mod.id, activeLesson.id).slice(0, 2);

  return (
    <div className="min-w-0 pb-24 md:pb-8 anim-fade-lift">
      {/* Slim Violet + Lime Reading Progress Indicator */}
      <div
        className="w-full h-[3px] rounded-full bg-[#EAE6F3] overflow-hidden mb-3 md:mb-4"
        role="progressbar"
        aria-valuenow={moduleProgressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Module progress: ${moduleProgressPercent}%`}
      >
        <div
          className="h-full bg-[#6842FA] transition-all duration-300"
          style={{ width: `${moduleProgressPercent}%` }}
        />
      </div>

      {/* Mobile Compact Action Bar (single calm row, zero clutter) */}
      <div className="md:hidden flex items-center justify-between gap-2 pb-3 mb-5 border-b border-[#E6E3EE]">
        <button
          type="button"
          onClick={() => setMobileLessonsOpen(true)}
          aria-label="Open module outline"
          className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-[10px] border border-[#E2DEF0] bg-white text-xs font-bold text-[#141329] cursor-pointer"
        >
          <ListChecks className="w-3.5 h-3.5 text-[#6842FA]" aria-hidden="true" />
          <span>Outline</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setNotesSheetOpen(true)}
            aria-label="Open study notes"
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-[10px] border border-[#E2DEF0] bg-white text-xs font-bold text-[#141329] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#6842FA]" aria-hidden="true" />
            <span>Notes{lessonNotes.length > 0 ? ` (${lessonNotes.length})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobilePrefsOpen(true)}
            aria-label="Reading preferences"
            className="inline-flex items-center justify-center w-[38px] min-h-[38px] rounded-[10px] border border-[#E2DEF0] bg-white text-[#141329] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Desktop Compact Reading Toolbar */}
      <div className="hidden md:flex items-center justify-between gap-3 pb-3 mb-7 border-b border-[#E6E3EE]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setOutlineOpen((v) => !v)}
            aria-pressed={outlineOpen}
            aria-label={outlineOpen ? 'Hide module outline' : 'Show module outline'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[#E2DEF0] bg-white text-[#141329] hover:border-[#6842FA] cursor-pointer shrink-0"
          >
            {outlineOpen ? (
              <PanelLeftClose className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
            <Link
              to="/learn"
              className="inline-flex items-center gap-1 text-[#5B5873] hover:text-[#6842FA] shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Academy</span>
            </Link>
            <span className="text-[#D4CFE2]">/</span>
            <span className="font-mono text-[#6842FA] truncate">
              Module {mod.number} · {mod.shortTitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            role="group"
            aria-label="Lesson reading language"
            className="inline-flex items-center rounded-[9px] border border-[#E2DEF0] bg-white p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={progress.language === 'en'}
              className={`px-2.5 py-1 rounded-[7px] font-semibold cursor-pointer ${
                progress.language === 'en'
                  ? 'bg-[#141329] text-white'
                  : 'text-[#5B5873] hover:text-[#141329]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hinglish')}
              aria-pressed={progress.language === 'hinglish'}
              className={`px-2.5 py-1 rounded-[7px] font-semibold cursor-pointer ${
                progress.language === 'hinglish'
                  ? 'bg-[#141329] text-white'
                  : 'text-[#5B5873] hover:text-[#141329]'
              }`}
            >
              Hinglish
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              updateReaderPrefs({
                textSize:
                  readerPrefs.textSize === 'sm'
                    ? 'md'
                    : readerPrefs.textSize === 'md'
                      ? 'lg'
                      : 'sm',
              })
            }
            aria-label={`Text size: ${readerPrefs.textSize}. Click to cycle.`}
            className={`px-2.5 h-9 rounded-[9px] border text-xs font-bold cursor-pointer ${
              readerPrefs.textSize === 'lg'
                ? 'border-[#6842FA] bg-[#F5F2FF] text-[#6842FA]'
                : 'border-[#E2DEF0] bg-white text-[#141329] hover:border-[#6842FA]'
            }`}
          >
            {readerPrefs.textSize === 'lg' ? 'A+' : readerPrefs.textSize === 'sm' ? 'A-' : 'A'}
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
            className="w-9 h-9 rounded-[9px] border border-[#E2DEF0] bg-white hover:border-[#6842FA] inline-flex items-center justify-center text-[#141329] cursor-pointer"
          >
            <Bookmark
              className={`w-4 h-4 ${isLessonBookmarked ? 'fill-[#6842FA] text-[#6842FA]' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => setNotesSheetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[9px] border border-[#E2DEF0] bg-white hover:border-[#6842FA] text-xs font-semibold text-[#141329] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#6842FA]" aria-hidden="true" />
            <span>Notes{lessonNotes.length > 0 ? ` (${lessonNotes.length})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFocus}
            aria-pressed={readerPrefs.focusMode}
            title={readerPrefs.focusMode ? 'Exit focus mode' : 'Focus mode'}
            className={`w-9 h-9 rounded-[9px] border inline-flex items-center justify-center cursor-pointer ${
              readerPrefs.focusMode
                ? 'border-[#6842FA] bg-[#F5F2FF] text-[#6842FA]'
                : 'border-[#E2DEF0] bg-white text-[#141329] hover:border-[#6842FA]'
            }`}
          >
            {readerPrefs.focusMode ? (
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              openWithPrompt(
                progress.language === 'hinglish'
                  ? `"${activeLesson.title}" lesson ko simple analogy aur example ke saath samjhao.`
                  : `Explain "${activeLesson.title}" simply with an everyday analogy and one check question.`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[9px] bg-[#6842FA] hover:bg-[#5532E0] text-xs font-bold text-white cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask Bitty</span>
          </button>
        </div>
      </div>

      {/* Focused 2-Zone Textbook Layout: Collapsible Outline + Centered 740px Reading Column */}
      <div className="flex items-start gap-8 lg:gap-10">
        {outlineOpen && !readerPrefs.focusMode ? (
          <aside className="hidden lg:block w-[280px] shrink-0 sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-1 space-y-3">
            <div className="rounded-[16px] border border-[#E2DEF0] bg-white p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] text-[#6842FA]">
                    Curriculum Outline
                  </p>
                  <p className="text-[11px] font-mono text-[#666380] mt-0.5 tabular-nums">
                    {CURRICULUM_MODULES_META.length} modules · {modCompletedCount}/{mod.lessons.length} here
                  </p>
                </div>
                <a
                  href="#module-assessment"
                  className="text-[11px] font-bold text-[#6842FA] hover:underline shrink-0"
                >
                  Quiz ↓
                </a>
              </div>

              <FullCurriculumOutline
                activeModuleId={mod.id}
                activeLessonId={activeLesson.id}
                completedLessonKeys={progress.completedLessonKeys}
                compact
              />
            </div>
          </aside>
        ) : null}

        {/* Centered Calm Textbook Reading Column (680–760px optimal measure) */}
        <article className="flex-1 min-w-0 max-w-[740px] mx-auto w-full space-y-7">
          {progress.language === 'hinglish' && !hinglishInfo.hasHinglish ? (
            <div className="rounded-[12px] border border-[#EFE2C6] bg-[#FCF7EC] px-4 py-2.5 flex items-center gap-2 text-xs text-[#7A4E00]">
              <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Hinglish edition is still being authored for this lesson — displaying the clear English version.
              </span>
            </div>
          ) : null}

          <header className="space-y-2.5">
            <p className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#6842FA]">
              Module {mod.number} · Lesson {activeLesson.order} of {mod.lessons.length}
            </p>
            <h1 className="font-serif text-[30px] sm:text-[40px] font-bold tracking-[-0.015em] text-[#141329] leading-[1.15]">
              {displayTitle}
            </h1>
          </header>

          <LearningObjectiveBanner
            objective={activeLesson.objective}
            durationMinutes={activeLesson.durationMinutes}
            difficulty={activeLesson.difficulty}
          />

          {/* Opening Hook Question — calm editorial lead */}
          <div className="py-1 border-b border-[#E6E3EE] pb-5 space-y-1.5">
            <p className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#666380]">
              Think About This First
            </p>
            <p className="font-serif text-[20px] sm:text-[22px] text-[#141329] leading-[1.4]">
              {displayOpeningQuestion}
            </p>
          </div>

          <ConceptExplanationBlock
            paragraphs={displayExplanation}
            glossaryTermIds={activeLesson.glossaryTerms}
            onInspectTerm={handleInspectTerm}
            textSize={readerPrefs.textSize}
            lineSpacing={readerPrefs.lineSpacing}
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
              <details className="rounded-[14px] border border-[#E2DEF0] bg-white p-4">
                <summary className="cursor-pointer text-xs sm:text-sm font-bold text-[#6842FA] min-h-[36px] flex items-center">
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
              <details className="rounded-[14px] border border-[#E2DEF0] bg-white p-4">
                <summary className="cursor-pointer text-xs sm:text-sm font-bold text-[#6842FA] min-h-[36px] flex items-center">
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
          <section aria-label="Knowledge checks" className="space-y-4 pt-2">
            <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#6842FA]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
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

          {/* Lab Experiment Bridge */}
          {activeLesson.experimentLink ? (
            <div className="rounded-[14px] border border-[#DCE1F2] bg-[#F5F7FD] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.11em] text-[#3748A8]">
                  <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply in Lab</span>
                </div>
                <p className="text-base font-extrabold text-[#141329]">
                  {activeLesson.experimentLink.title}
                </p>
                <p className="text-xs sm:text-sm text-[#3C3A52]">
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
            <div className="rounded-[14px] border border-[#D8CEF8] bg-[#F6F3FF] p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.11em] text-[#6842FA]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explore Visually</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {relatedVisualisers.map((vis) => (
                  <div
                    key={vis.slug}
                    className="rounded-[10px] border border-[#E2DEF0] bg-white p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#141329]">{vis.name}</p>
                      <p className="text-xs text-[#3C3A52] mt-0.5">{vis.oneLineExplanation}</p>
                    </div>
                    <PrimaryLinkButton
                      to={`${vis.route}?from=${encodeURIComponent(
                        `/learn/${mod.id}/${activeLesson.id}`,
                      )}`}
                      size="sm"
                    >
                      <span>Open Visualiser</span>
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
      </div>

      {/* Expandable Full-Curriculum Outline Sheet (Mobile) */}
      <BottomSheet
        open={mobileLessonsOpen}
        onClose={() => setMobileLessonsOpen(false)}
        title="Curriculum Outline"
        subtitle={`${CURRICULUM_MODULES_META.length} modules · Module ${mod.number}: ${modCompletedCount}/${mod.lessons.length} done`}
        testId="reader-outline-sheet"
      >
        <FullCurriculumOutline
          activeModuleId={mod.id}
          activeLessonId={activeLesson.id}
          completedLessonKeys={progress.completedLessonKeys}
          onNavigate={() => setMobileLessonsOpen(false)}
        />
      </BottomSheet>

      {/* Study Notes & Vocabulary Sheet (Desktop + Mobile — UID-isolated & portaled) */}
      <BottomSheet
        open={notesSheetOpen}
        onClose={() => setNotesSheetOpen(false)}
        title="Study Notes & Vocabulary"
        subtitle={`Module ${mod.number} · ${activeLesson.title}`}
        testId="reader-notes-sheet"
      >
        <div className="space-y-5">
          <ReaderNotesPanel
            moduleId={mod.id}
            moduleTitle={`${mod.number} · ${mod.title}`}
            lessonId={activeLesson.id}
            lessonTitle={activeLesson.title}
            notes={scopedNotes}
            noteDraft={noteDraft}
            editingNoteId={editingNoteId}
            saveStatus={noteSaveStatus}
            saveError={noteSaveError}
            onDraftChange={(val) => {
              setNoteDraft(val);
              if (noteSaveStatus === 'saved') setNoteSaveStatus('idle');
            }}
            onSave={handleSaveQuickNote}
            onEdit={handleEditNote}
            onCancelEdit={() => {
              setEditingNoteId(null);
              setNoteDraft('');
              setNoteSaveStatus('idle');
              setNoteSaveError('');
            }}
            onDelete={handleDeleteNote}
            onCloseSheet={() => setNotesSheetOpen(false)}
          />

          {activeLesson.glossaryTerms.length > 0 ? (
            <div className="space-y-2 pt-3 border-t border-[#E6E3EE]">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#6842FA]">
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
                      onClick={() => {
                        setNotesSheetOpen(false);
                        handleInspectTerm(entry);
                      }}
                      className="px-2.5 py-1.5 rounded-[7px] border border-[#E2DEF0] bg-white hover:border-[#6842FA] text-xs font-semibold text-[#141329] cursor-pointer"
                    >
                      {entry.term}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </BottomSheet>

      {/* Mobile Reading Preferences Sheet (Portaled + persisted) */}
      <BottomSheet
        open={mobilePrefsOpen}
        onClose={() => setMobilePrefsOpen(false)}
        title="Reading Preferences"
        subtitle="Saved automatically across lessons"
        testId="reader-prefs-sheet"
      >
        <div className="space-y-4">
          <ReaderPreferencesControls
            prefs={readerPrefs}
            language={progress.language}
            onUpdatePrefs={updateReaderPrefs}
            onLanguageChange={setLanguage}
            onReset={handleResetReaderPrefs}
          />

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
            className="w-full min-h-[44px] rounded-[11px] border border-[#E2DEF0] bg-white inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#141329] cursor-pointer"
          >
            <Bookmark
              className={`w-4 h-4 ${isLessonBookmarked ? 'fill-[#6842FA] text-[#6842FA]' : ''}`}
              aria-hidden="true"
            />
            <span>{isLessonBookmarked ? 'Bookmarked (Tap to Remove)' : 'Bookmark This Lesson'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobilePrefsOpen(false);
              openWithPrompt(
                progress.language === 'hinglish'
                  ? `"${activeLesson.title}" lesson ko simple analogy aur example ke saath samjhao.`
                  : `Explain "${activeLesson.title}" simply with an everyday analogy and one check question.`,
              );
            }}
            className="w-full min-h-[44px] rounded-[11px] bg-[#6842FA] text-white inline-flex items-center justify-center gap-2 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Ask Bitty About This Lesson</span>
          </button>
        </div>
      </BottomSheet>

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

      {/* Sticky Mobile Safe-Area Navigation Bar (zero double nav bars, zero Ask Bitty overlap) */}
      <div
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E6E3EE] bg-[#FCFAF6]/97 backdrop-blur-md px-4 pt-2.5 safe-bottom-pad shadow-[0_-4px_16px_rgba(20,19,41,0.06)] no-print"
        data-testid="lesson-sticky-bar"
      >
        <div className="flex items-center gap-2.5">
          {prevTarget ? (
            <Link
              to={`/learn/${prevTarget.moduleId}/${prevTarget.lessonId}`}
              className="min-h-[44px] px-4 rounded-[11px] border border-[#E2DEF0] bg-white inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#141329] shrink-0 active:bg-[#F5F2FF]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </Link>
          ) : (
            <Link
              to="/learn"
              className="min-h-[44px] px-4 rounded-[11px] border border-[#E2DEF0] bg-white inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#5B5873] shrink-0 active:bg-[#F5F2FF]"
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
              className="flex-1 min-h-[44px] px-4 rounded-[11px] bg-[#141329] active:bg-[#6842FA] inline-flex items-center justify-center gap-1.5 text-xs font-bold text-white transition-colors"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4 text-[#C1FA48]" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!isCompleted) toggleLessonComplete(mod.id, activeLesson.id);
                document.getElementById('module-assessment')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex-1 min-h-[44px] px-4 rounded-[11px] bg-[#6842FA] text-white inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer"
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
