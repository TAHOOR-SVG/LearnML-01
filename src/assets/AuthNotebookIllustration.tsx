import React from 'react';

interface AuthNotebookIllustrationProps {
  className?: string;
}

/**
 * Hand-crafted editorial SVG depicting an open student notebook with
 * a regression curve, handwritten digit grid, connected data points,
 * Python symbols, and an emerging prediction badge.
 */
export const AuthNotebookIllustration: React.FC<AuthNotebookIllustrationProps> = ({
  className = 'w-full h-auto',
}) => {
  return (
    <svg
      viewBox="0 0 420 290"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Illustrated student notebook showing a regression line, handwritten digit grid, data points, and Python notation"
    >
      {/* Soft pastel backdrop shapes */}
      <rect x="18" y="22" width="384" height="248" rx="22" fill="#F4F9F6" stroke="#DCE4DF" strokeWidth="1.5" />
      <circle cx="72" cy="58" r="24" fill="#E8F6F0" />
      <circle cx="352" cy="226" r="30" fill="#EFF7E4" />

      {/* Subtle grid dots */}
      <g fill="#BCD2C7" opacity="0.55">
        {[46, 70, 94, 118, 142].map((cx) =>
          [214, 232, 250].map((cy) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.4" />),
        )}
      </g>

      {/* Open notebook spine & pages */}
      <g>
        {/* Shadow */}
        <rect x="52" y="64" width="318" height="178" rx="12" fill="#14213D" opacity="0.06" />
        {/* Hard cover */}
        <rect x="46" y="56" width="324" height="176" rx="11" fill="#14213D" />
        {/* Left page */}
        <path
          d="M54 64H205C207.2 64 209 65.8 209 68V221C209 221 178 214 132 214C86 214 54 221 54 221V64Z"
          fill="#FFFFFF"
          stroke="#DCE4DF"
          strokeWidth="1.2"
        />
        {/* Right page */}
        <path
          d="M362 64H213C210.8 64 209 65.8 209 68V221C209 221 240 214 286 214C332 214 362 221 362 221V64Z"
          fill="#FFFFFF"
          stroke="#DCE4DF"
          strokeWidth="1.2"
        />
        {/* Spine crease */}
        <line x1="209" y1="64" x2="209" y2="224" stroke="#DCE4DF" strokeWidth="1.5" />
      </g>

      {/* Left Page: Regression Chart */}
      <g>
        <text x="68" y="84" fill="#52615D" fontSize="8.5" fontFamily="monospace" fontWeight="600">
          y = mx + b
        </text>
        {/* Axes */}
        <line x1="68" y1="184" x2="188" y2="184" stroke="#94A3B8" strokeWidth="1.3" strokeLinecap="round" />
        <line x1="68" y1="98" x2="68" y2="184" stroke="#94A3B8" strokeWidth="1.3" strokeLinecap="round" />
        {/* Data points */}
        {[
          [82, 168],
          [98, 152],
          [116, 156],
          [132, 134],
          [148, 128],
          [164, 114],
          [178, 119],
        ].map(([x, y], idx) => (
          <circle
            key={idx}
            cx={x}
            cy={y}
            r="4"
            fill={idx % 2 === 0 ? '#086B57' : '#94C66A'}
            stroke="#FFFFFF"
            strokeWidth="1.3"
          />
        ))}
        {/* Regression line */}
        <line
          x1="74"
          y1="172"
          x2="184"
          y2="108"
          stroke="#14213D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Subtle residuals */}
        <line x1="98" y1="152" x2="98" y2="158" stroke="#086B57" strokeWidth="1" strokeDasharray="2 2" />
        <line x1="116" y1="156" x2="116" y2="147" stroke="#086B57" strokeWidth="1" strokeDasharray="2 2" />
        <line x1="164" y1="114" x2="164" y2="120" stroke="#086B57" strokeWidth="1" strokeDasharray="2 2" />
      </g>

      {/* Right Page: Handwritten digit grid + Python note */}
      <g>
        <text x="228" y="84" fill="#52615D" fontSize="8.5" fontFamily="monospace" fontWeight="600">
          DIGIT SAMPLE
        </text>
        {/* 5x5 pixel digit '3' */}
        <g transform="translate(228, 94)">
          <rect x="0" y="0" width="52" height="52" rx="6" fill="#F9FAF7" stroke="#DCE4DF" strokeWidth="1.2" />
          {[
            [1, 0], [2, 0], [3, 0],
            [3, 1],
            [1, 2], [2, 2], [3, 2],
            [3, 3],
            [1, 4], [2, 4], [3, 4],
          ].map(([c, r], idx) => (
            <rect
              key={idx}
              x={6 + c * 8}
              y={6 + r * 8}
              width="7"
              height="7"
              rx="1.5"
              fill={idx % 3 === 0 ? '#086B57' : '#14213D'}
            />
          ))}
        </g>

        {/* Connected neural mini-nodes next to digit */}
        <g stroke="#BCD2C7" strokeWidth="1.3">
          <line x1="296" y1="106" x2="322" y2="112" />
          <line x1="296" y1="120" x2="322" y2="112" />
          <line x1="296" y1="134" x2="322" y2="128" />
          <line x1="296" y1="120" x2="322" y2="128" />
          <line x1="322" y1="112" x2="346" y2="120" />
          <line x1="322" y1="128" x2="346" y2="120" />
        </g>
        {[106, 120, 134].map((cy) => (
          <circle key={cy} cx="296" cy={cy} r="4.5" fill="#E8F6F0" stroke="#086B57" strokeWidth="1.4" />
        ))}
        {[112, 128].map((cy) => (
          <circle key={cy} cx="322" cy={cy} r="4.5" fill="#EFF7E4" stroke="#5A8F32" strokeWidth="1.4" />
        ))}
        <circle cx="346" cy="120" r="6" fill="#086B57" />

        {/* Python mini snippet */}
        <rect x="228" y="158" width="120" height="40" rx="6" fill="#F4F9F6" stroke="#DCE4DF" strokeWidth="1.2" />
        <text x="236" y="174" fill="#086B57" fontSize="8.5" fontFamily="monospace" fontWeight="600">
          model.fit(X, y)
        </text>
        <text x="236" y="189" fill="#52615D" fontSize="8.5" fontFamily="monospace">
          pred → 3  (97%)
        </text>
      </g>

      {/* Floating prediction chip */}
      <g transform="translate(260, 28)">
        <rect x="0" y="0" width="128" height="28" rx="14" fill="#FFFFFF" stroke="#BCD2C7" strokeWidth="1.4" />
        <circle cx="16" cy="14" r="5" fill="#94C66A" />
        <text x="28" y="17.5" fill="#14213D" fontSize="9" fontFamily="monospace" fontWeight="700">
          Ready to learn
        </text>
      </g>
    </svg>
  );
};
