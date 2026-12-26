import React, { useRef } from 'react';
import { LIVE_REACTIONS } from '../game/staticRounds';
import type { FloatingReaction } from '../types/game';

interface ReactionDockProps {
  reactions: FloatingReaction[];
  onSendReaction: (emoji: string) => void;
  showDock?: boolean;
}

export const ReactionDock: React.FC<ReactionDockProps> = ({
  reactions,
  onSendReaction,
  showDock = true,
}) => {
  const clickTimestampsRef = useRef<number[]>([]);

  const handleTap = (emoji: string) => {
    const now = Date.now();
    clickTimestampsRef.current = clickTimestampsRef.current.filter((t) => now - t < 1000);
    if (clickTimestampsRef.current.length >= 3) return; // Max 3 clicks per second
    clickTimestampsRef.current.push(now);
    onSendReaction(emoji);
  };

  return (
    <>
      {/* Floating live reaction overlay */}
      <div
        className="fixed inset-0 pointer-events-none z-40 overflow-hidden"
        aria-live="off"
        data-testid="floating-reactions-layer"
      >
        {reactions.map((item) => (
          <div
            key={item.id}
            className="absolute bottom-20 flex flex-col items-center animate-float-reaction"
            style={{ left: `${item.xPercent}%` }}
          >
            <span className="text-4xl sm:text-5xl drop-shadow-[0_3px_0_rgba(30,41,59,0.45)]">
              {item.emoji}
            </span>
            <span className="mt-0.5 text-xs font-bold text-ink bg-white/95 px-2 py-0.5 rounded-lg border-2 border-ink whitespace-nowrap">
              {item.senderName}
            </span>
          </div>
        ))}
      </div>

      {/* Bottom floating reaction dock (compact <= 15% mobile viewport cap) */}
      {showDock && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[94vw]">
          <div
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 bg-white border-[2.5px] border-ink shadow-[0_4px_0_#1E293B] rounded-2xl"
            role="toolbar"
            aria-label="Reaksi Emoji Live"
          >
            {LIVE_REACTIONS.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => handleTap(r.emoji)}
                aria-label={`Kirim reaksi ${r.label}`}
                title={r.label}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl hover:bg-sunny/35 active:scale-90 transition-transform flex items-center justify-center text-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-skyfun cursor-pointer"
              >
                <span role="img" aria-hidden="true">
                  {r.emoji}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
