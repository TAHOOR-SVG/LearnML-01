import React, { useState } from 'react';
import { AI_ML_DL_LAYERS } from '../content/learnContent';
import type { AiHierarchyLayer } from '../types';

export const AiMlDlDiagram: React.FC = () => {
  const [activeId, setActiveId] = useState<AiHierarchyLayer['id']>('ml');
  const activeLayer =
    AI_ML_DL_LAYERS.find((layer) => layer.id === activeId) ??
    AI_ML_DL_LAYERS[1];

  return (
    <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(20,33,61,0.03)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DCE4DF]">
        <div>
          <h2 className="text-lg font-extrabold text-[#14213D]">
            How AI, Machine Learning, and Deep Learning Fit Together
          </h2>
          <p className="mt-1 text-sm text-[#334155]">
            Select any ring in the diagram or tabs below to compare scope and
            techniques.
          </p>
        </div>
        <div
          className="inline-flex items-center p-1 rounded-[12px] bg-[#F9FAF7] border border-[#DCE4DF] self-start"
          role="tablist"
          aria-label="AI hierarchy layers"
        >
          {AI_ML_DL_LAYERS.map((layer) => {
            const selected = layer.id === activeId;
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(layer.id)}
                className={`px-3 py-1.5 rounded-[9px] text-xs font-bold transition-colors min-h-[36px] whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-[#086B57] text-white'
                    : 'text-[#334155] hover:text-[#14213D]'
                }`}
              >
                {layer.id.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Interactive Concentric Rings */}
        <div className="md:col-span-5 flex justify-center">
          <svg
            viewBox="0 0 280 280"
            className="w-full max-w-[260px] h-auto"
            role="img"
            aria-label="Nested concentric circles showing Deep Learning inside Machine Learning inside Artificial Intelligence"
          >
            {/* AI Outer Ring */}
            <g
              onClick={() => setActiveId('ai')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Select Artificial Intelligence layer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveId('ai');
                }
              }}
            >
              <circle
                cx="140"
                cy="140"
                r="130"
                fill={activeId === 'ai' ? '#E8F6F0' : '#F9FAF7'}
                stroke={activeId === 'ai' ? '#086B57' : '#BCD2C7'}
                strokeWidth={activeId === 'ai' ? 2.5 : 1.5}
              />
              <text
                x="140"
                y="34"
                textAnchor="middle"
                fill={activeId === 'ai' ? '#086B57' : '#52615D'}
                fontSize="12"
                fontWeight="700"
              >
                Artificial Intelligence
              </text>
            </g>

            {/* ML Middle Ring */}
            <g
              onClick={() => setActiveId('ml')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Select Machine Learning layer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveId('ml');
                }
              }}
            >
              <circle
                cx="140"
                cy="158"
                r="92"
                fill={activeId === 'ml' ? '#E8F6F0' : '#FFFFFF'}
                stroke={activeId === 'ml' ? '#086B57' : '#BCD2C7'}
                strokeWidth={activeId === 'ml' ? 2.5 : 1.5}
              />
              <text
                x="140"
                y="92"
                textAnchor="middle"
                fill={activeId === 'ml' ? '#086B57' : '#14213D'}
                fontSize="12"
                fontWeight="700"
              >
                Machine Learning
              </text>
            </g>

            {/* DL Inner Ring */}
            <g
              onClick={() => setActiveId('dl')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Select Deep Learning layer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveId('dl');
                }
              }}
            >
              <circle
                cx="140"
                cy="178"
                r="52"
                fill={activeId === 'dl' ? '#086B57' : '#FFF6D9'}
                stroke={activeId === 'dl' ? '#14213D' : '#E5CF8B'}
                strokeWidth={activeId === 'dl' ? 2.5 : 1.5}
              />
              <text
                x="140"
                y="175"
                textAnchor="middle"
                fill={activeId === 'dl' ? '#FFFFFF' : '#14213D'}
                fontSize="12"
                fontWeight="700"
              >
                Deep
              </text>
              <text
                x="140"
                y="191"
                textAnchor="middle"
                fill={activeId === 'dl' ? '#FFFFFF' : '#14213D'}
                fontSize="12"
                fontWeight="700"
              >
                Learning
              </text>
            </g>
          </svg>
        </div>

        {/* Selected Layer Detail Panel */}
        <div className="md:col-span-7 space-y-4">
          <div>
            <p className="text-xs font-mono font-bold text-[#086B57]">
              {activeLayer.shortLabel}
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-[#14213D]">
              {activeLayer.name}
            </h3>
            <p className="mt-2 text-sm sm:text-base text-[#334155] leading-relaxed">
              {activeLayer.definition}
            </p>
          </div>

          <div className="p-4 rounded-[12px] bg-[#F9FAF7] border border-[#DCE4DF]">
            <p className="text-xs font-bold text-[#14213D]">How it works</p>
            <p className="mt-1 text-sm text-[#334155] leading-relaxed">
              {activeLayer.howItWorks}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold text-[#52615D] mb-2">
              Typical Examples
            </p>
            <ul className="space-y-1.5 text-sm text-[#14213D]">
              {activeLayer.examples.map((ex) => (
                <li key={ex} className="flex items-center gap-2">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#086B57] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{ex}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
