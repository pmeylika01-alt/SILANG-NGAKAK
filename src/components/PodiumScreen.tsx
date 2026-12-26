import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Home, RotateCcw, Trophy } from 'lucide-react';
import { computeFunnyAwards } from '../game/crosswordEngine';
import type { Player } from '../types/game';
import { TitleEmblem } from './TitleEmblem';

interface PodiumScreenProps {
  players: Player[];
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export const PodiumScreen: React.FC<PodiumScreenProps> = ({
  players,
  onPlayAgain,
  onBackToTitle,
}) => {
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sorted = [...players].sort((a, b) => b.score - a.score);
  const top3 = [sorted[1], sorted[0], sorted[2]]; // 2nd, 1st, 3rd visual podium order
  const awards = computeFunnyAwards(players);

  // Lightweight zero-dependency celebratory confetti burst
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#FFB703', '#00B4D8', '#FF5D8F', '#2EC4B6', '#9B5DE5'];
    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.6,
      w: 7 + Math.random() * 7,
      h: 10 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.2 + Math.random() * 3.2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let animId = 0;
    let running = true;
    const stopTimer = window.setTimeout(() => {
      running = false;
    }, 6500);

    const loop = () => {
      if (!running) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > canvas.height + 20) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      animId = window.requestAnimationFrame(loop);
    };
    animId = window.requestAnimationFrame(loop);

    return () => {
      running = false;
      window.clearTimeout(stopTimer);
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleCopySummary = async () => {
    const lines = [
      '🎉 HASIL SILANG NGAKAK 🎉',
      ...sorted.slice(0, 5).map((p, i) => `${i + 1}. ${p.avatar.emoji} ${p.name} — ${p.score} poin`),
      '',
      '🏆 Gelar Kocak:',
      ...awards.slice(0, 3).map((a) => `${a.emoji} ${a.title}: ${a.winnerName}`),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
    } catch {
      // fallback silently
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <main className="min-h-screen bg-confetti-dots px-4 sm:px-8 py-6 relative">
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-30"
        aria-hidden="true"
      />

      <div className="max-w-5xl mx-auto relative z-10 space-y-8">
        <div className="flex flex-col items-center text-center">
          <TitleEmblem compact />
          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-ink [text-wrap:balance]">
            Podium Juara SILANG NGAKAK!
          </h1>
          <p className="mt-1.5 text-sm sm:text-base font-medium text-ink/70">
            5 ronde pecah selesai! Inilah para legenda TTS dan komika dadakan hari ini.
          </p>
        </div>

        {/* Top 3 Podium */}
        <section
          className="grid grid-cols-3 gap-3 sm:gap-5 items-end max-w-2xl mx-auto pt-4"
          aria-label="Podium Juara 1 sampai 3"
          data-testid="final-podium"
        >
          {top3.map((p, colIdx) => {
            const place = colIdx === 0 ? 2 : colIdx === 1 ? 1 : 3;
            const heights = { 1: 'h-44 sm:h-52', 2: 'h-34 sm:h-40', 3: 'h-28 sm:h-32' };
            const colors = { 1: 'bg-sunny', 2: 'bg-skyfun text-white', 3: 'bg-coral text-white' };
            if (!p) {
              return <div key={place} className="h-24" />;
            }
            return (
              <div key={p.id} className="flex flex-col items-center">
                {place === 1 && (
                  <Trophy className="w-8 h-8 text-sunny fill-sunny stroke-ink mb-1 animate-bounce" />
                )}
                <span
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-[2.5px] border-ink shadow-[0_4px_0_#1E293B] flex items-center justify-center text-3xl sm:text-4xl mb-2"
                  style={{ backgroundColor: p.avatar.bg }}
                  aria-hidden="true"
                >
                  {p.avatar.emoji}
                </span>
                <p className="font-display font-bold text-sm sm:text-lg text-ink text-center truncate max-w-full">
                  {p.name}
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-ink/75 tabular-nums mb-2">
                  {p.score} pts
                </p>
                <div
                  className={`w-full ${heights[place]} ${colors[place]} rounded-t-2xl border-[2.5px] border-ink shadow-[0_5px_0_#1E293B] flex flex-col items-center justify-center`}
                >
                  <span className="font-display text-3xl sm:text-5xl font-bold tabular-nums">
                    #{place}
                  </span>
                </div>
              </div>
            );
          })}
        </section>

        {/* Kartu Gelar Kocak */}
        <section className="neo-card p-5 sm:p-7 bg-white">
          <h2 className="font-display text-2xl font-bold text-ink mb-4">
            Kartu Gelar Kocak Sesi Ini
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="funny-awards-grid">
            {awards.map((award) => (
              <article
                key={award.id}
                className="p-4 rounded-2xl border-[2.5px] border-ink bg-cream/65 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-3xl" role="img" aria-hidden="true">
                      {award.emoji}
                    </span>
                    <span className="text-xs font-bold text-ink/60 tabular-nums">
                      {award.metricLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-ink">
                    {award.title}
                  </h3>
                  <p className="text-xs text-ink/70 mt-0.5">{award.subtitle}</p>
                </div>
                <div className="pt-2.5 border-t-2 border-dashed border-ink/15 flex items-center gap-2">
                  <span className="text-xl" aria-hidden="true">{award.winnerAvatar}</span>
                  <span className="font-display font-bold text-base text-ink">
                    {award.winnerName}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pb-6">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="neo-btn h-13 px-6 rounded-xl bg-sunny text-ink font-display text-lg font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            Main Lagi (Soal Baru)
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="neo-btn h-13 px-6 rounded-xl bg-skyfun text-white font-display text-lg font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
            {copied ? 'Ringkasan Disalin!' : 'Bagikan Hasil'}
          </button>

          <button
            type="button"
            onClick={onBackToTitle}
            className="neo-btn h-13 px-5 rounded-xl bg-white text-ink font-display text-base font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Home className="w-5 h-5" />
            Ke Awal
          </button>
        </div>
      </div>
    </main>
  );
};
