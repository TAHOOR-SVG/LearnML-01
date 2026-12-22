import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  Info,
  Lightbulb,
  Play,
  Sparkles,
  Square,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { getGuidedProjectById } from '../projects/catalog';
import { pyodideClient } from '../runtime/pyodideClient';
import { exportNotebookToIpynb } from '../notebooks/ipynb';
import {
  listProjectProgress,
  saveProjectProgress,
  saveUnfinishedActivity,
} from '../storage/codingStorage';
import type {
  ExecutionResult,
  NotebookCell,
  ProjectProgress,
  RuntimeStatusEvent,
} from '../types/coding';
import { PythonEditor } from '../components/PythonEditor';
import { OutputPanel } from '../components/OutputPanel';

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const GuidedProjectWorkspacePage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const project = projectId ? getGuidedProjectById(projectId) : undefined;

  usePageTitle(
    project ? `${project.title} — Python Projects` : 'Project Not Found — Learnbit',
    project?.shortDescription ?? 'Guided Python Machine Learning project workspace.',
  );

  const [stepIdx, setStepIdx] = useState(0);
  const [stepCode, setStepCode] = useState<Record<string, string>>({});
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [mobileTab, setMobileTab] = useState<'code' | 'output'>('code');
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusEvent>({
    status: pyodideClient.getStatus(),
    message: 'Python loads only when you click Run Step.',
  });

  useEffect(() => pyodideClient.onStatus(setRuntimeStatus), []);

  useEffect(() => {
    if (!project) return;
    void listProjectProgress().then((items) => {
      const saved = items.find((p) => p.projectId === project.id);
      if (saved) {
        setStepIdx(Math.min(saved.currentStepIndex, project.steps.length - 1));
        setCompletedStepIds(saved.completedStepIds);
        setStepCode(saved.stepCode);
      }
    });
  }, [project]);

  if (!project) {
    return (
      <div className="py-12 space-y-4 text-center">
        <h1 className="text-2xl font-semibold text-[#14213D]">Project not found</h1>
        <Link
          to="/build/projects"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#086B57] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Guided Projects
        </Link>
      </div>
    );
  }

  const currentStep = project.steps[stepIdx] ?? project.steps[0];
  const currentCode = stepCode[currentStep.id] ?? currentStep.starterCode;

  const persistProgress = async (
    nextCompleted: string[],
    nextStepIdx: number,
    nextCodeMap: Record<string, string>,
  ) => {
    const completedAll = project.steps.every((s) => nextCompleted.includes(s.id));
    const record: ProjectProgress = {
      projectId: project.id,
      completedStepIds: nextCompleted,
      currentStepIndex: nextStepIdx,
      stepCode: nextCodeMap,
      completed: completedAll,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectProgress(record);
    await saveUnfinishedActivity({
      kind: 'project',
      id: project.id,
      title: project.title,
      route: `/build/projects/${project.id}`,
      subtitle: `Step ${nextStepIdx + 1} of ${project.steps.length}`,
      updatedAt: record.updatedAt,
    });
  };

  const handleRunStep = async () => {
    if (isRunning) return;
    setIsRunning(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('output');
    }

    try {
      const res = await pyodideClient.runCode(currentCode, {
        extraPackages: Array.from(new Set([...project.packages, ...currentStep.packages])),
        extraDatasets: Array.from(new Set([...project.datasets, ...(currentStep.datasets ?? [])])),
        tests: currentStep.checkCode
          ? [
              {
                name: currentStep.checkDescription ?? 'Step check',
                code: currentStep.checkCode,
                failureHint: currentStep.hints[0] ?? 'Review this step and try again.',
              },
            ]
          : undefined,
      });
      setResult(res);

      const passed =
        res.ok &&
        (!res.testResults || res.testResults.every((t) => t.passed));
      if (passed) {
        const nextCompleted = Array.from(
          new Set([...completedStepIds, currentStep.id]),
        );
        setCompletedStepIds(nextCompleted);
        const nextCodeMap = { ...stepCode, [currentStep.id]: currentCode };
        await persistProgress(nextCompleted, stepIdx, nextCodeMap);
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleExportPy = () => {
    const combined = project.steps
      .map(
        (s) =>
          `# Step ${s.number}: ${s.title}\n# ${s.objective}\n\n${stepCode[s.id] ?? s.starterCode}`,
      )
      .join('\n\n\n');
    downloadFile(combined, `${project.id}.py`, 'text/x-python');
  };

  const handleExportIpynb = () => {
    const cells: NotebookCell[] = [
      {
        id: 'intro',
        type: 'markdown',
        source: `# ${project.title}\n\n${project.shortDescription}\n\n**Dataset:** ${project.datasetSource}`,
        executionCount: null,
        lastRunSource: null,
        output: null,
        collapsed: false,
      },
      ...project.steps.flatMap((s): NotebookCell[] => [
        {
          id: `${s.id}-md`,
          type: 'markdown',
          source: `## Step ${s.number}: ${s.title}\n${s.objective}`,
          executionCount: null,
          lastRunSource: null,
          output: null,
          collapsed: false,
        },
        {
          id: `${s.id}-code`,
          type: 'code',
          source: stepCode[s.id] ?? s.starterCode,
          executionCount: null,
          lastRunSource: null,
          output: null,
          collapsed: false,
        },
      ]),
    ];
    downloadFile(
      exportNotebookToIpynb(cells, project.title),
      `${project.id}.ipynb`,
      'application/x-ipynb+json',
    );
  };

  const goToStep = (nextIdx: number) => {
    setStepIdx(nextIdx);
    setResult(null);
    setShowHint(false);
    setMobileTab('code');
    void persistProgress(completedStepIds, nextIdx, stepCode);
  };

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/build/projects"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#086B57] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          All Guided Projects
        </Link>

        {project.relatedStudioProjectId && (
          <div className="inline-flex rounded-[10px] border border-[#DCE4DF] bg-white p-0.5 text-xs font-semibold">
            <Link
              to={`/studio?project=${project.relatedStudioProjectId}`}
              className="px-3 py-1.5 rounded-[8px] text-[#52615D] hover:text-[#14213D] inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" /> No-Code Mode
            </Link>
            <span className="px-3 py-1.5 rounded-[8px] bg-[#086B57] text-white">
              Python Mode
            </span>
          </div>
        )}
      </div>

      {/* Project header */}
      <header className="rounded-[20px] border border-[#DCE4DF] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#086B57]">
              Project {project.number} · {project.difficulty} · {completedStepIds.length}/{project.steps.length} steps done
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#14213D]">
              {project.title}
            </h1>
            <p className="text-sm text-[#52615D] max-w-2xl">
              {project.shortDescription}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportPy}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Download className="w-3.5 h-3.5" /> .py
            </button>
            <button
              type="button"
              onClick={handleExportIpynb}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
            >
              <Download className="w-3.5 h-3.5" /> .ipynb
            </button>
          </div>
        </div>

        <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] px-3.5 py-2.5 text-xs text-[#334155] flex items-start gap-2">
          <Info className="w-4 h-4 text-[#086B57] shrink-0 mt-0.5" />
          <div>
            <strong>Dataset:</strong> {project.datasetLabel} — {project.datasetNotice}
          </div>
        </div>
      </header>

      {/* Step selector strip */}
      <nav aria-label="Project steps" className="flex gap-2 overflow-x-auto pb-1">
        {project.steps.map((s, idx) => {
          const done = completedStepIds.includes(s.id);
          const active = idx === stepIdx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goToStep(idx)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 h-10 rounded-[10px] border text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#086B57] text-white border-[#086B57]'
                  : done
                    ? 'bg-[#E8F6F0] text-[#086B57] border-[#BCD2C7]'
                    : 'bg-white text-[#334155] border-[#DCE4DF] hover:border-[#086B57]'
              }`}
            >
              {done && <CheckCircle2 className="w-3.5 h-3.5" />}
              {s.number}. {s.title}
            </button>
          );
        })}
      </nav>

      {/* Active step brief + run */}
      <section className="space-y-3">
        <div className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-semibold text-[#14213D]">
              Step {currentStep.number}: {currentStep.title}
            </h2>
            <p className="text-sm text-[#334155]">{currentStep.objective}</p>
            <p className="text-xs text-[#52615D]">{currentStep.explanation}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1 font-semibold text-[#086B57] hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHint ? 'Hide hint' : 'Show hint'}
              </button>
              <Link
                to={project.relatedLessonRoute}
                className="inline-flex items-center gap-1 font-semibold text-[#52615D] hover:text-[#14213D]"
              >
                <BookOpen className="w-3.5 h-3.5" /> Related lesson
              </Link>
            </div>
            {showHint && (
              <p className="text-xs text-[#78350F] bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] px-3 py-2 mt-1">
                {currentStep.hints.join(' ')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isRunning ? (
              <button
                type="button"
                onClick={() => {
                  pyodideClient.stopAndReset('stopped');
                  setIsRunning(false);
                }}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#DC2626] text-white text-xs font-semibold"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleRunStep()}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-[10px] bg-[#086B57] text-white text-sm font-semibold hover:bg-[#065444]"
              >
                <Play className="w-4 h-4 fill-current" /> Run Step
              </button>
            )}
          </div>
        </div>

        {/* Mobile segmented view */}
        <div className="grid grid-cols-2 p-1 rounded-[12px] border border-[#DCE4DF] bg-[#F1F5F2] lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('code')}
            className={`h-9 rounded-[9px] text-xs font-semibold ${
              mobileTab === 'code' ? 'bg-white text-[#14213D] shadow-sm' : 'text-[#52615D]'
            }`}
          >
            Code
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('output')}
            className={`h-9 rounded-[9px] text-xs font-semibold ${
              mobileTab === 'output' ? 'bg-white text-[#14213D] shadow-sm' : 'text-[#52615D]'
            }`}
          >
            Output
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={mobileTab === 'output' ? 'hidden lg:block' : 'block'}>
            <PythonEditor
              value={currentCode}
              onChange={(val) =>
                setStepCode((prev) => ({ ...prev, [currentStep.id]: val }))
              }
              onRun={() => void handleRunStep()}
              errorLine={result?.error?.line ?? null}
              minHeight={260}
            />
          </div>
          <div className={mobileTab === 'code' ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'}>
            <OutputPanel
              result={result}
              runtimeStatus={runtimeStatus}
              isRunning={isRunning}
              emptyHint="Click Run Step to execute this project step with real Python."
              onReturnToCode={() => setMobileTab('code')}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => goToStep(stepIdx - 1)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous Step
          </button>
          <button
            type="button"
            disabled={stepIdx >= project.steps.length - 1}
            onClick={() => goToStep(stepIdx + 1)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] border border-[#086B57] bg-[#E8F6F0] text-xs font-semibold text-[#086B57] disabled:opacity-40"
          >
            Next Step <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Honest Limitations & Final Challenge */}
      <section className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1">
          <h3 className="font-semibold text-[#14213D]">Next experiment</h3>
          <p className="text-[#52615D] leading-relaxed">{project.finalChallenge}</p>
        </div>
        <div className="space-y-1">
          <h3 className="font-semibold text-[#14213D]">Real-world limitations</h3>
          <ul className="list-disc pl-4 space-y-0.5 text-[#52615D]">
            {project.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
