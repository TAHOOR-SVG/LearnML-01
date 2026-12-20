import React, { useState } from 'react';
import { AI_ML_DL_LAYERS } from '../content/learnContent';
import type { AiHierarchyLayer } from '../types';

export const AiMlDlDiagram: React.FC = () => {
  const [activeId, setActiveId] = useState<AiHierarchyLayer['id']>('ml');
  const activeLayer =
    AI_ML_DL_LAYERS.find((layer) => layer.id === activeId) ??
    AI_ML_DL_LAYERS[1];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">
            How AI, Machine Learning, and Deep Learning Fit Together
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Select any layer in the nested diagram or tabs below to compare scope and techniques.
          </p>
        </div>
        <div
          className="inline-flex items-center p-1 rounded-lg bg-slate-100 self-start"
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
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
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
                className={`transition-colors ${
                  activeId === 'ai'
                    ? 'fill-blue-50 stroke-[#2563EB]'
                    : 'fill-slate-50 stroke-slate-300 hover:stroke-slate-400'
                }`}
                strokeWidth={activeId === 'ai' ? 2.5 : 1.5}
              />
              <text
                x="140"
                y="34"
                textAnchor="middle"
                className={`text-[12px] font-semibold ${
                  activeId === 'ai'
                    ? 'fill-[#2563EB]'
                    : 'fill-slate-600'
                }`}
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
                className={`transition-colors ${
                  activeId === 'ml'
                    ? 'fill-teal-50 stroke-[#0D9488]'
                    : 'fill-white stroke-slate-300 hover:stroke-slate-400'
                }`}
                strokeWidth={activeId === 'ml' ? 2.5 : 1.5}
              />
              <text
                x="140"
                y="92"
                textAnchor="middle"
                className={`text-[12px] font-semibold ${
                  activeId === 'ml'
                    ? 'fill-[#0D9488]'
                    : 'fill-slate-700'
                }`}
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
                className={`transition-colors ${
                  activeId === 'dl'
                    ? 'fill-[#0F172A] stroke-[#2563EB]'
                    : 'fill-slate-100 stroke-slate-300 hover:stroke-slate-400'
                }`}
                strokeWidth={activeId === 'dl' ? 2.5 : 1.5}
              />
              <text
                x="140"
                y="175"
                textAnchor="middle"
                className={`text-[12px] font-semibold ${
                  activeId === 'dl'
                    ? 'fill-white'
                    : 'fill-[#0F172A]'
                }`}
              >
                Deep
              </text>
              <text
                x="140"
                y="191"
                textAnchor="middle"
                className={`text-[12px] font-semibold ${
                  activeId === 'dl'
                    ? 'fill-white'
                    : 'fill-[#0F172A]'
                }`}
              >
                Learning
              </text>
            </g>
          </svg>
        </div>

        {/* Selected Layer Detail Panel */}
        <div className="md:col-span-7 space-y-4">
          <div>
            <p className="text-xs font-mono text-[#0D9488]">
              {activeLayer.shortLabel}
            </p>
            <h3 className="mt-1 text-xl font-bold text-[#0F172A]">
              {activeLayer.name}
            </h3>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              {activeLayer.definition}
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
            <p className="text-xs font-semibold text-[#0F172A]">
              How it works
            </p>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {activeLayer.howItWorks}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Typical Examples
            </p>
            <ul className="space-y-1.5 text-sm text-slate-700">
              {activeLayer.examples.map((ex) => (
                <li key={ex} className="flex items-center gap-2">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0"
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
