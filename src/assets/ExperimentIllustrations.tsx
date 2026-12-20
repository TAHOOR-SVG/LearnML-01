import React from 'react';

export const MovieExperimentSvg: React.FC<{ className?: string }> = ({
  className = 'w-full h-40',
}) => (
  <svg
    viewBox="0 0 320 160"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Illustration of movies represented as feature vectors compared by angle using cosine similarity"
  >
    <rect
      x="1"
      y="1"
      width="318"
      height="158"
      rx="10"
      className="fill-slate-50 stroke-slate-200"
    />
    {/* Coordinate axes */}
    <line
      x1="44"
      y1="132"
      x2="288"
      y2="132"
      className="stroke-slate-300"
      strokeWidth="1.25"
    />
    <line
      x1="44"
      y1="132"
      x2="44"
      y2="24"
      className="stroke-slate-300"
      strokeWidth="1.25"
    />
    {/* Cosine angle arc */}
    <path
      d="M 102 104 A 62 62 0 0 1 112 120"
      className="stroke-[#0D9488]"
      strokeWidth="2"
      strokeLinecap="round"
    />
    {/* Vector A: Selected Film */}
    <line
      x1="44"
      y1="132"
      x2="188"
      y2="46"
      className="stroke-[#2563EB]"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="188" cy="46" r="5" className="fill-[#2563EB]" />
    {/* Vector B: Candidate Match */}
    <line
      x1="44"
      y1="132"
      x2="246"
      y2="78"
      className="stroke-[#0D9488]"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="246" cy="78" r="5" className="fill-[#0D9488]" />
    {/* Vector C: Unrelated Film */}
    <line
      x1="44"
      y1="132"
      x2="92"
      y2="34"
      className="stroke-slate-400"
      strokeWidth="1.75"
      strokeDasharray="4 4"
      strokeLinecap="round"
    />
    <circle cx="92" cy="34" r="4" className="fill-slate-400" />
    {/* Clean labels */}
    <rect
      x="196"
      y="30"
      width="82"
      height="22"
      rx="5"
      className="fill-white stroke-slate-200"
    />
    <text
      x="204"
      y="45"
      className="fill-[#0F172A] text-[10px] font-medium"
    >
      Selected Film
    </text>
    <rect
      x="204"
      y="90"
      width="92"
      height="22"
      rx="5"
      className="fill-white stroke-slate-200"
    />
    <text
      x="212"
      y="105"
      className="fill-[#0D9488] text-[10px] font-medium"
    >
      Small Angle = Match
    </text>
    <text
      x="122"
      y="112"
      className="fill-[#0D9488] text-[10px] font-mono"
    >
      cos(θ)
    </text>
  </svg>
);

export const SpamExperimentSvg: React.FC<{ className?: string }> = ({
  className = 'w-full h-40',
}) => (
  <svg
    viewBox="0 0 320 160"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Illustration of a message split into weighted word tokens scored by Naive Bayes"
  >
    <rect
      x="1"
      y="1"
      width="318"
      height="158"
      rx="10"
      className="fill-slate-50 stroke-slate-200"
    />
    {/* Input message block */}
    <rect
      x="20"
      y="30"
      width="86"
      height="100"
      rx="8"
      className="fill-white stroke-slate-200"
    />
    <rect x="30" y="44" width="54" height="8" rx="2" className="fill-slate-300" />
    <rect x="30" y="60" width="64" height="8" rx="2" className="fill-[#2563EB]/30" />
    <rect x="30" y="76" width="46" height="8" rx="2" className="fill-slate-300" />
    <rect x="30" y="92" width="58" height="8" rx="2" className="fill-amber-500/40" />
    <text x="30" y="118" className="fill-slate-500 text-[9px] font-mono">
      Raw Text
    </text>

    {/* Connectors to TF-IDF Tokens */}
    <path d="M106 64H132" className="stroke-slate-300" strokeWidth="1.5" />
    <path d="M106 96H132" className="stroke-slate-300" strokeWidth="1.5" />

    {/* Token weight bars */}
    <rect
      x="132"
      y="36"
      width="86"
      height="88"
      rx="8"
      className="fill-white stroke-slate-200"
    />
    <text x="142" y="54" className="fill-slate-600 text-[9px] font-mono">
      TF-IDF Weights
    </text>
    <rect x="142" y="64" width="64" height="6" rx="3" className="fill-amber-500" />
    <rect x="142" y="78" width="40" height="6" rx="3" className="fill-slate-300" />
    <rect x="142" y="92" width="54" height="6" rx="3" className="fill-[#0D9488]" />
    <rect x="142" y="106" width="28" height="6" rx="3" className="fill-slate-300" />

    {/* Bayes output nodes */}
    <path d="M218 66L242 54" className="stroke-slate-300" strokeWidth="1.5" />
    <path d="M218 94L242 106" className="stroke-slate-300" strokeWidth="1.5" />

    <rect
      x="242"
      y="38"
      width="58"
      height="32"
      rx="6"
      className="fill-amber-50 stroke-amber-300"
    />
    <text x="255" y="58" className="fill-amber-800 text-[10px] font-semibold">
      Spam
    </text>

    <rect
      x="242"
      y="90"
      width="58"
      height="32"
      rx="6"
      className="fill-teal-50 stroke-teal-300"
    />
    <text x="258" y="110" className="fill-teal-800 text-[10px] font-semibold">
      Safe
    </text>
  </svg>
);

export const DigitExperimentSvg: React.FC<{ className?: string }> = ({
  className = 'w-full h-40',
}) => {
  // 5x5 simplified pixel preview of digit "3"
  const grid = [
    0, 1, 1, 1, 0,
    0, 0, 0, 1, 0,
    0, 1, 1, 1, 0,
    0, 0, 0, 1, 0,
    0, 1, 1, 1, 0,
  ];
  return (
    <svg
      viewBox="0 0 320 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Illustration of a 28x28 pixel grid connected through neural network nodes to digit class scores"
    >
      <rect
        x="1"
        y="1"
        width="318"
        height="158"
        rx="10"
        className="fill-slate-50 stroke-slate-200"
      />
      {/* Pixel matrix */}
      <g transform="translate(26, 38)">
        {grid.map((cell, idx) => {
          const row = Math.floor(idx / 5);
          const col = idx % 5;
          return (
            <rect
              key={idx}
              x={col * 16}
              y={row * 16}
              width="14"
              height="14"
              rx="2"
              className={
                cell
                  ? 'fill-[#2563EB]'
                  : 'fill-white stroke-slate-200'
              }
            />
          );
        })}
      </g>
      <text x="34" y="134" className="fill-slate-500 text-[9px] font-mono">
        28x28 Grid
      </text>

      {/* Hidden layer nodes */}
      {[42, 68, 94, 120].map((y, i) => (
        <g key={i}>
          <line
            x1="108"
            y1="78"
            x2="162"
            y2={y}
            className="stroke-slate-300"
            strokeWidth="1.25"
          />
          <line
            x1="176"
            y1={y}
            x2="226"
            y2="56"
            className="stroke-slate-300"
            strokeWidth="1.1"
          />
          <line
            x1="176"
            y1={y}
            x2="226"
            y2="82"
            className="stroke-slate-300"
            strokeWidth="1.1"
          />
          <line
            x1="176"
            y1={y}
            x2="226"
            y2="108"
            className="stroke-slate-300"
            strokeWidth="1.1"
          />
          <circle
            cx="168"
            cy={y}
            r="7"
            className="fill-white stroke-[#2563EB]"
            strokeWidth="2"
          />
        </g>
      ))}

      {/* Output probability bars */}
      <rect
        x="226"
        y="36"
        width="72"
        height="88"
        rx="8"
        className="fill-white stroke-slate-200"
      />
      <text x="236" y="54" className="fill-slate-500 text-[9px] font-mono">
        0–9 Scores
      </text>
      <text x="236" y="72" className="fill-[#0F172A] text-[10px] font-mono">
        3
      </text>
      <rect x="248" y="65" width="40" height="7" rx="3" className="fill-[#0D9488]" />
      <text x="236" y="90" className="fill-slate-500 text-[10px] font-mono">
        8
      </text>
      <rect x="248" y="83" width="16" height="7" rx="3" className="fill-slate-300" />
      <text x="236" y="108" className="fill-slate-500 text-[10px] font-mono">
        5
      </text>
      <rect x="248" y="101" width="10" height="7" rx="3" className="fill-slate-300" />
    </svg>
  );
};
