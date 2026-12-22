import React from 'react';
import { motion } from 'framer-motion';

export const StudioPipelineIllustration: React.FC = () => {
  const cards = [
    { x: 16, title: '01 · Dataset', sub: 'CSV / XLSX / JSON', fill: '#E8F6F0', stroke: '#BCD2C7', dot: '#086B57' },
    { x: 156, title: '02 · Prepare', sub: 'Clean & Scale', fill: '#EAF2FF', stroke: '#C5D8F5', dot: '#1E3A8A' },
    { x: 296, title: '03 · Model', sub: 'Train & Validate', fill: '#FFF6D9', stroke: '#E5CF8B', dot: '#92400E' },
    { x: 436, title: '04 · Predict', sub: 'Explain & Export', fill: '#C4EF91', stroke: '#94C66A', dot: '#143A25' },
  ];

  return (
    <div className="rounded-[18px] border border-[#DCE4DF] bg-white px-3 py-3 sm:px-6 sm:py-3.5 overflow-hidden">
      <svg
        viewBox="0 0 580 132"
        className="w-full max-w-[900px] mx-auto h-auto block"
        role="img"
        aria-label="Learnbit Studio pipeline from Dataset to Preparation to Model to Prediction"
      >
        <defs>
          <pattern id="studio-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#EDF2EE" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="580" height="132" rx="12" fill="url(#studio-grid)" />

        {/* Dashed connector arrows */}
        {[140, 280, 420].map((x, idx) => (
          <g key={x}>
            <motion.line
              x1={x}
              y1={66}
              x2={x + 14}
              y2={66}
              stroke="#086B57"
              strokeWidth="2.2"
              strokeDasharray="4 3"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.4, delay: 0.15 + idx * 0.12 }}
            />
            <polygon points={`${x + 11},61 ${x + 17},66 ${x + 11},71`} fill="#086B57" />
          </g>
        ))}

        {cards.map((c, idx) => (
          <motion.g
            key={c.title}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: idx * 0.08 }}
          >
            <rect
              x={c.x}
              y="18"
              width="124"
              height="96"
              rx="14"
              fill={c.fill}
              stroke={c.stroke}
              strokeWidth="1.6"
            />
            <circle cx={c.x + 18} cy="40" r="5.5" fill={c.dot} />
            <text
              x={c.x + 30}
              y="44"
              fontSize="11"
              fontWeight="800"
              fill="#14213D"
              fontFamily="Manrope, sans-serif"
            >
              {c.title}
            </text>
            <text
              x={c.x + 62}
              y="64"
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fill="#334155"
              fontFamily="monospace"
            >
              {c.sub}
            </text>

            {/* Mini visual motif inside each step */}
            {idx === 0 ? (
              <g>
                <rect x={c.x + 14} y="78" width="96" height="6" rx="3" fill="#086B57" opacity="0.25" />
                <rect x={c.x + 14} y="88" width="76" height="6" rx="3" fill="#086B57" opacity="0.45" />
                <rect x={c.x + 14} y="98" width="88" height="6" rx="3" fill="#086B57" opacity="0.7" />
              </g>
            ) : idx === 1 ? (
              <g>
                <rect x={c.x + 14} y="84" width="22" height="18" rx="3" fill="#1E3A8A" opacity="0.3" />
                <rect x={c.x + 42} y="78" width="22" height="24" rx="3" fill="#1E3A8A" opacity="0.55" />
                <rect x={c.x + 70} y="88" width="22" height="14" rx="3" fill="#1E3A8A" opacity="0.8" />
              </g>
            ) : idx === 2 ? (
              <path
                d={`M ${c.x + 14} 102 Q ${c.x + 42} 74, ${c.x + 68} 86 T ${c.x + 108} 76`}
                fill="none"
                stroke="#92400E"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            ) : (
              <g>
                <rect x={c.x + 14} y="78" width="96" height="22" rx="6" fill="#FFFFFF" stroke="#94C66A" />
                <text
                  x={c.x + 62}
                  y="93"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill="#143A25"
                  fontFamily="monospace"
                >
                  ŷ = 88.4
                </text>
              </g>
            )}
          </motion.g>
        ))}
      </svg>
    </div>
  );
};

export const DatasetThumbSvg: React.FC<{ problemType: 'classification' | 'regression' | 'clustering' }> = ({
  problemType,
}) => {
  if (problemType === 'regression') {
    return (
      <svg viewBox="0 0 100 44" className="w-24 h-11 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7]" aria-hidden="true">
        <line x1="10" y1="36" x2="90" y2="10" stroke="#086B57" strokeWidth="2.2" />
        <circle cx="18" cy="34" r="3" fill="#14213D" />
        <circle cx="36" cy="24" r="3" fill="#14213D" />
        <circle cx="56" cy="23" r="3" fill="#14213D" />
        <circle cx="76" cy="12" r="3" fill="#14213D" />
      </svg>
    );
  }
  if (problemType === 'clustering') {
    return (
      <svg viewBox="0 0 100 44" className="w-24 h-11 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7]" aria-hidden="true">
        <circle cx="24" cy="18" r="3.5" fill="#086B57" />
        <circle cx="32" cy="24" r="3.5" fill="#086B57" />
        <circle cx="22" cy="28" r="3.5" fill="#086B57" />
        <circle cx="68" cy="15" r="3.5" fill="#B45309" />
        <circle cx="78" cy="22" r="3.5" fill="#B45309" />
        <circle cx="70" cy="28" r="3.5" fill="#B45309" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 44" className="w-24 h-11 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7]" aria-hidden="true">
      <line x1="50" y1="6" x2="44" y2="38" stroke="#086B57" strokeWidth="1.6" strokeDasharray="3 2" />
      <circle cx="22" cy="16" r="3.5" fill="#086B57" />
      <circle cx="30" cy="29" r="3.5" fill="#086B57" />
      <rect x="66" y="13" width="7" height="7" rx="1.5" fill="#1E3A8A" />
      <rect x="74" y="25" width="7" height="7" rx="1.5" fill="#1E3A8A" />
    </svg>
  );
};
