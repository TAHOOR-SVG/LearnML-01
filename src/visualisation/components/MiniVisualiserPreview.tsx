import React from 'react';
import type { VisualiserSlug } from '../types/visualiser';

interface MiniPreviewProps {
  slug: VisualiserSlug;
  active?: boolean;
}

export const MiniVisualiserPreview: React.FC<MiniPreviewProps> = ({ slug, active = false }) => {
  const pulseStyle = active ? 'transition-transform duration-300 scale-[1.03]' : 'transition-transform duration-300 group-hover:scale-[1.03] group-focus-within:scale-[1.03]';

  return (
    <div
      className="w-full h-28 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] flex items-center justify-center overflow-hidden p-2"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 220 96"
        className={`w-full h-full ${pulseStyle}`}
        role="presentation"
      >
        {/* Subtle coordinate grid backdrop */}
        <path
          d="M20 80 H205 M20 14 V80"
          stroke="#DCE4DF"
          strokeWidth="1.2"
          fill="none"
        />

        {slug === 'linear-regression' ? (
          <>
            <line x1="34" y1="68" x2="188" y2="20" stroke="#086B57" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="56" y1="54" x2="56" y2="61" stroke="#EABBC9" strokeWidth="1.5" strokeDasharray="2 2" />
            <line x1="112" y1="36" x2="112" y2="44" stroke="#EABBC9" strokeWidth="1.5" strokeDasharray="2 2" />
            <line x1="158" y1="31" x2="158" y2="29" stroke="#EABBC9" strokeWidth="1.5" strokeDasharray="2 2" />
            {[
              [36, 70], [56, 54], [82, 56], [112, 36], [134, 41], [158, 31], [182, 21],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="3.6" fill="#14213D" />
            ))}
          </>
        ) : null}

        {slug === 'logistic-regression' ? (
          <>
            <line x1="112" y1="16" x2="112" y2="80" stroke="#086B57" strokeWidth="1.5" strokeDasharray="4 3" />
            <path
              d="M28 74 C 82 74, 96 18, 192 18"
              stroke="#14213D"
              strokeWidth="2.5"
              fill="none"
            />
            {[40, 58, 76, 92].map((x) => (
              <circle key={x} cx={x} cy="72" r="3.5" fill="#B45309" />
            ))}
            {[126, 146, 168, 186].map((x) => (
              <circle key={x} cx={x} cy="20" r="3.5" fill="#086B57" />
            ))}
          </>
        ) : null}

        {slug === 'knn' ? (
          <>
            <circle cx="110" cy="48" r="28" fill="#EAF2FF" stroke="#1E3A8A" strokeWidth="1.3" strokeDasharray="3 3" />
            <line x1="110" y1="48" x2="96" y2="34" stroke="#086B57" strokeWidth="1.4" />
            <line x1="110" y1="48" x2="124" y2="36" stroke="#086B57" strokeWidth="1.4" />
            <line x1="110" y1="48" x2="98" y2="62" stroke="#086B57" strokeWidth="1.4" />
            <circle cx="96" cy="34" r="4" fill="#086B57" />
            <circle cx="124" cy="36" r="4" fill="#086B57" />
            <rect x="94" y="58" width="7" height="7" rx="1.5" fill="#1E3A8A" />
            <circle cx="170" cy="60" r="4" fill="#1E3A8A" />
            <circle cx="52" cy="24" r="4" fill="#086B57" />
            <circle cx="110" cy="48" r="5" fill="#C4EF91" stroke="#14213D" strokeWidth="2" />
          </>
        ) : null}

        {slug === 'decision-tree' ? (
          <>
            <line x1="110" y1="24" x2="66" y2="48" stroke="#94A3B8" strokeWidth="1.6" />
            <line x1="110" y1="24" x2="154" y2="48" stroke="#086B57" strokeWidth="2" />
            <line x1="154" y1="48" x2="132" y2="74" stroke="#94A3B8" strokeWidth="1.6" />
            <line x1="154" y1="48" x2="178" y2="74" stroke="#086B57" strokeWidth="2" />
            <rect x="82" y="12" width="56" height="18" rx="6" fill="#E8F6F0" stroke="#086B57" strokeWidth="1.5" />
            <rect x="44" y="42" width="44" height="16" rx="5" fill="#FFF0E3" stroke="#E8C5AB" strokeWidth="1.3" />
            <rect x="132" y="42" width="44" height="16" rx="5" fill="#E8F6F0" stroke="#086B57" strokeWidth="1.5" />
            <rect x="114" y="68" width="34" height="14" rx="5" fill="#FFFFFF" stroke="#DCE4DF" />
            <rect x="162" y="68" width="34" height="14" rx="5" fill="#C4EF91" stroke="#94C66A" />
          </>
        ) : null}

        {slug === 'random-forest' ? (
          <>
            {[36, 94, 152].map((x, idx) => (
              <g key={x} transform={`translate(${x}, 14)`}>
                <line x1="16" y1="12" x2="6" y2="30" stroke="#64748B" strokeWidth="1.3" />
                <line x1="16" y1="12" x2="26" y2="30" stroke="#086B57" strokeWidth="1.5" />
                <circle cx="16" cy="10" r="6" fill={idx === 1 ? '#C4EF91' : '#E8F6F0'} stroke="#086B57" strokeWidth="1.4" />
                <circle cx="6" cy="32" r="4.5" fill="#FFF0E3" stroke="#E8C5AB" />
                <circle cx="26" cy="32" r="4.5" fill="#086B57" />
              </g>
            ))}
            <rect x="70" y="62" width="80" height="18" rx="7" fill="#C4EF91" stroke="#94C66A" strokeWidth="1.4" />
            <text x="110" y="74" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#143A25">MAJORITY VOTE</text>
          </>
        ) : null}

        {slug === 'k-means' ? (
          <>
            <circle cx="62" cy="36" r="19" fill="#E8F6F0" fillOpacity="0.8" />
            <circle cx="152" cy="30" r="18" fill="#EAF2FF" fillOpacity="0.8" />
            <circle cx="122" cy="64" r="16" fill="#FFF0E3" fillOpacity="0.8" />
            {[[52, 34], [64, 28], [72, 42]].map(([x, y], i) => <circle key={`a${i}`} cx={x} cy={y} r="3" fill="#086B57" />)}
            {[[144, 28], [160, 24], [156, 38]].map(([x, y], i) => <circle key={`b${i}`} cx={x} cy={y} r="3" fill="#1E3A8A" />)}
            {[[114, 62], [128, 68], [120, 56]].map(([x, y], i) => <circle key={`c${i}`} cx={x} cy={y} r="3" fill="#B45309" />)}
            <path d="M58 32 L66 40 M66 32 L58 40" stroke="#14213D" strokeWidth="2.2" />
            <path d="M148 26 L156 34 M156 26 L148 34" stroke="#14213D" strokeWidth="2.2" />
            <path d="M118 60 L126 68 M126 60 L118 68" stroke="#14213D" strokeWidth="2.2" />
          </>
        ) : null}

        {slug === 'svm' ? (
          <>
            <line x1="64" y1="80" x2="156" y2="14" stroke="#14213D" strokeWidth="2.3" />
            <line x1="46" y1="80" x2="138" y2="14" stroke="#086B57" strokeWidth="1.3" strokeDasharray="3 3" />
            <line x1="82" y1="80" x2="174" y2="14" stroke="#086B57" strokeWidth="1.3" strokeDasharray="3 3" />
            <circle cx="88" cy="50" r="5" fill="#C4EF91" stroke="#14213D" strokeWidth="1.8" />
            <circle cx="136" cy="40" r="5" fill="#FFF0E3" stroke="#14213D" strokeWidth="1.8" />
            <circle cx="56" cy="28" r="3.5" fill="#086B57" />
            <circle cx="70" cy="36" r="3.5" fill="#086B57" />
            <circle cx="160" cy="64" r="3.5" fill="#B45309" />
            <circle cx="146" cy="70" r="3.5" fill="#B45309" />
          </>
        ) : null}

        {slug === 'naive-bayes' ? (
          <>
            <rect x="34" y="20" width="44" height="16" rx="5" fill="#FFF0E3" stroke="#E8C5AB" />
            <text x="56" y="31" textAnchor="middle" fontSize="8" fontWeight="700" fill="#9A3412">FREE</text>
            <rect x="34" y="42" width="44" height="16" rx="5" fill="#E8F6F0" stroke="#BCD2C7" />
            <text x="56" y="53" textAnchor="middle" fontSize="8" fontWeight="700" fill="#086B57">notes</text>
            <rect x="100" y="22" width="84" height="14" rx="4" fill="#FFF0E3" />
            <rect x="100" y="22" width="66" height="14" rx="4" fill="#E8C5AB" />
            <rect x="100" y="44" width="84" height="14" rx="4" fill="#E8F6F0" />
            <rect x="100" y="44" width="46" height="14" rx="4" fill="#086B57" />
          </>
        ) : null}

        {slug === 'gradient-descent' ? (
          <>
            <path d="M36 22 Q110 92 184 22" fill="none" stroke="#086B57" strokeWidth="2.3" />
            <path d="M52 34 L72 48 L92 56 L108 58" fill="none" stroke="#14213D" strokeWidth="1.6" strokeDasharray="3 2" />
            <circle cx="52" cy="34" r="3.5" fill="#52615D" />
            <circle cx="72" cy="48" r="3.5" fill="#086B57" />
            <circle cx="110" cy="57" r="5" fill="#C4EF91" stroke="#14213D" strokeWidth="1.8" />
          </>
        ) : null}

        {slug === 'neural-network' ? (
          <>
            {[30, 66].map((y1) =>
              [22, 48, 74].map((y2) => (
                <line key={`${y1}-${y2}`} x1="52" y1={y1} x2="110" y2={y2} stroke="#086B57" strokeWidth="1.2" strokeOpacity="0.55" />
              )),
            )}
            {[22, 48, 74].map((y2) => (
              <line key={y2} x1="110" y1={y2} x2="168" y2="48" stroke="#14213D" strokeWidth="1.4" />
            ))}
            {[30, 66].map((y) => <circle key={y} cx="52" cy={y} r="7" fill="#EAF2FF" stroke="#1E3A8A" strokeWidth="1.5" />)}
            {[22, 48, 74].map((y) => <circle key={y} cx="110" cy={y} r="7" fill="#E8F6F0" stroke="#086B57" strokeWidth="1.5" />)}
            <circle cx="168" cy="48" r="8" fill="#C4EF91" stroke="#14213D" strokeWidth="1.6" />
          </>
        ) : null}

        {slug === 'convolution' ? (
          <>
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={32 + c * 15}
                  y={18 + r * 15}
                  width="13"
                  height="13"
                  rx="2"
                  fill={(r + c) % 2 === 0 ? '#14213D' : '#E8F6F0'}
                />
              )),
            )}
            <rect x="46" y="32" width="30" height="30" rx="3" fill="none" stroke="#94C66A" strokeWidth="2.5" />
            <path d="M98 48 H128" stroke="#086B57" strokeWidth="2" strokeDasharray="3 2" />
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((c) => (
                <rect
                  key={`o${r}-${c}`}
                  x={136 + c * 16}
                  y={24 + r * 16}
                  width="14"
                  height="14"
                  rx="2"
                  fill={r === 1 && c === 1 ? '#C4EF91' : '#FFFFFF'}
                  stroke="#086B57"
                  strokeWidth="1.2"
                />
              )),
            )}
          </>
        ) : null}

        {slug === 'pca' ? (
          <>
            <line x1="44" y1="68" x2="178" y2="26" stroke="#086B57" strokeWidth="2.4" />
            <line x1="98" y1="22" x2="122" y2="70" stroke="#94A3B8" strokeWidth="1.4" strokeDasharray="3 3" />
            {[
              [58, 56], [76, 58], [94, 44], [116, 48], [136, 36], [154, 34], [166, 26],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="3.2" fill="#14213D" />
            ))}
          </>
        ) : null}

        {slug === 'reinforcement-learning' ? (
          <>
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={56 + c * 26}
                  y={14 + r * 17}
                  width="22"
                  height="14"
                  rx="3"
                  fill={
                    r === 0 && c === 0
                      ? '#C4EF91'
                      : r === 3 && c === 3
                        ? '#086B57'
                        : r === 1 && c === 2
                          ? '#14213D'
                          : '#FFFFFF'
                  }
                  stroke="#DCE4DF"
                />
              )),
            )}
          </>
        ) : null}

        {slug === 'attention' ? (
          <>
            {['The', 'trophy', 'it', 'big'].map((w, i) => (
              <rect
                key={w}
                x={26 + i * 44}
                y="60"
                width="36"
                height="16"
                rx="5"
                fill={w === 'it' ? '#C4EF91' : '#FFFFFF'}
                stroke="#086B57"
                strokeWidth="1.2"
              />
            ))}
            <path d="M132 60 C 122 24, 96 24, 88 60" fill="none" stroke="#086B57" strokeWidth="2.8" />
            <path d="M132 60 C 150 32, 168 32, 176 60" fill="none" stroke="#1E3A8A" strokeWidth="1.5" strokeDasharray="3 2" />
          </>
        ) : null}

        {slug === 'mathematics' ? (
          <>
            <path d="M32 72 Q98 68 112 46 T190 20" fill="none" stroke="#086B57" strokeWidth="2.3" />
            <line x1="78" y1="68" x2="146" y2="24" stroke="#B45309" strokeWidth="1.8" strokeDasharray="3 2" />
            <circle cx="112" cy="46" r="4" fill="#14213D" />
            <line x1="20" y1="80" x2="88" y2="24" stroke="#1E3A8A" strokeWidth="1.8" />
          </>
        ) : null}
      </svg>
    </div>
  );
};
