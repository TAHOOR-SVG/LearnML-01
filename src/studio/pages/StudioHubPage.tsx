import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  Database,
  FolderOpen,
  GitCompareArrows,
  Play,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  ResultPanel,
  SecondaryButton,
  StatusBadge,
} from '../../components/ui/DesignSystem';
import {
  ExperienceModeToggle,
  GuidedWalkthrough,
} from '../../components/ui/GuidedWalkthrough';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { useStudio } from '../hooks/StudioContext';
import { GUIDED_MINI_PROJECTS } from '../datasets/guidedProjects';
import { getPythonProjectForStudioId } from '../../coding/projects/catalog';
import { DatasetUploadZone } from '../components/DatasetUploadZone';
import type { Dataset, GuidedMiniProject, StudioProject } from '../types/studio';

const BEGINNER_EXAMPLES = [
  {
    datasetId: 'student-performance',
    title: 'Predict examination marks',
    subtitle: 'See how study hours and attendance relate to final scores.',
    tag: 'Regression · Beginner',
    accent: 'bg-[#EAF2FF] border-[#C5D8F5] text-[#1E3A8A]',
  },
  {
    datasetId: 'iris',
    title: 'Identify flowers',
    subtitle: 'Classify three iris species from petal and sepal measurements.',
    tag: 'Classification · Beginner',
    accent: 'bg-[#F0EBFF] border-[#CEC2EF] text-[#4C1D95]',
  },
  {
    datasetId: 'customer-segmentation',
    title: 'Group customers',
    subtitle: 'Find natural shopper clusters without any preset labels.',
    tag: 'Clustering · Beginner',
    accent: 'bg-[#FFF6D9] border-[#E5CF8B] text-[#92400E]',
  },
] as const;

function evaluateGuidedProgress(
  gp: GuidedMiniProject,
  projects: StudioProject[],
): { doneCount: number; totalCount: number; matchedProjectId: string | null } {
  const matching = projects.filter(
    (p) => p.guidedProjectId === gp.id || p.sampleDatasetId === gp.datasetId,
  );
  if (matching.length === 0) {
    return { doneCount: 0, totalCount: gp.checkpoints.length, matchedProjectId: null };
  }
  const best = matching[0];
  let done = 0;
  gp.checkpoints.forEach((cp, idx) => {
    if (idx === 0) done++;
    else if (idx === 1 && best.activeModel) done++;
    else if (idx === 2) {
      if (cp.id.includes('compare') && best.experimentRuns.length >= 2) done++;
      else if (best.activeModel?.evaluation) done++;
    }
  });
  return {
    doneCount: Math.min(done, gp.checkpoints.length),
    totalCount: gp.checkpoints.length,
    matchedProjectId: best.id,
  };
}

export const StudioHubPage: React.FC = () => {
  usePageTitle(
    'Build a Model — ML Studio',
    'Start with a simple example dataset or upload your own CSV, Excel, or JSON file to build and test Machine Learning models right in your browser.',
  );
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isGuided } = useExperienceMode();
  const { projects, activeProject, startFromSample, startFromUploadedDataset, selectProject } =
    useStudio();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [hubError, setHubError] = useState<string | null>(null);
  const launchedParamRef = useRef<string | null>(null);

  const recentProject = activeProject ?? projects[0] ?? null;

  useEffect(() => {
    const projectParam = searchParams.get('project');
    if (!projectParam || launchedParamRef.current === projectParam) return;
    const match = GUIDED_MINI_PROJECTS.find((g) => g.id === projectParam);
    if (!match) return;
    launchedParamRef.current = projectParam;
    setSearchParams({}, { replace: true });
    void (async () => {
      try {
        await startFromSample(match.datasetId, {
          name: match.title,
          guidedProjectId: match.id,
        });
        navigate('/studio/workspace');
      } catch (err) {
        setHubError(
          err instanceof Error ? err.message : 'Could not open No-Code project.',
        );
      }
    })();
  }, [navigate, searchParams, setSearchParams, startFromSample]);

  const guidedCards = useMemo(
    () =>
      GUIDED_MINI_PROJECTS.map((gp) => ({
        gp,
        progress: evaluateGuidedProgress(gp, projects),
      })),
    [projects],
  );

  const handleImportComplete = async (dataset: Dataset, saveLocally: boolean) => {
    setHubError(null);
    try {
      await startFromUploadedDataset(dataset, saveLocally);
      setUploadOpen(false);
      navigate('/studio/workspace');
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not create project from dataset.');
    }
  };

  const handleStartExample = async (datasetId: string, title: string) => {
    setHubError(null);
    setStartingId(datasetId);
    try {
      await startFromSample(datasetId, { name: title });
      navigate('/studio/workspace');
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not load example dataset.');
    } finally {
      setStartingId(null);
    }
  };

  const handleStartGuided = async (gp: GuidedMiniProject) => {
    setHubError(null);
    setStartingId(gp.id);
    try {
      await startFromSample(gp.datasetId, {
        name: gp.title,
        guidedProjectId: gp.id,
      });
      navigate('/studio/workspace');
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not load guided project.');
    } finally {
      setStartingId(null);
    }
  };

  const handleContinue = async () => {
    if (!recentProject) return;
    await selectProject(recentProject.id);
    navigate('/studio/workspace');
  };

  const quickTools = [
    {
      to: '/studio/compare',
      title: 'Compare Models & AutoML',
      description: 'Compare algorithms fairly on one split or run bounded AutoML.',
      icon: <GitCompareArrows className="w-5 h-5 text-[#086B57]" aria-hidden="true" />,
    },
    {
      to: '/studio/predict',
      title: 'Prediction Studio',
      description: 'Single, side-by-side, or batch CSV predictions with explanations.',
      icon: <Sparkles className="w-5 h-5 text-[#086B57]" aria-hidden="true" />,
    },
    {
      to: '/studio/what-if',
      title: 'What-If Simulator',
      description: 'Adjust input values to see how model predictions shift live.',
      icon: <SlidersHorizontal className="w-5 h-5 text-[#086B57]" aria-hidden="true" />,
    },
    {
      to: '/studio/projects',
      title: 'Saved Projects',
      description: 'Manage, export, or delete your local browser ML projects.',
      icon: <FolderOpen className="w-5 h-5 text-[#086B57]" aria-hidden="true" />,
    },
  ];

  const accentClasses: Record<string, string> = {
    blue: 'bg-[#EAF2FF] border-[#C5D8F5] text-[#1E3A8A]',
    lavender: 'bg-[#F0EBFF] border-[#CEC2EF] text-[#4C1D95]',
    yellow: 'bg-[#FFF6D9] border-[#E5CF8B] text-[#92400E]',
    peach: 'bg-[#FFF0E3] border-[#E8C5AB] text-[#9A3412]',
  };

  return (
    <div className="space-y-4 sm:space-y-8 pb-10">
      {/* Compact mobile header */}
      <div className="md:hidden flex items-start justify-between gap-2 pb-1">
        <div className="min-w-0 space-y-0.5">
          <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-[#14213D] leading-tight">
            Build a <span className="editorial-accent">model</span>
          </h1>
          <p className="text-xs text-[#52615D] leading-snug">
            Pick an example below or upload your own file.
          </p>
        </div>
        <div className="shrink-0 pt-0.5">
          <GuidedWalkthrough
            id="studio-hub-mobile"
            heading="ML Studio"
            steps={[
              {
                title: 'Pick data in one click',
                body: 'Try one of the 3 beginner example datasets below, or upload your own CSV, Excel, or JSON file.',
              },
              {
                title: 'Follow 5 clear steps',
                body: 'Guided Mode walks you through Choose Data, Understand, Prepare, Train, and Test with plain-language explanations.',
              },
              {
                title: '100% private in your browser',
                body: 'Your files never leave your device.',
              },
            ]}
          />
        </div>
      </div>

      {/* Desktop editorial PageHeader */}
      <div className="hidden md:block">
        <PageHeader
          kicker="Build · No-Code ML Studio"
          titleBefore="Build your own"
          titleAccent="model"
          subtitle="Start with a simple example dataset or upload your own file. Everything trains privately in your browser — no coding required."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <GuidedWalkthrough
                id="studio-hub"
                heading="ML Studio"
                steps={[
                  {
                    title: 'Pick data in one click',
                    body: 'Try one of the 3 beginner example datasets below, or upload your own CSV, Excel, or JSON file.',
                  },
                  {
                    title: 'Follow 5 clear steps',
                    body: 'Guided Mode walks you through Choose Data, Understand, Prepare, Train, and Test with plain-language explanations.',
                  },
                  {
                    title: '100% private in your browser',
                    body: 'Your files never leave your device. Switch to Free Exploration anytime for all 7 stages, AutoML, and model comparison.',
                  },
                ]}
              />
              <ExperienceModeToggle compact />
            </div>
          }
        />
      </div>

      {hubError ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[#EABBC9] bg-[#FCEBF2]/60 px-4 py-3 text-sm font-semibold text-[#9F1239]"
        >
          {hubError}
        </div>
      ) : null}

      {/* Contextual Resume Banner (only when a previous project actually exists) */}
      {recentProject ? (
        <section className="rounded-[14px] sm:rounded-[16px] border border-[#BCD2C7] bg-[#F4F9F6] p-3 sm:p-5 flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57]">
              Continue project
            </p>
            <p className="text-sm sm:text-base font-extrabold text-[#14213D] truncate">
              {recentProject.name}
            </p>
            <p className="hidden sm:block text-xs text-[#52615D]">
              Current step: {recentProject.currentStage.toUpperCase()} · {recentProject.experimentRuns.length} saved run(s)
            </p>
          </div>
          <SecondaryButton size="sm" onClick={handleContinue} className="shrink-0">
            <Play className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            <span>Resume</span>
          </SecondaryButton>
        </section>
      ) : null}

      {/* Mobile Primary Quick-Start: 3 compact examples + 1 primary Upload button */}
      <section aria-label="Quick start examples" className="md:hidden space-y-2.5">
        <div className="space-y-2">
          {BEGINNER_EXAMPLES.map((ex) => (
            <button
              key={ex.datasetId}
              type="button"
              disabled={startingId === ex.datasetId}
              onClick={() => void handleStartExample(ex.datasetId, ex.title)}
              className="w-full text-left rounded-[14px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-3.5 flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
            >
              <div className="min-w-0 space-y-1">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-[6px] border text-[10px] font-mono font-bold ${ex.accent}`}
                >
                  {ex.tag}
                </span>
                <p className="text-sm font-extrabold text-[#14213D] leading-tight truncate">
                  {ex.title}
                </p>
                <p className="text-[11px] text-[#52615D] leading-snug line-clamp-1">
                  {ex.subtitle}
                </p>
              </div>
              <span className="cta-lime inline-flex items-center gap-1 px-3 py-2 rounded-[10px] text-xs font-bold shrink-0">
                {startingId === ex.datasetId ? 'Loading…' : 'Start'}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <PrimaryButton onClick={() => setUploadOpen(true)} className="flex-1">
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload Your File</span>
          </PrimaryButton>
          <Link
            to="/studio/datasets"
            className="inline-flex items-center justify-center gap-1 rounded-[12px] border border-[#DCE4DF] bg-white px-3.5 py-2.5 text-xs font-bold text-[#14213D] min-h-[44px] whitespace-nowrap shrink-0"
          >
            <span>All 10</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="flex flex-col items-start gap-2 pt-0.5 px-0.5">
          <span className="text-[11px] text-[#52615D]">CSV, Excel, or JSON · Stays private in your browser</span>
          <ExperienceModeToggle compact />
        </div>
      </section>

      {/* Desktop Two Clear Primary Starting Paths */}
      <section aria-label="Start building a model" className="hidden md:grid grid-cols-2 gap-4">
        <ExperimentPanel className="flex flex-col justify-between gap-4 border-[#BCD2C7] bg-[#E8F6F0]/45">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-[12px] border border-[#BCD2C7] bg-white flex items-center justify-center">
              <Database className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold text-[#14213D]">
              Start with an Example
            </h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Use a clean educational dataset below to train and test your first model in under 2 minutes.
            </p>
          </div>
          <Link
            to="/studio/datasets"
            className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#086B57] px-4 py-2.5 text-sm font-semibold text-[#14213D] min-h-[44px] transition-colors"
          >
            <span>View All 10 Datasets</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </ExperimentPanel>

        <ExperimentPanel className="flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] flex items-center justify-center">
              <Upload className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold text-[#14213D]">
              Upload Your Own Data
            </h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Import a CSV, Excel (XLSX), or JSON file directly from your device. Nothing leaves your browser.
            </p>
          </div>
          <PrimaryButton onClick={() => setUploadOpen(true)} className="w-full">
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Choose File</span>
          </PrimaryButton>
        </ExperimentPanel>
      </section>

      {/* Desktop 3 Beginner Example Datasets */}
      <section aria-labelledby="beginner-examples-heading" className="hidden md:block space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="beginner-examples-heading" className="text-xl font-extrabold text-[#14213D]">
              Pick a beginner example
            </h2>
            <p className="text-sm text-[#52615D]">
              Choose one goal — the studio guides every step after.
            </p>
          </div>
          <Link
            to="/studio/datasets"
            className="text-xs font-semibold text-[#086B57] hover:underline whitespace-nowrap inline-flex items-center gap-1"
          >
            <span>View All Datasets</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {BEGINNER_EXAMPLES.map((ex) => (
            <ExperimentPanel key={ex.datasetId} className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-[8px] border text-[11px] font-mono font-bold ${ex.accent}`}
                >
                  {ex.tag}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[#14213D]">
                  {ex.title}
                </h3>
                <p className="text-sm text-[#334155] leading-relaxed">
                  {ex.subtitle}
                </p>
              </div>
              <PrimaryButton
                size="md"
                disabled={startingId === ex.datasetId}
                onClick={() => void handleStartExample(ex.datasetId, ex.title)}
                className="w-full"
              >
                <span>{startingId === ex.datasetId ? 'Loading…' : 'Start with this data'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </PrimaryButton>
            </ExperimentPanel>
          ))}
        </div>
      </section>

      {/* Phase 05: Python Coding Entry */}
      <section
        aria-labelledby="python-entry-heading"
        className="rounded-[18px] border border-[#BCD2C7] bg-[#F4F9F6] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-1.5 max-w-xl">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#086B57] flex items-center gap-1.5">
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Code with Python</span>
          </p>
          <h2 id="python-entry-heading" className="text-lg sm:text-xl font-extrabold text-[#14213D]">
            Ready to write real Python in your browser?
          </h2>
          <p className="text-sm text-[#334155] leading-relaxed">
            Run Python, NumPy, Pandas, Matplotlib, and scikit-learn safely inside an isolated sandbox — or build 10 guided ML projects step by step.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/build/python"
            className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-[12px] bg-[#086B57] text-white text-sm font-semibold hover:bg-[#065444]"
          >
            <span>Open Python Playground</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/build/projects"
            className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-[12px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#14213D] hover:border-[#086B57]"
          >
            Guided Projects
          </Link>
          <Link
            to="/build/notebook"
            className="inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-[12px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#52615D] hover:border-[#086B57] hover:text-[#14213D]"
          >
            Notebook
          </Link>
        </div>
      </section>

      {/* Progressive Disclosure: Extra Studio Tools & Guided Mini-Projects */}
      {isGuided && !showMoreTools ? (
        <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#14213D]">
              More Studio tools &amp; guided mini-projects
            </p>
            <p className="text-xs text-[#52615D]">
              Compare algorithms, run AutoML, open What-If Simulator, or manage saved projects.
            </p>
          </div>
          <SecondaryButton size="sm" onClick={() => setShowMoreTools(true)}>
            <span>Show tools</span>
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </SecondaryButton>
        </div>
      ) : (
        <div className="space-y-8">
          <section aria-labelledby="studio-tools-heading" className="space-y-4">
            <h2 id="studio-tools-heading" className="text-xl font-extrabold text-[#14213D]">
              Studio Tools
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {quickTools.map((tool) => (
                <Link
                  key={tool.to}
                  to={tool.to}
                  className="group rounded-[16px] border border-[#DCE4DF] bg-white hover:border-[#086B57] p-4 space-y-2.5 transition-all hover:-translate-y-0.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0] flex items-center justify-center">
                      {tool.icon}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#14213D] group-hover:text-[#086B57]">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-[#334155] leading-relaxed">{tool.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#086B57] pt-1">
                    Open tool <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section aria-labelledby="guided-projects-heading" className="space-y-4">
            <h2 id="guided-projects-heading" className="text-xl font-extrabold text-[#14213D]">
              4 Guided Mini Projects
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guidedCards.map(({ gp, progress }) => {
                const complete = progress.doneCount >= progress.totalCount && progress.totalCount > 0;
                return (
                  <ExperimentPanel key={gp.id} className="flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-[8px] border text-[11px] font-mono font-bold ${
                            accentClasses[gp.accent] ?? 'bg-[#E8F6F0] border-[#BCD2C7] text-[#075447]'
                          }`}
                        >
                          PROJECT {gp.number} · {gp.problemType.toUpperCase()}
                        </span>
                        {complete ? (
                          <StatusBadge tone="success">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Complete
                          </StatusBadge>
                        ) : (
                          <span className="text-[11px] font-mono font-semibold text-[#52615D] tabular-nums">
                            {progress.doneCount}/{progress.totalCount} checkpoints
                          </span>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#14213D]">{gp.title}</h3>
                      <p className="text-sm text-[#334155] leading-relaxed">
                        {gp.problemStatement}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#DCE4DF] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-xs font-semibold">
                        <Link
                          to={gp.relatedLessonRoute}
                          className="inline-flex items-center gap-1 text-[#086B57] hover:underline"
                        >
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          Lesson
                        </Link>
                        <Link
                          to={gp.relatedVisualiserRoute}
                          className="inline-flex items-center gap-1 text-[#086B57] hover:underline"
                        >
                          <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Visualiser
                        </Link>
                        {getPythonProjectForStudioId(gp.id) ? (
                          <Link
                            to={`/build/projects/${getPythonProjectForStudioId(gp.id)!.id}`}
                            className="inline-flex items-center gap-1 text-[#086B57] hover:underline"
                          >
                            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Python Mode
                          </Link>
                        ) : null}
                      </div>
                      <PrimaryButton
                        size="sm"
                        disabled={startingId === gp.id}
                        onClick={() => void handleStartGuided(gp)}
                      >
                        <span>{startingId === gp.id ? 'Loading…' : 'Start Project'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </PrimaryButton>
                    </div>
                  </ExperimentPanel>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Subtle Local Privacy Note */}
      <ResultPanel tone="mint" className="py-3.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <p className="text-[#14213D]">
          <strong className="text-[#086B57]">Private by default:</strong> Files stay inside your browser unless you opt in to save them locally.
        </p>
        <Link
          to="/studio/projects"
          className="font-bold text-[#086B57] hover:underline whitespace-nowrap shrink-0"
        >
          Manage saved projects
        </Link>
      </ResultPanel>

      <AccessibleDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Local Dataset"
        maxWidthClass="sm:max-w-2xl"
      >
        <DatasetUploadZone onImportComplete={handleImportComplete} />
      </AccessibleDialog>
    </div>
  );
};
