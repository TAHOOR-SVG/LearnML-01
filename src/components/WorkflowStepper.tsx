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
    <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(20,33,61,0.03)]">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {ML_WORKFLOW_STEPS.map((step, index) => {
          const isActive = index === selectedIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-pressed={isActive}
              className={`text-left p-3 rounded-[12px] border transition-colors min-h-[68px] cursor-pointer ${
                isActive
                  ? 'border-[#086B57] bg-[#E8F6F0]'
                  : 'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57]/60'
              }`}
            >
              <p
                className={`text-xs font-mono tabular-nums ${
                  isActive ? 'text-[#086B57] font-bold' : 'text-[#52615D]'
                }`}
              >
                Step 0{step.stepNumber}
              </p>
              <p className="mt-1 text-sm font-bold text-[#14213D] leading-snug">
                {step.title}
              </p>
              {!compact ? (
                <p className="mt-0.5 text-xs text-[#52615D] line-clamp-1">
                  {step.shortDesc}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Selected Step Detail Panel */}
      <div className="mt-5 pt-5 border-t border-[#DCE4DF] grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-7">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#086B57]">
            <span>Stage {current.stepNumber} of 6</span>
            <span aria-hidden="true">·</span>
            <span>{current.shortDesc}</span>
          </div>
          <h3 className="mt-1.5 text-lg font-extrabold text-[#14213D]">
            {current.title}
          </h3>
          <p className="mt-2 text-sm sm:text-base text-[#334155] leading-relaxed">
            {current.fullExplanation}
          </p>
        </div>

        <div className="md:col-span-5 space-y-3">
          <div className="p-3.5 rounded-[12px] bg-[#F9FAF7] border border-[#DCE4DF]">
            <p className="text-xs font-bold text-[#14213D]">Practical Example</p>
            <p className="mt-1 text-sm text-[#334155]">
              {current.practicalExample}
            </p>
          </div>
          <div className="p-3.5 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7]">
            <p className="text-xs font-bold text-[#086B57]">
              Key Verification Question
            </p>
            <p className="mt-1 text-sm text-[#14213D]">{current.keyQuestion}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
