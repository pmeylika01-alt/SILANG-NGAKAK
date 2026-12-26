import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Monitor,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PLAYER_AVATARS, THEME_OPTIONS } from '../game/staticRounds';
import { sanitizeNickname } from '../game/crosswordEngine';
import type {
  Player,
  RoomSettings,
  SyncBackendStatus,
  ThemeCategory,
  ViewMode,
} from '../types/game';
import { TitleEmblem } from './TitleEmblem';

interface LobbyScreenProps {
  roomCode: string;
  players: Player[];
  localPlayerId: string;
  settings: RoomSettings;
  viewMode: ViewMode;
  syncStatus: SyncBackendStatus;
  generatingAiRounds: boolean;
  aiStatusNote: string | null;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onAddBot: () => void;
  onAddLocalPlayer: (name: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onGenerateAiRounds: () => void;
  onStartGame: () => void;
  onLeaveLobby: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  roomCode,
  players,
  localPlayerId,
  settings,
  viewMode,
  syncStatus,
  generatingAiRounds,
  aiStatusNote,
  onUpdateSettings,
  onChangeViewMode,
  onAddBot,
  onAddLocalPlayer,
  onRemovePlayer,
  onGenerateAiRounds,
  onStartGame,
  onLeaveLobby,
}) => {
  const [copied, setCopied] = useState(false);
  const [newLocalName, setNewLocalName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const localPlayer = players.find((p) => p.id === localPlayerId);
  const isHost = Boolean(localPlayer?.isHost);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
      : `?room=${roomCode}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleAddPassPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeNickname(newLocalName);
    if (clean.length < 2) {
      setLocalError('Nama pemain minimal 2 huruf ya.');
      return;
    }
    setLocalError(null);
    onAddLocalPlayer(clean);
    setNewLocalName('');
  };

  const syncModeDescription =
    syncStatus === 'firebase'
      ? 'Firebase Multi-Device Aktif — Pemain dari HP lain bisa langsung gabung'
      : syncStatus === 'websocket'
        ? 'Sinkronisasi Multi-Device Live Aktif · Firebase Opsional di src/config/firebaseConfig.ts'
        : 'Mode Demo / Lokal Aktif — Lintas Tab & Bot Siap · Hubungkan Firebase untuk Multi-HP';

  return (
    <main className="min-h-screen bg-confetti-dots px-4 sm:px-8 py-5">
      <div className="max-w-6xl mx-auto">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLeaveLobby}
              aria-label="Kembali ke halaman awal"
              className="neo-btn bg-white w-10 h-10 rounded-xl flex items-center justify-center text-ink cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <TitleEmblem compact />
          </div>

          <div className="flex items-center gap-2.5">
            {isHost && (
              <div className="flex items-center bg-white border-[2.5px] border-ink rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => onChangeViewMode('player')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    viewMode === 'player' ? 'bg-sunny text-ink' : 'text-ink/70 hover:text-ink'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  Main + Host
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode('host_stage')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    viewMode === 'host_stage' ? 'bg-skyfun text-white' : 'text-ink/70 hover:text-ink'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                  Layar Share Screen
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label={settings.soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
              className="neo-btn bg-white w-10 h-10 rounded-xl flex items-center justify-center text-ink cursor-pointer"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5 text-coral" />
              )}
            </button>
          </div>
        </div>

        {/* Friendly sync info banner (clean unboxed typographic notice, never red error) */}
        <p className="mb-5 text-xs sm:text-sm font-semibold text-ink/70">
          {syncModeDescription}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left column: Room Code + Player Roster */}
          <section className="lg:col-span-5 space-y-6">
            <div className="neo-card p-5 sm:p-6 bg-white">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-ink/55">
                    Kode Room
                  </p>
                  <p
                    className="font-display text-4xl sm:text-5xl font-bold tracking-widest text-ink tabular-nums"
                    data-testid="lobby-room-code"
                  >
                    {roomCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="neo-btn h-11 px-4 rounded-xl bg-sunny text-ink font-display font-bold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Link Disalin!' : 'Salin Link'}
                </button>
              </div>
              <p className="mt-3 text-xs text-ink/60 break-all">
                Bagikan link ini ke grup WA / Discord / Google Meet biar teman tinggal klik: {shareUrl}
              </p>
            </div>

            <div className="neo-card p-5 sm:p-6 bg-white">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-xl font-bold text-ink">
                  Pemain di Room ({players.length}/12)
                </h2>
                {isHost && players.length < 12 && (
                  <button
                    type="button"
                    onClick={onAddBot}
                    className="neo-btn px-3 py-1.5 rounded-xl bg-cream text-ink text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Bot
                  </button>
                )}
              </div>

              <ul className="space-y-2.5" data-testid="lobby-player-list">
                {players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-cream/70 border-2 border-ink/15"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-xl border-2 border-ink flex items-center justify-center text-xl shrink-0"
                        style={{ backgroundColor: p.avatar.bg }}
                        aria-hidden="true"
                      >
                        {p.avatar.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm sm:text-base text-ink truncate">
                          {p.name}
                        </p>
                        <p className="text-xs text-ink/60">
                          {p.isHost ? 'Host Room' : p.isBot ? `Bot · ${p.botPersonality || 'Kocak'}` : 'Pemain'}
                        </p>
                      </div>
                    </div>
                    {isHost && !p.isHost && (
                      <button
                        type="button"
                        onClick={() => onRemovePlayer(p.id)}
                        aria-label={`Keluarkan ${p.name}`}
                        className="w-9 h-9 rounded-lg hover:bg-coral/15 text-ink/60 hover:text-coral flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              {/* Pass & Play quick add player */}
              {isHost && settings.playStyle === 'pass_and_play' && players.length < 12 && (
                <form onSubmit={handleAddPassPlayer} className="mt-4 pt-4 border-t-2 border-dashed border-ink/15">
                  <label htmlFor="add-pass-player" className="block text-xs font-bold text-ink mb-1.5">
                    Tambah Pemain 1 Layar (Pass &amp; Play)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="add-pass-player"
                      type="text"
                      maxLength={20}
                      value={newLocalName}
                      onChange={(e) => setNewLocalName(e.target.value)}
                      placeholder="Nama teman sebelahmu..."
                      className="flex-1 h-10 px-3 rounded-xl border-2 border-ink bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-skyfun"
                    />
                    <button
                      type="submit"
                      className="neo-btn h-10 px-3.5 rounded-xl bg-mint text-white font-bold text-sm flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Tambah
                    </button>
                  </div>
                  {localError && <p className="mt-1 text-xs font-bold text-coral">{localError}</p>}
                </form>
              )}
            </div>
          </section>

          {/* Right column: Host Settings + Start Button */}
          <section className="lg:col-span-7 neo-card p-5 sm:p-7 bg-white">
            <h2 className="font-display text-2xl font-bold text-ink">
              Pengaturan Permainan
            </h2>
            <p className="mt-1 text-sm text-ink/65">
              5 ronde seru · ±5–10 menit · skor gabungan ketepatan TTS + humor plesetan.
            </p>

            {/* Play Style */}
            <div className="mt-5">
              <span className="block text-sm font-bold text-ink mb-2">Mode Bermain</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { id: 'solo_bot' as const, title: 'Solo / Bareng Bot', desc: 'Lawan bot kocak otomatis' },
                  { id: 'multi_room' as const, title: 'Multi-Perangkat', desc: 'Tiap pemain pakai HP sendiri' },
                  { id: 'pass_and_play' as const, title: 'Pass & Play', desc: 'Gantian main di 1 layar' },
                ].map((opt) => {
                  const active = settings.playStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ playStyle: opt.id })}
                      className={`text-left p-3 rounded-xl border-2 border-ink transition-transform cursor-pointer ${
                        active
                          ? 'bg-sunny/35 shadow-[0_3px_0_#1E293B]'
                          : 'bg-cream/40 hover:bg-cream'
                      }`}
                    >
                      <p className="font-display font-bold text-sm text-ink">{opt.title}</p>
                      <p className="text-xs text-ink/65 mt-0.5">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Selection */}
            <div className="mt-5">
              <span className="block text-sm font-bold text-ink mb-2">Tema Bank Soal</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {THEME_OPTIONS.map((t) => {
                  const active = settings.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ theme: t.id as ThemeCategory })}
                      className={`text-left p-3 rounded-xl border-2 border-ink transition-colors cursor-pointer ${
                        active
                          ? 'bg-skyfun/20 shadow-[0_3px_0_#1E293B]'
                          : 'bg-cream/40 hover:bg-cream'
                      }`}
                    >
                      <p className="font-display font-bold text-sm text-ink">{t.label}</p>
                      <p className="text-xs text-ink/65 mt-0.5">{t.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration & Toggles */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-sm font-bold text-ink mb-2">Durasi Tebak TTS</span>
                <div className="flex gap-2">
                  {([45, 60, 75] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ roundDurationSec: sec })}
                      className={`flex-1 h-11 rounded-xl border-2 border-ink font-display font-bold text-sm tabular-nums cursor-pointer ${
                        settings.roundDurationSec === sec
                          ? 'bg-ink text-white'
                          : 'bg-white text-ink hover:bg-cream'
                      }`}
                    >
                      {sec} dtk
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-sm font-bold text-ink mb-2">Komentator AI Host</span>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ aiHostEnabled: !settings.aiHostEnabled })}
                  aria-pressed={settings.aiHostEnabled}
                  className={`w-full h-11 px-4 rounded-xl border-2 border-ink font-display font-bold text-sm flex items-center justify-between cursor-pointer ${
                    settings.aiHostEnabled ? 'bg-mint text-white' : 'bg-cream text-ink/75'
                  }`}
                >
                  <span>Host Ngakak AI</span>
                  <span>{settings.aiHostEnabled ? 'AKTIF' : 'OFFLINE'}</span>
                </button>
              </div>
            </div>

            {/* Optional AI Round Generator */}
            {isHost && (
              <div className="mt-5 pt-4 border-t-2 border-dashed border-ink/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-base text-ink">
                    Mau Soal Baru Dadakan dari AI?
                  </p>
                  <p className="text-xs text-ink/65">
                    {aiStatusNote || 'Default memakai 5 ronde tervalidasi siap main. Klik untuk racik ronde baru via Gemini.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generatingAiRounds}
                  onClick={onGenerateAiRounds}
                  className="neo-btn h-11 px-4 rounded-xl bg-star text-white font-display font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {generatingAiRounds ? 'Lagi ngeracik TTS...' : 'Generate Ronde AI'}
                </button>
              </div>
            )}

            {/* Start CTA */}
            <div className="mt-6">
              {isHost ? (
                <button
                  type="button"
                  onClick={onStartGame}
                  disabled={generatingAiRounds}
                  className="neo-btn w-full h-14 rounded-xl bg-sunny text-ink font-display text-xl font-bold flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Play className="w-6 h-6 fill-ink" />
                  Mulai 5 Ronde SILANG NGAKAK!
                </button>
              ) : (
                <div className="p-4 rounded-xl bg-cream border-2 border-ink text-center font-display font-bold text-ink">
                  Menunggu Host memulai permainan... ({PLAYER_AVATARS[0].emoji} siapin jarimu!)
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};
