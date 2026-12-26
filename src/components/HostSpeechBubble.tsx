import React from 'react';
import { HOST_MASCOT_IMAGE } from '../game/staticRounds';

interface HostSpeechBubbleProps {
  message: string;
  moodLabel?: string;
  compact?: boolean;
}

export const HostSpeechBubble: React.FC<HostSpeechBubbleProps> = ({
  message,
  moodLabel = 'Host Ngakak',
  compact = false,
}) => {
  return (
    <div className={`flex items-start gap-3 ${compact ? '' : 'items-center'}`}>
      <div
        className={`shrink-0 rounded-2xl border-[2.5px] border-ink shadow-[0_3px_0_#1E293B] overflow-hidden bg-sunny/30 ${
          compact ? 'w-12 h-12' : 'w-16 h-16 sm:w-18 sm:h-18'
        }`}
      >
        <img
          src={HOST_MASCOT_IMAGE}
          alt="Host Ngakak"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="relative flex-1 bg-white border-[2.5px] border-ink shadow-[0_4px_0_#1E293B] rounded-2xl px-4 py-3">
        <p className="text-xs font-extrabold text-star tracking-wide mb-0.5">
          {moodLabel}
        </p>
        <p className="text-sm sm:text-base font-semibold text-ink leading-snug">
          “{message}”
        </p>
      </div>
    </div>
  );
};
