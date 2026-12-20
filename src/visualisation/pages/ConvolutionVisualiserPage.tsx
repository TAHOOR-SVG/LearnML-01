import React, { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildConvolutionSteps,
  CONVOLUTION_SAMPLES,
  KERNEL_PRESETS,
  runConvolution2d,
  type ConvolutionSampleId,
  type KernelPresetId,
  type PoolingMode,
} from '../algorithms/convolution';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

export const ConvolutionVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('convolution')!;

  const [sampleId, setSampleId] = useState<ConvolutionSampleId>('vertical-bar');
  const [customGrid, setCustomGrid] = useState<number[][] | null>(null);
  const [presetId, setPresetId] = useState<KernelPresetId>('vertical-edge');
  const [kernel, setKernel] = useState<number[][]>(KERNEL_PRESETS['vertical-edge'].kernel);
  const [stride, setStride] = useState<1 | 2>(1);
  const [padding, setPadding] = useState<0 | 1>(0);
  const [applyRelu, setApplyRelu] = useState<boolean>(false);
  const [pooling, setPooling] = useState<PoolingMode>('none');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const activeGrid = customGrid ?? CONVOLUTION_SAMPLES[sampleId].grid;

  const convOut = useMemo(
    () => runConvolution2d(activeGrid, kernel, { stride, padding, applyRelu, pooling }),
    [activeGrid, kernel, stride, padding, applyRelu, pooling],
  );

  const steps = useMemo(() => buildConvolutionSteps(convOut), [convOut]);
  const engine = useSimulationEngine({ steps, baseIntervalMs: 240 });
  const activeTrace = engine.currentStep?.state ?? convOut.windowTraces[0];

  const handleSelectPreset = (id: KernelPresetId) => {
    setPresetId(id);
    setKernel(KERNEL_PRESETS[id].kernel.map((row) => [...row]));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 12;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        const grid: number[][] = [];
        for (let r = 0; r < size; r++) {
          const row: number[] = [];
          for (let c = 0; c < size; c++) {
            const idx = (r * size + c) * 4;
            const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
            row.push(Number(lum.toFixed(2)));
          }
          grid.push(row);
        }
        setCustomGrid(grid);
      };
      img.onerror = () => setUploadError('Could not decode uploaded image.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    setCustomGrid(null);
    setSampleId('vertical-bar');
    handleSelectPreset('vertical-edge');
    setStride(1);
    setPadding(0);
    setApplyRelu(false);
    setPooling('none');
    engine.reset();
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'cnn-vertical-edges') {
      const isVertical = presetId === 'vertical-edge' || presetId === 'sobel-x';
      const steppedEnough = engine.currentIndex >= 4 || engine.currentStep?.terminated === true;
      return {
        challengeId,
        passed: isVertical && steppedEnough,
        feedback:
          isVertical && steppedEnough
            ? `Stepped ${engine.currentIndex + 1} windows with ${KERNEL_PRESETS[presetId].name}!`
            : `Select Vertical Edge or Sobel X and step through at least 5 convolution windows (currently step ${
                engine.currentIndex + 1
              }).`,
      };
    }
    if (challengeId === 'cnn-relu-pool') {
      const ok = applyRelu && pooling === 'max';
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `ReLU cleared negative edges and 2×2 Max Pooling compacted output to ${convOut.pooledMap.length}×${
              convOut.pooledMap[0]?.length ?? 0
            }!`
          : 'Enable both ReLU and Max Pooling in the right controls panel!',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'cnn-padding-effect',
      title: 'What happens if you add Padding = 1 around an 8×8 image with a 3×3 filter?',
      question: 'Without padding, a 3×3 kernel shrinks an 8×8 grid to 6×6. Setting Padding = 1 does what?',
      options: [
        'Output shrinks further to 4×4',
        'Output preserves full 8×8 spatial dimensions because border pixels get centred inside windows',
        'All filter weights become zero',
      ],
      correctAnswerIndex: 1,
      applyModification: () => setPadding(1),
      restoreBaseline: () => setPadding(0),
      explainResult: () =>
        `Padded input is ${convOut.paddedGrid.length}×${
          convOut.paddedGrid[0]?.length ?? 0
        }, yielding a ${convOut.activatedMap.length}×${
          convOut.activatedMap[0]?.length ?? 0
        } feature map—preserving border spatial dimensions!`,
    },
  ];

  // Normalize heatmap color scaling cleanly
  const flatAct = convOut.activatedMap.flat();
  const maxAbs = Math.max(0.5, ...flatAct.map((v) => Math.abs(v)));

  const canvasContent = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
        {/* 1. Input Pixel Grid with Sliding 3x3 Window */}
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-2">
          <p className="text-[11px] font-mono font-bold text-[#086B57]">
            1. Padded Input ({convOut.paddedGrid.length}×{convOut.paddedGrid[0]?.length ?? 0})
          </p>
          <div
            className="grid gap-0.5 bg-[#DCE4DF] p-0.5 rounded-[6px]"
            style={{
              gridTemplateColumns: `repeat(${convOut.paddedGrid[0]?.length ?? 8}, minmax(0, 1fr))`,
            }}
          >
            {convOut.paddedGrid.map((row, r) =>
              row.map((val, c) => {
                const inWindow =
                  activeTrace &&
                  r >= activeTrace.startRow &&
                  r < activeTrace.startRow + 3 &&
                  c >= activeTrace.startCol &&
                  c < activeTrace.startCol + 3;
                const shade = Math.round(val * 255);
                return (
                  <div
                    key={`${r}-${c}`}
                    title={`[${r},${c}] = ${val.toFixed(2)}`}
                    className={`aspect-square flex items-center justify-center text-[8px] font-mono ${
                      inWindow ? 'ring-2 ring-[#086B57] z-10' : ''
                    }`}
                    style={{
                      backgroundColor: `rgb(${shade},${shade},${shade})`,
                      color: val > 0.5 ? '#14213D' : '#F8FAFC',
                    }}
                  >
                    {convOut.paddedGrid.length <= 10 ? val.toFixed(1) : ''}
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {/* 2. Window Multiply-Add Arithmetic */}
        <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/55 p-3 space-y-2">
          <p className="text-[11px] font-mono font-bold text-[#086B57]">
            2. Active 3×3 Patch × Kernel
          </p>
          {activeTrace ? (
            <div className="space-y-2 text-[10px] font-mono">
              <div className="grid grid-cols-3 gap-1">
                {activeTrace.products.map((row, r) =>
                  row.map((prod, c) => (
                    <div
                      key={`${r}-${c}`}
                      className="rounded border border-[#BCD2C7] bg-white p-1 text-center"
                    >
                      <div className="text-[#52615D]">
                        {activeTrace.patch[r][c].toFixed(1)}×{kernel[r][c].toFixed(1)}
                      </div>
                      <div className="font-bold text-[#14213D]">{prod.toFixed(2)}</div>
                    </div>
                  )),
                )}
              </div>
              <div className="rounded-[8px] border border-[#BCD2C7] bg-white p-2 text-xs text-[#14213D]">
                Raw Sum = <strong>{activeTrace.rawSum.toFixed(2)}</strong>
                {applyRelu ? ` -> ReLU(${activeTrace.activatedValue.toFixed(2)})` : ''}
              </div>
            </div>
          ) : null}
        </div>

        {/* 3. Output Feature Map + Optional Pool */}
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-2">
          <p className="text-[11px] font-mono font-bold text-[#086B57]">
            3. Feature Map ({convOut.activatedMap.length}×{convOut.activatedMap[0]?.length ?? 0})
          </p>
          <div
            className="grid gap-0.5 bg-[#DCE4DF] p-0.5 rounded-[6px]"
            style={{
              gridTemplateColumns: `repeat(${convOut.activatedMap[0]?.length ?? 6}, minmax(0, 1fr))`,
            }}
          >
            {convOut.activatedMap.map((row, r) =>
              row.map((val, c) => {
                const isTarget =
                  activeTrace && activeTrace.outRow === r && activeTrace.outCol === c;
                const intensity = Math.min(1, Math.abs(val) / maxAbs);
                const bg =
                  val >= 0
                    ? `rgba(8, 107, 87, ${(0.08 + intensity * 0.85).toFixed(2)})`
                    : `rgba(180, 83, 9, ${(0.08 + intensity * 0.85).toFixed(2)})`;
                return (
                  <div
                    key={`${r}-${c}`}
                    title={`[${r},${c}] = ${val.toFixed(2)}`}
                    className={`aspect-square flex items-center justify-center text-[8px] font-mono font-bold ${
                      isTarget ? 'ring-2 ring-[#14213D] z-10' : ''
                    }`}
                    style={{
                      backgroundColor: bg,
                      color: intensity > 0.55 ? '#FFFFFF' : '#14213D',
                    }}
                  >
                    {convOut.activatedMap.length <= 8 ? val.toFixed(1) : ''}
                  </div>
                );
              }),
            )}
          </div>

          {pooling !== 'none' ? (
            <div className="pt-2 border-t border-[#DCE4DF] space-y-1">
              <p className="text-[10px] font-mono font-bold text-[#1E3A8A] uppercase">
                2×2 {pooling} Pooled ({convOut.pooledMap.length}×{convOut.pooledMap[0]?.length ?? 0})
              </p>
              <div
                className="grid gap-0.5 bg-[#C5D8F5] p-0.5 rounded-[6px]"
                style={{
                  gridTemplateColumns: `repeat(${convOut.pooledMap[0]?.length ?? 3}, minmax(0, 1fr))`,
                }}
              >
                {convOut.pooledMap.map((row, r) =>
                  row.map((val, c) => (
                    <div
                      key={`${r}-${c}`}
                      className="aspect-square flex items-center justify-center bg-[#EAF2FF] text-[9px] font-mono font-bold text-[#14213D]"
                    >
                      {val.toFixed(1)}
                    </div>
                  )),
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Sample Image</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(CONVOLUTION_SAMPLES) as ConvolutionSampleId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setCustomGrid(null);
                setSampleId(id);
              }}
              className={`px-2 py-1 rounded-[7px] border font-semibold cursor-pointer ${
                !customGrid && sampleId === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {CONVOLUTION_SAMPLES[id].name.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-dashed border-[#BCD2C7] bg-[#F9FAF7] hover:border-[#086B57] font-semibold text-[#086B57] cursor-pointer">
        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Upload Local Image (12×12 gray)</span>
        <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
      </label>
      {uploadError ? <p className="text-[#DC2626]">{uploadError}</p> : null}

      <div className="space-y-1.5 pt-1 border-t border-[#DCE4DF]">
        <span className="font-bold text-[#14213D] block">3×3 Kernel Filter Preset</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(KERNEL_PRESETS) as KernelPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectPreset(id)}
              className={`px-2 py-1 rounded-[7px] border font-semibold cursor-pointer ${
                presetId === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {KERNEL_PRESETS[id].name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {kernel.map((row, r) =>
            row.map((val, c) => (
              <input
                key={`${r}-${c}`}
                type="number"
                step={0.5}
                value={val}
                aria-label={`Kernel weight row ${r + 1} col ${c + 1}`}
                onChange={(e) => {
                  const next = kernel.map((kr) => [...kr]);
                  next[r][c] = Number(e.target.value) || 0;
                  setKernel(next);
                }}
                className="w-full rounded-[6px] border border-[#DCE4DF] bg-[#F9FAF7] p-1 text-center font-mono font-bold"
              />
            )),
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#DCE4DF]">
        <label className="space-y-1">
          <span className="font-bold text-[#14213D] block">Stride</span>
          <select
            value={stride}
            onChange={(e) => setStride(Number(e.target.value) as 1 | 2)}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
          >
            <option value={1}>Stride 1</option>
            <option value={2}>Stride 2</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[#14213D] block">Zero Padding</span>
          <select
            value={padding}
            onChange={(e) => setPadding(Number(e.target.value) as 0 | 1)}
            className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
          >
            <option value={0}>Padding 0</option>
            <option value={1}>Padding 1</option>
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 font-bold text-[#14213D] cursor-pointer">
          <input
            type="checkbox"
            checked={applyRelu}
            onChange={(e) => setApplyRelu(e.target.checked)}
            className="accent-[#086B57]"
          />
          <span>Apply ReLU max(0, x)</span>
        </label>
        <select
          value={pooling}
          onChange={(e) => setPooling(e.target.value as PoolingMode)}
          className="rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono"
        >
          <option value="none">No Pool</option>
          <option value="max">2×2 Max Pool</option>
          <option value="avg">2×2 Avg Pool</option>
        </select>
      </div>

      <SecondaryButton size="sm" onClick={handleReset} className="w-full">
        Reset Filter &amp; Image
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-2.5 font-mono text-xs">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Input Shape</p>
          <p className="font-extrabold text-[#14213D]">
            {activeGrid.length}×{activeGrid[0]?.length ?? 0} (pad {padding})
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">Output Map</p>
          <p className="font-extrabold text-[#086B57]">
            {convOut.activatedMap.length}×{convOut.activatedMap[0]?.length ?? 0}
          </p>
        </div>
      </div>
      {activeTrace ? (
        <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5 space-y-1">
          <p className="text-[#52615D]">
            Window [{activeTrace.outRow}, {activeTrace.outCol}] Raw Dot Sum:{' '}
            <strong>{activeTrace.rawSum.toFixed(2)}</strong>
          </p>
          <p className="text-[#086B57]">
            Post-Activation Output: <strong>{activeTrace.activatedValue.toFixed(2)}</strong>
          </p>
        </div>
      ) : null}
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={
        <div className="flex flex-wrap gap-4 text-[11px] font-mono">
          <span>Green cells = positive filter response</span>
          <span>Amber cells = negative filter response</span>
          <span>Uploaded images process strictly locally in your browser</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
