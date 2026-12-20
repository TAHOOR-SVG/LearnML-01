import React, { useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import { buildPcaSteps, computePca, PCA_PRESETS, type PcaPresetId } from '../algorithms/pca';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

const SVG_W = 540;
const SVG_H = 340;
const CX = SVG_W / 2;
const CY = SVG_H / 2;

export const PcaVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('pca')!;

  const [presetId, setPresetId] = useState<PcaPresetId>('correlated-2d');
  const [standardise, setStandardise] = useState<boolean>(false);
  const [manualAngleDeg, setManualAngleDeg] = useState<number>(85);
  const [toggledScaleWithPreset, setToggledScaleWithPreset] = useState<boolean>(false);

  const preset = PCA_PRESETS[presetId];

  const pca = useMemo(
    () => computePca(preset.points, { standardise, manualAngleDeg }),
    [preset.points, standardise, manualAngleDeg],
  );
  const steps = useMemo(() => buildPcaSteps(pca), [pca]);
  const engine = useSimulationEngine({ steps, baseIntervalMs: 650 });
  const stage = engine.currentStep?.state.stage ?? 3;

  // Before vs After standardisation comparison on current preset
  const unscaledPca = useMemo(() => computePca(preset.points, { standardise: false }), [preset.points]);
  const scaledPca = useMemo(() => computePca(preset.points, { standardise: true }), [preset.points]);

  const handleSelectPreset = (id: PcaPresetId) => {
    setPresetId(id);
    if (id === 'different-scales') setToggledScaleWithPreset(false);
  };

  const handleToggleStandardise = (val: boolean) => {
    setStandardise(val);
    if (presetId === 'different-scales') setToggledScaleWithPreset(true);
  };

  const handleReset = () => {
    setPresetId('correlated-2d');
    setStandardise(false);
    setManualAngleDeg(85);
    engine.reset();
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'pca-match-pc1') {
      if (preset.dim !== 2 || pca.manualAxisRatio === undefined) {
        return {
          challengeId,
          passed: false,
          feedback: 'Switch to a 2D dataset and rotate the orange manual projection axis.',
        };
      }
      const gap = Math.abs(pca.explainedVarianceRatio[0] - pca.manualAxisRatio);
      const ok = gap <= 0.025;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Your manual axis captures ${(pca.manualAxisRatio * 100).toFixed(1)}% vs optimal PC1 ${(pca.explainedVarianceRatio[0] * 100).toFixed(1)}%—aligned within 2%!`
          : `Manual axis captures ${(pca.manualAxisRatio * 100).toFixed(1)}% vs optimal PC1 ${(pca.explainedVarianceRatio[0] * 100).toFixed(1)}%. Rotate the angle slider toward PC1!`,
      };
    }
    if (challengeId === 'pca-scale-effect') {
      const ok = presetId === 'different-scales' && toggledScaleWithPreset;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Scaling toggled on Different Feature Scales—PC1 shifted from raw dominant scale to balanced variance (${(
              pca.explainedVarianceRatio[0] * 100
            ).toFixed(1)}%).`
          : 'Switch to "Different Feature Scales" and toggle Z-score Standardisation ON/OFF to observe PC1 shift!',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'pca-standardise-whatif',
      title: 'What happens if you disable Standardisation on Different Feature Scales?',
      question: 'When Feature 1 spans [-18, +17] while Feature 2 spans [-1.1, +1.2]:',
      options: [
        'PCA automatically balances both features equally',
        'PC1 locks almost 100% onto the large-number feature simply due to measurement units',
        'Eigenvalues become negative',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setPresetId('different-scales');
        setStandardise(false);
      },
      restoreBaseline: () => {
        setPresetId('different-scales');
        setStandardise(true);
      },
      explainResult: () =>
        `Unscaled PC1 captures ${(unscaledPca.explainedVarianceRatio[0] * 100).toFixed(
          1,
        )}% purely from raw spread! Enabling Z-score scaling gives equal footing (${(
          scaledPca.explainedVarianceRatio[0] * 100
        ).toFixed(1)}% / ${(scaledPca.explainedVarianceRatio[1] * 100).toFixed(1)}%).`,
    },
  ];

  // Centered/Scaled coordinates for plotting
  const normPoints = useMemo(
    () =>
      preset.points.map((pt) =>
        pt.coords.map((v, d) => (v - pca.means[d]) / (standardise ? pca.stds[d] : 1)),
      ),
    [preset.points, pca.means, pca.stds, standardise],
  );

  const maxCoord = Math.max(
    2.5,
    ...normPoints.flatMap((c) => c.map((v) => Math.abs(v))),
  );
  const scalePx = 128 / maxCoord;
  const to2DX = (x: number) => CX + x * scalePx;
  const to2DY = (y: number) => CY - y * scalePx;

  const pc1 = pca.eigenvectors[0] ?? [1, 0];
  const pc2 = pca.eigenvectors[1] ?? [0, 1];
  const manualRad = (manualAngleDeg * Math.PI) / 180;
  const manualVec = [Math.cos(manualRad), Math.sin(manualRad)];

  const canvasContent = (
    <div className="space-y-4">
      {preset.dim === 2 ? (
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto rounded-[12px] border border-[#DCE4DF] bg-white"
          role="img"
          aria-label="2D PCA covariance eigenvectors and orthogonal projections"
        >
          {/* Origin Axes */}
          <line x1={30} y1={CY} x2={SVG_W - 30} y2={CY} stroke="#E2E8F0" strokeWidth="1.2" />
          <line x1={CX} y1={22} x2={CX} y2={SVG_H - 22} stroke="#E2E8F0" strokeWidth="1.2" />

          {/* Manual Projection Line (orange dashed) */}
          <line
            x1={CX - manualVec[0] * 170}
            y1={CY + manualVec[1] * 170}
            x2={CX + manualVec[0] * 170}
            y2={CY - manualVec[1] * 170}
            stroke="#D97706"
            strokeWidth="1.8"
            strokeDasharray="6 4"
          />

          {/* Stage >= 2: PC1 & PC2 Eigenvectors */}
          {stage >= 2 ? (
            <>
              <line
                x1={CX - pc1[0] * 165}
                y1={CY + pc1[1] * 165}
                x2={CX + pc1[0] * 165}
                y2={CY - pc1[1] * 165}
                stroke="#086B57"
                strokeWidth="2.8"
              />
              <line
                x1={CX - pc2[0] * 105}
                y1={CY + pc2[1] * 105}
                x2={CX + pc2[0] * 105}
                y2={CY - pc2[1] * 105}
                stroke="#2563EB"
                strokeWidth="2"
                strokeDasharray="3 3"
              />
            </>
          ) : null}

          {/* Stage >= 3: Orthogonal Drop Lines + Reconstructed Dots on PC1 */}
          {stage >= 3
            ? normPoints.map((pt, idx) => {
                const recon = pca.reconstructedFrom1[idx];
                if (!recon) return null;
                return (
                  <g key={`proj-${idx}`}>
                    <line
                      x1={to2DX(pt[0])}
                      y1={to2DY(pt[1])}
                      x2={to2DX(recon[0])}
                      y2={to2DY(recon[1])}
                      stroke="#94A3B8"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                    <circle
                      cx={to2DX(recon[0])}
                      cy={to2DY(recon[1])}
                      r="4"
                      fill="#C4EF91"
                      stroke="#086B57"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })
            : null}

          {/* Centered Data Points */}
          {normPoints.map((pt, idx) => (
            <circle
              key={idx}
              cx={to2DX(pt[0])}
              cy={to2DY(pt[1])}
              r="5.5"
              fill="#14213D"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          ))}
        </svg>
      ) : (
        /* 3D -> 2D Visualisation Dual View */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 space-y-1">
            <p className="text-[11px] font-mono font-bold text-[#14213D]">
              3D Centered Points (Isometric Projection)
            </p>
            <svg viewBox="0 0 260 220" className="w-full h-auto">
              <line x1="130" y1="110" x2="220" y2="140" stroke="#CBD5E1" />
              <line x1="130" y1="110" x2="55" y2="145" stroke="#CBD5E1" />
              <line x1="130" y1="110" x2="130" y2="25" stroke="#CBD5E1" />
              {normPoints.map((c, idx) => {
                const ix = 130 + (c[0] - c[1] * 0.65) * 28;
                const iy = 110 - (c[2] * 0.9 - (c[0] + c[1]) * 0.3) * 28;
                return (
                  <circle
                    key={idx}
                    cx={ix}
                    cy={iy}
                    r="5"
                    fill="#14213D"
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                  />
                );
              })}
            </svg>
          </div>
          <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/50 p-3 space-y-1">
            <p className="text-[11px] font-mono font-bold text-[#086B57]">
              2D Compressed Coordinates (PC1 × PC2)
            </p>
            <svg viewBox="0 0 260 220" className="w-full h-auto rounded bg-white border border-[#DCE4DF]">
              <line x1="15" y1="110" x2="245" y2="110" stroke="#E2E8F0" />
              <line x1="130" y1="15" x2="130" y2="205" stroke="#E2E8F0" />
              {(pca.projected2D ?? []).map(([z1, z2], idx) => (
                <circle
                  key={idx}
                  cx={130 + z1 * 28}
                  cy={110 - z2 * 28}
                  r="5"
                  fill="#086B57"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                />
              ))}
            </svg>
          </div>
        </div>
      )}

      {/* Explained Variance Breakdown */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3.5 space-y-2 text-xs font-mono">
        <p className="font-bold text-[#086B57] uppercase text-[11px]">
          Explained Variance Ratio per Principal Component (Total = 100%)
        </p>
        {pca.explainedVarianceRatio.map((ratio, idx) => (
          <div key={idx} className="space-y-0.5">
            <div className="flex justify-between">
              <span className="font-bold text-[#14213D]">
                PC{idx + 1} (λ = {pca.eigenvalues[idx].toFixed(2)})
              </span>
              <span>{(ratio * 100).toFixed(1)}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full ${idx === 0 ? 'bg-[#086B57]' : idx === 1 ? 'bg-[#2563EB]' : 'bg-[#64748B]'}`}
                style={{ width: `${ratio * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Dataset Preset</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(PCA_PRESETS) as PcaPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectPreset(id)}
              className={`px-2.5 py-1 rounded-[8px] border font-semibold cursor-pointer ${
                presetId === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {PCA_PRESETS[id].name}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between gap-2 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-2.5 font-bold text-[#14213D] cursor-pointer">
        <span>Standardise Features (Z-score)</span>
        <input
          type="checkbox"
          checked={standardise}
          onChange={(e) => handleToggleStandardise(e.target.checked)}
          className="accent-[#086B57]"
        />
      </label>

      {preset.dim === 2 ? (
        <label className="block space-y-1 pt-1">
          <div className="flex justify-between font-bold text-[#14213D]">
            <span>Your Manual Axis Angle</span>
            <span className="font-mono text-[#B45309]">{manualAngleDeg}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={180}
            step={1}
            value={manualAngleDeg}
            onChange={(e) => setManualAngleDeg(Number(e.target.value))}
            className="w-full accent-[#D97706]"
          />
          <p className="text-[11px] text-[#52615D]">
            Try aligning the orange dashed line with green PC1 to maximise captured variance!
          </p>
        </label>
      ) : null}

      <SecondaryButton size="sm" onClick={handleReset} className="w-full">
        Reset PCA Workspace
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3 font-mono text-xs">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">PC1 Variance Kept</p>
          <p className="text-sm font-extrabold text-[#086B57]">
            {(pca.explainedVarianceRatio[0] * 100).toFixed(1)}%
          </p>
        </div>
        <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-2.5">
          <p className="text-[10px] text-[#52615D]">1D Recon MSE</p>
          <p className="text-sm font-extrabold text-[#14213D]">
            {pca.reconstructionMseFrom1.toFixed(3)}
          </p>
        </div>
      </div>

      {pca.manualAxisRatio !== undefined ? (
        <div className="rounded-[10px] border border-[#E8C5AB] bg-[#FFF0E3]/60 p-2.5 space-y-1">
          <p className="text-[#9A3412] font-bold">
            Manual Axis Variance: {(pca.manualAxisRatio * 100).toFixed(1)}%
          </p>
          <p className="text-[11px] text-[#334155]">
            Gap from optimal PC1:{' '}
            {((pca.explainedVarianceRatio[0] - pca.manualAxisRatio) * 100).toFixed(1)}%
          </p>
        </div>
      ) : null}

      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5 space-y-1">
        <p className="text-[10px] text-[#52615D] uppercase font-bold">Covariance Matrix</p>
        {pca.covarianceMatrix.map((row, r) => (
          <p key={r} className="text-[11px] text-[#14213D]">
            [{row.map((v) => v.toFixed(2).padStart(6, ' ')).join(', ')}]
          </p>
        ))}
      </div>
    </div>
  );

  const extraComparisonSection = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
      <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 space-y-1">
        <p className="font-bold text-[#14213D]">Raw Centered (Standardisation OFF)</p>
        <p>
          PC1 captures <strong>{(unscaledPca.explainedVarianceRatio[0] * 100).toFixed(1)}%</strong> ·
          Axis [{unscaledPca.eigenvectors[0].map((v) => v.toFixed(2)).join(', ')}]
        </p>
      </div>
      <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3.5 space-y-1">
        <p className="font-bold text-[#086B57]">Z-Score Scaled (Standardisation ON)</p>
        <p>
          PC1 captures <strong>{(scaledPca.explainedVarianceRatio[0] * 100).toFixed(1)}%</strong> ·
          Axis [{scaledPca.eigenvectors[0].map((v) => v.toFixed(2)).join(', ')}]
        </p>
      </div>
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={
        <div className="flex flex-wrap gap-4 text-[11px] font-mono">
          <span>Green line = Principal Component 1 (PC1)</span>
          <span>Blue line = Orthogonal PC2</span>
          <span>Orange dashed = Your Manual Projection Line</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{
        preset: presetId,
        standardise,
      }}
      currentSnapshotMetrics={{
        PC1Variance: `${(pca.explainedVarianceRatio[0] * 100).toFixed(1)}%`,
        ReconMSE: pca.reconstructionMseFrom1.toFixed(3),
      }}
      whatIfScenarios={whatIfScenarios}
      extraComparisonSection={extraComparisonSection}
    />
  );
};
