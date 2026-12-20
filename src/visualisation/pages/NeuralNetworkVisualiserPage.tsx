import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  computeMlpDecisionGrid,
  computeMlpMetrics,
  createMlpNetwork,
  forwardMlp,
  MLP_DATASETS,
  stepMlpEpochs,
  type MlpActivation,
  type MlpDatasetId,
  type MlpNetwork,
} from '../algorithms/neuralNetwork';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

export const NeuralNetworkVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('neural-network')!;

  const [datasetId, setDatasetId] = useState<MlpDatasetId>('xor');
  const [numHiddenLayers, setNumHiddenLayers] = useState<number>(2);
  const [neuronsPerLayer, setNeuronsPerLayer] = useState<number>(4);
  const [activation, setActivation] = useState<MlpActivation>('tanh');
  const [learningRate, setLearningRate] = useState<number>(0.35);
  const [seed, setSeed] = useState<number>(2026);

  const [network, setNetwork] = useState<MlpNetwork>(() =>
    createMlpNetwork([4, 4], 'tanh', 2026),
  );
  const [epoch, setEpoch] = useState<number>(0);
  const [lossHistory, setLossHistory] = useState<number[]>([]);
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [selectedSampleIdx, setSelectedSampleIdx] = useState<number>(4);
  const [inspectedNeuron, setInspectedNeuron] = useState<{
    layerIdx: number;
    neuronIdx: number;
  } | null>(null);

  const timerRef = useRef<number | null>(null);
  const dataset = MLP_DATASETS[datasetId];
  const safeSample = dataset.points[selectedSampleIdx % dataset.points.length] ?? dataset.points[0];

  const rebuildNetwork = (
    layersCount = numHiddenLayers,
    width = neuronsPerLayer,
    act = activation,
    nextSeed = seed,
  ) => {
    setIsTraining(false);
    const hiddenSizes = Array.from({ length: layersCount }, () => width);
    const fresh = createMlpNetwork(hiddenSizes, act, nextSeed);
    setNetwork(fresh);
    setEpoch(0);
    setLossHistory([computeMlpMetrics(fresh, dataset.points).loss]);
  };

  useEffect(() => {
    setLossHistory([computeMlpMetrics(network, dataset.points).loss]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datasetId]);

  useEffect(() => {
    if (!isTraining) return;
    timerRef.current = window.setInterval(() => {
      setNetwork((prev) => {
        const res = stepMlpEpochs(prev, dataset.points, 8, learningRate);
        setEpoch((e) => e + 8);
        setLossHistory((hist) => [...hist.slice(-59), res.loss]);
        return res.network;
      });
    }, 90);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isTraining, dataset.points, learningRate]);

  const metrics = useMemo(
    () => computeMlpMetrics(network, dataset.points),
    [network, dataset.points],
  );
  const decisionGrid = useMemo(() => computeMlpDecisionGrid(network, 22), [network]);
  const sampleForward = useMemo(
    () => forwardMlp(network, safeSample.x1, safeSample.x2, safeSample.label),
    [network, safeSample],
  );

  // Linear vs Hidden comparison on XOR
  const linearCompareMetrics = useMemo(() => {
    const net = createMlpNetwork([], 'sigmoid', 2026);
    return stepMlpEpochs(net, MLP_DATASETS.xor.points, 120, 0.35);
  }, []);

  const handleStepEpochs = (count = 20) => {
    const res = stepMlpEpochs(network, dataset.points, count, learningRate);
    setNetwork(res.network);
    setEpoch((e) => e + count);
    setLossHistory((hist) => [...hist.slice(-59), res.loss]);
  };

  const handleReset = () => {
    rebuildNetwork(numHiddenLayers, neuronsPerLayer, activation, seed);
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'nn-solve-xor') {
      const ok =
        datasetId === 'xor' &&
        network.layers.length >= 2 &&
        (metrics.accuracy >= 0.999 || metrics.loss < 0.15);
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `XOR solved at ${Math.round(metrics.accuracy * 100)}% accuracy (loss ${metrics.loss.toFixed(3)})!`
          : `Current on ${datasetId}: accuracy ${Math.round(metrics.accuracy * 100)}%, loss ${metrics.loss.toFixed(3)}. Train XOR with hidden layers until 100% accuracy or loss < 0.15!`,
      };
    }
    if (challengeId === 'nn-inspect-neuron') {
      const ok = inspectedNeuron !== null;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Inspecting Layer ${inspectedNeuron!.layerIdx + 1}, Neuron #${inspectedNeuron!.neuronIdx + 1}.`
          : 'Click any hidden or output circle inside the network diagram to inspect its exact weighted sum z and activation a(z)!',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'nn-linear-xor',
      title: 'What happens if you try solving XOR with 0 Hidden Layers (pure linear neuron)?',
      question: 'Without a hidden non-linear layer, a single output sigmoid neuron tries to separate XOR:',
      options: [
        'It solves XOR cleanly after 50 epochs',
        'A single hyperplane cannot separate diagonal XOR quadrants, stalling around ~50% accuracy',
        'Weights become infinite immediately',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setDatasetId('xor');
        setNumHiddenLayers(0);
        const flat = createMlpNetwork([], 'sigmoid', 2026);
        const res = stepMlpEpochs(flat, MLP_DATASETS.xor.points, 120, 0.35);
        setNetwork(res.network);
        setEpoch(120);
      },
      restoreBaseline: () => {
        setNumHiddenLayers(2);
        rebuildNetwork(2, 4, 'tanh', seed);
      },
      explainResult: () =>
        `Without hidden layers, XOR sits stuck at ${Math.round(
          linearCompareMetrics.accuracy * 100,
        )}% accuracy (loss ${linearCompareMetrics.loss.toFixed(
          3,
        )}). Hidden non-linear units bend space so opposite corners group together.`,
    },
  ];

  // Layout diagram coordinates for network layers
  const diagW = 360;
  const diagH = 260;
  const totalCols = network.layerDims.length;
  const nodePositions = network.layerDims.map((count, colIdx) => {
    const x = 44 + (colIdx / Math.max(1, totalCols - 1)) * (diagW - 88);
    return Array.from({ length: count }, (_, rowIdx) => {
      const y = ((rowIdx + 1) / (count + 1)) * (diagH - 24) + 12;
      return { x, y };
    });
  });

  const inspectedData =
    inspectedNeuron && network.layers[inspectedNeuron.layerIdx]
      ? {
          layer: network.layers[inspectedNeuron.layerIdx],
          trace: sampleForward.traces[inspectedNeuron.layerIdx],
          layerIdx: inspectedNeuron.layerIdx,
          neuronIdx: inspectedNeuron.neuronIdx,
        }
      : null;

  const canvasContent = (
    <div className="space-y-4">
      <div className="rounded-[10px] border border-[#C5D8F5] bg-[#EAF2FF]/70 px-3 py-2 text-xs text-[#1E3A8A]">
        <strong>Interactive Teaching MLP (Synthetic 2D):</strong> Explore backprop &amp; hidden neurons live. For 784-pixel handwriting recognition, see the{' '}
        <Link to="/experiments/digit-recognition" className="underline font-bold">
          Digit Lab
        </Link>.
      </div>

      {/* Training Controls Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#DCE4DF] bg-white p-2.5">
        <PrimaryButton size="sm" onClick={() => setIsTraining((t) => !t)}>
          {isTraining ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause Training</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Play Training</span>
            </>
          )}
        </PrimaryButton>
        <SecondaryButton size="sm" onClick={() => handleStepEpochs(20)}>
          <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Step +20 Epochs</span>
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={handleReset}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Weights</span>
        </SecondaryButton>
        <span className="ml-auto font-mono text-xs font-bold text-[#14213D]">
          Epoch {epoch} · Loss {metrics.loss.toFixed(3)} · Acc {Math.round(metrics.accuracy * 100)}%
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Network Architecture Diagram */}
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-1.5">
          <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
            Network Graph (Click any hidden/output neuron)
          </p>
          <svg
            viewBox={`0 0 ${diagW} ${diagH}`}
            className="w-full h-auto"
            role="img"
            aria-label="Interactive multi-layer perceptron diagram"
          >
            {/* Edges */}
            {network.layers.map((layer, lIdx) =>
              layer.weights.map((row, oIdx) =>
                row.map((w, iIdx) => {
                  const p1 = nodePositions[lIdx][iIdx];
                  const p2 = nodePositions[lIdx + 1][oIdx];
                  const clamped = Math.min(3.5, Math.abs(w));
                  return (
                    <line
                      key={`e-${lIdx}-${oIdx}-${iIdx}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={w >= 0 ? '#086B57' : '#D97706'}
                      strokeOpacity={0.35 + clamped * 0.16}
                      strokeWidth={0.8 + clamped * 0.9}
                    />
                  );
                }),
              ),
            )}

            {/* Nodes */}
            {nodePositions.map((col, colIdx) =>
              col.map((pos, rowIdx) => {
                const isInput = colIdx === 0;
                const layerIdx = colIdx - 1;
                const val = isInput
                  ? rowIdx === 0
                    ? safeSample.x1
                    : safeSample.x2
                  : sampleForward.traces[layerIdx]?.a[rowIdx] ?? 0;
                const isSelected =
                  !isInput &&
                  inspectedNeuron?.layerIdx === layerIdx &&
                  inspectedNeuron?.neuronIdx === rowIdx;

                return (
                  <g
                    key={`n-${colIdx}-${rowIdx}`}
                    onClick={() => {
                      if (!isInput) setInspectedNeuron({ layerIdx, neuronIdx: rowIdx });
                    }}
                    className={isInput ? '' : 'cursor-pointer'}
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isInput ? 15 : 17}
                      fill={isInput ? '#F9FAF7' : isSelected ? '#C4EF91' : '#E8F6F0'}
                      stroke={isSelected ? '#14213D' : '#086B57'}
                      strokeWidth={isSelected ? 2.6 : 1.6}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="700"
                      fill="#14213D"
                    >
                      {val.toFixed(2)}
                    </text>
                  </g>
                );
              }),
            )}
          </svg>
        </div>

        {/* 2D Decision Boundary Surface */}
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-1.5">
          <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
            2D Decision Boundary (Sample #{selectedSampleIdx + 1} ringed)
          </p>
          <svg
            viewBox="0 0 260 260"
            className="w-full h-auto rounded-[8px] border border-[#DCE4DF]"
            role="img"
            aria-label="2D neural network decision boundary"
          >
            {decisionGrid.map((row, r) =>
              row.map((prob, c) => {
                const cell = 260 / decisionGrid.length;
                const isPos = prob >= 0.5;
                const conf = Math.abs(prob - 0.5) * 2;
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={c * cell}
                    y={r * cell}
                    width={cell + 0.6}
                    height={cell + 0.6}
                    fill={isPos ? '#086B57' : '#D97706'}
                    fillOpacity={0.08 + conf * 0.34}
                  />
                );
              }),
            )}

            {dataset.points.map((pt, idx) => {
              const cx = ((pt.x1 + 1.15) / 2.3) * 260;
              const cy = ((1.15 - pt.x2) / 2.3) * 260;
              const active = idx === selectedSampleIdx % dataset.points.length;
              return (
                <g
                  key={idx}
                  onClick={() => setSelectedSampleIdx(idx)}
                  className="cursor-pointer"
                >
                  {active ? (
                    <circle cx={cx} cy={cy} r="10" fill="none" stroke="#14213D" strokeWidth="2.2" />
                  ) : null}
                  <circle
                    cx={cx}
                    cy={cy}
                    r="5.5"
                    fill={pt.label === 1 ? '#086B57' : '#B45309'}
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Inspected Neuron Calculation Panel */}
      {inspectedData ? (
        <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3.5 text-xs font-mono space-y-1">
          <p className="font-bold text-[#086B57]">
            Inspecting Layer {inspectedData.layerIdx + 1}, Neuron #{inspectedData.neuronIdx + 1} (
            {inspectedData.layer.activation.toUpperCase()}) on Sample ({safeSample.x1.toFixed(2)},{' '}
            {safeSample.x2.toFixed(2)}):
          </p>
          <p className="text-[#14213D] break-words">
            z ={' '}
            {inspectedData.trace.prevA
              .map(
                (a, idx) =>
                  `(${a.toFixed(2)} × ${inspectedData.layer.weights[inspectedData.neuronIdx][
                    idx
                  ].toFixed(2)})`,
              )
              .join(' + ')}{' '}
            + bias({inspectedData.layer.biases[inspectedData.neuronIdx].toFixed(2)}) ={' '}
            <strong>{inspectedData.trace.z[inspectedData.neuronIdx].toFixed(3)}</strong>
          </p>
          <p className="text-[#075447]">
            Activation output a(z) ={' '}
            <strong>{inspectedData.trace.a[inspectedData.neuronIdx].toFixed(3)}</strong>
          </p>
        </div>
      ) : null}
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Dataset Preset</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(MLP_DATASETS) as MlpDatasetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setDatasetId(id)}
              className={`px-2.5 py-1 rounded-[8px] border font-semibold cursor-pointer ${
                datasetId === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {id === 'xor' ? 'XOR' : id === 'linear' ? 'Linear' : id === 'circle' ? 'Ring' : 'Blobs'}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Hidden Layers</span>
          <span className="font-mono text-[#086B57]">{numHiddenLayers}</span>
        </div>
        <input
          type="range"
          min={1}
          max={3}
          step={1}
          value={Math.max(1, numHiddenLayers)}
          onChange={(e) => {
            const v = Number(e.target.value);
            setNumHiddenLayers(v);
            rebuildNetwork(v, neuronsPerLayer, activation, seed);
          }}
          className="w-full accent-[#086B57]"
        />
      </label>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Neurons per Hidden Layer</span>
          <span className="font-mono text-[#086B57]">{neuronsPerLayer}</span>
        </div>
        <input
          type="range"
          min={2}
          max={6}
          step={1}
          value={neuronsPerLayer}
          onChange={(e) => {
            const v = Number(e.target.value);
            setNeuronsPerLayer(v);
            rebuildNetwork(numHiddenLayers, v, activation, seed);
          }}
          className="w-full accent-[#086B57]"
        />
      </label>

      <div className="space-y-1">
        <span className="font-bold text-[#14213D] block">Hidden Activation</span>
        <div className="grid grid-cols-3 gap-1.5">
          {(['tanh', 'relu', 'sigmoid'] as MlpActivation[]).map((fn) => (
            <button
              key={fn}
              type="button"
              onClick={() => {
                setActivation(fn);
                rebuildNetwork(numHiddenLayers, neuronsPerLayer, fn, seed);
              }}
              className={`px-2 py-1.5 rounded-[8px] border font-bold uppercase cursor-pointer ${
                activation === fn
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {fn}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Learning Rate</span>
          <span className="font-mono text-[#086B57]">{learningRate.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.05}
          max={0.8}
          step={0.05}
          value={learningRate}
          onChange={(e) => setLearningRate(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
      </label>

      <SecondaryButton
        size="sm"
        onClick={() => {
          const next = seed + 31;
          setSeed(next);
          rebuildNetwork(numHiddenLayers, neuronsPerLayer, activation, next);
        }}
        className="w-full"
      >
        New Random Init Seed ({seed})
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">BCE Loss</p>
          <p className="text-sm font-extrabold text-[#14213D]">{metrics.loss.toFixed(3)}</p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Accuracy</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {Math.round(metrics.accuracy * 100)}%
          </p>
        </div>
      </div>

      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5">
        <p className="text-[10px] font-mono text-[#52615D] mb-1">Training Loss History</p>
        {lossHistory.length > 1 ? (
          <svg viewBox="0 0 220 56" className="w-full h-14" role="img" aria-label="Binary cross-entropy training loss curve">
            <polyline
              fill="none"
              stroke="#086B57"
              strokeWidth="2"
              points={lossHistory
                .map((l, idx) => {
                  const x = (idx / Math.max(1, lossHistory.length - 1)) * 212 + 4;
                  const y = 52 - Math.min(1, l / 1.1) * 46;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
        ) : (
          <div className="h-14 flex items-center justify-center rounded-[6px] border border-dashed border-[#DCE4DF] bg-[#F9FAF7] px-2 text-center">
            <span className="text-[10px] font-mono text-[#52615D]">
              Press Play or Step +20 to plot BCE loss
            </span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={
        <div className="flex flex-wrap gap-4 text-[11px] font-mono">
          <span>Teal edge = positive weight</span>
          <span>Amber edge = negative weight</span>
          <span>Click any dot on 2D plot to trace its forward values</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{
        dataset: datasetId,
        layers: network.layerDims.join('-'),
        activation,
        epoch,
      }}
      currentSnapshotMetrics={{
        Loss: metrics.loss.toFixed(3),
        Accuracy: `${Math.round(metrics.accuracy * 100)}%`,
      }}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
