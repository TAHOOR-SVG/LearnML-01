import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  STUDIO_PROJECT_SCHEMA_VERSION,
  type AlgorithmId,
  type ColumnType,
  type DataRow,
  type Dataset,
  type ExperimentRun,
  type HyperparameterValue,
  type ModelArtifact,
  type PipelineConfig,
  type ProblemType,
  type SplitConfig,
  type StudioProject,
  type StudioStage,
  type WorkspaceMode,
} from '../types/studio';
import { loadSampleDataset, getSampleDatasetMeta } from '../datasets/sampleDatasets';
import { getDefaultHyperparameters, getAlgorithmSpec } from '../algorithms/registry';
import { trainModelArtifact } from '../algorithms/mlEngine';
import { evaluateModelBundle } from '../evaluation/metrics';
import { applyCleaningSteps, createDefaultPipelineConfig, fitPipeline } from '../preprocessing/pipeline';
import { computeDatasetSplit, suggestProblemType } from '../training/splitting';
import {
  deleteStudioProject,
  getActiveStudioProjectId,
  listStudioProjects,
  loadLocalDatasetRows,
  saveLocalDatasetRows,
  saveStudioProject,
  setActiveStudioProjectId,
} from '../storage/projectStorage';

export interface TrainingStatus {
  isTraining: boolean;
  stageLabel: string;
  elapsedMs: number;
  error: string | null;
}

interface StudioContextValue {
  projects: StudioProject[];
  activeProject: StudioProject | null;
  rawRows: DataRow[];
  cleanedRows: DataRow[];
  cleanedColumns: Dataset['columns'];
  cleaningLogs: string[];
  cleaningWarnings: string[];
  trainingStatus: TrainingStatus;
  loadingProjects: boolean;
  startFromSample: (sampleId: string, opts?: { name?: string; guidedProjectId?: string }) => Promise<StudioProject>;
  startFromUploadedDataset: (dataset: Dataset, saveLocally: boolean) => Promise<StudioProject>;
  selectProject: (projectId: string) => Promise<void>;
  updateProject: (updater: (prev: StudioProject) => StudioProject, invalidateModelReason?: string) => Promise<void>;
  updateRowsDirect: (nextRows: DataRow[]) => void;
  setStage: (stage: StudioStage) => void;
  setWorkspaceMode: (mode: WorkspaceMode) => void;
  setColumnTypeOverride: (col: string, type: ColumnType | undefined) => void;
  startTraining: (overrides?: { algorithmId?: AlgorithmId; hyperparameters?: HyperparameterValue }) => Promise<ModelArtifact | null>;
  cancelTraining: () => void;
  saveCurrentRun: (label?: string) => Promise<void>;
  duplicateProjectById: (id: string) => Promise<StudioProject | null>;
  deleteProjectById: (id: string) => Promise<void>;
  renameProjectById: (id: string, name: string) => Promise<void>;
  importProjectObject: (proj: StudioProject) => Promise<void>;
  attachImportedModel: (model: ModelArtifact) => Promise<void>;
  refreshProjects: () => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

function makeProjectFromDataset(
  dataset: Dataset,
  opts: {
    name?: string;
    sampleDatasetId?: string;
    saveCustomDatasetLocally?: boolean;
    guidedProjectId?: string;
    preferredProblemType?: ProblemType;
    preferredTarget?: string | null;
    preferredAlgorithm?: AlgorithmId;
  } = {},
): StudioProject {
  const sampleMeta = opts.sampleDatasetId ? getSampleDatasetMeta(opts.sampleDatasetId) : undefined;
  const targetColumn =
    opts.preferredTarget !== undefined
      ? opts.preferredTarget
      : sampleMeta
        ? sampleMeta.suggestedTarget
        : dataset.columns[dataset.columns.length - 1]?.name ?? null;
  const suggested = suggestProblemType(dataset.columns, targetColumn);
  const problemType = opts.preferredProblemType ?? sampleMeta?.problemType ?? suggested.problemType;
  const algorithmId: AlgorithmId =
    opts.preferredAlgorithm ??
    sampleMeta?.recommendedAlgorithms[0] ??
    (problemType === 'regression'
      ? 'linear-regression'
      : problemType === 'clustering'
        ? 'k-means'
        : 'logistic-regression');
  const pipeline = createDefaultPipelineConfig(dataset.columns, problemType === 'clustering' ? null : targetColumn);
  const split: SplitConfig = {
    trainRatio: problemType === 'clustering' ? 1 : 0.7,
    valRatio: problemType === 'clustering' ? 0 : 0.15,
    testRatio: problemType === 'clustering' ? 0 : 0.15,
    seed: 42,
    strategy:
      problemType === 'classification'
        ? 'stratified'
        : opts.sampleDatasetId === 'sales-prediction'
          ? 'chronological'
          : 'random',
  };
  const now = new Date().toISOString();
  const { rows: _omitRows, ...datasetMeta } = dataset;
  void _omitRows;

  return {
    schemaVersion: STUDIO_PROJECT_SCHEMA_VERSION,
    id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: opts.name ?? `${dataset.name} Studio`,
    createdAt: now,
    updatedAt: now,
    currentStage: 'explore',
    workspaceMode: 'guided',
    datasetMeta,
    saveCustomDatasetLocally: Boolean(opts.saveCustomDatasetLocally),
    datasetVersion: 'v1',
    sampleDatasetId: opts.sampleDatasetId,
    pipeline,
    split,
    trainingConfig: {
      problemType,
      algorithmId,
      targetColumn: problemType === 'clustering' ? null : targetColumn,
      featureColumns: pipeline.selectedFeatures,
      hyperparameters: getDefaultHyperparameters(algorithmId),
      split,
      pipeline,
    },
    modelStaleReason: null,
    experimentRuns: [],
    guidedProjectId: opts.guidedProjectId,
    completedCheckpoints: [],
    columnTypeOverrides: {},
  };
}

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [activeProject, setActiveProject] = useState<StudioProject | null>(null);
  const [rawRows, setRawRows] = useState<DataRow[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [trainingStatus, setTrainingStatus] = useState<TrainingStatus>({
    isTraining: false,
    stageLabel: '',
    elapsedMs: 0,
    error: null,
  });

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const stopWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopWorker(), [stopWorker]);

  const refreshProjects = useCallback(async () => {
    const list = await listStudioProjects();
    setProjects(list);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const list = await listStudioProjects();
        if (!mounted) return;
        setProjects(list);
        const lastId = getActiveStudioProjectId();
        const found = list.find((p) => p.id === lastId) ?? list[0];
        if (found) {
          setActiveProject(found);
          if (found.sampleDatasetId) {
            const sample = loadSampleDataset(found.sampleDatasetId);
            if (sample && mounted) setRawRows(sample.rows);
          } else {
            const savedRows = await loadLocalDatasetRows(found.id);
            if (savedRows && mounted) setRawRows(savedRows);
          }
        }
      } finally {
        if (mounted) setLoadingProjects(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const cleanedResult = useMemo(() => {
    if (!activeProject || rawRows.length === 0) {
      return { rows: [], columns: [], appliedLogs: [], warnings: [] };
    }
    return applyCleaningSteps(
      rawRows,
      activeProject.pipeline.cleaningSteps,
      activeProject.columnTypeOverrides ?? {},
    );
  }, [activeProject, rawRows]);

  const persistProject = useCallback(async (proj: StudioProject) => {
    await saveStudioProject(proj);
    setProjects((prev) => {
      const rest = prev.filter((p) => p.id !== proj.id);
      return [proj, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }, []);

  const startFromSample = useCallback(
    async (sampleId: string, opts?: { name?: string; guidedProjectId?: string }) => {
      const ds = loadSampleDataset(sampleId);
      if (!ds) throw new Error(`Sample dataset "${sampleId}" not found.`);
      const proj = makeProjectFromDataset(ds, {
        name: opts?.name ?? ds.name,
        sampleDatasetId: sampleId,
        guidedProjectId: opts?.guidedProjectId,
      });
      setActiveProject(proj);
      setRawRows(ds.rows);
      setActiveStudioProjectId(proj.id);
      await persistProject(proj);
      return proj;
    },
    [persistProject],
  );

  const startFromUploadedDataset = useCallback(
    async (dataset: Dataset, saveLocally: boolean) => {
      const proj = makeProjectFromDataset(dataset, {
        saveCustomDatasetLocally: saveLocally,
      });
      setActiveProject(proj);
      setRawRows(dataset.rows);
      setActiveStudioProjectId(proj.id);
      await persistProject(proj);
      if (saveLocally) {
        await saveLocalDatasetRows(proj.id, dataset.rows);
      }
      return proj;
    },
    [persistProject],
  );

  const selectProject = useCallback(async (projectId: string) => {
    const list = await listStudioProjects();
    const found = list.find((p) => p.id === projectId);
    if (!found) return;
    setActiveProject(found);
    setActiveStudioProjectId(found.id);
    if (found.sampleDatasetId) {
      const sample = loadSampleDataset(found.sampleDatasetId);
      setRawRows(sample?.rows ?? []);
    } else {
      const rows = await loadLocalDatasetRows(found.id);
      setRawRows(rows ?? []);
    }
  }, []);

  const updateProject = useCallback(
    async (
      updater: (prev: StudioProject) => StudioProject,
      invalidateModelReason?: string,
    ) => {
      setActiveProject((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        const stamped: StudioProject = {
          ...next,
          updatedAt: new Date().toISOString(),
          modelStaleReason:
            invalidateModelReason && prev.activeModel
              ? invalidateModelReason
              : next.modelStaleReason,
        };
        void persistProject(stamped);
        return stamped;
      });
    },
    [persistProject],
  );

  const updateRowsDirect = useCallback(
    (nextRows: DataRow[]) => {
      setRawRows(nextRows);
      setActiveProject((prev) => {
        if (!prev) return prev;
        const nextVersion = `v${Number(prev.datasetVersion.replace(/^v/, '') || '1') + 1}`;
        const updated: StudioProject = {
          ...prev,
          datasetVersion: nextVersion,
          updatedAt: new Date().toISOString(),
          modelStaleReason: prev.activeModel
            ? 'Dataset cells were edited — retrain your model so scores reflect the updated data.'
            : null,
        };
        void persistProject(updated);
        if (updated.saveCustomDatasetLocally && !updated.sampleDatasetId) {
          void saveLocalDatasetRows(updated.id, nextRows);
        }
        return updated;
      });
    },
    [persistProject],
  );

  const setStage = useCallback(
    (stage: StudioStage) => {
      void updateProject((p) => ({ ...p, currentStage: stage }));
    },
    [updateProject],
  );

  const setWorkspaceMode = useCallback(
    (workspaceMode: WorkspaceMode) => {
      void updateProject((p) => ({ ...p, workspaceMode }));
    },
    [updateProject],
  );

  const setColumnTypeOverride = useCallback(
    (col: string, type: ColumnType | undefined) => {
      void updateProject((p) => {
        const nextOv = { ...(p.columnTypeOverrides ?? {}) };
        if (type) nextOv[col] = type;
        else delete nextOv[col];
        return { ...p, columnTypeOverrides: nextOv };
      }, `Column type for "${col}" changed — retrain to apply updated encoding/scaling.`);
    },
    [updateProject],
  );

  const cancelTraining = useCallback(() => {
    stopWorker();
    setTrainingStatus({ isTraining: false, stageLabel: 'Cancelled', elapsedMs: 0, error: null });
  }, [stopWorker]);

  const startTraining = useCallback(
    async (overrides?: {
      algorithmId?: AlgorithmId;
      hyperparameters?: HyperparameterValue;
    }): Promise<ModelArtifact | null> => {
      if (!activeProject || cleanedResult.rows.length === 0) {
        setTrainingStatus({
          isTraining: false,
          stageLabel: '',
          elapsedMs: 0,
          error: 'Load a dataset with at least 1 row before training.',
        });
        return null;
      }

      stopWorker();
      const myReqId = ++reqIdRef.current;
      const startAt = performance.now();

      const problemType = activeProject.trainingConfig.problemType;
      const algorithmId = overrides?.algorithmId ?? activeProject.trainingConfig.algorithmId;
      const hyperparameters = overrides?.hyperparameters ?? activeProject.trainingConfig.hyperparameters;
      const pipelineConfig: PipelineConfig = {
        ...activeProject.pipeline,
        targetColumn: problemType === 'clustering' ? null : activeProject.trainingConfig.targetColumn,
      };
      const targetUnits = activeProject.sampleDatasetId
        ? getSampleDatasetMeta(activeProject.sampleDatasetId)?.targetUnits
        : undefined;

      setTrainingStatus({
        isTraining: true,
        stageLabel: 'Preparing Data',
        elapsedMs: 0,
        error: null,
      });

      timerRef.current = window.setInterval(() => {
        setTrainingStatus((s) =>
          s.isTraining ? { ...s, elapsedMs: Math.round(performance.now() - startAt) } : s,
        );
      }, 100);

      const finishSuccess = async (model: ModelArtifact) => {
        if (myReqId !== reqIdRef.current) return;
        stopWorker();
        setTrainingStatus({
          isTraining: false,
          stageLabel: 'Ready for Evaluation',
          elapsedMs: Math.round(performance.now() - startAt),
          error: null,
        });
        const evalSource = model.evaluation?.validation ?? model.evaluation?.test ?? model.evaluation?.train;
        const valMetrics: Record<string, number | null> = {};
        if (evalSource?.classification) {
          valMetrics.accuracy = Number(evalSource.classification.accuracy.toFixed(4));
          valMetrics.f1Macro = Number(evalSource.classification.f1Macro.toFixed(4));
          valMetrics.rocAuc = evalSource.classification.rocAuc ?? null;
        } else if (evalSource?.regression) {
          valMetrics.rmse = Number(evalSource.regression.rmse.toFixed(4));
          valMetrics.mae = Number(evalSource.regression.mae.toFixed(4));
          valMetrics.r2 = evalSource.regression.r2;
        } else if (evalSource?.clustering) {
          valMetrics.silhouette = evalSource.clustering.silhouetteScore;
          valMetrics.inertia = evalSource.clustering.inertia;
        }

        const spec = getAlgorithmSpec(algorithmId);
        const run: ExperimentRun = {
          id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: `${spec.label} #${activeProject.experimentRuns.length + 1}`,
          createdAt: new Date().toISOString(),
          algorithmId,
          algorithmLabel: spec.label,
          problemType,
          hyperparameters,
          trainingTimeMs: model.trainingTimeMs,
          validationMetrics: valMetrics,
          model,
        };

        await updateProject((p) => ({
          ...p,
          activeModel: model,
          modelStaleReason: null,
          trainingConfig: {
            ...p.trainingConfig,
            algorithmId,
            hyperparameters,
            pipeline: pipelineConfig,
          },
          experimentRuns: [run, ...p.experimentRuns].slice(0, 20),
          currentStage: 'evaluate',
        }));
      };

      const finishError = (msg: string) => {
        if (myReqId !== reqIdRef.current) return;
        stopWorker();
        setTrainingStatus({
          isTraining: false,
          stageLabel: '',
          elapsedMs: Math.round(performance.now() - startAt),
          error: msg,
        });
      };

      try {
        if (typeof Worker !== 'undefined') {
          const worker = new Worker(
            new URL('../workers/studioWorker.ts', import.meta.url),
            { type: 'module' },
          );
          workerRef.current = worker;

          return await new Promise<ModelArtifact | null>((resolve) => {
            worker.onmessage = (e: MessageEvent) => {
              const data = e.data;
              if (!data || data.requestId !== myReqId) return;
              if (data.type === 'stage') {
                setTrainingStatus((s) => ({ ...s, stageLabel: data.stage }));
              } else if (data.type === 'done') {
                void finishSuccess(data.model as ModelArtifact).then(() =>
                  resolve(data.model as ModelArtifact),
                );
              } else if (data.type === 'error') {
                finishError(data.error);
                resolve(null);
              }
            };
            worker.onerror = (err) => {
              finishError(err.message || 'Web Worker encountered a training error.');
              resolve(null);
            };
            worker.postMessage({
              requestId: myReqId,
              type: 'train',
              payload: {
                rows: cleanedResult.rows,
                columns: cleanedResult.columns,
                pipelineConfig,
                splitConfig: activeProject.split,
                problemType,
                algorithmId,
                hyperparameters,
                datasetMeta: {
                  datasetId: activeProject.datasetMeta.id,
                  datasetName: activeProject.datasetMeta.name,
                  datasetVersion: activeProject.datasetVersion,
                },
                targetUnits,
                positiveClass: activeProject.trainingConfig.positiveClass,
              },
            });
          });
        }

        // Synchronous fallback when Worker API is unavailable
        const split = computeDatasetSplit(
          cleanedResult.rows,
          pipelineConfig.targetColumn,
          problemType,
          activeProject.split,
        );
        const trainRows = split.train.map((i) => cleanedResult.rows[i]);
        const fitted = fitPipeline(trainRows, cleanedResult.columns, pipelineConfig, problemType);
        const model = trainModelArtifact({
          problemType,
          algorithmId,
          hyperparameters,
          pipeline: fitted,
          trainRows,
          valRowCount: split.val.length,
          testRowCount: split.test.length,
          datasetMeta: {
            datasetId: activeProject.datasetMeta.id,
            datasetName: activeProject.datasetMeta.name,
            datasetVersion: activeProject.datasetVersion,
          },
          targetUnits,
          positiveClass: activeProject.trainingConfig.positiveClass,
        });
        model.evaluation = evaluateModelBundle(
          model,
          cleanedResult.rows,
          split,
          activeProject.trainingConfig.positiveClass,
        );
        await finishSuccess(model);
        return model;
      } catch (err) {
        finishError(err instanceof Error ? err.message : 'Training failed.');
        return null;
      }
    },
    [activeProject, cleanedResult, stopWorker, updateProject],
  );

  const saveCurrentRun = useCallback(async (label?: string) => {
    if (!activeProject?.activeModel) return;
    const m = activeProject.activeModel;
    const run: ExperimentRun = {
      id: `run-${Date.now()}`,
      name: label ?? `${m.algorithmLabel} Snapshot`,
      createdAt: new Date().toISOString(),
      algorithmId: m.algorithmId,
      algorithmLabel: m.algorithmLabel,
      problemType: m.problemType,
      hyperparameters: m.hyperparameters,
      trainingTimeMs: m.trainingTimeMs,
      validationMetrics: {},
      model: m,
    };
    await updateProject((p) => ({ ...p, experimentRuns: [run, ...p.experimentRuns].slice(0, 20) }));
  }, [activeProject, updateProject]);

  const duplicateProjectById = useCallback(async (id: string) => {
    const found = projects.find((p) => p.id === id);
    if (!found) return null;
    const copy: StudioProject = {
      ...found,
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${found.name} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await persistProject(copy);
    if (!found.sampleDatasetId) {
      const rows = await loadLocalDatasetRows(found.id);
      if (rows) await saveLocalDatasetRows(copy.id, rows);
    }
    return copy;
  }, [projects, persistProject]);

  const deleteProjectById = useCallback(async (id: string) => {
    await deleteStudioProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeProject?.id === id) {
      setActiveProject(null);
      setRawRows([]);
      setActiveStudioProjectId(null);
    }
  }, [activeProject]);

  const renameProjectById = useCallback(async (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    const updated = { ...target, name: trimmed, updatedAt: new Date().toISOString() };
    await persistProject(updated);
    if (activeProject?.id === id) setActiveProject(updated);
  }, [projects, activeProject, persistProject]);

  const importProjectObject = useCallback(async (proj: StudioProject) => {
    await persistProject(proj);
    setActiveProject(proj);
    setActiveStudioProjectId(proj.id);
    if (proj.sampleDatasetId) {
      const ds = loadSampleDataset(proj.sampleDatasetId);
      setRawRows(ds?.rows ?? []);
    } else {
      setRawRows([]);
    }
  }, [persistProject]);

  const attachImportedModel = useCallback(async (model: ModelArtifact) => {
    if (!activeProject) return;
    await updateProject((p) => ({
      ...p,
      activeModel: model,
      modelStaleReason: null,
    }));
  }, [activeProject, updateProject]);

  const value: StudioContextValue = {
    projects,
    activeProject,
    rawRows,
    cleanedRows: cleanedResult.rows,
    cleanedColumns: cleanedResult.columns,
    cleaningLogs: cleanedResult.appliedLogs,
    cleaningWarnings: cleanedResult.warnings,
    trainingStatus,
    loadingProjects,
    startFromSample,
    startFromUploadedDataset,
    selectProject,
    updateProject,
    updateRowsDirect,
    setStage,
    setWorkspaceMode,
    setColumnTypeOverride,
    startTraining,
    cancelTraining,
    saveCurrentRun,
    duplicateProjectById,
    deleteProjectById,
    renameProjectById,
    importProjectObject,
    attachImportedModel,
    refreshProjects,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
