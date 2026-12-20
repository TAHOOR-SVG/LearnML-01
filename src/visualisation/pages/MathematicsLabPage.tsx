import React, { useMemo, useState } from 'react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  analyzeTwoVectors,
  computeBayesPosterior,
  computeDescriptiveStats,
  computePearsonCorrelation,
  evaluateActivation,
  evaluateCalcFunction,
  evaluateChainRule,
  evaluateSoftmax,
  multiplyMatrices,
  simulateCoinTosses,
  simulateDiceRolls,
  type ActivationId,
  type CalcFunctionId,
} from '../algorithms/mathematicsLab';
import { VisualiserLayout, type ChallengeEvalResult } from '../components/VisualiserLayout';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

type MathModuleTab =
  | 'stats'
  | 'probability'
  | 'linalg'
  | 'calculus'
  | 'correlation'
  | 'activations';

export const MathematicsLabPage: React.FC = () => {
  const meta = getVisualiserBySlug('mathematics')!;
  const [tab, setTab] = useState<MathModuleTab>('stats');

  // Module A: Statistics
  const [numInput, setNumInput] = useState('12, 15, 16, 18, 18, 20, 24');
  const [varianceType, setVarianceType] = useState<'sample' | 'population'>('sample');
  const parsedNumbers = useMemo(
    () =>
      numInput
        .split(/[\s,]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n)),
    [numInput],
  );
  const stats = useMemo(() => computeDescriptiveStats(parsedNumbers), [parsedNumbers]);

  // Module B: Probability & Bayes
  const [trials, setTrials] = useState(120);
  const [coinBias, setCoinBias] = useState(0.5);
  const [probSeed, setProbSeed] = useState(42);
  const [priorH, setPriorH] = useState(0.05);
  const [sensitivity, setSensitivity] = useState(0.95);
  const [fpRate, setFpRate] = useState(0.08);
  const coinRes = useMemo(() => simulateCoinTosses(trials, coinBias, probSeed), [trials, coinBias, probSeed]);
  const diceRes = useMemo(() => simulateDiceRolls(trials, probSeed), [trials, probSeed]);
  const bayes = useMemo(() => computeBayesPosterior(priorH, sensitivity, fpRate), [priorH, sensitivity, fpRate]);

  // Module C: Linear Algebra
  const [vecAx, setVecAx] = useState(3);
  const [vecAy, setVecAy] = useState(2);
  const [vecBx, setVecBx] = useState(1);
  const [vecBy, setVecBy] = useState(4);
  const vecAnalysis = useMemo(() => analyzeTwoVectors({ x: vecAx, y: vecAy }, { x: vecBx, y: vecBy }), [vecAx, vecAy, vecBx, vecBy]);
  const [matA, setMatA] = useState<number[][]>([[1, 2], [0, 1]]);
  const [matB, setMatB] = useState<number[][]>([[2, 1], [1, 3]]);
  const matProduct = useMemo(() => multiplyMatrices(matA, matB), [matA, matB]);

  // Module D: Calculus
  const [calcFn, setCalcFn] = useState<CalcFunctionId>('square');
  const [calcX, setCalcX] = useState(1.2);
  const calcRes = useMemo(() => evaluateCalcFunction(calcFn, calcX), [calcFn, calcX]);
  const chainRes = useMemo(() => evaluateChainRule(1.5, calcX, 0.2), [calcX]);

  // Module E: Correlation
  const [corrPoints, setCorrPoints] = useState<{ x: number; y: number }[]>([
    { x: 1, y: 2.2 }, { x: 2, y: 3.8 }, { x: 3, y: 4.5 }, { x: 4, y: 6.2 }, { x: 5, y: 7.9 },
  ]);
  const corrRes = useMemo(() => computePearsonCorrelation(corrPoints), [corrPoints]);

  // Module F: Activations & Softmax
  const [actId, setActId] = useState<ActivationId>('sigmoid');
  const [actX, setActX] = useState(1.0);
  const actRes = useMemo(() => evaluateActivation(actId, actX), [actId, actX]);
  const [logits, setLogits] = useState<[number, number, number]>([2.1, 0.8, -0.4]);
  const softmaxProbs = useMemo(() => evaluateSoftmax(logits), [logits]);

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'math-outlier-r') {
      if (tab === 'correlation' && corrRes.valid && corrRes.r !== null && corrRes.r < 0.35) {
        return { challengeId, passed: true, feedback: `Pearson r dropped to ${corrRes.r.toFixed(3)}!` };
      }
      return {
        challengeId,
        passed: false,
        feedback: 'Open Correlation tab and load Nonlinear or Negative/Outlier preset so Pearson r < 0.35.',
      };
    }
    if (challengeId === 'math-bayes-flip') {
      if (tab === 'probability' && priorH <= 0.05 && bayes.posterior !== null && bayes.posterior < 0.5) {
        return {
          challengeId,
          passed: true,
          feedback: `With prior P(H)=${(priorH * 100).toFixed(1)}%, even a ${(sensitivity * 100).toFixed(0)}% accurate test yields posterior ${(bayes.posterior * 100).toFixed(1)}% (<50%)!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: 'Open Probability tab and observe how low base rate P(H) ≤ 5% keeps Bayes posterior below 50%.',
      };
    }
    return { challengeId, passed: false };
  };

  const canvasContent = (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Mathematics modules">
        {(
          [
            ['stats', 'A · Statistics'],
            ['probability', 'B · Probability & Bayes'],
            ['linalg', 'C · Vectors & Matrices'],
            ['calculus', 'D · Derivatives & Chain Rule'],
            ['correlation', 'E · Correlation vs Causation'],
            ['activations', 'F · Activations & Softmax'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-[9px] border text-xs font-bold cursor-pointer ${
              tab === id
                ? 'bg-[#086B57] border-[#075447] text-white'
                : 'bg-white border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* MODULE A VISUAL */}
      {tab === 'stats' ? (
        <div className="space-y-3 bg-white rounded-[12px] border border-[#DCE4DF] p-4">
          <p className="text-xs font-mono font-bold text-[#086B57]">
            SORTED DISTRIBUTION &amp; QUARTILE RANGE ({stats.count} values)
          </p>
          {stats.count > 0 ? (
            <svg viewBox="0 0 460 140" className="w-full h-36" role="img" aria-label="Number line showing mean, median, and values">
              <line x1="28" y1="88" x2="432" y2="88" stroke="#CBD5E1" strokeWidth="2" />
              {(() => {
                const minV = stats.sorted[0];
                const maxV = stats.sorted[stats.sorted.length - 1];
                const span = Math.max(1, maxV - minV);
                const toX = (v: number) => 36 + ((v - minV) / span) * 388;
                return (
                  <>
                    {stats.sorted.map((v, i) => (
                      <circle key={`${v}-${i}`} cx={toX(v)} cy={88 - (i % 3) * 8} r="5" fill="#14213D" />
                    ))}
                    {stats.mean !== null ? (
                      <g>
                        <line x1={toX(stats.mean)} y1="24" x2={toX(stats.mean)} y2="110" stroke="#086B57" strokeWidth="2.5" />
                        <text x={toX(stats.mean)} y="18" textAnchor="middle" fontSize="10" fontWeight="700" fill="#086B57">
                          Mean {stats.mean.toFixed(1)}
                        </text>
                      </g>
                    ) : null}
                    {stats.median !== null ? (
                      <g>
                        <line x1={toX(stats.median)} y1="36" x2={toX(stats.median)} y2="122" stroke="#B45309" strokeWidth="2" strokeDasharray="4 3" />
                        <text x={toX(stats.median)} y="134" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B45309">
                          Median {stats.median.toFixed(1)}
                        </text>
                      </g>
                    ) : null}
                  </>
                );
              })()}
            </svg>
          ) : (
            <p className="text-xs text-[#9A3412]">Enter valid comma-separated numbers on the right.</p>
          )}
        </div>
      ) : null}

      {/* MODULE B VISUAL */}
      {tab === 'probability' ? (
        <div className="space-y-3 bg-white rounded-[12px] border border-[#DCE4DF] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div className="rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0]/60 p-3 space-y-1">
              <p className="font-bold text-[#086B57]">COIN TOSSES ({coinRes.trials} trials)</p>
              <p>Theoretical P(Heads): {(coinRes.theoreticalHeads * 100).toFixed(1)}%</p>
              <p>Empirical Heads: {(coinRes.empiricalHeads * 100).toFixed(1)}% ({coinRes.heads}/{coinRes.trials})</p>
            </div>
            <div className="rounded-[10px] border border-[#C5D8F5] bg-[#EAF2FF]/60 p-3 space-y-1">
              <p className="font-bold text-[#1E3A8A]">DICE EMPIRICAL vs 16.7% THEORY</p>
              <div className="grid grid-cols-6 gap-1 pt-1 text-center">
                {diceRes.empiricalProbs.map((p, i) => (
                  <div key={i} className="rounded bg-white border border-[#C5D8F5] py-1">
                    <p className="font-bold">#{i + 1}</p>
                    <p>{Math.round(p * 100)}%</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[10px] border border-[#E8C5AB] bg-[#FFF0E3]/60 p-3.5 text-xs space-y-1">
            <p className="font-mono font-bold text-[#9A3412]">BAYES THEOREM: P(H | E)</p>
            <p className="font-mono text-sm font-extrabold text-[#14213D]">
              Posterior = {bayes.posterior !== null ? `${(bayes.posterior * 100).toFixed(2)}%` : 'Undefined (P(E) = 0)'}
            </p>
            <p className="text-[#334155]">
              Notice how rare priors pull posterior confidence down sharply even on accurate tests!
            </p>
          </div>
        </div>
      ) : null}

      {/* MODULE C VISUAL */}
      {tab === 'linalg' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white rounded-[12px] border border-[#DCE4DF] p-4">
          <svg viewBox="-6 -6 12 12" className="w-full max-w-[260px] mx-auto aspect-square rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7]">
            <line x1="-6" y1="0" x2="6" y2="0" stroke="#CBD5E1" strokeWidth="0.06" />
            <line x1="0" y1="-6" x2="0" y2="6" stroke="#CBD5E1" strokeWidth="0.06" />
            {/* Vector A */}
            <line x1="0" y1="0" x2={vecAx} y2={-vecAy} stroke="#086B57" strokeWidth="0.18" />
            <circle cx={vecAx} cy={-vecAy} r="0.25" fill="#086B57" />
            {/* Vector B */}
            <line x1="0" y1="0" x2={vecBx} y2={-vecBy} stroke="#1E3A8A" strokeWidth="0.18" />
            <circle cx={vecBx} cy={-vecBy} r="0.25" fill="#1E3A8A" />
            {/* Sum A+B */}
            <line x1="0" y1="0" x2={vecAnalysis.sum.x} y2={-vecAnalysis.sum.y} stroke="#B45309" strokeWidth="0.12" strokeDasharray="0.2 0.2" />
          </svg>
          <div className="space-y-2 text-xs font-mono">
            <p className="font-bold text-[#086B57]">2×2 MATRIX MULTIPLY (A × B)</p>
            {matProduct.valid ? (
              <div className="grid grid-cols-2 gap-1.5 bg-[#F9FAF7] p-3 rounded-[10px] border border-[#DCE4DF] text-center font-bold text-[#14213D]">
                {matProduct.result.flatMap((row, r) =>
                  row.map((val, c) => (
                    <div key={`${r}-${c}`} className="bg-white rounded p-2 border border-[#DCE4DF]">
                      {val}
                    </div>
                  )),
                )}
              </div>
            ) : (
              <p className="text-[#9F1239]">{matProduct.error}</p>
            )}
          </div>
        </div>
      ) : null}

      {/* MODULE D VISUAL */}
      {tab === 'calculus' ? (
        <div className="space-y-3 bg-white rounded-[12px] border border-[#DCE4DF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-bold text-[#086B57]">{calcRes.formula}</span>
            <span>x = {calcX.toFixed(1)}</span>
          </div>
          <svg viewBox="0 0 420 220" className="w-full h-52 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7]" role="img" aria-label="Function curve with live tangent line">
            <line x1="20" y1="180" x2="400" y2="180" stroke="#CBD5E1" strokeWidth="1.2" />
            <line x1="210" y1="16" x2="210" y2="204" stroke="#CBD5E1" strokeWidth="1.2" />
            {(() => {
              const toX = (x: number) => 210 + (x / 3.5) * 175;
              const toY = (y: number) => 180 - Math.max(-1.2, Math.min(8, y)) * 18;
              const pts: string[] = [];
              for (let i = 0; i <= 60; i++) {
                const x = -3.2 + (i / 60) * 6.4;
                const y = evaluateCalcFunction(calcFn, x).y;
                pts.push(`${i === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${toY(y).toFixed(1)}`);
              }
              const x1 = calcX - 1.2;
              const y1 = calcRes.y + calcRes.derivative * (x1 - calcX);
              const x2 = calcX + 1.2;
              const y2 = calcRes.y + calcRes.derivative * (x2 - calcX);
              return (
                <>
                  <path d={pts.join(' ')} fill="none" stroke="#14213D" strokeWidth="2.5" />
                  <line x1={toX(x1)} y1={toY(y1)} x2={toX(x2)} y2={toY(y2)} stroke="#086B57" strokeWidth="2.2" strokeDasharray="4 3" />
                  <circle cx={toX(calcX)} cy={toY(calcRes.y)} r="5.5" fill="#C4EF91" stroke="#14213D" strokeWidth="2" />
                </>
              );
            })()}
          </svg>
          <p className="text-xs font-mono text-[#334155]">
            Chain Rule example L=(wx+b-2)²: dL/dw = dL/dz · dz/dw = {chainRes.dL_dz.toFixed(2)} × {chainRes.dz_dw} = <strong>{chainRes.dL_dw.toFixed(2)}</strong>
          </p>
        </div>
      ) : null}

      {/* MODULE E VISUAL */}
      {tab === 'correlation' ? (
        <div className="space-y-3 bg-white rounded-[12px] border border-[#DCE4DF] p-4">
          <div className="flex flex-wrap gap-2">
            <SecondaryButton size="sm" onClick={() => setCorrPoints([{ x: 1, y: 2.2 }, { x: 2, y: 3.8 }, { x: 3, y: 4.5 }, { x: 4, y: 6.2 }, { x: 5, y: 7.9 }])}>
              Positive Linear
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setCorrPoints([{ x: 1, y: 8.2 }, { x: 2, y: 6.5 }, { x: 3, y: 5.0 }, { x: 4, y: 3.1 }, { x: 5, y: 1.5 }])}>
              Negative Linear
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setCorrPoints([{ x: -2, y: 4 }, { x: -1, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 4 }])}>
              Nonlinear (r = 0!)
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setCorrPoints((p) => [...p.slice(0, 7), { x: 5, y: 0.2 }])}>
              + Add Outlier
            </SecondaryButton>
          </div>
          <svg viewBox="0 0 380 200" className="w-full h-48 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7]">
            {(() => {
              const xs = corrPoints.map((p) => p.x);
              const ys = corrPoints.map((p) => p.y);
              const minX = Math.min(...xs, -2);
              const maxX = Math.max(...xs, 6);
              const minY = Math.min(...ys, 0);
              const maxY = Math.max(...ys, 9);
              return corrPoints.map((p, i) => (
                <circle
                  key={i}
                  cx={32 + ((p.x - minX) / Math.max(1, maxX - minX)) * 316}
                  cy={174 - ((p.y - minY) / Math.max(1, maxY - minY)) * 144}
                  r="5.5"
                  fill="#086B57"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              ));
            })()}
          </svg>
          <p className="text-xs text-[#9A3412] font-semibold">
            Critical reminder: Correlation measures linear co-movement only—correlation alone never proves causation!
          </p>
        </div>
      ) : null}

      {/* MODULE F VISUAL */}
      {tab === 'activations' ? (
        <div className="space-y-3 bg-white rounded-[12px] border border-[#DCE4DF] p-4">
          <div className="flex flex-wrap gap-1.5">
            {(['sigmoid', 'relu', 'tanh', 'leaky-relu'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setActId(id)}
                className={`px-3 py-1 rounded-[8px] border text-xs font-bold cursor-pointer ${
                  actId === id ? 'bg-[#086B57] text-white border-[#075447]' : 'bg-[#F9FAF7] text-[#14213D] border-[#DCE4DF]'
                }`}
              >
                {id.toUpperCase()}
              </button>
            ))}
          </div>
          <svg viewBox="0 0 420 180" className="w-full h-44 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7]">
            <line x1="20" y1="115" x2="400" y2="115" stroke="#CBD5E1" strokeWidth="1.2" />
            <line x1="210" y1="14" x2="210" y2="168" stroke="#CBD5E1" strokeWidth="1.2" />
            {(() => {
              const toX = (x: number) => 210 + (x / 4) * 170;
              const toY = (y: number) => 115 - y * 40;
              const d = Array.from({ length: 65 }, (_, i) => {
                const x = -4 + (i / 64) * 8;
                const v = evaluateActivation(actId, x).value;
                return `${i === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${toY(Math.max(-1.2, Math.min(2.5, v))).toFixed(1)}`;
              }).join(' ');
              return (
                <>
                  <path d={d} fill="none" stroke="#086B57" strokeWidth="2.5" />
                  <circle cx={toX(actX)} cy={toY(Math.max(-1.2, Math.min(2.5, actRes.value)))} r="6" fill="#C4EF91" stroke="#14213D" strokeWidth="2" />
                </>
              );
            })()}
          </svg>
          <div className="rounded-[10px] border border-[#CEC2EF] bg-[#F0EBFF]/60 p-3 text-xs font-mono space-y-1">
            <p className="font-bold text-[#14213D]">SOFTMAX VECTOR NORMALISATION</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              {softmaxProbs.map((p, i) => (
                <div key={i} className="bg-white rounded p-2 border border-[#CEC2EF]">
                  <p className="text-[10px] text-[#52615D]">Logit {logits[i].toFixed(1)}</p>
                  <p className="font-extrabold text-[#14213D]">{(p * 100).toFixed(1)}%</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      {tab === 'stats' ? (
        <>
          <label className="block space-y-1">
            <span className="font-bold text-[#14213D]">Comma-separated values</span>
            <input
              type="text"
              value={numInput}
              onChange={(e) => setNumInput(e.target.value)}
              className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-2 font-mono text-xs"
            />
          </label>
          <div className="flex gap-2">
            <SecondaryButton size="sm" onClick={() => setVarianceType(varianceType === 'sample' ? 'population' : 'sample')}>
              Using: {varianceType === 'sample' ? 'Sample (n-1)' : 'Population (n)'}
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setNumInput('12, 15, 16, 18, 18, 20, 95')}>
              Add Outlier 95
            </SecondaryButton>
          </div>
        </>
      ) : null}

      {tab === 'probability' ? (
        <div className="space-y-2.5">
          <label className="block">
            <span className="font-bold text-[#14213D]">Coin/Dice Trials ({trials})</span>
            <input type="range" min={10} max={500} step={10} value={trials} onChange={(e) => setTrials(Number(e.target.value))} className="w-full accent-[#086B57]" />
          </label>
          <label className="block">
            <span className="font-bold text-[#14213D]">Coin Heads Bias ({coinBias.toFixed(2)})</span>
            <input type="range" min={0.1} max={0.9} step={0.05} value={coinBias} onChange={(e) => setCoinBias(Number(e.target.value))} className="w-full accent-[#086B57]" />
          </label>
          <label className="block">
            <span className="font-bold text-[#14213D]">Bayes Prior P(H) = {(priorH * 100).toFixed(1)}%</span>
            <input type="range" min={0.01} max={0.6} step={0.01} value={priorH} onChange={(e) => setPriorH(Number(e.target.value))} className="w-full accent-[#086B57]" />
          </label>
          <label className="block">
            <span className="font-bold text-[#14213D]">Sensitivity P(E|H) = {(sensitivity * 100).toFixed(0)}%</span>
            <input type="range" min={0.5} max={0.99} step={0.01} value={sensitivity} onChange={(e) => setSensitivity(Number(e.target.value))} className="w-full accent-[#086B57]" />
          </label>
          <PrimaryButton size="sm" onClick={() => setProbSeed((s) => s + 9)}>Re-Roll Seeded Experiment</PrimaryButton>
        </div>
      ) : null}

      {tab === 'linalg' ? (
        <div className="space-y-2">
          <p className="font-bold text-[#14213D]">Vector A &amp; Vector B</p>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" step={0.5} value={vecAx} onChange={(e) => setVecAx(Number(e.target.value))} aria-label="Vector A X" className="rounded border border-[#DCE4DF] px-2 py-1 font-mono" />
            <input type="number" step={0.5} value={vecAy} onChange={(e) => setVecAy(Number(e.target.value))} aria-label="Vector A Y" className="rounded border border-[#DCE4DF] px-2 py-1 font-mono" />
            <input type="number" step={0.5} value={vecBx} onChange={(e) => setVecBx(Number(e.target.value))} aria-label="Vector B X" className="rounded border border-[#DCE4DF] px-2 py-1 font-mono" />
            <input type="number" step={0.5} value={vecBy} onChange={(e) => setVecBy(Number(e.target.value))} aria-label="Vector B Y" className="rounded border border-[#DCE4DF] px-2 py-1 font-mono" />
          </div>
          <div className="flex gap-2">
            <SecondaryButton size="sm" onClick={() => setMatA([[0, -1], [1, 0]])}>90° Rotation Matrix</SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setMatB([[1, 2, 0], [0, 1, 1], [1, 0, 1]])}>Test 2×2 · 3×3 Mismatch</SecondaryButton>
          </div>
        </div>
      ) : null}

      {tab === 'calculus' ? (
        <div className="space-y-2">
          <select value={calcFn} onChange={(e) => setCalcFn(e.target.value as CalcFunctionId)} className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-2 font-semibold">
            <option value="square">f(x) = x²</option>
            <option value="cubic">f(x) = 0.25x³ - x</option>
            <option value="sine">f(x) = sin(x)</option>
            <option value="exp">f(x) = e^(0.45x)</option>
          </select>
          <label className="block">
            <span className="font-bold text-[#14213D]">Point x = {calcX.toFixed(1)}</span>
            <input type="range" min={-2.5} max={2.5} step={0.1} value={calcX} onChange={(e) => setCalcX(Number(e.target.value))} className="w-full accent-[#086B57]" />
          </label>
        </div>
      ) : null}

      {tab === 'correlation' ? (
        <p className="text-[#334155]">Switch correlation datasets on the left to observe how Pearson r reacts to slopes, curves, and single outliers.</p>
      ) : null}

      {tab === 'activations' ? (
        <div className="space-y-2">
          <label className="block">
            <span className="font-bold text-[#14213D]">Scalar input x = {actX.toFixed(1)}</span>
            <input type="range" min={-3.5} max={3.5} step={0.1} value={actX} onChange={(e) => setActX(Number(e.target.value))} className="w-full accent-[#086B57]" />
          </label>
          <p className="font-bold text-[#14213D]">Softmax Vector Logits</p>
          <div className="grid grid-cols-3 gap-1.5">
            {logits.map((val, i) => (
              <input
                key={i}
                type="number"
                step={0.3}
                value={val}
                onChange={(e) => {
                  const next: [number, number, number] = [...logits] as [number, number, number];
                  next[i] = Number(e.target.value);
                  setLogits(next);
                }}
                className="rounded border border-[#DCE4DF] px-2 py-1 font-mono"
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-2 font-mono text-xs tabular-nums">
      {tab === 'stats' ? (
        <>
          <p>Mean: <strong>{stats.mean?.toFixed(2) ?? '—'}</strong> · Median: <strong>{stats.median?.toFixed(2) ?? '—'}</strong></p>
          <p>Mode(s): <strong>{stats.modes.length > 0 ? stats.modes.join(', ') : 'None'}</strong></p>
          <p>
            {varianceType === 'sample' ? 'Sample' : 'Population'} Variance:{' '}
            <strong>{(varianceType === 'sample' ? stats.sampleVariance : stats.popVariance)?.toFixed(2) ?? '—'}</strong>
          </p>
          <p>Quartiles Q1 / Q3 / IQR: <strong>{stats.q1 ?? '—'} / {stats.q3 ?? '—'} / {stats.iqr ?? '—'}</strong></p>
        </>
      ) : null}
      {tab === 'probability' ? (
        <>
          <p>Bayes Evidence P(E): <strong>{(bayes.evidenceProb * 100).toFixed(2)}%</strong></p>
          <p>Posterior P(H|E): <strong>{bayes.posterior !== null ? `${(bayes.posterior * 100).toFixed(2)}%` : 'N/A'}</strong></p>
        </>
      ) : null}
      {tab === 'linalg' ? (
        <>
          <p>Dot Product a·b: <strong>{vecAnalysis.dot.toFixed(2)}</strong></p>
          <p>‖a‖ = <strong>{vecAnalysis.magA.toFixed(2)}</strong> · ‖b‖ = <strong>{vecAnalysis.magB.toFixed(2)}</strong></p>
          <p>Cosine Similarity: <strong>{vecAnalysis.cosineSimilarity?.toFixed(3) ?? 'Undefined (0-vector)'}</strong></p>
        </>
      ) : null}
      {tab === 'calculus' ? (
        <>
          <p>f({calcX.toFixed(1)}) = <strong>{calcRes.y.toFixed(3)}</strong></p>
          <p>Slope / Derivative f′({calcX.toFixed(1)}) = <strong>{calcRes.derivative.toFixed(3)}</strong></p>
        </>
      ) : null}
      {tab === 'correlation' ? (
        <p className="text-sm font-extrabold">
          Pearson r = {corrRes.valid && corrRes.r !== null ? corrRes.r.toFixed(3) : corrRes.reason}
        </p>
      ) : null}
      {tab === 'activations' ? (
        <>
          <p>Output: <strong>{actRes.value.toFixed(4)}</strong></p>
          <p>Derivative: <strong>{actRes.derivative.toFixed(4)}</strong></p>
          <p className="text-[11px] font-sans text-[#52615D]">{actRes.note}</p>
        </>
      ) : null}
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      evaluateChallenge={evaluateChallenge}
    />
  );
};
