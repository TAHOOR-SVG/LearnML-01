import React from 'react';

export type BittyExpression =
  | 'happy'
  | 'winking'
  | 'thinking'
  | 'curious'
  | 'celebrating'
  | 'encouraging'
  | 'confused'
  | 'sleeping';

export type BittyAnimation =
  | 'none'
  | 'blink'
  | 'float'
  | 'bounce'
  | 'sparkle'
  | 'turn'
  | 'celebrate';

export interface BittyMascotProps {
  expression?: BittyExpression;
  animation?: BittyAnimation;
  size?: number | string;
  className?: string;
  showSparkles?: boolean;
  /**
   * When true and expression === 'winking' and animation === 'none', renders the
   * pixel-exact extracted raster mascot asset from the official Learnbit logo.
   */
  useRasterDefault?: boolean;
  label?: string;
}

const ANIMATION_CLASS: Record<BittyAnimation, string> = {
  none: '',
  blink: 'bitty-anim-blink',
  float: 'bitty-anim-float',
  bounce: 'bitty-anim-bounce',
  sparkle: 'bitty-anim-sparkle',
  turn: 'bitty-anim-turn',
  celebrate: 'bitty-anim-celebrate',
};

const NAMED_SIZE: Record<string, number> = {
  xs: 24,
  sm: 32,
  md: 48,
  lg: 64,
  xl: 96,
};

export const BittyMascot: React.FC<BittyMascotProps> = ({
  expression = 'winking',
  animation = 'none',
  size = 64,
  className = '',
  showSparkles = true,
  useRasterDefault = false,
  label,
}) => {
  const numericSize =
    typeof size === 'number' ? size : NAMED_SIZE[size];
  const resolvedWidth = numericSize ?? size;
  const animClass = ANIMATION_CLASS[animation];
  const ariaProps = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };

  if (useRasterDefault && expression === 'winking' && animation === 'none') {
    return (
      <img
        src="/assets/brand/bitty-mascot.png"
        alt={label ?? ''}
        width={numericSize}
        height={numericSize}
        style={{ width: resolvedWidth, height: 'auto' }}
        className={`object-contain select-none ${className}`}
        draggable={false}
        {...(label ? {} : { 'aria-hidden': true })}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 220 200"
      width={numericSize ?? size}
      height={numericSize ? Math.round((numericSize * 200) / 220) : undefined}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none shrink-0 ${animClass} ${className}`}
      {...ariaProps}
    >
      {/* Sparkle cluster (matches official logo pixel trail) */}
      {showSparkles && expression !== 'sleeping' && (
        <g className={animation === 'sparkle' || animation === 'celebrate' ? 'bitty-sparkles-pulse' : ''}>
          <path
            d="M112 10 L116.5 22.5 L129 27 L116.5 31.5 L112 44 L107.5 31.5 L95 27 L107.5 22.5 Z"
            fill="#C1FA48"
          />
          <rect x="126" y="49" width="7" height="7" rx="1" fill="#6842FA" />
          <rect x="139" y="34" width="12" height="12" rx="1.5" fill="#6842FA" />
          <rect x="157" y="12" width="18" height="18" rx="2.5" fill="#6842FA" />
          {expression === 'celebrating' && (
            <>
              <path
                d="M42 28 L44.5 35 L51.5 37.5 L44.5 40 L42 47 L39.5 40 L32.5 37.5 L39.5 35 Z"
                fill="#C1FA48"
              />
              <rect x="24" y="54" width="8" height="8" rx="1.5" fill="#6842FA" />
            </>
          )}
        </g>
      )}

      {/* Confused pixel question accent */}
      {expression === 'confused' && (
        <g>
          <rect x="166" y="26" width="8" height="8" rx="1.5" fill="#6842FA" />
          <rect x="174" y="34" width="8" height="8" rx="1.5" fill="#6842FA" />
          <rect x="166" y="42" width="8" height="8" rx="1.5" fill="#6842FA" />
          <rect x="166" y="54" width="8" height="8" rx="1.5" fill="#C1FA48" stroke="#141329" strokeWidth="2" />
        </g>
      )}

      {/* Bitty open pixel-book body with gentle brand tilt */}
      <g transform="translate(110 120) rotate(-4.5) translate(-110 -120)">
        {/* Electric Violet lower cover / binding */}
        <path
          d="M28 148 L28 164 C52 161 84 168 104 181 L110 185 L116 181 C136 168 168 161 192 164 L192 148 C168 145 136 152 110 168 C84 152 52 145 28 148 Z"
          fill="#6842FA"
          stroke="#141329"
          strokeWidth="8"
          strokeLinejoin="round"
        />

        {/* Neon Lime open pages with stepped pixel top corners */}
        <path
          d="M46 62 H74 C89 62 102 68 110 77 C118 68 131 62 146 62 H174 V72 H184 V83 H193 V148 C168 145 136 152 110 168 C84 152 52 145 27 148 V83 H36 V72 H46 Z"
          fill="#C1FA48"
          stroke="#141329"
          strokeWidth="8"
          strokeLinejoin="round"
        />

        {/* Center spine line */}
        <path
          d="M110 77 V167"
          stroke="#141329"
          strokeWidth="7"
          strokeLinecap="round"
        />

        {/* Facial Expressions */}
        {expression === 'winking' && (
          <g>
            <g className={animation === 'blink' ? 'bitty-eye-blink' : ''}>
              <ellipse cx="76" cy="105" rx="9.5" ry="13.5" fill="#141329" />
              <circle cx="73" cy="99.5" r="4" fill="#FFFFFF" />
            </g>
            <path
              d="M152 95 L132 106 L152 116"
              stroke="#141329"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M86 125 C94 126 124 126 134 125 C136 143 124 154 110 154 C96 154 84 143 86 125 Z"
              fill="#141329"
            />
            <path
              d="M96 141 C102 135 118 135 124 141 C121 149 116 152 110 152 C104 152 99 149 96 141 Z"
              fill="#6842FA"
            />
          </g>
        )}

        {expression === 'happy' && (
          <g>
            <g className={animation === 'blink' ? 'bitty-eye-blink' : ''}>
              <ellipse cx="76" cy="104" rx="9.5" ry="13" fill="#141329" />
              <circle cx="73" cy="99" r="3.8" fill="#FFFFFF" />
              <ellipse cx="144" cy="104" rx="9.5" ry="13" fill="#141329" />
              <circle cx="141" cy="99" r="3.8" fill="#FFFFFF" />
            </g>
            <path
              d="M87 125 C96 126 124 126 133 125 C135 142 124 153 110 153 C96 153 85 142 87 125 Z"
              fill="#141329"
            />
            <path
              d="M97 141 C102 135 118 135 123 141 C120 148 115 151 110 151 C105 151 100 148 97 141 Z"
              fill="#6842FA"
            />
          </g>
        )}

        {expression === 'curious' && (
          <g>
            <g className={animation === 'blink' ? 'bitty-eye-blink' : ''}>
              <ellipse cx="75" cy="103" rx="10" ry="14" fill="#141329" />
              <circle cx="72" cy="97.5" r="4.2" fill="#FFFFFF" />
              <ellipse cx="143" cy="105" rx="8.5" ry="11.5" fill="#141329" />
              <circle cx="140.5" cy="100.5" r="3.4" fill="#FFFFFF" />
            </g>
            <path
              d="M96 129 C103 136 117 136 124 129"
              stroke="#141329"
              strokeWidth="7"
              strokeLinecap="round"
            />
          </g>
        )}

        {expression === 'thinking' && (
          <g>
            <path d="M64 87 L86 84" stroke="#141329" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M134 83 L156 88" stroke="#141329" strokeWidth="5.5" strokeLinecap="round" />
            <ellipse cx="78" cy="103" rx="8.5" ry="11.5" fill="#141329" />
            <circle cx="80" cy="98" r="3.5" fill="#FFFFFF" />
            <ellipse cx="144" cy="103" rx="8.5" ry="11.5" fill="#141329" />
            <circle cx="146" cy="98" r="3.5" fill="#FFFFFF" />
            <circle cx="115" cy="133" r="7" fill="#141329" />
          </g>
        )}

        {expression === 'celebrating' && (
          <g>
            <path
              d="M64 109 C68 96 84 96 88 109"
              stroke="#141329"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M132 109 C136 96 152 96 156 109"
              stroke="#141329"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M84 124 C95 126 125 126 136 124 C138 144 125 156 110 156 C95 156 82 144 84 124 Z"
              fill="#141329"
            />
            <path
              d="M95 142 C101 135 119 135 125 142 C121 151 116 154 110 154 C104 154 99 151 95 142 Z"
              fill="#6842FA"
            />
          </g>
        )}

        {expression === 'encouraging' && (
          <g>
            <g className={animation === 'blink' ? 'bitty-eye-blink' : ''}>
              <ellipse cx="76" cy="104" rx="9" ry="12" fill="#141329" />
              <circle cx="73" cy="99" r="3.6" fill="#FFFFFF" />
              <ellipse cx="144" cy="104" rx="9" ry="12" fill="#141329" />
              <circle cx="141" cy="99" r="3.6" fill="#FFFFFF" />
            </g>
            <path
              d="M90 129 C101 140 119 140 130 129"
              stroke="#141329"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {expression === 'confused' && (
          <g>
            <path d="M64 89 L88 94" stroke="#141329" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M132 92 L156 85" stroke="#141329" strokeWidth="5.5" strokeLinecap="round" />
            <ellipse cx="76" cy="108" rx="7.5" ry="9" fill="#141329" />
            <circle cx="73.5" cy="104.5" r="2.8" fill="#FFFFFF" />
            <ellipse cx="144" cy="105" rx="9.5" ry="12.5" fill="#141329" />
            <circle cx="141.5" cy="100.5" r="3.8" fill="#FFFFFF" />
            <path
              d="M92 135 C98 128 104 128 110 134 C116 140 122 140 128 133"
              stroke="#141329"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {expression === 'sleeping' && (
          <g>
            <path
              d="M64 106 C68 116 84 116 88 106"
              stroke="#141329"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M132 106 C136 116 152 116 156 106"
              stroke="#141329"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <circle cx="110" cy="133" r="5.5" fill="#141329" />
          </g>
        )}
      </g>
    </svg>
  );
};
