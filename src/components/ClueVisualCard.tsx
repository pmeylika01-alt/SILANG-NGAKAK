import React, { useState } from 'react';
import { Maximize2, Sparkles, Star, X } from 'lucide-react';
import type { WordClue } from '../types/game';

interface ClueVisualCardProps {
  clue: WordClue;
  isStarred: boolean;
  isLoading?: boolean;
  compact?: boolean;
}

export const ClueVisualCard: React.FC<ClueVisualCardProps> = ({
  clue,
  isStarred,
  isLoading = false,
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const showGeneratedImg = Boolean(clue.imageUrl) && !imgFailed;
  const bg = clue.cardBg || '#FFF3CD';
  const accent = clue.cardAccent || '#FFB703';

  const renderGraphic = (large = false) => {
    if (isLoading) {
      return (
        <div
          className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 comic-halftone"
          style={{ backgroundColor: bg }}
        >
          <div className="w-14 h-14 rounded-2xl bg-white border-2 border-ink flex items-center justify-center animate-bounce shadow-[0_4px_0_#1E293B]">
            <Sparkles className="w-7 h-7 text-sunny" />
          </div>
          <p className="font-display text-lg font-bold text-ink text-center">
            Lagi ngegambar lelucon...
          </p>
        </div>
      );
    }

    if (showGeneratedImg && clue.imageUrl) {
      return (
        <div className="relative w-full h-full" style={{ backgroundColor: bg }}>
          {!imgLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 comic-halftone">
              <span className="text-4xl animate-bounce" aria-hidden="true">
                {clue.emojiFallback[0]}
              </span>
              <span className="font-display text-sm font-semibold text-ink/80">
                Lagi ngegambar lelucon...
              </span>
            </div>
          )}
          <img
            src={clue.imageUrl}
            alt={`Ilustrasi tebakan nomor ${clue.number} ${clue.direction === 'across' ? 'Mendatar' : 'Menurun'}`}
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-contain transition-opacity duration-300 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      );
    }

    // Playful Animated Comic Collage Fallback Card
    const [e1, e2, e3] = clue.emojiFallback;
    return (
      <div
        className="relative w-full h-full overflow-hidden flex items-center justify-center comic-halftone select-none"
        style={{ backgroundColor: bg }}
      >
        {/* Radial comic burst SVG */}
        <svg
          viewBox="0 0 400 300"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          aria-hidden="true"
        >
          <polygon
            points="200,150 165,0 235,0"
            fill={accent}
          />
          <polygon
            points="200,150 400,55 400,130"
            fill={accent}
          />
          <polygon
            points="200,150 370,300 280,300"
            fill={accent}
          />
          <polygon
            points="200,150 120,300 30,300"
            fill={accent}
          />
          <polygon
            points="200,150 0,130 0,55"
            fill={accent}
          />
          <circle cx="200" cy="150" r="95" fill="#FFFFFF" stroke="#1E293B" strokeWidth="4" />
        </svg>

        {/* Decorative tilted comic sticker trio */}
        <div className="relative z-10 flex items-center justify-center gap-3 sm:gap-5 px-4">
          <div
            className={`rounded-2xl bg-white border-[2.5px] border-ink shadow-[0_4px_0_#1E293B] flex items-center justify-center -rotate-12 ${
              large ? 'w-24 h-24 text-5xl' : compact ? 'w-14 h-14 text-3xl' : 'w-18 h-18 text-4xl'
            }`}
          >
            <span role="img" aria-hidden="true">{e2}</span>
          </div>

          <div
            className={`rounded-3xl bg-white border-[3px] border-ink shadow-[0_6px_0_#1E293B] flex items-center justify-center animate-gentle-bob ${
              large ? 'w-36 h-36 text-7xl' : compact ? 'w-20 h-20 text-5xl' : 'w-28 h-28 text-6xl'
            }`}
          >
            <span role="img" aria-hidden="true">{e1}</span>
          </div>

          <div
            className={`rounded-2xl bg-white border-[2.5px] border-ink shadow-[0_4px_0_#1E293B] flex items-center justify-center rotate-12 ${
              large ? 'w-24 h-24 text-5xl' : compact ? 'w-14 h-14 text-3xl' : 'w-18 h-18 text-4xl'
            }`}
          >
            <span role="img" aria-hidden="true">{e3}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setZoomed(true)}
          aria-label={`Perbesar gambar soal ${clue.number} ${clue.direction === 'across' ? 'Mendatar' : 'Menurun'}`}
          className={`group relative w-full overflow-hidden rounded-2xl border-[2.5px] border-ink shadow-[0_4px_0_#1E293B] block text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-skyfun ${
            compact ? 'aspect-[16/9]' : 'aspect-[4/3]'
          }`}
        >
          {renderGraphic(false)}
          <span
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-xl bg-white/95 border-2 border-ink px-2.5 py-1 text-xs font-bold text-ink shadow-[0_2px_0_#1E293B] group-hover:bg-sunny transition-colors"
            aria-hidden="true"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Zoom
          </span>
          {isStarred && !compact && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-xl bg-star border-2 border-ink px-2.5 py-1 text-xs font-bold text-white shadow-[0_2px_0_#1E293B]">
              <Star className="w-3.5 h-3.5 fill-sunny text-sunny" />
              Gambar Bintang
            </span>
          )}
        </button>
      </div>

      {zoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Perbesar Gambar Soal"
          className="fixed inset-0 z-50 bg-ink/75 flex items-center justify-center p-4"
          onClick={() => setZoomed(false)}
        >
          <div
            className="neo-card w-full max-w-xl p-4 sm:p-5 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="font-display text-lg font-bold text-ink">
                Soal {clue.number} {clue.direction === 'across' ? 'Mendatar' : 'Menurun'} ({clue.answer.length} huruf)
              </h3>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                aria-label="Tutup pratinjau gambar"
                className="neo-btn bg-cream w-10 h-10 rounded-xl flex items-center justify-center text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border-[2.5px] border-ink">
              {renderGraphic(true)}
            </div>
            <p className="mt-3 text-sm sm:text-base font-medium text-ink leading-relaxed">
              {clue.hint}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
