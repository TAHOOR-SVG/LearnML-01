import React from 'react';

interface AboutEcosystemIllustrationProps {
  activeStage: number;
  className?: string;
}

/**
 * Light editorial Learnbit ecosystem illustration connecting:
 * Examples -> Learning -> Patterns -> Predictions
 * Strictly light surfaces only (#FFFFFF, #FCFCF9, #EDF7F2) with subtle hairline borders.
 */
export const AboutEcosystemIllustration: React.FC<AboutEcosystemIllustrationProps> = ({
  activeStage,
  className = 'w-full h-auto',
}) => {
  const isHi = (stage: number) => activeStage >= stage;

  return (
    <svg
      viewBox="0 0 560 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Learnbit learning workflow connecting Examples, Learning, Patterns, and Predictions sequentially"
    >
      {/* Clean editorial drafting canvas */}
      <rect x="10" y="10" width="540" height="380" rx="22" fill="#FCFCF9" stroke="#DCE7E2" strokeWidth="1.5" />
      <rect x="26" y="26" width="508" height="348" rx="16" fill="#F8FAF8" stroke="#E5EEE9" strokeWidth="1" />

      {/* Subtle grid texture */}
      <g stroke="#E6EEE9" strokeWidth="1">
        {[140, 280, 420].map((x) => (
          <line key={x} x1={x} y1="26" x2={x} y2="374" strokeDasharray="3 5" />
        ))}
        {[115, 205, 295].map((y) => (
          <line key={y} x1="26" y1={y} x2="534" y2={y} strokeDasharray="3 5" />
        ))}
      </g>

      {/* Directional flow arrows */}
      <g strokeWidth="2" strokeLinecap="round" fill="none">
        <path
          d="M196 112 H240"
          stroke={isHi(1) ? '#086B5B' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="240,107 250,112 240,117" fill={isHi(1) ? '#086B5B' : '#CBD5E1'} />

        <path
          d="M362 178 V212"
          stroke={isHi(2) ? '#086B5B' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="357,212 362,222 367,212" fill={isHi(2) ? '#086B5B' : '#CBD5E1'} />

        <path
          d="M214 278 H254"
          stroke={isHi(2) ? '#086B5B' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="254,273 264,278 254,283" fill={isHi(2) ? '#086B5B' : '#CBD5E1'} />

        <path
          d="M412 278 H440"
          stroke={isHi(3) ? '#086B5B' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
      </g>

      {/* 01 Examples (Top-Left) */}
      <g>
        <rect
          x="48"
          y="54"
          width="148"
          height="118"
          rx="14"
          fill="#FFFFFF"
          stroke={isHi(0) ? '#086B5B' : '#DCE7E2'}
          strokeWidth={isHi(0) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <rect x="48" y="54" width="148" height="28" rx="14" fill={isHi(0) ? '#EDF7F2' : '#F3F6F4'} />
        <rect x="48" y="68" width="148" height="14" fill={isHi(0) ? '#EDF7F2' : '#F3F6F4'} />
        <text x="62" y="72" fill="#086B5B" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          01 EXAMPLES
        </text>
        {[98, 118, 138, 156].map((y, idx) => (
          <g key={y}>
            <rect x="62" y={y - 6} width="38" height="6" rx="3" fill={idx === 0 ? '#14213D' : '#CBD5E1'} />
            <rect x="108" y={y - 6} width="34" height="6" rx="3" fill={idx % 2 === 0 ? '#94C66A' : '#DCE7E2'} />
            <rect x="150" y={y - 6} width="30" height="6" rx="3" fill="#086B5B" opacity={idx === 0 ? '0.85' : '0.35'} />
          </g>
        ))}
      </g>

      {/* 02 Learning / Interactive Code & Concepts (Top-Right) */}
      <g>
        <rect
          x="252"
          y="50"
          width="260"
          height="128"
          rx="14"
          fill="#FFFFFF"
          stroke={isHi(1) ? '#086B5B' : '#DCE7E2'}
          strokeWidth={isHi(1) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <rect x="252" y="50" width="260" height="28" rx="14" fill={isHi(1) ? '#EDF7F2' : '#F3F6F4'} />
        <rect x="252" y="64" width="260" height="14" fill={isHi(1) ? '#EDF7F2' : '#F3F6F4'} />
        <text x="268" y="68" fill="#086B5B" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          02 LEARNING
        </text>
        {/* Clean light editor card — zero dark navy fills */}
        <rect x="268" y="88" width="136" height="74" rx="10" fill="#F8FAF8" stroke="#DCE7E2" strokeWidth="1.2" />
        <text x="280" y="109" fill="#086B5B" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          fit(examples)
        </text>
        <text x="280" y="128" fill="#14213D" fontSize="9" fontFamily="monospace">
          loss -&gt; 0.04
        </text>
        <rect x="280" y="140" width="96" height="7" rx="3.5" fill="#C4EF91" />

        {/* Mini slider intuition diagram */}
        <g transform="translate(416, 88)">
          <rect x="0" y="0" width="80" height="74" rx="10" fill="#EDF7F2" stroke="#DCE7E2" strokeWidth="1.1" />
          <text x="12" y="20" fill="#14213D" fontSize="8.5" fontFamily="monospace" fontWeight="700">
            PARAMETERS
          </text>
          <line x1="12" y1="38" x2="68" y2="38" stroke="#BCD2C7" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="46" cy="38" r="5" fill="#086B5B" />
          <line x1="12" y1="56" x2="68" y2="56" stroke="#BCD2C7" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="30" cy="56" r="5" fill="#14213D" />
        </g>
      </g>

      {/* 03 Patterns (Bottom-Left) */}
      <g>
        <rect
          x="48"
          y="220"
          width="166"
          height="118"
          rx="14"
          fill="#FFFFFF"
          stroke={isHi(2) ? '#086B5B' : '#DCE7E2'}
          strokeWidth={isHi(2) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <text x="64" y="242" fill="#086B5B" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          03 PATTERNS
        </text>
        <line x1="66" y1="316" x2="196" y2="316" stroke="#94A3B8" strokeWidth="1.3" />
        <line x1="66" y1="256" x2="66" y2="316" stroke="#94A3B8" strokeWidth="1.3" />
        {[
          [82, 304],
          [102, 294],
          [122, 298],
          [142, 280],
          [162, 270],
          [184, 260],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="4"
            fill={i % 2 === 0 ? '#086B5B' : '#94C66A'}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        ))}
        <line x1="74" y1="308" x2="190" y2="258" stroke="#14213D" strokeWidth="2.2" strokeLinecap="round" />
      </g>

      {/* 04 Predictions (Bottom-Right) */}
      <g>
        <rect
          x="264"
          y="220"
          width="248"
          height="118"
          rx="14"
          fill={isHi(3) ? '#EDF7F2' : '#FFFFFF'}
          stroke={isHi(3) ? '#086B5B' : '#DCE7E2'}
          strokeWidth={isHi(3) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <text x="282" y="242" fill="#086B5B" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          04 PREDICTIONS
        </text>
        <text x="282" y="286" fill="#14213D" fontSize="34" fontFamily="Georgia, serif" fontWeight="700">
          94%
        </text>
        <text x="282" y="306" fill="#475569" fontSize="10.5" fontFamily="sans-serif">
          Clear confidence readout
        </text>
        <rect x="404" y="264" width="90" height="24" rx="12" fill="#FFFFFF" stroke="#086B5B" strokeWidth="1.2" />
        <text x="449" y="279.5" textAnchor="middle" fill="#086B5B" fontSize="9" fontFamily="monospace" fontWeight="700">
          VERIFIED
        </text>
      </g>

      {/* Sequential Caption Bar */}
      <g>
        <rect x="112" y="352" width="336" height="24" rx="12" fill="#FFFFFF" stroke="#DCE7E2" strokeWidth="1" />
        <text x="280" y="367.5" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="monospace" fontWeight="600">
          EXAMPLES  →  LEARNING  →  PATTERNS  →  PREDICTIONS
        </text>
      </g>
    </svg>
  );
};
