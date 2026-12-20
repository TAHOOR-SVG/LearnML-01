import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface FailureCase {
  id: 'overfitting' | 'bias' | 'drift';
  title: string;
  shortLabel: string;
  cause: string;
  consequence: string;
  mitigation: string;
}

const FAILURE_CASES: FailureCase[] = [
  {
    id: 'overfitting',
    title: 'Memorizing Noise (Overfitting)',
    shortLabel: 'Overfitting',
    cause:
      'A model with too much flexibility twists around stray outliers in the training examples instead of capturing the smooth underlying trend.',
    consequence:
      'Training performance looks nearly perfect, while fresh unseen inputs near noisy spots get misclassified.',
    mitigation:
      'Keep models appropriately simple, use validation splits, and test on strictly unseen data.',
  },
  {
    id: 'bias',
    title: 'Incomplete Examples (Sampling Bias)',
    shortLabel: 'Sampling Bias',
    cause:
      'The training dataset over-represents one pattern or group while leaving common variations out.',
    consequence:
      'Predictions work reliably for the well-covered group but fail silently whenever an underrepresented example arrives.',
    mitigation:
      'Audit dataset coverage across diverse inputs before training and inspect errors by subgroup.',
  },
  {
    id: 'drift',
    title: 'Changing World (Data Shift)',
    shortLabel: 'Data Shift',
    cause:
      'Real-world language, habits, or conditions evolve after a model has been trained on older snapshots.',
    consequence:
      'Patterns that held true last year—like old spam keywords—no longer match new messages.',
    mitigation:
      'Monitor model errors over time and re-evaluate on recent labeled examples.',
  },
];

export const MistakePreviewSection: React.FC = () => {
  const [activeId, setActiveId] = useState<FailureCase['id']>('overfitting');
  const active =
    FAILURE_CASES.find((c) => c.id === activeId) ?? FAILURE_CASES[0];

  return (
    <section
      aria-labelledby="mistakes-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <p className="text-xs font-mono text-[#0D9488]">
            Critical Thinking in ML
          </p>
          <h2
            id="mistakes-heading"
            className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A]"
          >
            Why Machines Make Mistakes
          </h2>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
            Models learn statistical patterns from past examples—not human common sense. Explore three common ways predictions go wrong.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 rounded-lg bg-slate-100 self-start"
          role="tablist"
          aria-label="Common machine learning failure modes"
        >
          {FAILURE_CASES.map((item) => {
            const selected = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Conceptual SVG Diagram */}
        <div className="lg:col-span-5">
          <svg
            viewBox="0 0 320 200"
            className="w-full h-auto rounded-lg border border-slate-200 bg-slate-50"
            role="img"
            aria-label={`Conceptual illustration of ${active.title}`}
          >
            {/* Axes */}
            <line
              x1="34"
              y1="170"
              x2="296"
              y2="170"
              className="stroke-slate-300"
              strokeWidth="1.5"
            />
            <line
              x1="34"
              y1="170"
              x2="34"
              y2="22"
              className="stroke-slate-300"
              strokeWidth="1.5"
            />

            {activeId === 'overfitting' && (
              <>
                {/* Smooth general trend */}
                <path
                  d="M 48 144 Q 160 100 280 54"
                  className="stroke-[#0D9488]"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  fill="none"
                />
                {/* Overfitted jagged path */}
                <path
                  d="M 52 142 L 88 128 L 116 64 L 148 118 L 190 92 L 222 140 L 268 56"
                  className="stroke-amber-600"
                  strokeWidth="2.5"
                  fill="none"
                  strokeLinejoin="round"
                />
                {/* Points */}
                {[
                  [52, 142],
                  [88, 128],
                  [116, 64],
                  [148, 118],
                  [190, 92],
                  [222, 140],
                  [268, 56],
                ].map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r="4.5"
                    className="fill-[#2563EB]"
                  />
                ))}
                <text
                  x="48"
                  y="32"
                  className="fill-amber-700 text-[10px] font-mono"
                >
                  Solid: Chases Noise · Dashed: True Pattern
                </text>
              </>
            )}

            {activeId === 'bias' && (
              <>
                {/* Well-sampled region */}
                <rect
                  x="48"
                  y="40"
                  width="124"
                  height="114"
                  rx="8"
                  className="fill-blue-500/10 stroke-[#2563EB]"
                  strokeDasharray="4 3"
                />
                {[
                  [70, 66],
                  [94, 82],
                  [112, 58],
                  [84, 118],
                  [134, 96],
                  [148, 126],
                  [108, 134],
                  [68, 102],
                ].map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r="4.5"
                    className="fill-[#2563EB]"
                  />
                ))}
                {/* Sparse blindspot region */}
                <rect
                  x="192"
                  y="40"
                  width="92"
                  height="114"
                  rx="8"
                  className="fill-amber-500/10 stroke-amber-500"
                  strokeDasharray="4 3"
                />
                <circle
                  cx="244"
                  cy="98"
                  r="5.5"
                  className="fill-amber-600"
                />
                <text
                  x="56"
                  y="186"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  Dense Training Region vs. Unseen Blind Spot
                </text>
              </>
            )}

            {activeId === 'drift' && (
              <>
                {/* Past distribution */}
                <ellipse
                  cx="106"
                  cy="104"
                  rx="52"
                  ry="40"
                  className="fill-blue-500/10 stroke-[#2563EB]"
                  strokeWidth="1.75"
                />
                <text
                  x="106"
                  y="56"
                  textAnchor="middle"
                  className="fill-[#2563EB] text-[10px] font-mono"
                >
                  Training Era
                </text>
                {/* Shift arrow */}
                <path
                  d="M 164 104 L 194 104"
                  className="stroke-slate-400"
                  strokeWidth="2"
                />
                <polygon
                  points="194,99 204,104 194,109"
                  className="fill-slate-400"
                />
                {/* Shifted current data */}
                <ellipse
                  cx="236"
                  cy="88"
                  rx="48"
                  ry="38"
                  className="fill-amber-500/10 stroke-amber-600"
                  strokeWidth="1.75"
                  strokeDasharray="4 3"
                />
                <text
                  x="236"
                  y="42"
                  textAnchor="middle"
                  className="fill-amber-700 text-[10px] font-mono"
                >
                  New Inputs
                </text>
                <text
                  x="48"
                  y="186"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  Real-world inputs shift away from training data
                </text>
              </>
            )}
          </svg>
        </div>

        {/* Educational Explanation */}
        <div className="lg:col-span-7 space-y-4">
          <h3 className="text-lg font-bold text-[#0F172A]">
            {active.title}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-xs font-semibold text-slate-500">
                Why it happens
              </p>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                {active.cause}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-xs font-semibold text-amber-700">
                Impact on predictions
              </p>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                {active.consequence}
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-[#0F172A]">
                How engineers check for it:{' '}
              </span>
              {active.mitigation}
            </p>
            <Link
              to="/learn"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Read full lesson</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
