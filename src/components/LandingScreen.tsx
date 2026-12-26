import React, { useEffect, useState } from 'react';
import { ArrowRight, Play, Users, Volume2, VolumeX } from 'lucide-react';
import { HOST_MASCOT_IMAGE, PLAYER_AVATARS } from '../game/staticRounds';
import { sanitizeNickname, sanitizeRoomCode } from '../game/crosswordEngine';
import type { PlayerAvatar } from '../types/game';
import { TitleEmblem } from './TitleEmblem';

interface LandingScreenProps {
  initialRoomCode?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onQuickPlay: (nickname: string, avatar: PlayerAvatar) => void;
  onCreateRoom: (nickname: string, avatar: PlayerAvatar) => void;
  onJoinRoom: (roomCode: string, nickname: string, avatar: PlayerAvatar) => Promise<string | null>;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  initialRoomCode = '',
  soundEnabled,
  onToggleSound,
  onQuickPlay,
  onCreateRoom,
  onJoinRoom,
}) => {
  const [nickname, setNickname] = useState('Pemain Seru');
  const [selectedAvatar, setSelectedAvatar] = useState<PlayerAvatar>(PLAYER_AVATARS[0]);
  const [showJoinPanel, setShowJoinPanel] = useState(Boolean(initialRoomCode));
  const [joinCode, setJoinCode] = useState(sanitizeRoomCode(initialRoomCode));
  const [formError, setFormError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const validateNickname = (): string | null => {
    const clean = sanitizeNickname(nickname);
    if (clean.length < 2) {
      setFormError('Isi nama panggilan minimal 2 huruf dulu ya!');
      return null;
    }
    setFormError(null);
    return clean;
  };

  const handleQuickStart = () => {
    const clean = validateNickname();
    if (!clean) return;
    onQuickPlay(clean, selectedAvatar);
  };

  const handleCreate = () => {
    const clean = validateNickname();
    if (!clean) return;
    onCreateRoom(clean, selectedAvatar);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = validateNickname();
    if (!cleanName) return;
    const cleanCode = sanitizeRoomCode(joinCode);
    if (cleanCode.length !== 4) {
      setFormError('Kode room harus 4 karakter (contoh: NGK7).');
      return;
    }
    setJoining(true);
    setFormError(null);
    const err = await onJoinRoom(cleanCode, cleanName, selectedAvatar);
    setJoining(false);
    if (err) {
      setFormError(err);
    }
  };

  // Title-to-Start Handshake: Enter or Space starts Quick Play when not focused on an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isTyping || showJoinPanel) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const clean = sanitizeNickname(nickname);
        if (clean.length >= 2) {
          onQuickPlay(clean, selectedAvatar);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nickname, selectedAvatar, showJoinPanel, onQuickPlay]);

  return (
    <main className="min-h-screen bg-confetti-dots flex flex-col justify-between px-4 sm:px-8 py-6">
      {/* Compact top-right utility audio button only (Game Shell — no website navbar) */}
      <div className="w-full max-w-6xl mx-auto flex items-center justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleSound();
          }}
          tabIndex={-1}
          aria-label={soundEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
          className="neo-btn bg-white w-11 h-11 rounded-xl flex items-center justify-center text-ink cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-coral" />}
        </button>
      </div>

      {/* Main asymmetric 2-column showcase stage */}
      <div className="w-full max-w-6xl mx-auto my-auto py-4 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Hero Title Lockup + Mascot Showcase */}
        <section className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
          <TitleEmblem />
          <p className="mt-3 font-display text-xl sm:text-2xl font-semibold text-ink/90 max-w-md [text-wrap:balance]">
            Tebak Gambar, Isi Silangnya, Bikin Pecah!
          </p>
          <p className="mt-2 text-sm sm:text-base text-ink/70 max-w-md leading-relaxed">
            TTS mini 7×7 bergambar lucu + slot jawaban plesetan bebas dinilai Host Ngakak &amp; Vote teman tongkrongan.
          </p>

          {/* Interactive Centerpiece Mascot & 5-Round Summary Strip */}
          <div className="mt-6 neo-card p-4 sm:p-5 w-full max-w-md flex items-center gap-4">
            <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl border-[2.5px] border-ink overflow-hidden bg-sunny/25 animate-gentle-bob">
              <img
                src={HOST_MASCOT_IMAGE}
                alt="Host Ngakak siap memandu permainan"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-left">
              <p className="font-display text-base sm:text-lg font-bold text-ink">
                Halo, aku Host Ngakak!
              </p>
              <p className="mt-1 text-sm text-ink/75 leading-snug">
                Nggak tau jawaban baku? Tulis plesetan paling receh di Gambar Bintang buat panen poin!
              </p>
              <p className="mt-2.5 text-xs font-bold text-ink/60 tabular-nums">
                5 Ronde · 1–12 Pemain · 5–10 Menit
              </p>
            </div>
          </div>
        </section>

        {/* Right: Player Profile Card + 3 Clear Entry Actions */}
        <section className="lg:col-span-6 w-full max-w-lg mx-auto">
          <div className="neo-card p-5 sm:p-7">
            <h2 className="font-display text-2xl font-bold text-ink">
              Siap Masuk Arena?
            </h2>
            <p className="mt-1 text-sm text-ink/65">
              Pilih nama panggilan &amp; avatar kartunmu dulu.
            </p>

            {/* Nickname input */}
            <div className="mt-4">
              <label
                htmlFor="player-nickname"
                className="block text-sm font-bold text-ink mb-1.5"
              >
                Nama Panggilan
              </label>
              <input
                id="player-nickname"
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: Rina, Budi, Dika..."
                className="w-full h-12 px-4 rounded-xl border-[2.5px] border-ink bg-cream/60 font-semibold text-ink focus:bg-white focus:outline-none focus:ring-3 focus:ring-skyfun"
              />
            </div>

            {/* Avatar selector */}
            <div className="mt-4">
              <span className="block text-sm font-bold text-ink mb-2">
                Avatar Pilihan ({selectedAvatar.label})
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {PLAYER_AVATARS.map((av) => {
                  const active = av.id === selectedAvatar.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setSelectedAvatar(av)}
                      aria-label={`Pilih avatar ${av.label}`}
                      aria-pressed={active}
                      style={{ backgroundColor: av.bg }}
                      className={`h-11 rounded-xl border-2 border-ink flex items-center justify-center text-2xl transition-transform cursor-pointer ${
                        active
                          ? 'scale-105 ring-3 ring-coral shadow-[0_3px_0_#1E293B]'
                          : 'opacity-80 hover:opacity-100 hover:-translate-y-0.5'
                      }`}
                    >
                      <span role="img" aria-hidden="true">{av.emoji}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="mt-3 text-sm font-bold text-coral"
              >
                {formError}
              </p>
            )}

            {/* Primary & Secondary Actions (<= 3 menu actions) */}
            <div className="mt-5 space-y-3">
              <button
                type="button"
                data-start="true"
                onClick={handleQuickStart}
                className="neo-btn w-full h-13 px-5 rounded-xl bg-sunny text-ink font-display text-lg font-bold flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-ink" />
                Main Cepat (Solo vs Bot)
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleCreate}
                  className="neo-btn h-12 px-4 rounded-xl bg-skyfun text-white font-display text-base font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-5 h-5" />
                  Buat Room (Host)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowJoinPanel((prev) => !prev);
                    setFormError(null);
                  }}
                  aria-expanded={showJoinPanel}
                  className="neo-btn h-12 px-4 rounded-xl bg-white text-ink font-display text-base font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  Gabung Room
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Expandable Join Room Form */}
            {showJoinPanel && (
              <form
                onSubmit={handleJoinSubmit}
                className="mt-4 pt-4 border-t-2 border-dashed border-ink/20 flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="join-room-code" className="sr-only">
                  Kode Room 4 Karakter
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(sanitizeRoomCode(e.target.value));
                    if (formError) setFormError(null);
                  }}
                  placeholder="KODE (misal: NGK7)"
                  className="flex-1 h-12 px-4 rounded-xl border-[2.5px] border-ink bg-cream font-display text-lg font-bold uppercase tracking-widest text-center focus:bg-white focus:outline-none focus:ring-3 focus:ring-star"
                />
                <button
                  type="submit"
                  disabled={joining}
                  className="neo-btn h-12 px-5 rounded-xl bg-star text-white font-display font-bold whitespace-nowrap cursor-pointer"
                >
                  {joining ? 'Masuk...' : 'Masuk Room'}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>

      {/* Single flat borderless control hint in bottom safe margin */}
      <div className="w-full max-w-6xl mx-auto text-center text-xs font-semibold text-ink/55 pt-2">
        Enter / Spasi Mulai Cepat · Ketik A–Z Isi Kotak · Tab Ganti Soal · Esc Jeda · M Suara
      </div>
    </main>
  );
};
