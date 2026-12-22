import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FolderGit2,
  Lightbulb,
  Maximize2,
  Minimize2,
  MoreVertical,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useAskLearnML } from '../../services/AskLearnMLContext';
import { extractPreviewSnippet } from '../../tutor/contextSanitizer';
import { getNextHintLevel } from '../../tutor/validators';
import { CODING_EXERCISES, CODING_TRACKS, getExerciseById } from '../exercises/catalog';
import { pyodideClient } from '../runtime/pyodideClient';
import {
  deleteSavedScript,
  listExerciseProgress,
  listSavedScripts,
  loadPlaygroundDraft,
  loadUnfinishedActivity,
  saveExerciseProgress,
  savePlaygroundDraft,
  saveScript,
  saveUnfinishedActivity,
} from '../storage/codingStorage';
import type {
  CodingExercise,
  CodingTrackId,
  ExerciseProgress,
  ExecutionResult,
  RuntimeStatusEvent,
  SavedScript,
  UnfinishedActivity,
} from '../types/coding';
import { PythonEditor } from '../components/PythonEditor';
import { OutputPanel } from '../components/OutputPanel';
import { ExplainCodeDrawer } from '../components/ExplainCodeDrawer';
import { SavedScriptsDrawer } from '../components/SavedScriptsDrawer';

const DEFAULT_STARTER_CODE = 'name = "Learnbit"\nprint("Welcome to", name)';

interface PreloadLocationState {
  preloadCode?: string;
  preloadTitle?: string;
  fromRoute?: string;
  fromLabel?: string;
}

export const PythonPlaygroundPage: React.FC = () => {
  usePageTitle(
    'Python Playground — Learnbit',
    'Write and run genuine Python in your browser with interactive exercises, charts, Pandas tables, and beginner-friendly error explanations.',
  );

  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const locState = (location.state as PreloadLocationState | null) ?? null;

  const initialExerciseId = searchParams.get('exercise');
  const fromRoute = locState?.fromRoute ?? searchParams.get('from');
  const fromLabel =
    locState?.fromLabel ?? (fromRoute?.startsWith('/learn') ? 'Return to Lesson' : 'Return');

  const [code, setCode] = useState<string>(() => {
    if (locState?.preloadCode) return locState.preloadCode;
    if (initialExerciseId) {
      return getExerciseById(initialExerciseId)?.starterCode ?? DEFAULT_STARTER_CODE;
    }
    return DEFAULT_STARTER_CODE;
  });
  const [scriptTitle, setScriptTitle] = useState<string>(
    locState?.preloadTitle ?? 'My Python Script',
  );
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(
    initialExerciseId && getExerciseById(initialExerciseId) ? initialExerciseId : null,
  );
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusEvent>({
    status: pyodideClient.getStatus(),
    message: 'Python loads only when you click Run Code.',
  });

  // UI preferences
  const [mobileTab, setMobileTab] = useState<'code' | 'output'>('code');
  const [showExerciseBrowser, setShowExerciseBrowser] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<CodingTrackId>('foundations');
  const [showExplain, setShowExplain] = useState(false);
  const [showScripts, setShowScripts] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg'>('base');
  const [wordWrap, setWordWrap] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);

  // Persistent state
  const [scripts, setScripts] = useState<SavedScript[]>([]);
  const [exerciseProgress, setExerciseProgress] = useState<Record<string, ExerciseProgress>>({});
  const [unfinished, setUnfinished] = useState<UnfinishedActivity | null>(null);

  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const { updateTutorContext, requestCodeShare, registerCodeInserter, setHideTrigger } = useAskLearnML();
  const [hintLevel, setHintLevel] = useState<number>(0);

  const activeExercise: CodingExercise | null = useMemo(
    () => (activeExerciseId ? getExerciseById(activeExerciseId) ?? null : null),
    [activeExerciseId],
  );

  // Subscribe to runtime status
  useEffect(() => pyodideClient.onStatus(setRuntimeStatus), []);

  // Keep tutor context privacy-safe (no auto-sending raw code)
  useEffect(() => {
    updateTutorContext({
      pageType: 'playground',
      route: '/build/python',
      algorithm: activeExercise?.title || 'Python Playground',
      learningObjective: activeExercise?.objective || 'Practice Python for Machine Learning',
      parameters: undefined,
      metrics: undefined,
    });
  }, [activeExercise, updateTutorContext]);

  useEffect(() => {
    setHideTrigger(fullscreen);
    return () => setHideTrigger(false);
  }, [fullscreen, setHideTrigger]);

  // Register safe code inserter (never auto-executes)
  useEffect(() => {
    registerCodeInserter((snippet: string) => {
      setCode(snippet);
      setUnsaved(true);
      setSaveBanner('Inserted snippet — review before running');
      setTimeout(() => setSaveBanner(null), 2600);
    });
    return () => registerCodeInserter(null);
  }, [registerCodeInserter]);

  const handleOpenCodeMentor = (
    mode: 'explain_code' | 'explain_error' | 'review_solution' | 'explain_output' | 'hint',
  ) => {
    const preview = extractPreviewSnippet(code);
    const nextHint = mode === 'hint' ? getNextHintLevel(hintLevel) : undefined;
    if (nextHint) setHintLevel(nextHint);

    const promptMap = {
      explain_code: 'Explain what this Python code excerpt does step by step.',
      explain_error: 'Explain this Python error and how I can fix it safely.',
      review_solution: 'Review my Python solution and suggest one clean improvement.',
      explain_output: 'Explain what this output means in plain Python/ML terms.',
      hint: `Give me a Level ${nextHint} hint for this Python task.`,
    };

    requestCodeShare({
      mode,
      prompt: promptMap[mode],
      codeSnippet: preview.text,
      errorMessage: result?.error ? `${result.error.type}: ${result.error.message}` : undefined,
      outputExcerpt: result?.stdout ? result.stdout.slice(0, 400) : undefined,
      taskDescription: activeExercise?.problemStatement || scriptTitle,
      hintLevel: nextHint,
      redactedCount: preview.redactedCount,
    });
  };

  // Load saved local state on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedScripts, loadedProgress, lastAct, draft] = await Promise.all([
        listSavedScripts(),
        listExerciseProgress(),
        loadUnfinishedActivity(),
        loadPlaygroundDraft(),
      ]);
      if (!mounted) return;
      setScripts(loadedScripts);
      const map: Record<string, ExerciseProgress> = {};
      loadedProgress.forEach((p) => {
        map[p.exerciseId] = p;
      });
      setExerciseProgress(map);
      setUnfinished(lastAct);

      // Restore draft only if not coming from explicit preload or exercise query
      if (!locState?.preloadCode && !initialExerciseId && draft?.code) {
        setCode(draft.code);
        setScriptTitle(draft.title || 'My Python Script');
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave draft gently
  useEffect(() => {
    const timer = setTimeout(() => {
      void savePlaygroundDraft(code, scriptTitle);
    }, 900);
    return () => clearTimeout(timer);
  }, [code, scriptTitle]);

  // Close More menu on outside click
  useEffect(() => {
    if (!showMoreMenu) return;
    const onDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showMoreMenu]);

  const handleCodeChange = useCallback((next: string) => {
    setCode(next);
    setUnsaved(true);
  }, []);

  const flashSave = (msg: string) => {
    setSaveBanner(msg);
    setTimeout(() => setSaveBanner(null), 2000);
  };

  const handleSaveCurrent = useCallback(
    async (customTitle?: string) => {
      const title = (customTitle ?? scriptTitle).trim() || 'My Python Script';
      const now = new Date().toISOString();
      const entry: SavedScript = {
        id: `script-${Date.now()}`,
        title,
        code,
        createdAt: now,
        updatedAt: now,
      };
      await saveScript(entry);
      const all = await listSavedScripts();
      setScripts(all);
      setScriptTitle(title);
      setUnsaved(false);
      flashSave('Saved locally');
    },
    [code, scriptTitle],
  );

  const handleRun = useCallback(async () => {
    if (isRunning) return;
    setResult(null);
    setIsRunning(true);
    // Mobile UX: auto-transition to Output view when running
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('output');
    }

    try {
      const execResult = await pyodideClient.runCode(code, {
        extraPackages: activeExercise?.packages,
        extraDatasets: activeExercise?.datasets,
        tests: activeExercise?.tests,
      });
      setResult(execResult);

      if (activeExercise) {
        const allPassed = Boolean(
          execResult.ok &&
            execResult.testResults &&
            execResult.testResults.length > 0 &&
            execResult.testResults.every((t) => t.passed),
        );
        const prev = exerciseProgress[activeExercise.id];
        const nextProgress: ExerciseProgress = {
          exerciseId: activeExercise.id,
          attempted: true,
          completed: Boolean(prev?.completed || allPassed),
          lastCode: code,
          attempts: (prev?.attempts ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        };
        await saveExerciseProgress(nextProgress);
        setExerciseProgress((old) => ({ ...old, [activeExercise.id]: nextProgress }));
        await saveUnfinishedActivity({
          kind: 'exercise',
          id: activeExercise.id,
          title: activeExercise.title,
          route: `/build/python?exercise=${encodeURIComponent(activeExercise.id)}`,
          subtitle: allPassed ? 'Completed — try modifying!' : activeExercise.levelLabel,
          updatedAt: new Date().toISOString(),
        });
      } else {
        await saveUnfinishedActivity({
          kind: 'playground',
          id: 'playground',
          title: scriptTitle || 'Python Playground',
          route: '/build/python',
          subtitle: 'Continue editing your Python script',
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      setResult({
        ok: false,
        stdout: '',
        stderr: '',
        lastValue: null,
        dataframes: [],
        figures: [],
        error: {
          type: 'RuntimeError',
          message: err instanceof Error ? err.message : String(err),
          line: null,
          traceback: '',
        },
        durationMs: 0,
        loadedPackages: [],
        truncatedStdout: false,
        truncatedStderr: false,
      });
    } finally {
      setIsRunning(false);
    }
  }, [activeExercise, code, exerciseProgress, isRunning, scriptTitle]);

  const handleStop = () => {
    pyodideClient.stopAndReset('stopped');
    setIsRunning(false);
  };

  const handleRestart = async () => {
    setShowMoreMenu(false);
    await pyodideClient.restart();
    setResult(null);
    flashSave('Runtime restarted');
  };

  const selectExercise = (ex: CodingExercise) => {
    setActiveExerciseId(ex.id);
    setSelectedTrack(ex.track);
    setCode(exerciseProgress[ex.id]?.lastCode ?? ex.starterCode);
    setScriptTitle(ex.title);
    setResult(null);
    setShowHints(false);
    setShowSolution(false);
    setShowExerciseBrowser(false);
    setMobileTab('code');
    setSearchParams({ exercise: ex.id }, { replace: true });
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const exitExerciseMode = () => {
    setActiveExerciseId(null);
    setCode(DEFAULT_STARTER_CODE);
    setScriptTitle('My Python Script');
    setResult(null);
    setSearchParams({}, { replace: true });
  };

  const handleCopy = async () => {
    setShowMoreMenu(false);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadPy = () => {
    setShowMoreMenu(false);
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scriptTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'script'}.py`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const trackExercises = useMemo(
    () => CODING_EXERCISES.filter((e) => e.track === selectedTrack),
    [selectedTrack],
  );

  const completedCount = useMemo(
    () => Object.values(exerciseProgress).filter((p) => p.completed).length,
    [exerciseProgress],
  );

  return (
    <div className={fullscreen ? 'fixed inset-0 z-40 bg-[#F9FAF7] overflow-y-auto p-3 pb-24 sm:p-5 sm:pb-6' : 'space-y-4 sm:space-y-6 pb-24 lg:pb-16'}>
      {/* Return to lesson/studio bridge */}
      {!fullscreen && fromRoute && fromRoute.startsWith('/') && (
        <div>
          <Link
            to={fromRoute}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#086B57] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            {fromLabel}
          </Link>
        </div>
      )}

      {/* Calm beginner hero */}
      {!fullscreen && !activeExercise && (
        <section className="rounded-[20px] sm:rounded-[22px] border border-[#DCE4DF] bg-white p-4 sm:p-8 shadow-[0_8px_28px_rgba(20,33,61,0.04)] space-y-3.5 sm:space-y-5">
          <div className="max-w-2xl space-y-1.5 sm:space-y-2.5">
            <div className="text-[10.5px] sm:text-[11px] font-mono uppercase tracking-[0.14em] text-[#086B57]">
              Python Playground
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#14213D] leading-[1.15]">
              Write your first Python program.
            </h1>
            <p className="text-xs sm:text-base text-[#52615D] leading-relaxed">
              Write a few lines of code, run them and see what happens.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSelectedTrack('foundations');
                setShowExerciseBrowser(true);
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[12px] bg-[#086B57] text-white text-sm font-semibold hover:bg-[#065444] transition-colors"
            >
              <Play className="w-4 h-4" />
              Start Learning Python
            </button>
            <button
              type="button"
              onClick={() => {
                setShowExerciseBrowser(false);
                workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[12px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#14213D] hover:border-[#086B57] transition-colors"
            >
              Open Playground
            </button>
            <Link
              to="/build/projects"
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-sm font-semibold text-[#14213D] hover:border-[#086B57] transition-colors"
            >
              <FolderGit2 className="w-4 h-4 text-[#086B57]" />
              Explore Guided Projects
            </Link>
          </div>

          {/* Returning user banner */}
          {unfinished && unfinished.route !== '/build/python' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] px-4 py-3 text-sm">
              <div className="min-w-0">
                <span className="font-semibold text-[#14213D]">Continue:</span>{' '}
                <span className="text-[#334155]">{unfinished.title}</span>
              </div>
              <Link
                to={unfinished.route}
                className="text-xs font-semibold text-[#086B57] hover:underline shrink-0"
              >
                Resume →
              </Link>
            </div>
          )}

          {/* Subtle secondary mode link */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#52615D]">
            <span>
              {completedCount}/{CODING_EXERCISES.length} practice exercises completed · runs offline-isolated via Pyodide
            </span>
            <Link
              to="/build/notebook"
              className="font-semibold text-[#086B57] hover:underline"
            >
              Open Notebook Mode →
            </Link>
          </div>
        </section>
      )}

      {/* Active exercise brief */}
      {!fullscreen && activeExercise && (
        <section className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#086B57]">
                <span>{activeExercise.levelLabel}</span>
                <span>·</span>
                <span>{activeExercise.difficulty}</span>
                {exerciseProgress[activeExercise.id]?.completed && (
                  <span className="inline-flex items-center gap-1 text-[#086B57] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold text-[#14213D]">
                {activeExercise.number}. {activeExercise.title}
              </h1>
              <p className="text-sm text-[#334155] leading-relaxed">
                {activeExercise.problemStatement}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowExerciseBrowser((s) => !s)}
                className="px-3 h-9 rounded-[10px] border border-[#DCE4DF] text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
              >
                All Exercises
              </button>
              <button
                type="button"
                onClick={exitExerciseMode}
                className="px-3 h-9 rounded-[10px] border border-[#DCE4DF] text-xs font-semibold text-[#52615D] hover:border-[#086B57]"
              >
                Free Mode
              </button>
            </div>
          </div>

          {activeExercise.predictPrompt && (
            <div className="rounded-[10px] bg-[#F9FAF7] border border-[#E5ECE8] px-3 py-2 text-xs text-[#334155]">
              <strong>Predict first:</strong> {activeExercise.predictPrompt}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setShowHints((s) => !s)}
              className="inline-flex items-center gap-1 font-semibold text-[#086B57] hover:underline"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              {showHints ? 'Hide hints' : 'Show hint'}
            </button>
            <button
              type="button"
              onClick={() => setShowSolution((s) => !s)}
              className="font-semibold text-[#52615D] hover:underline"
            >
              {showSolution ? 'Hide solution' : 'View solution'}
            </button>
            <Link
              to={activeExercise.relatedLessonRoute}
              className="inline-flex items-center gap-1 font-semibold text-[#14213D] hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#086B57]" />
              {activeExercise.relatedLessonTitle}
            </Link>
          </div>

          {showHints && (
            <ul className="list-disc pl-5 text-xs text-[#334155] space-y-1 bg-[#FFFBEB] border border-[#FDE68A] rounded-[10px] p-3">
              {activeExercise.hints.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}

          {showSolution && (
            <div className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#14213D]">
                <span>Reference solution</span>
                <button
                  type="button"
                  onClick={() => {
                    setCode(activeExercise.solutionCode);
                    setShowSolution(false);
                  }}
                  className="text-[#086B57] hover:underline"
                >
                  Load into editor
                </button>
              </div>
              <pre className="text-xs font-mono text-[#14213D] overflow-x-auto whitespace-pre">
                {activeExercise.solutionCode}
              </pre>
            </div>
          )}
        </section>
      )}

      {/* Collapsible exercise browser */}
      {!fullscreen && showExerciseBrowser && (
        <section className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">
                Practice Exercises ({CODING_EXERCISES.length} validated challenges)
              </h2>
              <p className="text-xs text-[#52615D]">
                Choose a level and work through real runnable Python checks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExerciseBrowser(false)}
              className="text-xs font-semibold text-[#52615D] hover:text-[#14213D]"
            >
              Close
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {CODING_TRACKS.map((track) => {
              const active = selectedTrack === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => setSelectedTrack(track.id)}
                  className={`shrink-0 px-3.5 h-9 rounded-[10px] text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#086B57] text-white border-[#086B57]'
                      : 'bg-[#F9FAF7] text-[#334155] border-[#DCE4DF] hover:border-[#086B57]'
                  }`}
                >
                  {track.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {trackExercises.map((ex) => {
              const prog = exerciseProgress[ex.id];
              const isSelected = activeExerciseId === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => selectExercise(ex)}
                  className={`text-left rounded-[12px] border p-3 transition-colors space-y-1 ${
                    isSelected
                      ? 'border-[#086B57] bg-[#E8F6F0]'
                      : 'border-[#DCE4DF] bg-white hover:border-[#086B57]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#52615D]">
                    <span>#{ex.number} · {ex.difficulty}</span>
                    {prog?.completed && (
                      <CheckCircle2 className="w-4 h-4 text-[#086B57] shrink-0" />
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#14213D]">
                    {ex.title}
                  </div>
                  <div className="text-xs text-[#52615D] line-clamp-2">
                    {ex.objective}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Editor + Output Workspace */}
      <section ref={workspaceRef} className="space-y-3 scroll-mt-20">
        {/* Compact toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowExerciseBrowser((s) => !s)}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#086B57]" />
              Examples
            </button>
            <button
              type="button"
              onClick={() => setShowExplain(true)}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#086B57]" />
              <span className="hidden sm:inline">Explain Example</span>
              <span className="sm:hidden">Guide</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenCodeMentor(result?.error ? 'explain_error' : 'explain_code')}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#086B57]/30 bg-[#E8F6F0] text-xs font-semibold text-[#086B57] hover:bg-[#D5ECE1]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{result?.error ? 'Explain Error' : 'Explain Code'}</span>
              <span className="sm:hidden">Tutor</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenCodeMentor('hint')}
              className="hidden md:inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#086B57]" />
              <span>Hint {Math.min(hintLevel + 1, 4)}/4</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenCodeMentor(result?.stdout ? 'explain_output' : 'review_solution')}
              className="hidden lg:inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <span>{result?.stdout ? 'Explain Output' : 'Review Solution'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {saveBanner && (
              <span className="text-xs font-mono text-[#086B57] hidden sm:inline">
                {saveBanner}
              </span>
            )}
            {unsaved && !saveBanner && (
              <span className="text-[11px] font-mono text-[#7A8882] hidden md:inline">
                Autosaved draft
              </span>
            )}

            {isRunning ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#DC2626] text-white text-sm font-semibold hover:bg-[#B91C1C]"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRun}
                data-testid="run-python-btn"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-[10px] bg-[#086B57] text-white text-sm font-semibold hover:bg-[#065444] shadow-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                Run Code
              </button>
            )}

            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setShowMoreMenu((s) => !s)}
                aria-label="More editor actions"
                className="h-10 w-10 inline-flex items-center justify-center rounded-[10px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57]"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {showMoreMenu && (
                <div className="absolute right-0 top-12 z-30 w-52 rounded-[14px] border border-[#DCE4DF] bg-white shadow-xl p-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      void handleSaveCurrent();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <Save className="w-3.5 h-3.5" /> Save script
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowScripts(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <FileCode2 className="w-3.5 h-3.5" /> Saved scripts ({scripts.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#086B57]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy code'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPy}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <Download className="w-3.5 h-3.5" /> Download .py
                  </button>
                  <div className="my-1 border-t border-[#E5ECE8]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setResult(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear output
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setCode(activeExercise?.starterCode ?? DEFAULT_STARTER_CODE);
                      setResult(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset code
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restart runtime
                  </button>
                  <div className="my-1 border-t border-[#E5ECE8]" />
                  <button
                    type="button"
                    onClick={() =>
                      setFontSize((s) => (s === 'sm' ? 'base' : s === 'base' ? 'lg' : 'sm'))
                    }
                    className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <span>Font size</span>
                    <span className="font-mono text-[#52615D]">{fontSize}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWordWrap((w) => !w)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <span>Word wrap</span>
                    <span className="font-mono text-[#52615D]">{wordWrap ? 'On' : 'Off'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFallbackMode((f) => !f)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    <span>Simple editor</span>
                    <span className="font-mono text-[#52615D]">{fallbackMode ? 'On' : 'Off'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setFullscreen((f) => !f);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-[#F9FAF7] text-[#14213D]"
                  >
                    {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* One gentle instruction */}
        {!activeExercise && code.trim() === DEFAULT_STARTER_CODE.trim() && (
          <p className="text-xs text-[#52615D]">
            Change the name and run the code again.{' '}
            <span className="hidden sm:inline">
              Shortcut: <kbd className="font-mono px-1 py-0.5 rounded bg-white border border-[#DCE4DF]">Ctrl+Enter</kbd>
            </span>
          </p>
        )}

        {/* Mobile segmented view: Code | Output */}
        <div
          className="grid grid-cols-2 p-1 rounded-[12px] border border-[#DCE4DF] bg-[#F1F5F2] lg:hidden"
          role="tablist"
          aria-label="Workspace view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'code'}
            onClick={() => setMobileTab('code')}
            className={`h-9 rounded-[9px] text-xs font-semibold transition-colors ${
              mobileTab === 'code'
                ? 'bg-white text-[#14213D] shadow-sm'
                : 'text-[#52615D]'
            }`}
          >
            Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'output'}
            onClick={() => setMobileTab('output')}
            className={`h-9 rounded-[9px] text-xs font-semibold transition-colors ${
              mobileTab === 'output'
                ? 'bg-white text-[#14213D] shadow-sm'
                : 'text-[#52615D]'
            }`}
          >
            Output{result?.error ? ' (!)' : result ? ' ✓' : ''}
          </button>
        </div>

        {/* Split workspace on desktop, single focused panel on mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className={mobileTab === 'output' ? 'hidden lg:block' : 'block'}>
            <PythonEditor
              value={code}
              onChange={handleCodeChange}
              onRun={() => void handleRun()}
              onSave={() => void handleSaveCurrent()}
              errorLine={result?.error?.line ?? null}
              fontSize={fontSize}
              wordWrap={wordWrap}
              fallbackMode={fallbackMode}
              minHeight={fullscreen ? 420 : 280}
              maxHeight={fullscreen ? 'calc(100vh - 180px)' : 520}
            />
          </div>
          <div className={mobileTab === 'code' ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'}>
            <OutputPanel
              result={result}
              runtimeStatus={runtimeStatus}
              isRunning={isRunning}
              onRetry={() => void handleRun()}
              onReturnToCode={() => setMobileTab('code')}
            />
          </div>
        </div>
      </section>

      {/* Optional Drawers */}
      <ExplainCodeDrawer
        open={showExplain}
        onClose={() => setShowExplain(false)}
        code={code}
        exercise={activeExercise}
      />

      <SavedScriptsDrawer
        open={showScripts}
        onClose={() => setShowScripts(false)}
        scripts={scripts}
        currentCode={code}
        onLoadScript={(s) => {
          setActiveExerciseId(null);
          setCode(s.code);
          setScriptTitle(s.title);
          setResult(null);
          setUnsaved(false);
        }}
        onSaveCurrent={handleSaveCurrent}
        onDeleteScript={async (id) => {
          await deleteSavedScript(id);
          setScripts(await listSavedScripts());
        }}
        onDuplicateScript={async (s) => {
          const now = new Date().toISOString();
          await saveScript({
            ...s,
            id: `script-${Date.now()}`,
            title: `${s.title} (Copy)`,
            createdAt: now,
            updatedAt: now,
          });
          setScripts(await listSavedScripts());
        }}
        onImportCode={(t, importedCode) => {
          setActiveExerciseId(null);
          setScriptTitle(t);
          setCode(importedCode);
          setResult(null);
          setUnsaved(true);
          flashSave('Imported — click Run Code to execute');
        }}
      />

      {/* Quick switch to guided projects below workspace */}
      {!fullscreen && !activeExercise && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#DCE4DF] bg-white px-4 py-3 text-sm">
          <span className="text-[#52615D]">
            Ready for a complete real-world workflow from dataset to evaluation?
          </span>
          <button
            type="button"
            onClick={() => navigate('/build/projects')}
            className="font-semibold text-[#086B57] hover:underline"
          >
            Browse 10 Guided Projects →
          </button>
        </div>
      )}

      {/* Sticky Mobile Coding Action Bar (lg:hidden, global bottom nav hidden on /build/python) */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#F9FAF7]/95 backdrop-blur-md border-t border-[#DCE4DF] px-3 pt-2"
        style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center gap-2 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => setMobileTab((t) => (t === 'code' ? 'output' : 'code'))}
            className="min-h-[44px] px-3.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#14213D] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>{mobileTab === 'code' ? 'Output' : 'Code'}</span>
            {mobileTab === 'code' && result?.error ? (
              <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-label="Has error" />
            ) : mobileTab === 'code' && result ? (
              <span className="w-2 h-2 rounded-full bg-[#086B57]" aria-label="Has output" />
            ) : null}
          </button>
          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              className="flex-1 min-h-[44px] rounded-[12px] bg-[#DC2626] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Stop Execution</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleRun()}
              className="flex-1 min-h-[44px] rounded-[12px] bg-[#086B57] text-white text-sm font-bold inline-flex items-center justify-center gap-2 active:bg-[#065444] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Run Python</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
