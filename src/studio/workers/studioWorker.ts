import { trainModelArtifact } from '../algorithms/mlEngine';
import { evaluateModelBundle } from '../evaluation/metrics';
import { fitPipeline } from '../preprocessing/pipeline';
import { computeDatasetSplit } from '../training/splitting';
import type {
  AlgorithmId,
  DataColumn,
  DataRow,
  HyperparameterValue,
  PipelineConfig,
  ProblemType,
  SplitConfig,
} from '../types/studio';

export interface StudioTrainRequest {
  requestId: number;
  type: 'train';
  payload: {
    rows: DataRow[];
    columns: DataColumn[];
    pipelineConfig: PipelineConfig;
    splitConfig: SplitConfig;
    problemType: ProblemType;
    algorithmId: AlgorithmId;
    hyperparameters: HyperparameterValue;
    datasetMeta: { datasetId: string; datasetName: string; datasetVersion: string };
    targetUnits?: string;
    positiveClass?: string;
  };
}

self.onmessage = (event: MessageEvent<StudioTrainRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== 'train') return;
  try {
    const p = msg.payload;
    self.postMessage({ requestId: msg.requestId, type: 'stage', stage: 'Splitting dataset' });
    const split = computeDatasetSplit(
      p.rows,
      p.pipelineConfig.targetColumn,
      p.problemType,
      p.splitConfig,
    );
    const trainRows = split.train.map((i) => p.rows[i]);

    self.postMessage({ requestId: msg.requestId, type: 'stage', stage: 'Fitting preprocessing pipeline (train only)' });
    const fitted = fitPipeline(trainRows, p.columns, p.pipelineConfig, p.problemType);

    self.postMessage({ requestId: msg.requestId, type: 'stage', stage: 'Training model' });
    const model = trainModelArtifact({
      problemType: p.problemType,
      algorithmId: p.algorithmId,
      hyperparameters: p.hyperparameters,
      pipeline: fitted,
      trainRows,
      valRowCount: split.val.length,
      testRowCount: split.test.length,
      datasetMeta: p.datasetMeta,
      targetUnits: p.targetUnits,
      positiveClass: p.positiveClass,
    });

    self.postMessage({ requestId: msg.requestId, type: 'stage', stage: 'Evaluating held-out splits' });
    const evaluation = evaluateModelBundle(model, p.rows, split, p.positiveClass);
    model.evaluation = evaluation;

    self.postMessage({
      requestId: msg.requestId,
      type: 'done',
      model,
      split,
      warnings: [...split.warnings, ...model.warnings],
    });
  } catch (err) {
    self.postMessage({
      requestId: msg.requestId,
      type: 'error',
      error: err instanceof Error ? err.message : 'Training failed inside worker.',
    });
  }
};
