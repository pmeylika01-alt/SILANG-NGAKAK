import React from 'react';

interface TitleEmblemProps {
  compact?: boolean;
}

export const TitleEmblem: React.FC<TitleEmblemProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-2 select-none">
        <svg
          viewBox="0 0 44 44"
          className="h-9 w-9 shrink-0"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="4" fill="#FFB703" stroke="#1E293B" strokeWidth="3" />
          <rect x="23" y="4" width="18" height="18" rx="4" fill="#00B4D8" stroke="#1E293B" strokeWidth="3" />
          <rect x="13" y="22" width="18" height="18" rx="4" fill="#FF5D8F" stroke="#1E293B" strokeWidth="3" />
          <text x="12" y="17" textAnchor="middle" fill="#1E293B" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="12">S</text>
          <text x="32" y="17" textAnchor="middle" fill="#FFFFFF" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="12">N</text>
          <text x="22" y="35" textAnchor="middle" fill="#FFFFFF" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="12">!</text>
        </svg>
        <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink whitespace-nowrap">
          SILANG <span className="text-coral">NGAKAK</span>
        </span>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[460px] select-none" aria-label="SILANG NGAKAK">
      <svg
        viewBox="0 0 540 165"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Logo SILANG NGAKAK"
      >
        {/* Decorative burst stars */}
        <path
          d="M28 32 L33 18 L38 32 L52 37 L38 42 L33 56 L28 42 L14 37 Z"
          fill="#FFB703"
          stroke="#1E293B"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M500 22 L504 12 L508 22 L518 26 L508 30 L504 40 L500 30 L490 26 Z"
          fill="#00B4D8"
          stroke="#1E293B"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <circle cx="512" cy="128" r="9" fill="#2EC4B6" stroke="#1E293B" strokeWidth="3" />
        <circle cx="34" cy="128" r="7" fill="#FF5D8F" stroke="#1E293B" strokeWidth="3" />

        {/* Top row crossword tiles: S I L A N G */}
        {['S', 'I', 'L', 'A', 'N', 'G'].map((ch, idx) => {
          const x = 66 + idx * 68;
          const y = idx % 2 === 0 ? 14 : 20;
          const rot = idx % 2 === 0 ? -3 : 2.5;
          const fills = ['#FFB703', '#FFFFFF', '#00B4D8', '#FFFFFF', '#2EC4B6', '#FFB703'];
          const textColors = ['#1E293B', '#1E293B', '#FFFFFF', '#1E293B', '#FFFFFF', '#1E293B'];
          return (
            <g key={ch + idx} transform={`translate(${x}, ${y}) rotate(${rot} 30 30)`}>
              <rect x="0" y="6" width="60" height="60" rx="14" fill="#1E293B" />
              <rect
                x="0"
                y="0"
                width="60"
                height="60"
                rx="14"
                fill={fills[idx]}
                stroke="#1E293B"
                strokeWidth="3.5"
              />
              <text
                x="11"
                y="15"
                fill={textColors[idx]}
                opacity="0.7"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="800"
                fontSize="10"
              >
                {idx + 1}
              </text>
              <text
                x="30"
                y="43"
                textAnchor="middle"
                fill={textColors[idx]}
                fontFamily="Fredoka, sans-serif"
                fontWeight="700"
                fontSize="33"
              >
                {ch}
              </text>
            </g>
          );
        })}

        {/* Bottom row bold comic lettering: NGAKAK! */}
        <g transform="translate(270, 144)">
          <text
            x="0"
            y="6"
            textAnchor="middle"
            fill="#1E293B"
            stroke="#1E293B"
            strokeWidth="12"
            strokeLinejoin="round"
            fontFamily="Fredoka, sans-serif"
            fontWeight="700"
            fontSize="66"
            letterSpacing="3"
          >
            NGAKAK!
          </text>
          <text
            x="0"
            y="0"
            textAnchor="middle"
            fill="#FF5D8F"
            stroke="#1E293B"
            strokeWidth="4.5"
            paintOrder="stroke fill"
            strokeLinejoin="round"
            fontFamily="Fredoka, sans-serif"
            fontWeight="700"
            fontSize="66"
            letterSpacing="3"
          >
            NGAKAK!
          </text>
        </g>
      </svg>
    </div>
  );
};
