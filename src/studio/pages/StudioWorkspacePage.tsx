import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Database,
  RefreshCw,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  EmptyState,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  SecondaryButton,
  StatusBadge,
  Tabs,
} from '../../components/ui/DesignSystem';
import {
  ExperienceModeToggle,
  GuidedWalkthrough,
} from '../../components/ui/GuidedWalkthrough';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import { useStudio } from '../hooks/StudioContext';
import { GUIDED_MINI_PROJECTS } from '../datasets/guidedProjects';
import { DatasetUploadZone } from '../components/DatasetUploadZone';
import { ExploreAndEdaPanel } from '../components/ExploreAndEdaPanel';
import { PreparePipelinePanel } from '../components/PreparePipelinePanel';
import { ConfigureAndTrainPanel } from '../components/ConfigureAndTrainPanel';
import { EvaluateAndExplainPanel } from '../components/EvaluateAndExplainPanel';
import { StudioPythonCodeModal } from '../../coding/components/StudioPythonCodeModal';
import { getDefaultHyperparameters } from '../algorithms/registry';
import type {
  AlgorithmId,
  Dataset,
  HyperparameterValue,
  PipelineConfig,
  ProblemType,
  SplitConfig,
  StudioStage,
  WorkspaceMode,
} from '../types/studio';

const STAGES: { id: StudioStage; num: string; label: string; objective: string }[] = [
  { id: 'dataset', num: '01', label: 'Dataset', objective: 'Confirm your loaded dataset or import a replacement CSV/XLSX/JSON file.' },
  { id: 'explore', num: '02', label: 'Explore', objective: 'Inspect column types, missing cells, distributions, and relationships in the EDA Lab.' },
  { id: 'prepare', num: '03', label: 'Prepare', objective: 'Fix data quality issues and configure leakage-safe preprocessing (fit on training rows only).' },
  { id: 'configure', num: '04', label: 'Configure', objective: 'Choose problem type, target column, algorithm, hyperparameters, and train/val/test split.' },
  { id: 'train', num: '05', label: 'Train', objective: 'Fit the preprocessing pipeline and train the model locally inside your browser.' },
  { id: 'evaluate', num: '06', label: 'Evaluate', objective: 'Review validation/test metrics against baselines and inspect prediction explanations.' },
  { id: 'predict', num: '07', label: 'Predict & Export', objective: 'Test new inputs, export model JSON, or generate a PDF experiment report.' },
];

const GUIDED_FIVE_STEPS: { id: StudioStage; num: string; label: string; objective: string; mapsTo: StudioStage[] }[] = [
  { id: 'dataset', num: '01', label: 'Choose Data', objective: 'Confirm your loaded dataset or upload a CSV, Excel, or JSON file.', mapsTo: ['dataset'] },
  { id: 'explore', num: '02', label: 'Understand', objective: 'Inspect column types, missing values, distributions, and relationships.', mapsTo: ['explore'] },
  { id: 'prepare', num: '03', label: 'Prepare', objective: 'Clean quality issues and configure leakage-safe preprocessing on training rows.', mapsTo: ['prepare'] },
  { id: 'train', num: '04', label: 'Train', objective: 'Select your target and algorithm, then train your model inside the browser.', mapsTo: ['configure', 'train'] },
  { id: 'evaluate', num: '05', label: 'Test', objective: 'Evaluate held-out metrics, test predictions, and export your model or report.', mapsTo: ['evaluate', 'predict'] },
];

export const StudioWorkspacePage: React.FC = () => {
  usePageTitle(
    'Workspace — ML Studio',
    'Seven-stage no-code Machine Learning workflow: Dataset, Explore, Prepare, Configure, Train, Evaluate, and Predict & Export.',
  );
  const navigate = useNavigate();
  const { isGuided } = useExperienceMode();
  const [pythonModalOpen, setPythonModalOpen] = useState(false);
  const {
    activeProject,
    rawRows,
    cleanedRows,
    cleanedColumns,
    cleaningLogs,
    cleaningWarnings,
    trainingStatus,
    loadingProjects,
    startFromUploadedDataset,
    updateProject,
    updateRowsDirect,
    setStage,
    setWorkspaceMode,
    setColumnTypeOverride,
    startTraining,
    cancelTraining,
    attachImportedModel,
  } = useStudio();

  const guidedProject = useMemo(
    () =>
      activeProject?.guidedProjectId
        ? GUIDED_MINI_PROJECTS.find((g) => g.id === activeProject.guidedProjectId) ?? null
        : null,
    [activeProject?.guidedProjectId],
  );

  if (loadingProjects) {
    return (
      <div className="py-12 text-center text-sm font-mono text-[#52615D]">
        Loading ML Studio workspace…
      </div>
    );
  }

  if (!activeProject || rawRows.length === 0) {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader
          kicker="NO-CODE ML STUDIO"
          titleBefore="Your"
          titleAccent="workspace."
          subtitle="Load one of the 10 offline synthetic sample datasets or upload your own CSV, Excel, or JSON file to start the 7-stage Machine Learning workflow."
        />
        <EmptyState
          illustration={
            <div className="w-12 h-12 rounded-[14px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
              <Database className="w-6 h-6 text-[#086B57]" aria-hidden="true" />
            </div>
          }
          title="No dataset loaded yet"
          description="Pick a ready-to-use educational dataset or upload a file from your device. Everything runs locally in your browser."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <PrimaryLinkButton to="/studio/datasets">Browse 10 Sample Datasets</PrimaryLinkButton>
              <Link
                to="/studio"
                className="inline-flex items-center gap-2 rounded-[12px] border border-[#DCE4DF] bg-white hover:border-[#086B57] px-4 py-2.5 text-sm font-semibold text-[#14213D] min-h-[44px]"
              >
                Back to Studio Hub
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const currentIdx = Math.max(0, STAGES.findIndex((s) => s.id === activeProject.currentStage));
  const currentStageMeta = STAGES[currentIdx];
  const guidedIdx = Math.max(
    0,
    GUIDED_FIVE_STEPS.findIndex((g) => g.mapsTo.includes(activeProject.currentStage)),
  );
  const currentGuidedMeta = GUIDED_FIVE_STEPS[guidedIdx];
  const activeStepMeta = isGuided ? currentGuidedMeta : currentStageMeta;
  const activeNavIdx = isGuided ? guidedIdx : currentIdx;
  const activeNavList = isGuided ? GUIDED_FIVE_STEPS : STAGES;

  const handleImportReplacement = async (dataset: Dataset, saveLocally: boolean) => {
    await startFromUploadedDataset(dataset, saveLocally);
  };

  const handleChangePipeline = (next: PipelineConfig, invalidateReason: string) => {
    void updateProject(
      (p) => ({
        ...p,
        pipeline: next,
        trainingConfig: {
          ...p.trainingConfig,
          featureColumns: next.selectedFeatures,
          pipeline: next,
        },
      }),
      invalidateReason,
    );
  };

  const handleUpdateConfig = (
    patch: {
      problemType?: ProblemType;
      targetColumn?: string | null;
      algorithmId?: AlgorithmId;
      hyperparameters?: HyperparameterValue;
      split?: SplitConfig;
    },
    invalidateReason: string,
  ) => {
    void updateProject((p) => {
      const nextProblem = patch.problemType ?? p.trainingConfig.problemType;
      const nextTarget =
        patch.targetColumn !== undefined
          ? patch.targetColumn
          : nextProblem === 'clustering'
            ? null
            : p.trainingConfig.targetColumn;
      const nextAlgo = patch.algorithmId ?? p.trainingConfig.algorithmId;
      const nextHyper = patch.hyperparameters ?? p.trainingConfig.hyperparameters;
      const nextSplit = patch.split ?? p.split;

      const selectedFeatures = p.pipeline.selectedFeatures.filter((f) => f !== nextTarget);
      const nextPipe: PipelineConfig = {
        ...p.pipeline,
        targetColumn: nextTarget,
        selectedFeatures,
      };
      return {
        ...p,
        split: nextSplit,
        pipeline: nextPipe,
        trainingConfig: {
          ...p.trainingConfig,
          problemType: nextProblem,
          targetColumn: nextTarget,
          algorithmId: nextAlgo,
          hyperparameters: nextHyper,
          split: nextSplit,
          featureColumns: selectedFeatures,
          pipeline: nextPipe,
        },
      };
    }, invalidateReason);
  };

  const handleResetHyperparams = () => {
    const defaults = getDefaultHyperparameters(activeProject.trainingConfig.algorithmId);
    handleUpdateConfig(
      { hyperparameters: defaults },
      'Hyperparameters reset to defaults — retrain to update metrics.',
    );
  };

  return (
    <div className="space-y-3 sm:space-y-5 pb-12">
      {/* Breadcrumb + Project Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-semibold text-[#52615D] min-w-0">
          <Link to="/studio" className="inline-flex items-center gap-1 hover:text-[#086B57] shrink-0">
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">ML Studio</span>
          </Link>
          <span className="hidden sm:inline">/</span>
          <span className="text-[#14213D] font-bold truncate">{activeProject.name}</span>
          <span className="hidden md:inline-flex">
            <StatusBadge tone="neutral">
              {cleanedRows.length} rows · {cleanedColumns.length} cols
            </StatusBadge>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPythonModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-semibold text-[#14213D] cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            <span className="hidden md:inline">See the Python Code</span>
            <span className="md:hidden">Python</span>
          </button>
          <GuidedWalkthrough
            id="studio-workspace"
            heading="ML Studio Workspace"
            steps={[
              {
                title: 'Move left to right through 5 steps',
                body: 'Start by checking your data, exploring simple charts, fixing missing values, training a model, and testing predictions.',
              },
              {
                title: 'One button trains everything',
                body: 'On Step 04 (Train), click Train Model to fit your model safely on training rows and test it on unseen rows.',
              },
              {
                title: 'Need advanced settings?',
                body: 'Switch to Free Exploration anytime to unlock all 7 stages, custom hyperparameters, and full preprocessing options.',
              },
            ]}
          />
          <div className="hidden sm:flex items-center gap-2">
            <ExperienceModeToggle compact />
            {!isGuided ? (
              <Tabs
                items={[
                  { id: 'guided', label: 'Guided' },
                  { id: 'standard', label: 'Standard' },
                  { id: 'advanced', label: 'Advanced' },
                ]}
                activeId={activeProject.workspaceMode}
                onChange={(id) => setWorkspaceMode(id as WorkspaceMode)}
              />
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile Compact Step Progress Header (<sm) */}
      {(() => {
        const stepsList = isGuided ? GUIDED_FIVE_STEPS : STAGES;
        const activeStepIdx = Math.max(
          0,
          isGuided
            ? GUIDED_FIVE_STEPS.findIndex((g) => g.mapsTo.includes(activeProject.currentStage))
            : currentIdx,
        );
        const pct = Math.round(((activeStepIdx + 1) / stepsList.length) * 100);
        return (
          <div className="sm:hidden rounded-[14px] border border-[#DCE4DF] bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                  Step {activeStepIdx + 1} of {stepsList.length}
                </p>
                <p className="text-sm font-extrabold text-[#14213D] truncate">
                  {stepsList[activeStepIdx]?.label ?? currentStageMeta.label}
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#52615D] shrink-0">
                {pct}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EEF2EF] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#086B57] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
              {stepsList.map((step, idx) => {
                const isActive = idx === activeStepIdx;
                const isDone = idx < activeStepIdx;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setStage(step.id)}
                    className={`shrink-0 px-2.5 min-h-[32px] rounded-[8px] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#086B57] text-white'
                        : isDone
                          ? 'bg-[#E8F6F0] text-[#075447]'
                          : 'bg-[#F3F6F2] text-[#52615D]'
                    }`}
                  >
                    {idx + 1}. {step.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Persistent Pipeline Bar (sm+ desktop/tablet preserved intact) */}
      <nav
        aria-label="ML Studio workflow stages"
        className="hidden sm:block overflow-x-auto pb-0.5 -mx-1 px-1"
      >
        {isGuided ? (
          <div className="inline-flex items-center gap-1.5 min-w-full sm:min-w-0 rounded-[14px] border border-[#DCE4DF] bg-white p-1.5">
            {GUIDED_FIVE_STEPS.map((step, idx) => {
              const active = step.mapsTo.includes(activeProject.currentStage);
              const activeGroupIdx = Math.max(
                0,
                GUIDED_FIVE_STEPS.findIndex((g) => g.mapsTo.includes(activeProject.currentStage)),
              );
              const visited =
                idx < activeGroupIdx ||
                (step.id === 'evaluate' && Boolean(activeProject.activeModel));
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setStage(step.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-[10px] text-xs font-bold whitespace-nowrap shrink-0 transition-colors min-h-[38px] sm:min-h-[42px] cursor-pointer ${
                    active
                      ? 'bg-[#086B57] text-white'
                      : visited
                        ? 'bg-[#E8F6F0] text-[#075447] hover:bg-[#d8efe5]'
                        : 'text-[#334155] hover:bg-[#F9FAF7] hover:text-[#14213D]'
                  }`}
                >
                  <span className={`font-mono text-[10px] ${active ? 'text-[#C4EF91]' : 'text-[#52615D]'}`}>
                    {step.num}
                  </span>
                  <span>{step.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 min-w-full sm:min-w-0 rounded-[14px] border border-[#DCE4DF] bg-white p-1.5">
            {STAGES.map((stage, idx) => {
              const active = stage.id === activeProject.currentStage;
              const visited = idx < currentIdx || (stage.id === 'evaluate' && Boolean(activeProject.activeModel));
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setStage(stage.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-xs font-bold whitespace-nowrap shrink-0 transition-colors min-h-[40px] cursor-pointer ${
                    active
                      ? 'bg-[#086B57] text-white'
                      : visited
                        ? 'bg-[#E8F6F0] text-[#075447] hover:bg-[#d8efe5]'
                        : 'text-[#334155] hover:bg-[#F9FAF7] hover:text-[#14213D]'
                  }`}
                >
                  <span className={`font-mono text-[10px] ${active ? 'text-[#C4EF91]' : 'text-[#52615D]'}`}>
                    {stage.num}
                  </span>
                  <span>{stage.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Guided Mini Project Checkpoint Strip */}
      {guidedProject ? (
        <ExperimentPanel className="bg-[#EAF2FF]/45 border-[#C5D8F5] py-3.5 px-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-mono font-bold text-[#1E3A8A] uppercase tracking-wider">
              GUIDED PROJECT {guidedProject.number}: {guidedProject.title}
            </p>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <Link to={guidedProject.relatedLessonRoute} className="text-[#086B57] hover:underline">
                Related Lesson
              </Link>
              <Link to={guidedProject.relatedVisualiserRoute} className="text-[#086B57] hover:underline">
                Visualiser
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {guidedProject.checkpoints.map((cp, idx) => {
              const done =
                idx === 0 ||
                (idx === 1 && Boolean(activeProject.activeModel)) ||
                (idx === 2 &&
                  (cp.id.includes('compare')
                    ? activeProject.experimentRuns.length >= 2
                    : Boolean(activeProject.activeModel?.evaluation)));
              return (
                <span
                  key={cp.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-[11px] font-semibold ${
                    done
                      ? 'bg-[#C4EF91]/55 border-[#94C66A] text-[#143A25]'
                      : 'bg-white border-[#C5D8F5] text-[#1E3A8A]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{cp.label}</span>
                </span>
              );
            })}
          </div>
        </ExperimentPanel>
      ) : null}

      {/* Stale Model Warning */}
      {activeProject.modelStaleReason ? (
        <div
          role="alert"
          className="rounded-[14px] border border-[#E8C5AB] bg-[#FFF0E3] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm text-[#9A3412]">
              <p className="font-bold">Model out of sync with current settings</p>
              <p className="font-normal mt-0.5">{activeProject.modelStaleReason}</p>
            </div>
          </div>
          <PrimaryButton
            size="sm"
            onClick={() => {
              setStage('train');
              void startTraining();
            }}
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retrain Now</span>
          </PrimaryButton>
        </div>
      ) : null}

      {/* Stage Objective Strip: unified with active step model (5 Guided vs 7 Full stages) */}
      <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 sm:px-4 py-2 sm:py-2.5">
        <p className="text-xs sm:text-sm text-[#334155] min-w-0 truncate sm:whitespace-normal">
          <span className="font-mono font-bold text-[#086B57] mr-1.5 sm:mr-2">
            {activeStepMeta.num}. {activeStepMeta.label}
          </span>
          <span className="hidden sm:inline">{activeStepMeta.objective}</span>
        </p>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <SecondaryButton
            size="sm"
            disabled={activeNavIdx === 0}
            aria-label="Previous step"
            onClick={() => setStage(activeNavList[activeNavIdx - 1].id)}
            className="!px-2.5 sm:!px-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </SecondaryButton>
          <PrimaryButton
            size="sm"
            disabled={activeNavIdx === activeNavList.length - 1}
            onClick={() => setStage(activeNavList[activeNavIdx + 1].id)}
          >
            <span>Next</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </PrimaryButton>
        </div>
      </div>

      {/* Stage Content */}
      {activeProject.currentStage === 'dataset' ? (
        <div className="space-y-3 sm:space-y-4">
          <ExperimentPanel className="!p-3.5 sm:!p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <p className="text-[10px] sm:text-[11px] font-mono font-bold uppercase text-[#086B57]">ACTIVE DATASET</p>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#14213D]">{activeProject.datasetMeta.name}</h2>
                <p className="hidden sm:block text-xs text-[#52615D] mt-0.5">
                  Source: {activeProject.datasetMeta.source} · Licence: {activeProject.datasetMeta.licence}
                </p>
              </div>
              <SecondaryButton size="sm" onClick={() => navigate('/studio/datasets')} className="self-start sm:self-auto">
                Switch Dataset
              </SecondaryButton>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-1">
              <div className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 sm:p-3">
                <p className="text-[10px] font-mono uppercase text-[#52615D]">Rows</p>
                <p className="text-base sm:text-lg font-extrabold text-[#14213D] tabular-nums">{rawRows.length}</p>
              </div>
              <div className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 sm:p-3">
                <p className="text-[10px] font-mono uppercase text-[#52615D]">Columns</p>
                <p className="text-base sm:text-lg font-extrabold text-[#14213D] tabular-nums">{cleanedColumns.length}</p>
              </div>
              <div className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 sm:p-3">
                <p className="text-[10px] font-mono uppercase text-[#52615D]">Version</p>
                <p className="text-base sm:text-lg font-extrabold text-[#086B57] font-mono">{activeProject.datasetVersion}</p>
              </div>
              <div className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 sm:p-3">
                <p className="text-[10px] font-mono uppercase text-[#52615D]">Storage</p>
                <p className="text-xs font-bold text-[#14213D] mt-0.5 sm:mt-1">
                  {activeProject.sampleDatasetId
                    ? 'Offline Sample'
                    : activeProject.saveCustomDatasetLocally
                      ? 'Saved Locally'
                      : 'Session Only'}
                </p>
              </div>
            </div>
          </ExperimentPanel>

          <ExperimentPanel className="!p-3.5 sm:!p-5 space-y-2.5 sm:space-y-3">
            <h3 className="text-sm sm:text-base font-extrabold text-[#14213D]">Replace with Another File</h3>
            <DatasetUploadZone onImportComplete={handleImportReplacement} compact />
          </ExperimentPanel>
        </div>
      ) : null}

      {activeProject.currentStage === 'explore' ? (
        <ExploreAndEdaPanel
          rows={cleanedRows}
          columns={cleanedColumns}
          targetColumn={activeProject.trainingConfig.targetColumn}
          onEditRows={updateRowsDirect}
          onOverrideType={setColumnTypeOverride}
        />
      ) : null}

      {activeProject.currentStage === 'prepare' ? (
        <PreparePipelinePanel
          rawRows={rawRows}
          cleanedRows={cleanedRows}
          columns={cleanedColumns}
          pipeline={activeProject.pipeline}
          targetColumn={activeProject.trainingConfig.targetColumn}
          appliedLogs={cleaningLogs}
          cleaningWarnings={cleaningWarnings}
          onChangePipeline={handleChangePipeline}
        />
      ) : null}

      {activeProject.currentStage === 'configure' ? (
        <ConfigureAndTrainPanel
          mode="configure"
          rows={cleanedRows}
          columns={cleanedColumns}
          problemType={activeProject.trainingConfig.problemType}
          targetColumn={activeProject.trainingConfig.targetColumn}
          algorithmId={activeProject.trainingConfig.algorithmId}
          hyperparameters={activeProject.trainingConfig.hyperparameters}
          split={activeProject.split}
          featureCount={activeProject.pipeline.selectedFeatures.length}
          activeModel={activeProject.activeModel}
          modelStaleReason={activeProject.modelStaleReason}
          trainingStatus={trainingStatus}
          onUpdateConfig={handleUpdateConfig}
          onStartTraining={() => {
            setStage('train');
            void startTraining();
          }}
          onCancelTraining={cancelTraining}
          onResetHyperparams={handleResetHyperparams}
        />
      ) : null}

      {activeProject.currentStage === 'train' ? (
        <ConfigureAndTrainPanel
          mode="train"
          rows={cleanedRows}
          columns={cleanedColumns}
          problemType={activeProject.trainingConfig.problemType}
          targetColumn={activeProject.trainingConfig.targetColumn}
          algorithmId={activeProject.trainingConfig.algorithmId}
          hyperparameters={activeProject.trainingConfig.hyperparameters}
          split={activeProject.split}
          featureCount={activeProject.pipeline.selectedFeatures.length}
          activeModel={activeProject.activeModel}
          modelStaleReason={activeProject.modelStaleReason}
          trainingStatus={trainingStatus}
          onUpdateConfig={handleUpdateConfig}
          onStartTraining={() => void startTraining()}
          onCancelTraining={cancelTraining}
          onResetHyperparams={handleResetHyperparams}
        />
      ) : null}

      {activeProject.currentStage === 'evaluate' ? (
        <EvaluateAndExplainPanel
          mode="evaluate"
          project={activeProject}
          model={activeProject.activeModel}
          allRows={cleanedRows}
          onImportModel={(m) => void attachImportedModel(m)}
        />
      ) : null}

      {activeProject.currentStage === 'predict' ? (
        <EvaluateAndExplainPanel
          mode="predict"
          project={activeProject}
          model={activeProject.activeModel}
          allRows={cleanedRows}
          onImportModel={(m) => void attachImportedModel(m)}
        />
      ) : null}

      <StudioPythonCodeModal
        open={pythonModalOpen}
        onClose={() => setPythonModalOpen(false)}
        project={activeProject}
      />
    </div>
  );
};
