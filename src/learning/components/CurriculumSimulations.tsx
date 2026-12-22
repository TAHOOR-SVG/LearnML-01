import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Play,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import type { InteractiveSimulationKey } from '../types/curriculum';
import { SecondaryButton } from '../../components/ui/DesignSystem';

/* -------------------------------------------------------------------------- */
/*  1. AI -> ML -> DL Hierarchy                                               */
/* -------------------------------------------------------------------------- */
function AiMlDlHierarchySim() {
  const [selected, setSelected] = useState<'ai' | 'ml' | 'dl'>('ml');
  const details = {
    ai: {
      title: 'Artificial Intelligence (Outer Layer)',
      desc: 'Any computer system performing intelligent-looking tasks—including hand-written chess trees, GPS Dijkstra routing, AND Machine Learning.',
      example: 'Example: Traffic route shortest-path finder + Learnbit platform.',
    },
    ml: {
      title: 'Machine Learning (Middle Layer)',
      desc: 'Software that learns mathematical rules directly from labelled or unlabelled examples rather than static manual if-else code.',
      example: 'Example: Learnbit Spam Naive Bayes, KNN Playground, Decision Trees.',
    },
    dl: {
      title: 'Deep Learning (Inner Layer)',
      desc: 'Multi-layer Artificial Neural Networks transforming raw pixels, text tokens, or audio waveforms hierarchically.',
      example: 'Example: Learnbit MNIST Dense MLP (784 -> 96 -> 48 -> 10) & Transformers.',
    },
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(['ai', 'ml', 'dl'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSelected(k)}
            className={`px-3 py-1.5 rounded-[9px] border text-xs font-bold cursor-pointer ${
              selected === k
                ? 'bg-[#086B57] border-[#075447] text-white'
                : 'bg-white border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
            }`}
          >
            {k === 'ai' ? '1. Artificial Intelligence' : k === 'ml' ? '2. Machine Learning' : '3. Deep Learning'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <svg viewBox="0 0 240 160" className="w-full max-w-[280px] mx-auto" role="img" aria-label="Nested circles showing Deep Learning inside Machine Learning inside Artificial Intelligence">
          <rect
            x="8" y="8" width="224" height="144" rx="22"
            fill={selected === 'ai' ? '#E8F6F0' : '#F9FAF7'}
            stroke={selected === 'ai' ? '#086B57' : '#BCD2C7'}
            strokeWidth={selected === 'ai' ? 2.5 : 1.5}
            className="cursor-pointer"
            onClick={() => setSelected('ai')}
          />
          <text x="20" y="28" fontSize="11" fontWeight="700" fill="#14213D">Artificial Intelligence</text>
          <rect
            x="30" y="38" width="180" height="102" rx="18"
            fill={selected === 'ml' ? '#EAF2FF' : '#FFFFFF'}
            stroke={selected === 'ml' ? '#086B57' : '#C5D8F5'}
            strokeWidth={selected === 'ml' ? 2.5 : 1.5}
            className="cursor-pointer"
            onClick={() => setSelected('ml')}
          />
          <text x="44" y="58" fontSize="11" fontWeight="700" fill="#1E3A8A">Machine Learning</text>
          <rect
            x="56" y="68" width="128" height="58" rx="14"
            fill={selected === 'dl' ? '#C4EF91' : '#F0EBFF'}
            stroke={selected === 'dl' ? '#086B57' : '#CEC2EF'}
            strokeWidth={selected === 'dl' ? 2.5 : 1.5}
            className="cursor-pointer"
            onClick={() => setSelected('dl')}
          />
          <text x="120" y="101" textAnchor="middle" fontSize="11" fontWeight="700" fill="#14213D">Deep Learning</text>
        </svg>

        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-2">
          <p className="text-sm font-extrabold text-[#14213D]">{details[selected].title}</p>
          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">{details[selected].desc}</p>
          <p className="text-xs font-mono font-semibold text-[#086B57]">{details[selected].example}</p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  2. Rules vs ML Classifier                                                 */
/* -------------------------------------------------------------------------- */
function RulesVsMlClassifierSim() {
  const [threshold, setThreshold] = useState(50);
  const cases = [
    { name: 'Orange A (weight 140g, orange hue 78%)', hue: 78, trueLabel: 'Orange' },
    { name: 'Blood Orange (weight 135g, hue 48%)', hue: 48, trueLabel: 'Orange' },
    { name: 'Red Apple (weight 160g, hue 22%)', hue: 22, trueLabel: 'Apple' },
  ];

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-[#14213D]">
        Manual Rule Cut-Off (`if orange_hue &gt;= {threshold}% -&gt; Orange`):
        <input
          type="range"
          min={15}
          max={85}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="w-full accent-[#086B57] mt-1"
        />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {cases.map((c) => {
          const rulePred = c.hue >= threshold ? 'Orange' : 'Apple';
          const ok = rulePred === c.trueLabel;
          return (
            <div key={c.name} className="rounded-[10px] border border-[#DCE4DF] bg-white p-3 text-xs space-y-1">
              <p className="font-bold text-[#14213D]">{c.name}</p>
              <p className="font-mono text-[#52615D]">Rule guess: <strong>{rulePred}</strong></p>
              <p className={ok ? 'font-bold text-[#086B57]' : 'font-bold text-[#B91C1C]'}>
                {ok ? 'Matches truth' : 'Manual rule missed edge case!'}
              </p>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-[#334155]">
        Real ML learns multi-feature combinations (weight + texture + hue together) instead of breaking on a single rigid human threshold.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  3. Problem Needs ML Triage                                                */
/* -------------------------------------------------------------------------- */
function ProblemNeedsMlSim() {
  const [idx, setIdx] = useState(0);
  const scenarios = [
    {
      task: 'Calculate 18% GST tax on any shopping cart invoice',
      verdict: 'Use Classic Code (Formula)',
      reason: 'Rules are 100% known, deterministic, and exact—never waste ML probability guessing arithmetic.',
    },
    {
      task: 'Flag handwritten digits 0–9 drawn at weird slants and sizes',
      verdict: 'Great Fit for Machine Learning',
      reason: 'Thousands of subtle stroke variations cannot be hand-coded cleanly with if-else rules.',
    },
    {
      task: 'Predict daily bakery samosa demand from weather, holidays & exam schedules',
      verdict: 'Great Fit for Machine Learning',
      reason: 'Historical records hold repeating statistical patterns across shifting seasons.',
    },
  ];
  const cur = scenarios[idx];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {scenarios.map((s, i) => (
          <button
            key={s.task}
            type="button"
            onClick={() => setIdx(i)}
            className={`px-3 py-1.5 rounded-[9px] border text-xs font-semibold cursor-pointer ${
              idx === i
                ? 'bg-[#086B57] border-[#075447] text-white'
                : 'bg-white border-[#DCE4DF] text-[#14213D]'
            }`}
          >
            Scenario {i + 1}
          </button>
        ))}
      </div>
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-1.5">
        <p className="text-sm font-bold text-[#14213D]">{cur.task}</p>
        <p className="text-xs font-mono font-bold text-[#086B57]">{cur.verdict}</p>
        <p className="text-xs sm:text-sm text-[#334155]">{cur.reason}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  4. Python Prediction Trace                                                */
/* -------------------------------------------------------------------------- */
function PythonPredictTraceSim() {
  const [step, setStep] = useState(0);
  const steps = [
    { line: 'features = [0.9, 0.2]', state: 'Loaded normalized features x1=0.9 (ink top bar), x2=0.2' },
    { line: 'weights = [1.5, -0.5]; bias = -0.3', state: 'Loaded trained parameters from model file' },
    { line: 'score = 0.9*1.5 + 0.2*(-0.5) - 0.3', state: 'Computed weighted score z = 1.35 - 0.10 - 0.30 = 0.95' },
    { line: 'return "Digit 7" if score > 0 else "Other"', state: 'Since 0.95 > 0, inference returns "Digit 7"' },
  ];
  return (
    <div className="space-y-3">
      <div className="space-y-1.5 font-mono text-xs">
        {steps.map((st, i) => (
          <div
            key={st.line}
            className={`rounded-[8px] border px-3 py-2 flex items-center justify-between gap-2 ${
              i === step
                ? 'border-[#086B57] bg-[#E8F6F0] text-[#075447] font-bold'
                : 'border-[#DCE4DF] bg-white text-[#52615D]'
            }`}
          >
            <span>{i + 1}. {st.line}</span>
          </div>
        ))}
      </div>
      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-3 text-xs text-[#14213D]">
        <strong>Trace state:</strong> {steps[step].state}
      </div>
      <div className="flex gap-2">
        <SecondaryButton size="sm" onClick={() => setStep((s) => (s + 1) % steps.length)}>
          Step Next Line
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={() => setStep(0)}>
          Reset
        </SecondaryButton>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  5. Statistics Mean vs Median & Variance Live Explorer                     */
/* -------------------------------------------------------------------------- */
function StatsLiveExplorerSim() {
  const [outlier, setOutlier] = useState(25);
  const nums = useMemo(() => [18, 20, 21, 22, outlier], [outlier]);
  const sorted = [...nums].sort((a, b) => a - b);
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const median = sorted[2];
  const variance = nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / nums.length;
  const std = Math.sqrt(variance);

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-[#14213D]">
        Drag Sample #5 value (try making it an extreme outlier = 200!): <strong className="font-mono text-[#086B57]">{outlier}</strong>
        <input
          type="range"
          min={15}
          max={220}
          value={outlier}
          onChange={(e) => setOutlier(Number(e.target.value))}
          className="w-full accent-[#086B57] mt-1"
        />
      </label>
      <p className="text-xs font-mono text-[#52615D]">
        Dataset = [{nums.join(', ')}]
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        {[
          ['Mean', mean.toFixed(1)],
          ['Median', median.toFixed(1)],
          ['Variance', variance.toFixed(1)],
          ['Std Dev', std.toFixed(1)],
        ].map(([label, val]) => (
          <div key={label} className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5">
            <p className="text-[11px] font-mono text-[#52615D]">{label}</p>
            <p className="text-base font-extrabold font-mono text-[#14213D] tabular-nums">{val}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  6. Vector Direction & Cosine Similarity Explorer                          */
/* -------------------------------------------------------------------------- */
function VectorDirectionSim() {
  const [angleDeg, setAngleDeg] = useState(25);
  const rad = (angleDeg * Math.PI) / 180;
  const bx = Math.cos(rad);
  const by = Math.sin(rad);
  const cosine = bx; // Since Vector A is (1, 0) along x-axis!

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-[#14213D]">
        Angle between Film A &amp; Film B genre vectors: <strong className="font-mono text-[#086B57]">{angleDeg}°</strong>
        <input
          type="range"
          min={0}
          max={180}
          value={angleDeg}
          onChange={(e) => setAngleDeg(Number(e.target.value))}
          className="w-full accent-[#086B57] mt-1"
        />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <svg viewBox="-15 -115 230 135" className="w-full max-w-[260px] mx-auto bg-white rounded-[12px] border border-[#DCE4DF]">
          <line x1="0" y1="0" x2="180" y2="0" stroke="#DCE4DF" strokeWidth="1" />
          <line x1="100" y1="10" x2="100" y2="-100" stroke="#DCE4DF" strokeWidth="1" />
          <line x1="100" y1="0" x2="180" y2="0" stroke="#086B57" strokeWidth="3" />
          <line x1="100" y1="0" x2={100 + bx * 80} y2={-by * 80} stroke="#1D4ED8" strokeWidth="3" />
          <text x="172" y="13" fontSize="9" fill="#086B57" fontWeight="700">A</text>
          <text x={100 + bx * 84} y={-by * 84} fontSize="9" fill="#1D4ED8" fontWeight="700">B</text>
        </svg>
        <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-1.5">
          <p className="text-[11px] font-mono text-[#52615D]">COSINE SIMILARITY</p>
          <p className="text-2xl font-extrabold font-mono text-[#086B57] tabular-nums">
            {cosine.toFixed(3)}
          </p>
          <p className="text-xs text-[#334155]">
            {cosine > 0.75
              ? 'Strong match (same direction!)'
              : cosine > 0.1
                ? 'Weak overlap'
                : cosine > -0.1
                  ? 'Perpendicular (90° = zero overlap)'
                  : 'Opposite direction'}
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  7. Probability / Bayes Intuition Explorer                                 */
/* -------------------------------------------------------------------------- */
function ProbabilityBayesSim() {
  const [spamPrior, setSpamPrior] = useState(20);
  const wordGivenSpam = 0.8;
  const wordGivenSafe = 0.05;
  const pS = spamPrior / 100;
  const num = wordGivenSpam * pS;
  const den = num + wordGivenSafe * (1 - pS);
  const posterior = den > 0 ? (num / den) * 100 : 0;

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-[#14213D]">
        Prior % of incoming emails that are Spam: <strong className="font-mono text-[#086B57]">{spamPrior}%</strong>
        <input
          type="range"
          min={1}
          max={90}
          value={spamPrior}
          onChange={(e) => setSpamPrior(Number(e.target.value))}
          className="w-full accent-[#086B57] mt-1"
        />
      </label>
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-1">
        <p className="text-xs font-mono text-[#52615D]">
          Given token "PRIZE" appears in 80% of Spam vs 5% of Safe emails:
        </p>
        <p className="text-lg font-extrabold text-[#14213D] font-mono tabular-nums">
          Posterior P(Spam | "PRIZE") = <span className="text-[#086B57]">{posterior.toFixed(1)}%</span>
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  8. Slope & Gradient Descent Stepper                                       */
/* -------------------------------------------------------------------------- */
function SlopeGradientSim() {
  const [w, setW] = useState(-3.5);
  const [lr, setLr] = useState(0.25);

  const loss = (w * w).toFixed(2);
  const grad = (2 * w).toFixed(2);

  const stepDown = () => {
    setW((prev) => Number(Math.max(-4.2, Math.min(4.2, prev - lr * 2 * prev)).toFixed(3)));
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <svg viewBox="-50 -10 100 110" className="w-full max-w-[240px] mx-auto bg-white rounded-[12px] border border-[#DCE4DF]">
          <path
            d={Array.from({ length: 41 }, (_, i) => {
              const xv = -4 + i * 0.2;
              const px = xv * 10;
              const py = 92 - xv * xv * 5;
              return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
            }).join(' ')}
            fill="none"
            stroke="#086B57"
            strokeWidth="2"
          />
          <circle cx={w * 10} cy={92 - w * w * 5} r="3.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1" />
        </svg>

        <div className="space-y-3">
          <label className="block text-xs font-bold text-[#14213D]">
            Learning Rate (Try 0.25 smooth vs 0.95 bouncing!): <strong className="font-mono text-[#086B57]">{lr}</strong>
            <input
              type="range"
              min={0.05}
              max={0.98}
              step={0.05}
              value={lr}
              onChange={(e) => setLr(Number(e.target.value))}
              className="w-full accent-[#086B57] mt-1"
            />
          </label>
          <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-3 text-xs font-mono space-y-0.5 tabular-nums">
            <p>weight w = <strong>{w}</strong></p>
            <p>loss L(w)=w² = <strong>{loss}</strong></p>
            <p>gradient 2w = <strong>{grad}</strong></p>
          </div>
          <div className="flex gap-2">
            <SecondaryButton size="sm" onClick={stepDown}>Step Gradient Descent</SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setW(-3.5)}>Reset</SecondaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  9. Dataset Table Explorer                                                 */
/* -------------------------------------------------------------------------- */
function DatasetTableExplorerSim() {
  const [highlight, setHighlight] = useState<'all' | 'features' | 'label'>('all');
  const rows = [
    { size: '1200 sq ft', rooms: 2, city: 'Pune', price: '₹62L' },
    { size: '1650 sq ft', rooms: 3, city: 'Pune', price: '₹88L' },
    { size: '950 sq ft', rooms: 2, city: 'Nashik', price: '₹41L' },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'Show Whole Table'],
            ['features', 'Highlight Features (X)'],
            ['label', 'Highlight Label (Y)'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setHighlight(k)}
            className={`px-3 py-1 rounded-[8px] border text-xs font-bold cursor-pointer ${
              highlight === k ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF] bg-white">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F9FAF7] border-b border-[#DCE4DF] font-mono">
            <tr>
              <th className={`px-3 py-2 ${highlight === 'features' ? 'bg-[#EAF2FF] text-[#1E3A8A]' : ''}`}>Size (X1)</th>
              <th className={`px-3 py-2 ${highlight === 'features' ? 'bg-[#EAF2FF] text-[#1E3A8A]' : ''}`}>Rooms (X2)</th>
              <th className={`px-3 py-2 ${highlight === 'features' ? 'bg-[#EAF2FF] text-[#1E3A8A]' : ''}`}>City (X3)</th>
              <th className={`px-3 py-2 ${highlight === 'label' ? 'bg-[#C4EF91]/70 text-[#143A25]' : ''}`}>Price (Label Y)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4DF]">
            {rows.map((r, i) => (
              <tr key={i}>
                <td className={`px-3 py-2 ${highlight === 'features' ? 'bg-[#EAF2FF]/45 font-semibold' : ''}`}>{r.size}</td>
                <td className={`px-3 py-2 ${highlight === 'features' ? 'bg-[#EAF2FF]/45 font-semibold' : ''}`}>{r.rooms}</td>
                <td className={`px-3 py-2 ${highlight === 'features' ? 'bg-[#EAF2FF]/45 font-semibold' : ''}`}>{r.city}</td>
                <td className={`px-3 py-2 font-mono font-bold ${highlight === 'label' ? 'bg-[#C4EF91]/40 text-[#086B57]' : ''}`}>{r.price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  10. Preprocessing Workbench                                               */
/* -------------------------------------------------------------------------- */
function PreprocessingWorkbenchSim() {
  const [dedupe, setDedupe] = useState(false);
  const [impute, setImpute] = useState(false);
  const [scale, setScale] = useState(false);

  const rawRows = [
    { id: 1, age: 22, score: 80 },
    { id: 2, age: null, score: 90 },
    { id: 3, age: 22, score: 80, isDup: true },
    { id: 4, age: 32, score: 100 },
  ];
  const filtered = dedupe ? rawRows.filter((r) => !r.isDup) : rawRows;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDedupe((v) => !v)}
          className={`px-3 py-1.5 rounded-[9px] border text-xs font-bold cursor-pointer ${
            dedupe ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
          }`}
        >
          {dedupe ? 'Duplicates Removed' : '1. Remove Duplicate Row'}
        </button>
        <button
          type="button"
          onClick={() => setImpute((v) => !v)}
          className={`px-3 py-1.5 rounded-[9px] border text-xs font-bold cursor-pointer ${
            impute ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
          }`}
        >
          {impute ? 'Missing Imputed (22)' : '2. Impute Missing Age'}
        </button>
        <button
          type="button"
          onClick={() => setScale((v) => !v)}
          className={`px-3 py-1.5 rounded-[9px] border text-xs font-bold cursor-pointer ${
            scale ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
          }`}
        >
          {scale ? 'Normalised [0..1]' : '3. Min-Max Normalise'}
        </button>
      </div>

      <div className="rounded-[12px] border border-[#DCE4DF] bg-white overflow-x-auto">
        <table className="w-full text-xs font-mono text-left">
          <thead className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
            <tr>
              <th className="px-3 py-2">Row</th>
              <th className="px-3 py-2">Age</th>
              <th className="px-3 py-2">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4DF]">
            {filtered.map((r) => {
              const ageVal = r.age ?? (impute ? 22 : null);
              const ageOut =
                ageVal === null
                  ? 'NaN (Missing!)'
                  : scale
                    ? ((ageVal - 22) / 10).toFixed(2)
                    : String(ageVal);
              const scoreOut = scale ? ((r.score - 80) / 20).toFixed(2) : String(r.score);
              return (
                <tr key={r.id}>
                  <td className="px-3 py-2">#{r.id}{r.isDup ? ' (duplicate)' : ''}</td>
                  <td className={`px-3 py-2 ${ageVal === null ? 'text-[#B91C1C] font-bold' : ''}`}>{ageOut}</td>
                  <td className="px-3 py-2">{scoreOut}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  11. Live Confusion Matrix Simulator                                       */
/* -------------------------------------------------------------------------- */
function ConfusionMatrixSim() {
  const [tp, setTp] = useState(45);
  const [fp, setFp] = useState(5);
  const [fn, setFn] = useState(10);
  const [tn, setTn] = useState(140);

  const total = tp + fp + fn + tn;
  const accuracy = total > 0 ? ((tp + tn) / total) * 100 : null;
  const precision = tp + fp > 0 ? (tp / (tp + fp)) * 100 : null;
  const recall = tp + fn > 0 ? (tp / (tp + fn)) * 100 : null;
  const f1 =
    precision !== null && recall !== null && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : null;

  const fmt = (v: number | null) =>
    v === null ? 'N/A (0 denom)' : `${v.toFixed(1)}%`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <SecondaryButton
          size="sm"
          onClick={() => {
            setTp(0); setFp(0); setFn(20); setTn(980);
          }}
        >
          Preset: Rare Disease Accuracy Trap (98% Fake!)
        </SecondaryButton>
        <SecondaryButton
          size="sm"
          onClick={() => {
            setTp(45); setFp(5); setFn(10); setTn(140);
          }}
        >
          Reset Balanced
        </SecondaryButton>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(
          [
            ['True Positives (TP)', tp, setTp, 'bg-[#E8F6F0] border-[#BCD2C7]'],
            ['False Positives (FP)', fp, setFp, 'bg-[#FFF0E3] border-[#E8C5AB]'],
            ['False Negatives (FN)', fn, setFn, 'bg-[#FCEBF2] border-[#EABBC9]'],
            ['True Negatives (TN)', tn, setTn, 'bg-[#F9FAF7] border-[#DCE4DF]'],
          ] as const
        ).map(([label, val, setter, style]) => (
          <label key={label} className={`rounded-[12px] border p-3 text-xs space-y-1 ${style}`}>
            <span className="font-bold text-[#14213D] block">{label}</span>
            <input
              type="number"
              min={0}
              max={10000}
              value={val}
              onChange={(e) => setter(Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-[8px] border border-[#DCE4DF] bg-white px-2.5 py-1.5 font-mono text-sm font-bold text-[#14213D]"
            />
          </label>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        {[
          ['Accuracy', fmt(accuracy)],
          ['Precision', fmt(precision)],
          ['Recall', fmt(recall)],
          ['F1 Score', fmt(f1)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[12px] border border-[#DCE4DF] bg-white p-3">
            <p className="text-[11px] font-mono text-[#52615D]">{k}</p>
            <p className="text-base font-extrabold font-mono text-[#086B57] tabular-nums">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  12. K-Means Step-by-Step Clustering Simulator                             */
/* -------------------------------------------------------------------------- */
function ClusteringKMeansSim() {
  const pts = [
    { x: 18, y: 74 }, { x: 24, y: 68 }, { x: 28, y: 78 }, { x: 21, y: 62 },
    { x: 74, y: 28 }, { x: 80, y: 22 }, { x: 68, y: 25 }, { x: 77, y: 34 },
  ];
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const cA = phase === 0 ? { x: 50, y: 58 } : { x: 22.8, y: 70.5 };
  const cB = phase === 0 ? { x: 48, y: 40 } : { x: 74.8, y: 27.3 };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <svg viewBox="0 0 100 100" className="w-full max-w-[230px] mx-auto rounded-[12px] border border-[#DCE4DF] bg-white">
          {pts.map((p, i) => {
            const dA = (p.x - cA.x) ** 2 + (p.y - cA.y) ** 2;
            const dB = (p.x - cB.x) ** 2 + (p.y - cB.y) ** 2;
            const groupA = dA <= dB;
            return (
              <circle
                key={i}
                cx={p.x}
                cy={100 - p.y}
                r="3.2"
                fill={phase === 0 ? '#52615D' : groupA ? '#086B57' : '#D97706'}
              />
            );
          })}
          <polygon points={`${cA.x},${100 - cA.y - 4} ${cA.x - 4},${100 - cA.y + 3} ${cA.x + 4},${100 - cA.y + 3}`} fill="#086B57" />
          <polygon points={`${cB.x},${100 - cB.y - 4} ${cB.x - 4},${100 - cB.y + 3} ${cB.x + 4},${100 - cB.y + 3}`} fill="#D97706" />
        </svg>
        <div className="space-y-2.5 text-xs">
          <p className="font-bold text-[#14213D]">
            {phase === 0
              ? 'Step 0: Initial random centroids placed near center'
              : phase === 1
                ? 'Step 1: Every unlabelled dot assigned to nearest centroid -> centroids jumped to cluster means'
                : 'Step 2: Converged cleanly onto 2 natural clusters!'}
          </p>
          <div className="flex gap-2">
            <SecondaryButton size="sm" onClick={() => setPhase((p) => (p === 2 ? 0 : ((p + 1) as 0 | 1 | 2)))}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{phase === 2 ? 'Replay Loop' : 'Advance Step'}</span>
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setPhase(0)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </SecondaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  13. Interactive Artificial Neuron Playground                              */
/* -------------------------------------------------------------------------- */
function ArtificialNeuronSim() {
  const [x1, setX1] = useState(1.0);
  const [w1, setW1] = useState(1.2);
  const [x2, setX2] = useState(0.5);
  const [w2, setW2] = useState(-0.6);
  const [bias, setBias] = useState(-0.2);
  const [act, setAct] = useState<'relu' | 'sigmoid' | 'tanh' | 'linear'>('relu');

  const z = x1 * w1 + x2 * w2 + bias;
  const output =
    act === 'relu'
      ? Math.max(0, z)
      : act === 'sigmoid'
        ? 1 / (1 + Math.exp(-z))
        : act === 'tanh'
          ? Math.tanh(z)
          : z;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(['relu', 'sigmoid', 'tanh', 'linear'] as const).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setAct(a)}
            className={`px-3 py-1.5 rounded-[8px] border text-xs font-mono font-bold uppercase cursor-pointer ${
              act === a
                ? 'bg-[#086B57] border-[#075447] text-white'
                : 'bg-white border-[#DCE4DF] text-[#14213D]'
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <svg viewBox="0 0 260 150" className="w-full max-w-[300px] mx-auto bg-white rounded-[12px] border border-[#DCE4DF]">
          <line
            x1="46" y1="40" x2="140" y2="75"
            stroke={w1 >= 0 ? '#086B57' : '#DC2626'}
            strokeWidth={Math.max(1.2, Math.abs(w1) * 2.5)}
          />
          <line
            x1="46" y1="110" x2="140" y2="75"
            stroke={w2 >= 0 ? '#086B57' : '#DC2626'}
            strokeWidth={Math.max(1.2, Math.abs(w2) * 2.5)}
          />
          <line x1="140" y1="75" x2="218" y2="75" stroke="#14213D" strokeWidth="2.5" />
          <circle cx="46" cy="40" r="18" fill="#EAF2FF" stroke="#1E3A8A" strokeWidth="1.5" />
          <text x="46" y="44" textAnchor="middle" fontSize="10" fontWeight="700" fill="#14213D">{x1}</text>
          <circle cx="46" cy="110" r="18" fill="#EAF2FF" stroke="#1E3A8A" strokeWidth="1.5" />
          <text x="46" y="114" textAnchor="middle" fontSize="10" fontWeight="700" fill="#14213D">{x2}</text>
          <circle cx="140" cy="75" r="26" fill="#E8F6F0" stroke="#086B57" strokeWidth="2" />
          <text x="140" y="72" textAnchor="middle" fontSize="9" fontWeight="700" fill="#086B57">z={z.toFixed(2)}</text>
          <text x="140" y="84" textAnchor="middle" fontSize="8" fill="#14213D">b={bias}</text>
          <rect x="200" y="55" width="52" height="40" rx="10" fill="#C4EF91" stroke="#94C66A" strokeWidth="1.5" />
          <text x="226" y="79" textAnchor="middle" fontSize="11" fontWeight="800" fill="#143A25">{output.toFixed(2)}</text>
        </svg>

        <div className="space-y-2 text-xs">
          {[
            ['Input x1', x1, setX1, -2, 2],
            ['Weight w1', w1, setW1, -2, 2],
            ['Input x2', x2, setX2, -2, 2],
            ['Weight w2', w2, setW2, -2, 2],
            ['Bias b', bias, setBias, -2, 2],
          ].map(([lbl, val, setter, mn, mx]) => (
            <label key={lbl as string} className="block">
              <div className="flex justify-between font-semibold text-[#14213D]">
                <span>{lbl as string}</span>
                <span className="font-mono text-[#086B57]">{val as number}</span>
              </div>
              <input
                type="range"
                min={mn as number}
                max={mx as number}
                step={0.1}
                value={val as number}
                onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                className="w-full accent-[#086B57]"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  14. NLP Tokenizer Lab                                                     */
/* -------------------------------------------------------------------------- */
function NlpTokenizerSim() {
  const [text, setText] = useState('URGENT! Claim your FREE prize now before midnight.');
  const [removeStops, setRemoveStops] = useState(false);
  const stops = new Set(['your', 'before', 'the', 'is', 'to', 'a', 'and']);
  const tokens = text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter((t) => !removeStops || !stops.has(t));

  return (
    <div className="space-y-3">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Sample sentence to tokenise"
        className="w-full rounded-[10px] border border-[#DCE4DF] bg-white px-3.5 py-2 text-sm text-[#14213D]"
      />
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setRemoveStops((v) => !v)}
          className={`px-3 py-1 rounded-[8px] border text-xs font-bold cursor-pointer ${
            removeStops ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
          }`}
        >
          {removeStops ? 'Stopwords Removed' : 'Remove Common Stopwords'}
        </button>
        <span className="text-xs font-mono text-[#52615D]">{tokens.length} tokens</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tokens.map((tok, i) => (
          <span
            key={`${tok}-${i}`}
            className="px-2.5 py-1 rounded-[8px] border border-[#BCD2C7] bg-[#E8F6F0] font-mono text-xs font-bold text-[#075447]"
          >
            {tok}
          </span>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  15. Vision 6x6 Pixel + 3x3 Convolution Kernel Filter Lab                  */
/* -------------------------------------------------------------------------- */
const INITIAL_VERTICAL_GRID = [
  [0, 0, 1, 1, 0, 0],
  [0, 0, 1, 1, 0, 0],
  [0, 0, 1, 1, 0, 0],
  [0, 0, 1, 1, 0, 0],
  [0, 0, 1, 1, 0, 0],
  [0, 0, 1, 1, 0, 0],
];

function VisionPixelFilterSim() {
  const [grid, setGrid] = useState<number[][]>(INITIAL_VERTICAL_GRID);
  const [kernelType, setKernelType] = useState<'vertical' | 'horizontal'>('vertical');

  const kernel =
    kernelType === 'vertical'
      ? [
          [-1, 0, 1],
          [-1, 0, 1],
          [-1, 0, 1],
        ]
      : [
          [-1, -1, -1],
          [0, 0, 0],
          [1, 1, 1],
        ];

  const toggleCell = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, ri) => row.map((v, ci) => (ri === r && ci === c ? (v ? 0 : 1) : v))),
    );
  };

  // Compute valid 4x4 convolution output map cleanly
  const outMap: number[][] = [];
  for (let r = 0; r <= 3; r += 1) {
    const rowOut: number[] = [];
    for (let c = 0; c <= 3; c += 1) {
      let sum = 0;
      for (let kr = 0; kr < 3; kr += 1) {
        for (let kc = 0; kc < 3; kc += 1) {
          sum += grid[r + kr][c + kc] * kernel[kr][kc];
        }
      }
      rowOut.push(sum);
    }
    outMap.push(rowOut);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setKernelType('vertical')}
          className={`px-3 py-1.5 rounded-[8px] border text-xs font-bold cursor-pointer ${
            kernelType === 'vertical' ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
          }`}
        >
          Vertical Edge Filter (3x3)
        </button>
        <button
          type="button"
          onClick={() => setKernelType('horizontal')}
          className={`px-3 py-1.5 rounded-[8px] border text-xs font-bold cursor-pointer ${
            kernelType === 'horizontal' ? 'bg-[#086B57] border-[#075447] text-white' : 'bg-white border-[#DCE4DF] text-[#14213D]'
          }`}
        >
          Horizontal Edge Filter (3x3)
        </button>
        <SecondaryButton
          size="sm"
          onClick={() =>
            setGrid([
              [0, 0, 0, 0, 0, 0],
              [0, 0, 0, 0, 0, 0],
              [1, 1, 1, 1, 1, 1],
              [1, 1, 1, 1, 1, 1],
              [0, 0, 0, 0, 0, 0],
              [0, 0, 0, 0, 0, 0],
            ])
          }
        >
          Load Horizontal Stripe
        </SecondaryButton>
        <SecondaryButton size="sm" onClick={() => setGrid(INITIAL_VERTICAL_GRID)}>
          Reset Vertical Bar
        </SecondaryButton>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div>
          <p className="text-[11px] font-mono font-bold text-[#52615D] mb-1.5">
            6×6 INPUT PIXELS (click tiles to toggle 0 / 1)
          </p>
          <div className="inline-grid grid-cols-6 gap-1 bg-white p-2 rounded-[12px] border border-[#DCE4DF]">
            {grid.map((row, r) =>
              row.map((val, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => toggleCell(r, c)}
                  aria-label={`Pixel row ${r + 1} col ${c + 1} value ${val}`}
                  className={`w-8 h-8 rounded-[6px] font-mono text-xs font-bold cursor-pointer border ${
                    val === 1
                      ? 'bg-[#14213D] text-white border-[#14213D]'
                      : 'bg-[#F9FAF7] text-[#52615D] border-[#DCE4DF]'
                  }`}
                >
                  {val}
                </button>
              )),
            )}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-mono font-bold text-[#086B57] mb-1.5">
            4×4 CONVOLUTION EDGE RESPONSE MAP
          </p>
          <div className="inline-grid grid-cols-4 gap-1 bg-white p-2 rounded-[12px] border border-[#BCD2C7]">
            {outMap.map((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  className={`w-10 h-10 rounded-[6px] flex items-center justify-center font-mono text-xs font-extrabold border tabular-nums ${
                    val > 0
                      ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                      : val < 0
                        ? 'bg-[#FCEBF2] border-[#EABBC9] text-[#9F1239]'
                        : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#52615D]'
                  }`}
                >
                  {val > 0 ? `+${val}` : val}
                </div>
              )),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  16. GenAI Attention & Token Window Sim                                    */
/* -------------------------------------------------------------------------- */
function GenAiAttentionSim() {
  const [adjective, setAdjective] = useState<'big' | 'small'>('big');
  const weights =
    adjective === 'big'
      ? [
          { word: 'The', pct: 3 },
          { word: 'trophy', pct: 74 },
          { word: 'suitcase', pct: 12 },
          { word: 'was', pct: 11 },
        ]
      : [
          { word: 'The', pct: 3 },
          { word: 'trophy', pct: 14 },
          { word: 'suitcase', pct: 73 },
          { word: 'was', pct: 10 },
        ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#14213D]">Ending word:</span>
        {(['big', 'small'] as const).map((adj) => (
          <button
            key={adj}
            type="button"
            onClick={() => setAdjective(adj)}
            className={`px-3 py-1 rounded-[8px] border font-mono font-bold cursor-pointer ${
              adjective === adj
                ? 'bg-[#086B57] border-[#075447] text-white'
                : 'bg-white border-[#DCE4DF] text-[#14213D]'
            }`}
          >
            too {adj}
          </button>
        ))}
      </div>
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-2.5">
        <p className="text-sm text-[#14213D]">
          "The trophy didn&rsquo;t fit in the suitcase because <strong className="px-1.5 py-0.5 rounded bg-[#E8F6F0] text-[#086B57]">it</strong> was too <strong>{adjective}</strong>."
        </p>
        <div className="space-y-1.5">
          {weights.map((w) => (
            <div key={w.word} className="grid grid-cols-[72px_1fr_42px] items-center gap-2 text-xs font-mono">
              <span className="text-[#14213D] font-semibold">{w.word}</span>
              <div className="h-2.5 rounded-full bg-[#F9FAF7] border border-[#DCE4DF] overflow-hidden">
                <div className="h-full bg-[#086B57]" style={{ width: `${w.pct}%` }} />
              </div>
              <span className="text-right font-bold text-[#086B57] tabular-nums">{w.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  17. RL 4x4 Grid-World Simulator                                           */
/* -------------------------------------------------------------------------- */
function RlGridWorldSim() {
  // 4x4 Grid: Start (0,0), Hazard (1,2) & (2,1), Goal (3,3)
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  const [totalReward, setTotalReward] = useState(0);
  const [moves, setMoves] = useState(0);
  const [status, setStatus] = useState<'playing' | 'goal' | 'hazard'>('playing');

  const isHazard = (r: number, c: number) =>
    (r === 1 && c === 2) || (r === 2 && c === 1);
  const isGoal = (r: number, c: number) => r === 3 && c === 3;

  const move = (dr: number, dc: number) => {
    if (status !== 'playing') return;
    const nr = Math.max(0, Math.min(3, pos[0] + dr));
    const nc = Math.max(0, Math.min(3, pos[1] + dc));
    setPos([nr, nc]);
    setMoves((m) => m + 1);
    if (isGoal(nr, nc)) {
      setTotalReward((r) => Number((r + 10).toFixed(1)));
      setStatus('goal');
    } else if (isHazard(nr, nc)) {
      setTotalReward((r) => Number((r - 10).toFixed(1)));
      setStatus('hazard');
    } else {
      setTotalReward((r) => Number((r - 0.1).toFixed(1)));
    }
  };

  // Precomputed simple Q-heuristic path avoiding hazards (1,2) & (2,1)
  const stepQHeuristic = () => {
    if (status !== 'playing') return;
    const [r, c] = pos;
    if (r === 0 && c < 3) move(0, 1);
    else if (r < 3 && !isHazard(r + 1, c)) move(1, 0);
    else move(0, 1);
  };

  const reset = () => {
    setPos([0, 0]);
    setTotalReward(0);
    setMoves(0);
    setStatus('playing');
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div className="inline-grid grid-cols-4 gap-1.5 bg-white p-2.5 rounded-[14px] border border-[#DCE4DF] mx-auto">
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const agentHere = pos[0] === r && pos[1] === c;
              const goal = isGoal(r, c);
              const hazard = isHazard(r, c);
              return (
                <div
                  key={`${r}-${c}`}
                  className={`w-12 h-12 rounded-[10px] border flex items-center justify-center font-mono text-xs font-extrabold ${
                    agentHere
                      ? 'bg-[#C4EF91] border-[#086B57] text-[#143A25]'
                      : goal
                        ? 'bg-[#E8F6F0] border-[#086B57] text-[#086B57]'
                        : hazard
                          ? 'bg-[#FCEBF2] border-[#EABBC9] text-[#9F1239]'
                          : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#52615D]'
                  }`}
                >
                  {agentHere ? 'BOT' : goal ? '+10' : hazard ? '-10' : '·'}
                </div>
              );
            }),
          )}
        </div>

        <div className="space-y-3">
          <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-3 font-mono text-xs space-y-1 tabular-nums">
            <p>Reward: <strong className="text-[#086B57]">{totalReward}</strong> · Steps: {moves}</p>
            <p className="text-[#52615D]">
              {status === 'playing'
                ? 'Manual step OR test deterministic pre-computed Q-table heuristic:'
                : status === 'goal'
                  ? 'Goal reached (+10 reward)!'
                  : 'Hit hazard (-10 penalty)! Try again.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <SecondaryButton size="sm" onClick={() => move(-1, 0)} aria-label="Move agent up"><ArrowUp className="w-3.5 h-3.5" /></SecondaryButton>
            <SecondaryButton size="sm" onClick={() => move(1, 0)} aria-label="Move agent down"><ArrowDown className="w-3.5 h-3.5" /></SecondaryButton>
            <SecondaryButton size="sm" onClick={() => move(0, -1)} aria-label="Move agent left"><ArrowLeft className="w-3.5 h-3.5" /></SecondaryButton>
            <SecondaryButton size="sm" onClick={() => move(0, 1)} aria-label="Move agent right"><ArrowRight className="w-3.5 h-3.5" /></SecondaryButton>
            <SecondaryButton size="sm" onClick={stepQHeuristic}>Step Learned Q-Heuristic</SecondaryButton>
            <SecondaryButton size="sm" onClick={reset}>Reset</SecondaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  18. MLOps Data Drift Simulator                                            */
/* -------------------------------------------------------------------------- */
function MlopsDriftSim() {
  const [driftShift, setDriftShift] = useState(0);
  const estAcc = Math.max(54, Math.round(95 - driftShift * 0.65));
  const alert = driftShift >= 25;

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-[#14213D]">
        Incoming Production Data Shift from Training Distribution: <strong className="font-mono text-[#086B57]">+{driftShift}% shift</strong>
        <input
          type="range"
          min={0}
          max={60}
          value={driftShift}
          onChange={(e) => setDriftShift(Number(e.target.value))}
          className="w-full accent-[#086B57] mt-1"
        />
      </label>
      <div
        className={`rounded-[12px] border p-4 flex flex-wrap items-center justify-between gap-3 ${
          alert ? 'border-[#E8C5AB] bg-[#FFF0E3]' : 'border-[#BCD2C7] bg-[#E8F6F0]'
        }`}
      >
        <div>
          <p className="text-xs font-mono font-bold text-[#14213D]">
            {alert ? 'DRIFT ALERT TRIGGERED' : 'DISTRIBUTION HEALTHY'}
          </p>
          <p className="text-xs text-[#334155]">
            {alert
              ? 'Live features shifted significantly from training baseline—verify upstream schema then run gated retraining.'
              : 'Incoming input ranges match training statistics cleanly.'}
          </p>
        </div>
        <div className="text-right font-mono">
          <p className="text-[11px] text-[#52615D]">Simulated Slice Acc</p>
          <p className="text-xl font-extrabold text-[#14213D] tabular-nums">{estAcc}%</p>
        </div>
      </div>
    </div>
  );
}

const SIMULATION_MAP: Record<
  InteractiveSimulationKey,
  { title: string; subtitle: string; Component: React.FC }
> = {
  'ai-ml-dl-hierarchy': {
    title: 'Interactive Diagram · AI, ML & Deep Learning',
    subtitle: 'Tap each nested layer to inspect real examples inside Learnbit and daily software.',
    Component: AiMlDlHierarchySim,
  },
  'rules-vs-ml-classifier': {
    title: 'Interactive Demo · Rigid Rules vs Learned Patterns',
    subtitle: 'Adjust a manual if-else hue threshold and see why single rules fail on real fruits.',
    Component: RulesVsMlClassifierSim,
  },
  'problem-needs-ml': {
    title: 'Engineering Triage · Does This Need ML?',
    subtitle: 'Test everyday scenarios to separate crisp rule formulas from pattern-learning problems.',
    Component: ProblemNeedsMlSim,
  },
  'python-predict-trace': {
    title: 'Code Execution Trace · First Prediction Function',
    subtitle: 'Step line-by-line through a deterministic linear inference function.',
    Component: PythonPredictTraceSim,
  },
  'stats-live-explorer': {
    title: 'Statistics Explorer · Mean vs Median & Outliers',
    subtitle: 'Drag one extreme value and watch Mean/Variance jump while Median stays calm.',
    Component: StatsLiveExplorerSim,
  },
  'vector-direction-explorer': {
    title: 'Vector Geometry · Live Cosine Similarity',
    subtitle: 'Rotate Vector B around Vector A and watch Cosine Similarity shift from +1 to -1.',
    Component: VectorDirectionSim,
  },
  'probability-dice-explorer': {
    title: 'Bayes Probability Updater',
    subtitle: 'Tune base spam rate prior and see posterior confidence update live.',
    Component: ProbabilityBayesSim,
  },
  'slope-gradient-explorer': {
    title: 'Gradient Descent Explorer',
    subtitle: 'Compare calm low learning rates against oversized steps bouncing across the bowl.',
    Component: SlopeGradientSim,
  },
  'dataset-table-explorer': {
    title: 'Tabular Dataset Anatomy Explorer',
    subtitle: 'Toggle highlighting Input Features (X) vs Target Label (Y).',
    Component: DatasetTableExplorerSim,
  },
  'preprocessing-workbench': {
    title: 'Mini Preprocessing Workbench',
    subtitle: 'Clean a raw 4-row dataset step by step: deduplicate, impute missing age, and normalise.',
    Component: PreprocessingWorkbenchSim,
  },
  'confusion-matrix-lab': {
    title: 'Interactive Confusion Matrix & Metrics Lab',
    subtitle: 'Edit TP/FP/FN/TN live or test the Rare Disease 98% Accuracy Trap preset.',
    Component: ConfusionMatrixSim,
  },
  'clustering-kmeans-demo': {
    title: 'K-Means Clustering Stepper',
    subtitle: 'Watch centroids assign points and re-center in unlabelled space.',
    Component: ClusteringKMeansSim,
  },
  'artificial-neuron-lab': {
    title: 'Interactive Artificial Neuron Playground',
    subtitle: 'Adjust inputs, weights, bias, and ReLU/Sigmoid/Tanh activation curves live.',
    Component: ArtificialNeuronSim,
  },
  'nlp-tokenizer-lab': {
    title: 'Interactive Text Tokeniser',
    subtitle: 'Type your own text to inspect word tokenisation and stopword filtering.',
    Component: NlpTokenizerSim,
  },
  'vision-pixel-filter-lab': {
    title: 'Interactive 6×6 Pixel Grid & 3×3 Edge Filter',
    subtitle: 'Toggle image pixels and inspect live convolution edge-map outputs.',
    Component: VisionPixelFilterSim,
  },
  'genai-attention-tokens': {
    title: 'Interactive Self-Attention Spotlight',
    subtitle: 'Switch sentence meaning and observe how attention weights resolve the pronoun "it".',
    Component: GenAiAttentionSim,
  },
  'rl-gridworld-demo': {
    title: 'Interactive RL 4×4 Grid-World Maze',
    subtitle: 'Steer manually or run a pre-computed deterministic Q-table heuristic around hazards.',
    Component: RlGridWorldSim,
  },
  'mlops-drift-pipeline': {
    title: 'Live Data Drift & Monitoring Simulator',
    subtitle: 'Simulate shifting production feature distributions and watch drift alerts fire.',
    Component: MlopsDriftSim,
  },
};

export const CurriculumSimulationBox: React.FC<{
  simulationKey?: InteractiveSimulationKey;
}> = ({ simulationKey }) => {
  if (!simulationKey) return null;
  const entry = SIMULATION_MAP[simulationKey];
  if (!entry) return null;
  const SimComponent = entry.Component;

  return (
    <section
      aria-label={entry.title}
      className="rounded-[18px] border border-[#C5D8F5] bg-[#EAF2FF]/65 p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-1">
        <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.07em] text-[#1E3A8A]">
          <Sliders className="w-4 h-4" aria-hidden="true" />
          <span>{entry.title}</span>
        </div>
        <p className="text-xs sm:text-sm text-[#334155]">{entry.subtitle}</p>
      </div>
      <SimComponent />
      {simulationKey === 'rl-gridworld-demo' ? (
        <p className="text-[11px] font-mono text-[#52615D] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-[#9A3412]" aria-hidden="true" />
          <span>Note: Step Learned Q-Heuristic executes a deterministic pre-computed path heuristic for learning transparency.</span>
        </p>
      ) : null}
    </section>
  );
};
