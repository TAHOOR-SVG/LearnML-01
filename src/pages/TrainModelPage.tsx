import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExperimentShell } from '../components/ExperimentShell';
import {
  DEFAULT_FRUIT_SAMPLES,
  predictFruit,
  trainFruitClassifier,
} from '../models/fruitClassifier';
import { saveHistoryRecord } from '../services/historyDb';
import {
  markGuidedStep,
  safeReadJson,
  safeWriteJson,
  STORAGE_KEYS,
} from '../services/storage';
import type { FruitCategory, FruitSample, TrainedFruitModel } from '../types';
import {
  AppleFruitSvg,
  OrangeFruitSvg,
} from '../assets/ExperimentIllustrations';
import {
  PrimaryButton,
  SecondaryButton,
  Slider,
  ToastBanner,
} from '../components/ui/DesignSystem';
import { useExperienceMode } from '../hooks/useExperienceMode';

export function TrainModelPage() {
  const { isGuided } = useExperienceMode();
  const [samples, setSamples] = useState<FruitSample[]>(() => {
    const saved = safeReadJson<FruitSample[] | null>(
      STORAGE_KEYS.trainDataset,
      null,
    );
    return Array.isArray(saved) && saved.length >= 2
      ? saved
      : DEFAULT_FRUIT_SAMPLES;
  });
  const [useSplit, setUseSplit] = useState<boolean>(true);
  const [seed, setSeed] = useState<number>(42);
  const [trainedModel, setTrainedModel] = useState<TrainedFruitModel | null>(
    () => {
      const res = trainFruitClassifier(DEFAULT_FRUIT_SAMPLES, {
        useSplit: true,
        seed: 42,
      });
      return 'error' in res ? null : res;
    },
  );
  const [trainError, setTrainError] = useState<string | null>(null);
  const [needsRetrain, setNeedsRetrain] = useState<boolean>(false);

  const [newWeight, setNewWeight] = useState<number>(155);
  const [newSweetness, setNewSweetness] = useState<number>(7.2);
  const [newLabel, setNewLabel] = useState<FruitCategory>('Apple');

  const [testWeight, setTestWeight] = useState<number>(165);
  const [testSweetness, setTestSweetness] = useState<number>(6.4);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    safeWriteJson(STORAGE_KEYS.trainDataset, samples);
  }, [samples]);

  const runTraining = (
    targetSamples: FruitSample[] = samples,
    splitFlag: boolean = useSplit,
    seedVal: number = seed,
  ) => {
    const res = trainFruitClassifier(targetSamples, {
      useSplit: splitFlag,
      seed: seedVal,
    });
    if ('error' in res) {
      setTrainError(res.error);
      setTrainedModel(null);
    } else {
      setTrainError(null);
      setTrainedModel(res);
      setNeedsRetrain(false);
      markGuidedStep('classifier');
    }
  };

  const handleAddSample = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(50, Math.min(350, Number(newWeight) || 150));
    const sw = Math.max(1, Math.min(10, Number(newSweetness) || 5));
    const next: FruitSample[] = [
      ...samples,
      {
        id: `fruit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        weightGrams: w,
        sweetness: Number(sw.toFixed(1)),
        label: newLabel,
      },
    ];
    setSamples(next);
    setNeedsRetrain(true);
  };

  const handleToggleLabel = (id: string) => {
    setSamples((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              label: item.label === 'Apple' ? 'Orange' : 'Apple',
              isMislabeled: false,
            }
          : item,
      ),
    );
    setNeedsRetrain(true);
  };

  const handleDeleteSample = (id: string) => {
    setSamples((prev) => prev.filter((item) => item.id !== id));
    setNeedsRetrain(true);
  };

  const handleRestoreDefaults = () => {
    setSamples(DEFAULT_FRUIT_SAMPLES);
    setUseSplit(true);
    setSeed(42);
    runTraining(DEFAULT_FRUIT_SAMPLES, true, 42);
  };

  const handleMislabelExperiment = () => {
    const corrupted = DEFAULT_FRUIT_SAMPLES.map((s, idx) =>
      idx === 1 || idx === 2 || idx === 9 || idx === 10
        ? {
            ...s,
            label: (s.label === 'Apple' ? 'Orange' : 'Apple') as FruitCategory,
            isMislabeled: true,
          }
        : { ...s, isMislabeled: false },
    );
    setSamples(corrupted);
    runTraining(corrupted, useSplit, seed);
  };

  const prediction = useMemo(() => {
    if (!trainedModel) return null;
    return predictFruit(
      { weightGrams: testWeight, sweetness: testSweetness },
      trainedModel,
    );
  }, [trainedModel, testWeight, testSweetness]);

  const boundaryLine = useMemo(() => {
    if (!trainedModel) return null;
    const [w1, w2] = trainedModel.weights;
    const { b, meanWeight, stdWeight, meanSweetness, stdSweetness } = {
      b: trainedModel.bias,
      meanWeight: trainedModel.meanWeight,
      stdWeight: trainedModel.stdWeight,
      meanSweetness: trainedModel.meanSweetness,
      stdSweetness: trainedModel.stdSweetness,
    };
    if (Math.abs(w2) < 1e-4 && Math.abs(w1) < 1e-4) return null;

    const mapX = (w: number) => 10 + ((w - 80) / 180) * 80;
    const mapY = (s: number) => 90 - ((s - 1) / 9) * 80;

    if (Math.abs(w2) >= 1e-4) {
      const sAtWeight = (w: number) => {
        const x1 = (w - meanWeight) / stdWeight;
        const x2 = -(w1 * x1 + b) / w2;
        return x2 * stdSweetness + meanSweetness;
      };
      return {
        x1: mapX(80),
        y1: mapY(sAtWeight(80)),
        x2: mapX(260),
        y2: mapY(sAtWeight(260)),
      };
    }
    const x1 = -b / w1;
    const wVal = x1 * stdWeight + meanWeight;
    return {
      x1: mapX(wVal),
      y1: mapY(1),
      x2: mapX(wVal),
      y2: mapY(10),
    };
  }, [trainedModel]);

  const mapWeightSvg = (w: number) =>
    Math.max(6, Math.min(94, 10 + ((w - 80) / 180) * 80));
  const mapSweetSvg = (s: number) =>
    Math.max(6, Math.min(94, 90 - ((s - 1) / 9) * 80));

  const mislabeledCount = samples.filter((s) => s.isMislabeled).length;

  const handleSaveHistory = async () => {
    if (!trainedModel || !prediction) return;
    await saveHistoryRecord({
      type: 'train',
      inputSummary: `${samples.length} fruit samples (${mislabeledCount} mislabeled), test (${testWeight}g, sweetness ${testSweetness})`,
      prediction: `${prediction.label} (Train acc ${(trainedModel.trainAccuracy * 100).toFixed(0)}%${trainedModel.testAccuracy !== null ? `, Test acc ${(trainedModel.testAccuracy * 100).toFixed(0)}%` : ''})`,
      score:
        prediction.label === 'Orange'
          ? prediction.orangeProbability
          : prediction.appleProbability,
      comparisonSummary: trainedModel.testNote,
    });
    markGuidedStep('classifier');
    setSavedMsg('Saved custom model training run to Experiment History.');
    window.setTimeout(() => setSavedMsg(null), 3500);
  };

  const tryItContent = (
    <div className="space-y-4">
      {/* Stage 02 Controls — Train the Model */}
      <div className="space-y-1.5">
        <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#FFF6D9] border border-[#E5CF8B] text-[10px] font-mono font-bold text-[#92400E]">
          STAGE 02 · TRAIN MODEL
        </span>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <PrimaryButton size="sm" onClick={() => runTraining()}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{needsRetrain ? 'Retrain Model' : 'Train Model'}</span>
            </PrimaryButton>
            <SecondaryButton size="sm" onClick={handleRestoreDefaults}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restore Sample Data</span>
            </SecondaryButton>
          </div>

          <button
            type="button"
            onClick={handleMislabelExperiment}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E5CF8B] bg-[#FFF6D9] text-xs font-semibold text-[#92400E] hover:bg-[#fef0b8] min-h-[38px] cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
            <span>Simulate Incorrect Labels</span>
          </button>
        </div>
      </div>

      {/* Progressive disclosure for dataset editing & split/seed controls */}
      <details open={!isGuided} className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5">
        <summary className="cursor-pointer text-xs sm:text-sm font-bold text-[#086B57] min-h-[38px] flex items-center">
          Edit training rows ({samples.length} examples) &amp; split settings
        </summary>
        <div className="pt-3 space-y-4">
      {/* Split & Seed options */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <label className="inline-flex items-center gap-2 font-semibold text-[#14213D] cursor-pointer">
          <input
            type="checkbox"
            checked={useSplit}
            onChange={(e) => {
              const next = e.target.checked;
              setUseSplit(next);
              runTraining(samples, next, seed);
            }}
            className="h-4 w-4 accent-[#086B57]"
          />
          <span>Hold out 25% test split (prevents leakage)</span>
        </label>
        <div className="flex items-center gap-1.5">
          <span className="text-[#52615D] font-mono">Seed:</span>
          {[42, 108, 256].map((sVal) => (
            <button
              key={sVal}
              type="button"
              onClick={() => {
                setSeed(sVal);
                runTraining(samples, useSplit, sVal);
              }}
              className={`px-2 py-1 rounded-[7px] border font-mono font-semibold cursor-pointer ${
                seed === sVal
                  ? 'border-[#086B57] bg-[#086B57] text-white'
                  : 'border-[#DCE4DF] bg-white text-[#14213D]'
              }`}
            >
              {sVal}
            </button>
          ))}
        </div>
      </div>

      {/* Stage 01 — Add Custom Training Example */}
      <form
        onSubmit={handleAddSample}
        className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#14213D]">
            Add a Fruit Example ({samples.length} total rows)
          </p>
          <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-white border border-[#DCE4DF] text-[10px] font-mono font-bold text-[#52615D]">
            STAGE 01 · ADD EXAMPLES
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="text-[11px] font-semibold text-[#52615D]">
            Weight (g)
            <input
              type="number"
              min={50}
              max={350}
              value={newWeight}
              onChange={(e) => setNewWeight(Number(e.target.value))}
              className="mt-1 w-full rounded-[9px] border border-[#DCE4DF] bg-white px-2.5 py-1.5 text-xs font-mono text-[#14213D]"
            />
          </label>
          <label className="text-[11px] font-semibold text-[#52615D]">
            Sweetness (1–10)
            <input
              type="number"
              min={1}
              max={10}
              step={0.1}
              value={newSweetness}
              onChange={(e) => setNewSweetness(Number(e.target.value))}
              className="mt-1 w-full rounded-[9px] border border-[#DCE4DF] bg-white px-2.5 py-1.5 text-xs font-mono text-[#14213D]"
            />
          </label>
          <label className="text-[11px] font-semibold text-[#52615D]">
            Fruit Label
            <select
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value as FruitCategory)}
              className="mt-1 w-full rounded-[9px] border border-[#DCE4DF] bg-white px-2 py-1.5 text-xs font-semibold text-[#14213D]"
            >
              <option value="Apple">Apple</option>
              <option value="Orange">Orange</option>
            </select>
          </label>
          <div className="flex items-end">
            <SecondaryButton type="submit" size="sm" className="w-full">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Row</span>
            </SecondaryButton>
          </div>
        </div>
      </form>

      {/* Editable Dataset Table with Custom Fruit Illustrations */}
      <div className="max-h-56 overflow-y-auto rounded-[12px] border border-[#DCE4DF] bg-white">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F9FAF7] border-b border-[#DCE4DF] text-[#52615D] sticky top-0">
            <tr>
              <th className="py-2 px-3">Weight</th>
              <th className="py-2 px-3">Sweetness</th>
              <th className="py-2 px-3">Label (click to flip)</th>
              <th className="py-2 px-2 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4DF]">
            {samples.map((s) => (
              <tr
                key={s.id}
                className={s.isMislabeled ? 'bg-[#FFF6D9]/75' : undefined}
              >
                <td className="py-1.5 px-3 font-mono tabular-nums text-[#14213D]">
                  {s.weightGrams} g
                </td>
                <td className="py-1.5 px-3 font-mono tabular-nums text-[#14213D]">
                  {s.sweetness.toFixed(1)}
                </td>
                <td className="py-1.5 px-3">
                  <button
                    type="button"
                    onClick={() => handleToggleLabel(s.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[7px] font-semibold border cursor-pointer ${
                      s.label === 'Apple'
                        ? 'bg-[#E8F6F0] border-[#BCD2C7] text-[#075447]'
                        : 'bg-[#FFF0E3] border-[#E8C5AB] text-[#9A3412]'
                    }`}
                  >
                    {s.label === 'Apple' ? (
                      <AppleFruitSvg className="w-4 h-4" />
                    ) : (
                      <OrangeFruitSvg className="w-4 h-4" />
                    )}
                    <span>
                      {s.label}
                      {s.isMislabeled ? ' (Mislabeled)' : ''}
                    </span>
                  </button>
                </td>
                <td className="py-1.5 px-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleDeleteSample(s.id)}
                    aria-label={`Delete sample ${s.weightGrams}g ${s.label}`}
                    className="p-1 text-[#52615D] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
        </div>
      </details>
    </div>
  );

  const observeContent = (
    <div className="space-y-4">
      {trainError ? (
        <div className="rounded-[12px] border border-[#EABBC9] bg-[#FCEBF2] p-4 text-sm text-[#9F1239]">
          {trainError}
        </div>
      ) : trainedModel ? (
        <>
          {needsRetrain ? (
            <div className="rounded-[10px] border border-[#E5CF8B] bg-white px-3 py-2 text-xs font-semibold text-[#92400E]">
              Dataset changed — click &ldquo;Retrain Model&rdquo; on the left to
              update weights and decision boundary.
            </div>
          ) : null}

          {mislabeledCount > 0 ? (
            <div className="rounded-[10px] border border-[#E8C5AB] bg-[#FFF0E3] px-3 py-2.5 text-xs text-[#9A3412] space-y-1">
              <p className="font-bold">
                Garbage In, Garbage Out ({mislabeledCount} incorrect labels)
              </p>
              <p>
                Notice how mislabeled points drag the boundary line off course
                and lower accuracy. Click &ldquo;Restore Sample Data&rdquo; to
                clean the dataset.
              </p>
            </div>
          ) : null}

          {/* Train & Held-out Test Accuracy */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5">
              <p className="text-xs text-[#52615D]">
                Training Accuracy ({trainedModel.trainCount} pts)
              </p>
              <p className="text-2xl font-extrabold text-[#14213D] font-mono tabular-nums mt-0.5">
                {(trainedModel.trainAccuracy * 100).toFixed(0)}%
              </p>
            </div>
            <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5">
              <p className="text-xs text-[#52615D]">
                Held-out Test Accuracy ({trainedModel.testCount} pts)
              </p>
              <p className="text-2xl font-extrabold text-[#086B57] font-mono tabular-nums mt-0.5">
                {trainedModel.testAccuracy !== null
                  ? `${(trainedModel.testAccuracy * 100).toFixed(0)}%`
                  : 'N/A'}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#334155]">{trainedModel.testNote}</p>

          {/* Stage 03 — Test a New Fruit Input */}
          <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#14213D]">
                Test Your Trained Model on a New Fruit
              </p>
              <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#E8F6F0] border border-[#BCD2C7] text-[10px] font-mono font-bold text-[#086B57]">
                STAGE 03 · TEST PREDICTION
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Slider
                label="Weight"
                value={testWeight}
                min={90}
                max={250}
                unit=" g"
                onChange={setTestWeight}
              />
              <Slider
                label="Sweetness"
                value={Number(testSweetness.toFixed(1))}
                min={2}
                max={9.5}
                step={0.1}
                unit="/10"
                onChange={setTestSweetness}
              />
            </div>

            {prediction ? (
              <div className="rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {prediction.label === 'Apple' ? (
                      <AppleFruitSvg className="w-8 h-8" />
                    ) : (
                      <OrangeFruitSvg className="w-8 h-8" />
                    )}
                    <div>
                      <span className="text-[11px] font-mono font-semibold text-[#086B57]">
                        Model Prediction
                      </span>
                      <p className="text-lg font-extrabold text-[#14213D]">
                        {prediction.label}
                      </p>
                    </div>
                  </div>
                  <span className="text-xl font-extrabold font-mono text-[#086B57] tabular-nums">
                    {(
                      Math.max(
                        prediction.appleProbability,
                        prediction.orangeProbability,
                      ) * 100
                    ).toFixed(1)}
                    %
                  </span>
                </div>
                <p className="text-xs text-[#334155]">
                  Feature contributions toward Orange: Weight (
                  {prediction.weightContribution >= 0 ? '+' : ''}
                  {prediction.weightContribution.toFixed(2)}) · Sweetness (
                  {prediction.sweetnessContribution >= 0 ? '+' : ''}
                  {prediction.sweetnessContribution.toFixed(2)}).
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <PrimaryButton size="sm" onClick={handleSaveHistory}>
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Training Run to History</span>
              </PrimaryButton>
            </div>
            <ToastBanner message={savedMsg} />
          </div>
        </>
      ) : null}
    </div>
  );

  const whyContent = (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 2D Scatter & Learned Linear Decision Boundary */}
      <div className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#14213D]">
            2D Feature Space &amp; Learned Decision Boundary
          </h3>
          <p className="text-xs text-[#52615D]">
            Horizontal: Weight (80–260g) · Vertical: Sweetness (1–10). Dashed
            line marks where P(Orange) = 50%.
          </p>
        </div>
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label="Fruit dataset scatter plot and learned linear decision boundary"
          className="w-full max-w-[340px] mx-auto aspect-square rounded-[10px] border border-[#DCE4DF] bg-white"
        >
          <line x1="10" y1="90" x2="92" y2="90" stroke="#94A3B8" strokeWidth="0.6" />
          <line x1="10" y1="8" x2="10" y2="90" stroke="#94A3B8" strokeWidth="0.6" />
          <text x="51" y="97" textAnchor="middle" fontSize="3.4" fill="#52615D">
            Weight (grams)
          </text>
          <text
            x="4"
            y="50"
            textAnchor="middle"
            fontSize="3.4"
            fill="#52615D"
            transform="rotate(-90 4 50)"
          >
            Sweetness
          </text>

          {boundaryLine ? (
            <line
              x1={boundaryLine.x1}
              y1={boundaryLine.y1}
              x2={boundaryLine.x2}
              y2={boundaryLine.y2}
              stroke="#14213D"
              strokeWidth="0.9"
              strokeDasharray="2.2 1.4"
            />
          ) : null}

          {samples.map((s) => (
            <circle
              key={s.id}
              cx={mapWeightSvg(s.weightGrams)}
              cy={mapSweetSvg(s.sweetness)}
              r="2.2"
              fill={s.label === 'Apple' ? '#086B57' : '#EA580C'}
              stroke={s.isMislabeled ? '#14213D' : '#FFFFFF'}
              strokeWidth={s.isMislabeled ? '0.8' : '0.4'}
            />
          ))}

          <circle
            cx={mapWeightSvg(testWeight)}
            cy={mapSweetSvg(testSweetness)}
            r="2.8"
            fill="#FFFFFF"
            stroke="#14213D"
            strokeWidth="1.1"
          />
        </svg>
        <div className="flex flex-wrap justify-center gap-4 text-xs text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#086B57]" />
            Apple
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" />
            Orange
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#14213D] bg-white" />
            Your Test Fruit
          </span>
        </div>
      </div>

      {/* Genuine Epoch Training Curve */}
      <div className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#14213D]">
            Gradient Descent Progress Across 120 Epochs
          </h3>
          <p className="text-xs text-[#52615D]">
            As the classifier updates its weights and bias each epoch, log-loss
            falls and training accuracy climbs.
          </p>
        </div>
        {trainedModel ? (
          <div className="h-60 w-full bg-white rounded-[10px] border border-[#DCE4DF] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trainedModel.epochs}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4DF" />
                <XAxis dataKey="epoch" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="loss"
                  name="Log Loss"
                  stroke="#14213D"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="trainAccuracy"
                  name="Train Acc"
                  stroke="#086B57"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-60 flex items-center justify-center text-xs text-[#52615D]">
            Fix the training dataset error to view the training loss curve.
          </div>
        )}
      </div>
    </div>
  );

  const advancedContent = (
    <div className="space-y-2">
      <p>
        This lab fits a binary Logistic Regression classifier in pure
        TypeScript using batch gradient descent over 120 epochs with L2
        regularization (λ = 0.01).
      </p>
      <p>
        Feature standardization (subtracting mean and dividing by standard
        deviation) is computed <strong>strictly on the training split</strong>{' '}
        before evaluating the held-out test split, preventing train-test data
        leakage.
      </p>
    </div>
  );

  return (
    <ExperimentShell
      walkthroughKey="train-v1"
      headerBadge="Lab 05 · Build & Train Your Own Model"
      title="Train your first model."
      titleAccent="model."
      subtitle="Add labelled Apple and Orange examples, train a classifier live in your browser, and see how mislabeled data warps the decision line."
      resultTone="yellow"
      flowSteps={[
        'Add Examples',
        'Train / Test Split',
        'Train Model',
        'Decision Boundary',
        'Test Fruit',
      ]}
      understandText="Instead of loading a pre-trained file, here you supply the labelled examples of Weight and Sweetness, hold back unseen test rows, and watch gradient descent learn a dividing line."
      tryItContent={tryItContent}
      observeContent={observeContent}
      whyContent={whyContent}
      experimentAgainPrompt="Click 'Simulate Incorrect Labels' to flip 4 labels and watch how bad training labels corrupt the decision boundary."
      experimentAgainActions={
        <SecondaryButton size="sm" onClick={handleRestoreDefaults}>
          <Sparkles className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
          <span>Reset Clean Dataset</span>
        </SecondaryButton>
      }
      nextLabel="Next · Test Your Knowledge"
      nextTo="/quiz"
      advancedTitle="Logistic Regression & Data Leakage Prevention"
      advancedContent={advancedContent}
      walkthroughSteps={[
        {
          target: 'Editable Fruit Dataset',
          instruction:
            'Add custom rows, click any Apple/Orange label to flip it, or delete rows to reshape the dataset.',
        },
        {
          target: 'Train / Test Split & Curves',
          instruction:
            'Keep the 25% held-out test split enabled so unseen test accuracy stays honest and leakage-free.',
        },
        {
          target: 'Mislabeled Data Experiment',
          instruction:
            'Click "Simulate Incorrect Labels" to experience firsthand why data quality matters.',
        },
      ]}
    />
  );
}
