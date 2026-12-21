import React from 'react';

interface AboutEcosystemIllustrationProps {
  activeStage: number;
  className?: string;
}

/**
 * Custom editorial LearnML ecosystem illustration connecting:
 * Data -> Pattern -> Model -> Prediction
 * Supports subtle sequential stage highlighting with prefers-reduced-motion respect.
 */
export const AboutEcosystemIllustration: React.FC<AboutEcosystemIllustrationProps> = ({
  activeStage,
  className = 'w-full h-auto',
}) => {
  const isHi = (stage: number) => activeStage >= stage;

  return (
    <svg
      viewBox="0 0 560 410"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="LearnML ecosystem showing data table, regression pattern, neural network model, handwritten digit, Python code editor, and prediction output connected sequentially"
    >
      {/* Clean framed drafting canvas */}
      <rect x="10" y="10" width="540" height="390" rx="24" fill="#FFFFFF" stroke="#DCE4DF" strokeWidth="1.5" />
      <rect x="26" y="26" width="508" height="358" rx="16" fill="#F9FAF7" stroke="#E8EEEA" strokeWidth="1" />

      {/* Subtle architectural grid lines */}
      <g stroke="#E6ECE8" strokeWidth="1">
        {[120, 220, 320, 420].map((x) => (
          <line key={x} x1={x} y1="26" x2={x} y2="384" strokeDasharray="3 5" />
        ))}
        {[110, 205, 300].map((y) => (
          <line key={y} x1="26" y1={y} x2="534" y2={y} strokeDasharray="3 5" />
        ))}
      </g>

      {/* Connecting flow arrows: 01 Data -> 02 Pattern -> 03 Model -> 04 Prediction */}
      <g strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path
          d="M174 108 H212"
          stroke={isHi(1) ? '#086B57' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="212,103 222,108 212,113" fill={isHi(1) ? '#086B57' : '#CBD5E1'} />

        <path
          d="M294 178 V212"
          stroke={isHi(2) ? '#086B57' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="289,212 294,222 299,212" fill={isHi(2) ? '#086B57' : '#CBD5E1'} />

        <path
          d="M188 286 H224"
          stroke={isHi(2) ? '#086B57' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="224,281 234,286 224,291" fill={isHi(2) ? '#086B57' : '#CBD5E1'} />

        <path
          d="M368 286 H402"
          stroke={isHi(3) ? '#086B57' : '#CBD5E1'}
          className="transition-colors duration-500"
        />
        <polygon points="402,281 412,286 402,291" fill={isHi(3) ? '#086B57' : '#CBD5E1'} />
      </g>

      {/* Stage 1: Dataset Card (top left) */}
      <g>
        <rect
          x="46"
          y="54"
          width="128"
          height="112"
          rx="14"
          fill="#FFFFFF"
          stroke={isHi(0) ? '#086B57' : '#DCE4DF'}
          strokeWidth={isHi(0) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <rect x="46" y="54" width="128" height="28" rx="14" fill={isHi(0) ? '#E8F6F0' : '#F1F5F9'} />
        <rect x="46" y="68" width="128" height="14" fill={isHi(0) ? '#E8F6F0' : '#F1F5F9'} />
        <text x="58" y="72" fill="#086B57" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          01 DATA
        </text>
        {[96, 114, 132, 150].map((y, idx) => (
          <g key={y}>
            <rect x="58" y={y - 6} width="32" height="6" rx="3" fill={idx === 0 ? '#14213D' : '#CBD5E1'} />
            <rect x="98" y={y - 6} width="28" height="6" rx="3" fill={idx % 2 === 0 ? '#94C66A' : '#DCE4DF'} />
            <rect x="134" y={y - 6} width="26" height="6" rx="3" fill="#086B57" opacity={idx === 0 ? '0.9' : '0.35'} />
          </g>
        ))}
      </g>

      {/* Stage 2: Regression Pattern Card (top center) */}
      <g>
        <rect
          x="224"
          y="50"
          width="140"
          height="128"
          rx="14"
          fill="#FFFFFF"
          stroke={isHi(1) ? '#086B57' : '#DCE4DF'}
          strokeWidth={isHi(1) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <text x="238" y="72" fill="#086B57" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          02 PATTERN
        </text>
        <line x1="242" y1="158" x2="348" y2="158" stroke="#94A3B8" strokeWidth="1.3" />
        <line x1="242" y1="88" x2="242" y2="158" stroke="#94A3B8" strokeWidth="1.3" />
        {[
          [256, 144], [272, 132], [286, 137], [302, 118], [318, 108], [336, 98],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="4.2"
            fill={i % 2 === 0 ? '#086B57' : '#94C66A'}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        ))}
        <line
          x1="248"
          y1="148"
          x2="344"
          y2="92"
          stroke="#14213D"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* Handwritten Digit Sample Badge (top right) */}
      <g>
        <rect
          x="404"
          y="58"
          width="106"
          height="112"
          rx="14"
          fill="#FFFFFF"
          stroke="#DCE4DF"
          strokeWidth="1.4"
        />
        <text x="418" y="78" fill="#52615D" fontSize="8.8" fontFamily="monospace" fontWeight="700">
          HANDWRITING
        </text>
        <g transform="translate(422, 88)">
          <rect x="0" y="0" width="68" height="68" rx="8" fill="#F4F9F6" stroke="#DCE4DF" strokeWidth="1.1" />
          {[
            [1, 0], [2, 0], [3, 0], [4, 0],
            [4, 1],
            [3, 2],
            [2, 3],
            [1, 4],
            [1, 5],
          ].map(([c, r], i) => (
            <rect
              key={i}
              x={8 + c * 9}
              y={6 + r * 9}
              width="7.5"
              height="7.5"
              rx="1.6"
              fill={i < 4 ? '#14213D' : '#086B57'}
            />
          ))}
        </g>
      </g>

      {/* Bottom Left: Python Code Card */}
      <g>
        <rect
          x="46"
          y="224"
          width="142"
          height="122"
          rx="14"
          fill="#14213D"
          stroke={isHi(2) ? '#94C66A' : '#14213D'}
          strokeWidth="2"
          className="transition-colors duration-500"
        />
        <circle cx="62" cy="242" r="3" fill="#C4EF91" />
        <circle cx="72" cy="242" r="3" fill="#94C66A" opacity="0.7" />
        <circle cx="82" cy="242" r="3" fill="#FFFFFF" opacity="0.4" />
        <text x="58" y="268" fill="#C4EF91" fontSize="9.2" fontFamily="monospace">
          import sklearn
        </text>
        <text x="58" y="287" fill="#FFFFFF" fontSize="9.2" fontFamily="monospace">
          model.fit(X, y)
        </text>
        <text x="58" y="306" fill="#94C66A" fontSize="9.2" fontFamily="monospace">
          score = 0.96
        </text>
        <rect x="58" y="320" width="90" height="8" rx="4" fill="#FFFFFF" opacity="0.16" />
      </g>

      {/* Bottom Center: Neural Model Card */}
      <g>
        <rect
          x="234"
          y="224"
          width="134"
          height="122"
          rx="14"
          fill="#FFFFFF"
          stroke={isHi(2) ? '#086B57' : '#DCE4DF'}
          strokeWidth={isHi(2) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <text x="248" y="246" fill="#086B57" fontSize="9.5" fontFamily="monospace" fontWeight="700">
          03 MODEL
        </text>
        <g stroke={isHi(2) ? '#086B57' : '#CBD5E1'} strokeWidth="1.2" opacity="0.55">
          {[268, 294, 320].map((y1) =>
            [280, 308].map((y2) => <line key={`${y1}-${y2}`} x1="258" y1={y1} x2="300" y2={y2} />),
          )}
          {[280, 308].map((y1) => (
            <line key={y1} x1="300" y1={y1} x2="342" y2="294" />
          ))}
        </g>
        {[268, 294, 320].map((cy) => (
          <circle key={cy} cx="258" cy={cy} r="6.5" fill="#E8F6F0" stroke="#086B57" strokeWidth="1.6" />
        ))}
        {[280, 308].map((cy) => (
          <circle key={cy} cx="300" cy={cy} r="6.5" fill="#EFF7E4" stroke="#5A8F32" strokeWidth="1.6" />
        ))}
        <circle cx="342" cy="294" r="9" fill="#086B57" />
        <circle cx="342" cy="294" r="3.5" fill="#C4EF91" />
      </g>

      {/* Bottom Right: Prediction Result Card */}
      <g>
        <rect
          x="412"
          y="224"
          width="102"
          height="122"
          rx="14"
          fill={isHi(3) ? '#E8F6F0' : '#FFFFFF'}
          stroke={isHi(3) ? '#086B57' : '#DCE4DF'}
          strokeWidth={isHi(3) ? '2' : '1.4'}
          className="transition-colors duration-500"
        />
        <text x="424" y="246" fill="#086B57" fontSize="9.2" fontFamily="monospace" fontWeight="700">
          04 PREDICT
        </text>
        <text x="463" y="300" textAnchor="middle" fill="#14213D" fontSize="42" fontFamily="serif" fontWeight="400">
          7
        </text>
        <rect x="426" y="315" width="74" height="18" rx="9" fill="#14213D" />
        <text x="463" y="327.5" textAnchor="middle" fill="#C4EF91" fontSize="8.8" fontFamily="monospace" fontWeight="700">
          97% MATCH
        </text>
      </g>

      {/* Bottom Caption Bar */}
      <g>
        <rect x="150" y="362" width="260" height="22" rx="11" fill="#FFFFFF" stroke="#DCE4DF" strokeWidth="1" />
        <text x="280" y="376.5" textAnchor="middle" fill="#52615D" fontSize="9.5" fontFamily="monospace" fontWeight="600">
          DATA  →  PATTERN  →  MODEL  →  PREDICTION
        </text>
      </g>
    </svg>
  );
};
