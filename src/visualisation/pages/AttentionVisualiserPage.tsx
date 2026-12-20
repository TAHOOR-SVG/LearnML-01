import React, { useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  ATTENTION_PRESETS,
  buildAttentionSteps,
  computeScaledDotProductAttention,
  type AttentionPresetId,
  type AttentionTokenVec,
} from '../algorithms/transformerAttention';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
} from '../components/VisualiserLayout';
import { SecondaryButton } from '../../components/ui/DesignSystem';

function cloneTokens(list: AttentionTokenVec[]): AttentionTokenVec[] {
  return list.map((t) => ({
    token: t.token,
    q: [...t.q] as [number, number, number, number],
    k: [...t.k] as [number, number, number, number],
    v: [...t.v] as [number, number, number, number],
  }));
}

export const AttentionVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('attention')!;

  const [presetId, setPresetId] = useState<AttentionPresetId>('winograd-big');
  const [tokens, setTokens] = useState<AttentionTokenVec[]>(() =>
    cloneTokens(ATTENTION_PRESETS['winograd-big'].tokens),
  );
  const [focusIdx, setFocusIdx] = useState<number>(
    ATTENTION_PRESETS['winograd-big'].defaultFocusIndex,
  );
  const [visitedPresets, setVisitedPresets] = useState<Set<AttentionPresetId>>(
    () => new Set(['winograd-big']),
  );
  const [editedVectors, setEditedVectors] = useState<boolean>(false);

  const result = useMemo(() => computeScaledDotProductAttention(tokens), [tokens]);
  const steps = useMemo(() => buildAttentionSteps(result, focusIdx), [result, focusIdx]);
  const engine = useSimulationEngine({ steps, baseIntervalMs: 700 });

  const handleLoadPreset = (id: AttentionPresetId) => {
    setPresetId(id);
    setTokens(cloneTokens(ATTENTION_PRESETS[id].tokens));
    setFocusIdx(ATTENTION_PRESETS[id].defaultFocusIndex);
    setVisitedPresets((prev) => new Set([...prev, id]));
    setEditedVectors(false);
  };

  const updateVectorCoord = (
    tokIdx: number,
    vecKey: 'q' | 'k',
    dimIdx: number,
    value: number,
  ) => {
    setEditedVectors(true);
    setTokens((prev) =>
      prev.map((item, i) => {
        if (i !== tokIdx) return item;
        const copy = [...item[vecKey]] as [number, number, number, number];
        copy[dimIdx] = value;
        return { ...item, [vecKey]: copy };
      }),
    );
  };

  const handleReset = () => {
    handleLoadPreset('winograd-big');
    engine.reset();
  };

  const activeWeights = result.weights[focusIdx] ?? [];
  const activeFocusToken = tokens[focusIdx];

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'att-resolve-pronoun') {
      const ok =
        visitedPresets.has('winograd-big') &&
        visitedPresets.has('winograd-small') &&
        activeFocusToken?.token === 'it';
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? 'Compared both "...was big" and "...was small" sentences while tracking "it"!'
          : 'Switch between the "big" and "small" sentence presets and keep focus on "it".',
      };
    }
    if (challengeId === 'att-boost-link') {
      const maxNonSelf = Math.max(
        0,
        ...activeWeights.filter((_, j) => j !== focusIdx),
      );
      const ok = editedVectors && maxNonSelf > 0.35;
      return {
        challengeId,
        passed: ok,
        feedback: ok
          ? `Boosted strongest non-self attention weight to ${(maxNonSelf * 100).toFixed(1)}% (> 35%)!`
          : `Strongest non-self weight is ${(maxNonSelf * 100).toFixed(
              1,
            )}%. Edit Q or K sliders below until one non-self target exceeds 35%!`,
      };
    }
    return { challengeId, passed: false };
  };

  const canvasContent = (
    <div className="space-y-4">
      <div className="rounded-[10px] border border-[#C5D8F5] bg-[#EAF2FF]/70 px-3 py-2 text-xs text-[#1E3A8A]">
        <strong>Educational Numerical Example:</strong> Demonstrates real{' '}
        <code>softmax(Q·Kᵀ / √4) · V</code> on editable 4D token vectors (not commercial billion-parameter LLM weights).
      </div>

      {/* Token Strip + Outgoing Attention Arcs */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-2">
        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
          Click any Query Token to Inspect Attention Links
        </p>

        <svg viewBox="0 0 600 95" className="w-full h-auto" role="img" aria-label="Token attention arcs">
          {tokens.map((tok, j) => {
            const xFrom = 44 + (focusIdx / Math.max(1, tokens.length - 1)) * 512;
            const xTo = 44 + (j / Math.max(1, tokens.length - 1)) * 512;
            const w = activeWeights[j] ?? 0;
            const midX = (xFrom + xTo) / 2;
            const lift = 18 + Math.abs(xTo - xFrom) * 0.16;
            const d =
              j === focusIdx
                ? `M ${xFrom - 8} 75 C ${xFrom - 22} 22, ${xFrom + 22} 22, ${xFrom + 8} 75`
                : `M ${xFrom} 75 Q ${midX} ${Math.max(8, 75 - lift)}, ${xTo} 75`;
            return (
              <path
                key={`arc-${tok.token}-${j}`}
                d={d}
                fill="none"
                stroke="#086B57"
                strokeOpacity={0.14 + w * 0.85}
                strokeWidth={0.8 + w * 7.5}
              />
            );
          })}
          {tokens.map((tok, j) => {
            const x = 44 + (j / Math.max(1, tokens.length - 1)) * 512;
            const pct = ((activeWeights[j] ?? 0) * 100).toFixed(0);
            return (
              <text
                key={`pct-${tok.token}-${j}`}
                x={x}
                y={89}
                textAnchor="middle"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
                fill={j === focusIdx ? '#14213D' : '#086B57'}
              >
                {pct}%
              </text>
            );
          })}
        </svg>

        <div className="flex flex-wrap justify-center gap-2">
          {tokens.map((tok, idx) => {
            const isFocus = idx === focusIdx;
            return (
              <button
                key={`${tok.token}-${idx}`}
                type="button"
                onClick={() => setFocusIdx(idx)}
                className={`px-3 py-1.5 rounded-[10px] border text-xs sm:text-sm font-bold cursor-pointer ${
                  isFocus
                    ? 'border-[#14213D] bg-[#C4EF91] text-[#143A25]'
                    : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
                }`}
              >
                {tok.token}
              </button>
            );
          })}
        </div>
      </div>

      {/* Attention Matrix Heatmap */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-2 overflow-x-auto">
        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
          Full Attention Weight Matrix (Rows = Queries, Cols = Keys · Every Row Sums to 1.00)
        </p>
        <table className="w-full text-[11px] font-mono text-center border-collapse">
          <thead>
            <tr>
              <th className="p-1 text-left text-[#52615D]">Q \ K</th>
              {tokens.map((t, j) => (
                <th key={j} className="p-1 text-[#14213D]">
                  {t.token}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tokens.map((rowTok, i) => (
              <tr
                key={i}
                onClick={() => setFocusIdx(i)}
                className={`cursor-pointer ${i === focusIdx ? 'ring-1 ring-[#14213D]' : ''}`}
              >
                <td className="p-1.5 text-left font-bold text-[#14213D]">{rowTok.token}</td>
                {result.weights[i].map((w, j) => (
                  <td
                    key={j}
                    className="p-1.5 rounded-sm border border-white"
                    style={{
                      backgroundColor: `rgba(8, 107, 87, ${(0.06 + w * 0.88).toFixed(2)})`,
                      color: w > 0.34 ? '#FFFFFF' : '#14213D',
                    }}
                  >
                    {(w * 100).toFixed(0)}%
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        <span className="font-bold text-[#14213D] block">Sentence Preset</span>
        <div className="space-y-1.5">
          {(Object.keys(ATTENTION_PRESETS) as AttentionPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleLoadPreset(id)}
              className={`w-full text-left px-2.5 py-1.5 rounded-[8px] border font-semibold cursor-pointer ${
                presetId === id
                  ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                  : 'border-[#DCE4DF] bg-white text-[#334155]'
              }`}
            >
              {ATTENTION_PRESETS[id].name}
            </button>
          ))}
        </div>
      </div>

      {activeFocusToken ? (
        <div className="pt-2 border-t border-[#DCE4DF] space-y-2">
          <p className="font-bold text-[#14213D]">
            Edit 4D Vectors for &ldquo;{activeFocusToken.token}&rdquo;
          </p>
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono text-[#086B57]">Query Q (what it searches for)</p>
            <div className="grid grid-cols-2 gap-1.5">
              {activeFocusToken.q.map((val, d) => (
                <label key={d} className="flex items-center justify-between gap-1 rounded border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono">
                  <span>q{d + 1}</span>
                  <input
                    type="number"
                    step={0.3}
                    min={-3}
                    max={3}
                    value={val}
                    onChange={(e) =>
                      updateVectorCoord(focusIdx, 'q', d, Number(e.target.value) || 0)
                    }
                    className="w-12 text-right bg-transparent font-bold"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-mono text-[#1E3A8A]">Key K (tag offered to others)</p>
            <div className="grid grid-cols-2 gap-1.5">
              {activeFocusToken.k.map((val, d) => (
                <label key={d} className="flex items-center justify-between gap-1 rounded border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1 font-mono">
                  <span>k{d + 1}</span>
                  <input
                    type="number"
                    step={0.3}
                    min={-3}
                    max={3}
                    value={val}
                    onChange={(e) =>
                      updateVectorCoord(focusIdx, 'k', d, Number(e.target.value) || 0)
                    }
                    className="w-12 text-right bg-transparent font-bold"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <SecondaryButton size="sm" onClick={handleReset} className="w-full">
        Reset Vectors &amp; Sentence
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3 font-mono text-xs">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1">
        <p className="text-[10px] text-[#52615D]">
          Active Query: &ldquo;{activeFocusToken?.token}&rdquo; (√dₖ = {Math.sqrt(result.dk).toFixed(1)})
        </p>
        <p className="text-[#086B57] font-bold">
          Row Sum: {activeWeights.reduce((a, b) => a + b, 0).toFixed(4)}
        </p>
      </div>

      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5 space-y-1">
        <p className="text-[10px] font-bold text-[#52615D] uppercase">
          Blended Output Vector (Σ α_j · V_j)
        </p>
        <p className="text-xs font-extrabold text-[#14213D]">
          [{(result.outputs[focusIdx] ?? []).map((v) => v.toFixed(2)).join(', ')}]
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
          <span>Thicker dark green arc = higher softmax attention weight</span>
          <span>Click any row or token chip to switch Query focus</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
    />
  );
};
