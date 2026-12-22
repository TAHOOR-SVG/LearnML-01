import React from 'react';

interface IllustrationProps {
  className?: string;
}

/**
 * Hero editorial illustration: soft mint dotted backdrop, slightly tilted graph-paper
 * sheet with a hand-drawn digit and pencil, curved arrow, and pixelated "What AI sees" card.
 * Animates sequentially via CSS keyframes and replays cleanly whenever `replayKey` increments.
 */
export const HeroStationeryIllustration: React.FC<{
  className?: string;
  pixels?: number[];
  prediction?: number;
  confidencePct?: number;
  replayKey?: number;
}> = ({
  className = 'w-full h-auto',
  pixels,
  prediction = 7,
  confidencePct = 98,
  replayKey = 0,
}) => {
  const previewGrid: number[] = React.useMemo(() => {
    if (pixels && pixels.length === 784) {
      const cells: number[] = [];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          let sum = 0;
          for (let dy = 0; dy < 4; dy++) {
            for (let dx = 0; dx < 4; dx++) {
              sum += pixels[(r * 4 + dy) * 28 + (c * 4 + dx)];
            }
          }
          cells.push(sum / 16 / 255);
        }
      }
      return cells;
    }
    return [
      0, 0, 0, 0, 0, 0, 0,
      0, 1, 1, 1, 1, 1, 0,
      0, 0, 0, 0, 0.85, 0.9, 0,
      0, 0, 0, 0.8, 0.95, 0, 0,
      0, 0, 0.85, 0.9, 0, 0, 0,
      0, 0, 0.95, 0.4, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0,
    ];
  }, [pixels]);

  return (
    <svg
      key={replayKey}
      viewBox="0 0 460 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Hand-drawn illustration showing your handwritten drawing on graph paper transformed into a pixelated grid that AI recognizes"
    >
      <defs>
        <pattern id="hero-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.15" fill="#BCD2C7" />
        </pattern>
        <pattern id="sheet-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#E4ECE8" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Mint rounded card backdrop */}
      <rect x="8" y="8" width="444" height="344" rx="22" fill="#E8F6F0" stroke="#BCD2C7" strokeWidth="1.5" />
      <rect x="20" y="20" width="420" height="320" rx="16" fill="url(#hero-dots)" />

      {/* Stage 1: Left tilted graph paper with drawn digit */}
      <g className="anim-fade-lift" style={{ animationDelay: '60ms' }}>
        <g transform="translate(42, 62) rotate(-3)">
          <rect x="4" y="6" width="162" height="196" rx="14" fill="#BCD2C7" opacity="0.45" />
          <rect x="0" y="0" width="162" height="196" rx="14" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.75" />
          <rect x="10" y="10" width="142" height="176" rx="8" fill="url(#sheet-grid)" />
          <line x1="28" y1="10" x2="28" y2="186" stroke="#F4B6B6" strokeWidth="1.25" />

          {/* Stage 2: Handwritten stroke draws smoothly */}
          <path
            d="M 52 54 C 76 52, 98 51, 120 53 C 102 82, 84 116, 74 152"
            stroke="#14213D"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="anim-draw-stroke"
            style={{ animationDelay: '280ms' }}
          />
          <path
            d="M 52 54 C 76 52, 98 51, 120 53 C 102 82, 84 116, 74 152"
            stroke="#086B57"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.35"
            className="anim-draw-stroke"
            style={{ animationDelay: '330ms' }}
          />
        </g>
      </g>

      {/* Cute yellow pencil resting near paper */}
      <g className="anim-fade-lift" style={{ animationDelay: '320ms' }}>
        <g transform="translate(154, 214) rotate(-28)">
          <rect x="0" y="0" width="64" height="14" rx="3" fill="#FDE047" stroke="#14213D" strokeWidth="1.5" />
          <rect x="-10" y="0" width="11" height="14" rx="3" fill="#FDA4AF" stroke="#14213D" strokeWidth="1.5" />
          <rect x="0" y="0" width="5" height="14" fill="#DCE4DF" stroke="#14213D" strokeWidth="1.2" />
          <polygon points="64,0 78,7 64,14" fill="#FDE68A" stroke="#14213D" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="73,4.5 78,7 73,9.5" fill="#14213D" />
        </g>
      </g>

      {/* Label: Your drawing */}
      <g className="anim-fade-lift" style={{ animationDelay: '480ms' }}>
        <rect x="64" y="276" width="118" height="30" rx="8" fill="#FFFFFF" stroke="#BCD2C7" strokeWidth="1.25" />
        <text x="123" y="295" textAnchor="middle" fill="#14213D" fontSize="12" fontWeight="700" fontFamily="Manrope Variable, sans-serif">
          Your drawing
        </text>
      </g>

      {/* Stage 3: Curved dashed editorial arrow between drawing & pixel grid */}
      <g className="anim-arrow-reveal" style={{ animationDelay: '780ms' }}>
        <path
          d="M 214 146 C 234 118, 260 118, 276 142"
          stroke="#086B57"
          strokeWidth="2.2"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
        <path
          d="M 269 138 L 278 144 L 277 132"
          stroke="#086B57"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Stage 4: Right Pixelated representation & prediction badge */}
      <g className="anim-fade-lift" style={{ animationDelay: '980ms' }}>
        <g transform="translate(278, 74) rotate(2)">
          <rect x="4" y="6" width="144" height="168" rx="14" fill="#BCD2C7" opacity="0.45" />
          <rect x="0" y="0" width="144" height="168" rx="14" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.75" />
          <text x="16" y="24" fill="#52615D" fontSize="10" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
            28×28 PIXELS
          </text>
          <g transform="translate(18, 34)">
            {previewGrid.map((val, idx) => {
              const row = Math.floor(idx / 7);
              const col = idx % 7;
              const active = val > 0.14;
              return (
                <rect
                  key={`${replayKey}-${idx}`}
                  x={col * 15.5}
                  y={row * 15.5}
                  width="13.5"
                  height="13.5"
                  rx="3"
                  fill={active ? '#086B57' : '#F2F6F3'}
                  fillOpacity={active ? Math.max(0.35, Math.min(1, val)) : 1}
                  stroke={active ? '#075447' : '#DCE4DF'}
                  strokeWidth="0.8"
                  className="anim-pop-in"
                  style={{
                    transformOrigin: `${col * 15.5 + 6.75}px ${row * 15.5 + 6.75}px`,
                    animationDelay: `${1120 + idx * 12}ms`,
                  }}
                />
              );
            })}
          </g>
          <text x="18" y="154" fill="#14213D" fontSize="12" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
            Guess: {prediction} ({confidencePct}%)
          </text>
        </g>
      </g>

      {/* Stage 5: Lime checkmark badge pops */}
      <g
        className="anim-pop-in"
        style={{ transformOrigin: '412px 74px', animationDelay: '1750ms' }}
      >
        <g transform="translate(394, 56)">
          <circle cx="18" cy="18" r="18" fill="#C4EF91" stroke="#14213D" strokeWidth="1.75" />
          <path
            d="M 11 18.5 L 15.8 23 L 25.5 13"
            stroke="#143A25"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {/* Label: What AI sees */}
      <g className="anim-fade-lift" style={{ animationDelay: '1260ms' }}>
        <rect x="292" y="276" width="118" height="30" rx="8" fill="#FFFFFF" stroke="#BCD2C7" strokeWidth="1.25" />
        <text x="351" y="295" textAnchor="middle" fill="#086B57" fontSize="12" fontWeight="700" fontFamily="Manrope Variable, sans-serif">
          What AI sees
        </text>
      </g>
    </svg>
  );
};

export const DigitExperimentSvg: React.FC<IllustrationProps> = ({
  className = 'w-full h-40',
}) => {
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
      aria-label="Handwritten digit grid mapped through neural network weights to digit probabilities"
    >
      <rect x="1" y="1" width="318" height="158" rx="14" fill="#E8F6F0" stroke="#BCD2C7" />
      {/* Pixel matrix card */}
      <rect x="18" y="22" width="96" height="116" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.3" />
      <g transform="translate(29, 34)">
        {grid.map((cell, idx) => {
          const row = Math.floor(idx / 5);
          const col = idx % 5;
          return (
            <rect
              key={idx}
              x={col * 15}
              y={row * 15}
              width="13"
              height="13"
              rx="2.5"
              fill={cell ? '#086B57' : '#F4F7F4'}
              stroke={cell ? '#075447' : '#DCE4DF'}
              strokeWidth="0.7"
            />
          );
        })}
      </g>
      <text x="66" y="127" textAnchor="middle" fill="#52615D" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        28×28 pixels
      </text>

      {/* Curved arrows & hidden layer dots */}
      {[42, 68, 94, 120].map((y, i) => (
        <g key={i}>
          <line x1="114" y1="80" x2="160" y2={y} stroke="#BCD2C7" strokeWidth="1.3" />
          <line x1="174" y1={y} x2="218" y2="56" stroke="#BCD2C7" strokeWidth="1.1" />
          <line x1="174" y1={y} x2="218" y2="82" stroke="#BCD2C7" strokeWidth="1.1" />
          <line x1="174" y1={y} x2="218" y2="108" stroke="#BCD2C7" strokeWidth="1.1" />
          <circle cx="167" cy={y} r="6.5" fill="#FFFFFF" stroke="#086B57" strokeWidth="1.8" />
        </g>
      ))}

      {/* Output probability bars */}
      <rect x="218" y="30" width="84" height="100" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.3" />
      <text x="228" y="48" fill="#52615D" fontSize="9" fontFamily="IBM Plex Mono, monospace">
        0–9 SCORES
      </text>
      <text x="228" y="69" fill="#14213D" fontSize="11" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
        3
      </text>
      <rect x="242" y="61" width="48" height="8" rx="4" fill="#C4EF91" stroke="#94C66A" />
      <text x="228" y="90" fill="#52615D" fontSize="10" fontFamily="IBM Plex Mono, monospace">
        8
      </text>
      <rect x="242" y="83" width="20" height="7" rx="3.5" fill="#DCE4DF" />
      <text x="228" y="110" fill="#52615D" fontSize="10" fontFamily="IBM Plex Mono, monospace">
        5
      </text>
      <rect x="242" y="103" width="12" height="7" rx="3.5" fill="#DCE4DF" />
    </svg>
  );
};

export const SpamExperimentSvg: React.FC<IllustrationProps> = ({
  className = 'w-full h-40',
}) => (
  <svg
    viewBox="0 0 320 160"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Illustration of SMS text words being weighed as spam or safe clues"
  >
    <rect x="1" y="1" width="318" height="158" rx="14" fill="#FFF0E3" stroke="#E8C5AB" />
    {/* SMS Speech / Envelope card */}
    <rect x="18" y="24" width="102" height="112" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.3" />
    <text x="28" y="42" fill="#52615D" fontSize="9" fontFamily="IBM Plex Mono, monospace">
      MESSAGE
    </text>
    <rect x="28" y="52" width="76" height="18" rx="5" fill="#FFF0E3" stroke="#E8C5AB" />
    <text x="66" y="64" textAnchor="middle" fill="#B45309" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
      FREE PRIZE
    </text>
    <rect x="28" y="78" width="80" height="18" rx="5" fill="#E8F6F0" stroke="#BCD2C7" />
    <text x="68" y="90" textAnchor="middle" fill="#086B57" fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
      study group
    </text>
    <rect x="28" y="106" width="60" height="7" rx="3.5" fill="#DCE4DF" />
    <rect x="28" y="119" width="44" height="7" rx="3.5" fill="#DCE4DF" />

    {/* Connecting arrows */}
    <path d="M 122 61 L 146 61" stroke="#14213D" strokeWidth="1.4" strokeDasharray="3 3" />
    <path d="M 122 87 L 146 87" stroke="#14213D" strokeWidth="1.4" strokeDasharray="3 3" />

    {/* TF-IDF Weight Card */}
    <rect x="148" y="32" width="80" height="96" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.3" />
    <text x="158" y="50" fill="#52615D" fontSize="9" fontFamily="IBM Plex Mono, monospace">
      CLUE WEIGHT
    </text>
    <rect x="158" y="60" width="58" height="8" rx="4" fill="#F59E0B" />
    <rect x="158" y="76" width="32" height="8" rx="4" fill="#DCE4DF" />
    <rect x="158" y="92" width="52" height="8" rx="4" fill="#086B57" />
    <rect x="158" y="108" width="24" height="8" rx="4" fill="#DCE4DF" />

    {/* Output Pills */}
    <rect x="242" y="36" width="60" height="36" rx="9" fill="#FCEBF2" stroke="#14213D" strokeWidth="1.3" />
    <text x="272" y="58" textAnchor="middle" fill="#B91C1C" fontSize="11" fontWeight="800" fontFamily="Manrope Variable, sans-serif">
      Spam
    </text>

    <rect x="242" y="88" width="60" height="36" rx="9" fill="#C4EF91" stroke="#14213D" strokeWidth="1.3" />
    <text x="272" y="110" textAnchor="middle" fill="#143A25" fontSize="11" fontWeight="800" fontFamily="Manrope Variable, sans-serif">
      Safe
    </text>
  </svg>
);

export const MovieExperimentSvg: React.FC<IllustrationProps> = ({
  className = 'w-full h-40',
}) => (
  <svg
    viewBox="0 0 320 160"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Illustration of a clapperboard and connected genre similarity vectors"
  >
    <rect x="1" y="1" width="318" height="158" rx="14" fill="#F0EBFF" stroke="#CEC2EF" />
    {/* Clapperboard icon card */}
    <g transform="translate(22, 34)">
      <rect x="0" y="16" width="84" height="68" rx="9" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.4" />
      <path d="M 0 18 L 84 18 L 84 32 L 0 32 Z" fill="#14213D" />
      <path d="M 10 18 L 22 32 M 30 18 L 42 32 M 50 18 L 62 32 M 70 18 L 82 32" stroke="#F0EBFF" strokeWidth="2.5" />
      <circle cx="42" cy="58" r="13" fill="#F0EBFF" stroke="#086B57" strokeWidth="1.5" />
      <polygon points="39,52 49,58 39,64" fill="#086B57" />
    </g>

    {/* Vector comparison canvas */}
    <rect x="122" y="22" width="180" height="116" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.3" />
    <line x1="142" y1="120" x2="284" y2="120" stroke="#DCE4DF" strokeWidth="1.2" />
    <line x1="142" y1="120" x2="142" y2="34" stroke="#DCE4DF" strokeWidth="1.2" />

    <path d="M 178 96 A 42 42 0 0 1 185 107" stroke="#086B57" strokeWidth="2" strokeLinecap="round" />
    <line x1="142" y1="120" x2="232" y2="54" stroke="#14213D" strokeWidth="2.3" strokeLinecap="round" />
    <circle cx="232" cy="54" r="4.5" fill="#14213D" />

    <line x1="142" y1="120" x2="262" y2="76" stroke="#086B57" strokeWidth="2.3" strokeLinecap="round" />
    <circle cx="262" cy="76" r="4.5" fill="#086B57" />

    <rect x="196" y="34" width="66" height="18" rx="5" fill="#F0EBFF" stroke="#CEC2EF" />
    <text x="229" y="46" textAnchor="middle" fill="#14213D" fontSize="9" fontWeight="700">
      Sci-Fi Pick
    </text>
    <rect x="206" y="92" width="82" height="18" rx="5" fill="#C4EF91" stroke="#94C66A" />
    <text x="247" y="104" textAnchor="middle" fill="#143A25" fontSize="9" fontWeight="700">
      94% Cosine Match
    </text>
  </svg>
);

export const KnnExperimentSvg: React.FC<IllustrationProps> = ({
  className = 'w-full h-36',
}) => (
  <svg
    viewBox="0 0 280 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Illustration of K-Nearest Neighbors voting around a white test point"
  >
    <rect x="1" y="1" width="278" height="138" rx="14" fill="#EAF2FF" stroke="#C5D8F5" />
    <rect x="24" y="18" width="232" height="104" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.3" />
    <circle cx="144" cy="70" r="42" fill="#E8F6F0" fillOpacity="0.65" stroke="#086B57" strokeDasharray="4 3" />
    <line x1="144" y1="70" x2="112" y2="54" stroke="#14213D" strokeWidth="1.4" strokeDasharray="3 3" />
    <line x1="144" y1="70" x2="128" y2="96" stroke="#14213D" strokeWidth="1.4" strokeDasharray="3 3" />
    <line x1="144" y1="70" x2="176" y2="58" stroke="#14213D" strokeWidth="1.4" strokeDasharray="3 3" />
    <circle cx="112" cy="54" r="6" fill="#086B57" />
    <circle cx="128" cy="96" r="6" fill="#086B57" />
    <circle cx="78" cy="44" r="5" fill="#086B57" />
    <rect x="171" y="53" width="11" height="11" rx="2.5" fill="#E11D48" />
    <rect x="202" y="84" width="11" height="11" rx="2.5" fill="#E11D48" />
    <circle cx="144" cy="70" r="7.5" fill="#FFFFFF" stroke="#14213D" strokeWidth="2.5" />
  </svg>
);

export const AppleFruitSvg: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <path d="M20 10C20 7 22.5 5 25 4.5" stroke="#5C4033" strokeWidth="2" strokeLinecap="round" />
    <path d="M20.5 8.5C23 6 26.5 6.5 27.5 9C25 10.5 22 10 20.5 8.5Z" fill="#84CC16" stroke="#14213D" strokeWidth="1.2" />
    <path
      d="M20 12C15.5 11.5 10 15 10 22C10 29 14.2 35 18 35C19.3 35 20 34.4 20 34.4C20 34.4 20.7 35 22 35C25.8 35 30 29 30 22C30 15 24.5 11.5 20 12Z"
      fill="#F43F5E"
      stroke="#14213D"
      strokeWidth="1.6"
    />
    <path d="M14 17.5C13.2 19 13 21 13.5 23" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
  </svg>
);

export const OrangeFruitSvg: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <path d="M20 9.5C20 7 21.5 5.5 23.5 5" stroke="#5C4033" strokeWidth="2" strokeLinecap="round" />
    <path d="M20 9C17.5 6.5 14 7 13 9.5C15.5 11 18.5 10.5 20 9Z" fill="#086B57" stroke="#14213D" strokeWidth="1.2" />
    <circle cx="20" cy="23" r="11.5" fill="#FB923C" stroke="#14213D" strokeWidth="1.6" />
    <circle cx="15.5" cy="18.5" r="1" fill="#14213D" opacity="0.35" />
    <circle cx="24" cy="26" r="1" fill="#14213D" opacity="0.35" />
    <circle cx="24.5" cy="19.5" r="1" fill="#14213D" opacity="0.35" />
  </svg>
);

export const QuizIntroSvg: React.FC<IllustrationProps> = ({
  className = 'w-full h-36',
}) => (
  <svg
    viewBox="0 0 280 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Checklist card illustration for the Learnbit knowledge quiz"
  >
    <rect x="1" y="1" width="278" height="138" rx="14" fill="#FFF6D9" stroke="#E5CF8B" />
    <rect x="34" y="18" width="212" height="104" rx="12" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.4" />
    <circle cx="62" cy="46" r="11" fill="#C4EF91" stroke="#14213D" strokeWidth="1.3" />
    <path d="M 57 46 L 60.5 49.5 L 67 42.5" stroke="#143A25" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="84" y="42" width="136" height="8" rx="4" fill="#DCE4DF" />
    <circle cx="62" cy="74" r="11" fill="#E8F6F0" stroke="#086B57" strokeWidth="1.3" />
    <text x="62" y="78" textAnchor="middle" fill="#086B57" fontSize="11" fontWeight="800">?</text>
    <rect x="84" y="70" width="112" height="8" rx="4" fill="#086B57" fillOpacity="0.25" />
    <circle cx="62" cy="100" r="11" fill="#F9FAF7" stroke="#DCE4DF" strokeWidth="1.3" />
    <rect x="84" y="96" width="96" height="8" rx="4" fill="#DCE4DF" />
  </svg>
);

export const EmptyHistorySvg: React.FC<IllustrationProps> = ({
  className = 'w-44 h-32',
}) => (
  <svg
    viewBox="0 0 220 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Empty notebook illustration indicating no saved runs yet"
  >
    <rect x="14" y="14" width="192" height="112" rx="16" fill="#E8F6F0" stroke="#BCD2C7" />
    <rect x="44" y="26" width="132" height="88" rx="10" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.5" />
    <line x1="62" y1="50" x2="158" y2="50" stroke="#DCE4DF" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="62" y1="68" x2="142" y2="68" stroke="#DCE4DF" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="62" y1="86" x2="122" y2="86" stroke="#DCE4DF" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="164" cy="96" r="16" fill="#C4EF91" stroke="#14213D" strokeWidth="1.5" />
    <path d="M 164 89 V 103 M 157 96 H 171" stroke="#143A25" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const NotFoundIllustrationSvg: React.FC<IllustrationProps> = ({
  className = 'w-56 h-40',
}) => (
  <svg
    viewBox="0 0 240 160"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Hand-drawn 404 map illustration"
  >
    <rect x="8" y="8" width="224" height="144" rx="18" fill="#E8F6F0" stroke="#BCD2C7" />
    <rect x="36" y="26" width="168" height="108" rx="12" fill="#FFFFFF" stroke="#14213D" strokeWidth="1.6" />
    <path d="M 60 106 C 92 64, 144 102, 178 58" stroke="#086B57" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" />
    <circle cx="60" cy="106" r="5" fill="#C4EF91" stroke="#14213D" strokeWidth="1.5" />
    <circle cx="178" cy="58" r="7" fill="#FFF0E3" stroke="#14213D" strokeWidth="1.5" />
    <text x="120" y="64" textAnchor="middle" fill="#14213D" fontSize="22" fontWeight="800" fontFamily="IBM Plex Mono, monospace">
      404
    </text>
  </svg>
);
