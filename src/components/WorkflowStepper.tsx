import React, { useState } from 'react';
import { ML_WORKFLOW_STEPS } from '../content/learnContent';

interface WorkflowStepperProps {
  compact?: boolean;
}

export const WorkflowStepper: React.FC<WorkflowStepperProps> = ({
  compact = false,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const current = ML_WORKFLOW_STEPS[selectedIndex];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {ML_WORKFLOW_STEPS.map((step, index) => {
          const isActive = index === selectedIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-pressed={isActive}
              className={`text-left p-3 rounded-lg border transition-colors min-h-[68px] ${
                isActive
                  ? 'border-[#2563EB] bg-blue-50/70'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
              }`}
            >
              <p
                className={`text-xs font-mono tabular-nums ${
                  isActive
                    ? 'text-[#2563EB] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                Step 0{step.stepNumber}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0F172A] leading-snug">
                {step.title}
              </p>
              {!compact ? (
                <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                  {step.shortDesc}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Selected Step Detail Panel */}
      <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-7">
          <div className="flex items-center gap-2 text-xs font-mono text-[#0D9488]">
            <span>Stage {current.stepNumber} of 6</span>
            <span aria-hidden="true">·</span>
            <span>{current.shortDesc}</span>
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-[#0F172A]">
            {current.title}
          </h3>
          <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
            {current.fullExplanation}
          </p>
        </div>

        <div className="md:col-span-5 space-y-3">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
            <p className="text-xs font-semibold text-[#0F172A]">
              Practical Example
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {current.practicalExample}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
            <p className="text-xs font-semibold text-[#0D9488]">
              Key Verification Question
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {current.keyQuestion}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
