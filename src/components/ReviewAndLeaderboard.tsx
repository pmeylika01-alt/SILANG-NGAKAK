import React from 'react';
import { ArrowRight, ArrowUp, Sparkles, Star, ThumbsUp } from 'lucide-react';
import type { CrosswordRound, Player, RoundReviewData } from '../types/game';
import { ClueVisualCard } from './ClueVisualCard';
import { CrosswordBoard } from './CrosswordBoard';
import { HostSpeechBubble } from './HostSpeechBubble';

interface ReviewPhaseProps {
  round: CrosswordRound;
  cellValues: Record<string, string>;
  reviewData: RoundReviewData | null;
  loadingReview: boolean;
  localPlayerId: string;
  myVotedTargetId: string | null;
  remainingSec: number;
  isHost: boolean;
  onVote: (targetPlayerId: string) => void;
  onProceedToLeaderboard: () => void;
}

export const ReviewPhaseView: React.FC<ReviewPhaseProps> = ({
  round,
  cellValues,
  reviewData,
  loadingReview,
  localPlayerId,
  myVotedTargetId,
  remainingSec,
  isHost,
  onVote,
  onProceedToLeaderboard,
}) => {
  const starredWord =
    round.words.find((w) => w.id === round.starredClueNumber) ?? round.words[0];

  return (
    <div className="max-w-6xl mx-auto pb-20 space-y-6">
      {/* Host Ngakak Opening Roast */}
      <HostSpeechBubble
        moodLabel={reviewData?.usedFallbackAi ? 'Host Ngakak (Mode Santai)' : 'Host Ngakak AI'}
        message={
          loadingReview
            ? 'Sabar sebentar yaa, Host Ngakak lagi nahan ketawa sambil nilai plesetan kalian...'
            : reviewData?.hostOpeningLine || 'Waktunya buka jawaban resmi dan Vote Ngakak!'
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Revealed Official TTS Grid + Starred Clue */}
        <section className="lg:col-span-5 neo-card p-4 sm:p-5 bg-white">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-ink">
              Jawaban Resmi Ronde {round.roundNumber}
            </h2>
            <span className="text-xs font-bold text-ink/60 tabular-nums">
              {round.words.length} kata terbuka
            </span>
          </div>

          <div className="flex justify-center">
            <CrosswordBoard
              round={round}
              cellValues={cellValues}
              activeWordId={starredWord.id}
              activeCellKey={null}
              solvedWordIds={round.words.map((w) => w.id)}
              shakingWordId={null}
              revealedCells={{}}
              revealAnswers
              readOnly
              size="compact"
              onSelectCell={() => {}}
              onChangeCell={() => {}}
              onBackspaceCell={() => {}}
              onMoveArrow={() => {}}
              onSwitchWord={() => {}}
            />
          </div>

          {/* Official answers list */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            {round.words.map((w) => (
              <div
                key={w.id}
                className="p-2.5 rounded-xl bg-cream/70 border-2 border-ink/15"
              >
                <p className="text-xs font-bold text-ink/60">
                  {w.number} {w.direction === 'across' ? 'Mendatar' : 'Menurun'}
                  {w.id === round.starredClueNumber ? ' ⭐' : ''}
                </p>
                <p className="font-display text-base font-bold text-ink tracking-wide">
                  {w.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Spotlight Plesetan + AI Roast + Vote Ngakak */}
        <section className="lg:col-span-7 neo-card p-5 sm:p-6 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 fill-sunny text-ink" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
                Spotlight Plesetan &amp; Vote Ngakak
              </h2>
            </div>
            <span className="text-sm font-bold text-coral tabular-nums">
              {remainingSec} dtk tersisa
            </span>
          </div>

          {/* Starred Clue mini reference */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center mb-5 pb-4 border-b-2 border-dashed border-ink/15">
            <div className="sm:col-span-4">
              <ClueVisualCard clue={starredWord} isStarred compact />
            </div>
            <div className="sm:col-span-8">
              <p className="text-xs font-extrabold text-star uppercase">
                Gambar Bintang · Jawaban Baku: {starredWord.answer}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink/85">
                {starredWord.hint}
              </p>
              <p className="mt-1 text-xs font-medium text-ink/60">
                Pilih 1 jawaban pemain lain yang paling bikin ngakak (+15 poin per vote 😂).
              </p>
            </div>
          </div>

          {loadingReview ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              <Sparkles className="w-8 h-8 text-star animate-spin" />
              <p className="font-display text-lg font-bold text-ink">
                Host Ngakak lagi baca semua plesetan...
              </p>
            </div>
          ) : (
            <div className="space-y-3.5" data-testid="plesetan-spotlight-list">
              {(reviewData?.evaluations ?? []).map((ev) => {
                const isMine = ev.playerId === localPlayerId;
                const votedByMe = myVotedTargetId === ev.playerId;
                const voteCount = ev.votes.length;
                const totalAiPts = ev.humorScore + ev.relevanceScore;

                return (
                  <article
                    key={ev.playerId}
                    className={`p-4 rounded-2xl border-[2.5px] border-ink transition-colors ${
                      votedByMe ? 'bg-sunny/25' : 'bg-cream/55'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className="w-10 h-10 rounded-xl bg-white border-2 border-ink flex items-center justify-center text-xl shrink-0"
                          aria-hidden="true"
                        >
                          {ev.avatarEmoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink/65">
                            {ev.playerName} {isMine ? '(Kamu)' : ''} · Humor {ev.humorScore}/30 · Kisi-kisi {ev.relevanceScore}/20 · Total +{totalAiPts}
                          </p>
                          <p className="mt-1 font-display text-lg font-bold text-ink leading-snug">
                            “{ev.text}”
                          </p>
                          <p className="mt-1.5 text-sm text-ink/80 italic">
                            Host Ngakak: “{ev.comment}”
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isMine ? (
                          <span className="inline-block px-3 py-2 text-xs font-bold text-ink/55 tabular-nums">
                            {voteCount} vote 😂
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onVote(ev.playerId)}
                            aria-pressed={votedByMe}
                            aria-label={`Vote ngakak untuk jawaban ${ev.playerName}`}
                            className={`neo-btn h-11 px-4 rounded-xl font-display font-bold text-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                              votedByMe
                                ? 'bg-coral text-white'
                                : 'bg-white text-ink hover:bg-sunny/30'
                            }`}
                          >
                            <ThumbsUp className="w-4 h-4" />
                            {votedByMe ? 'Divote 😂' : 'Vote 😂'}
                            <span className="tabular-nums">({voteCount})</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {isHost && (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onProceedToLeaderboard}
                className="neo-btn h-12 px-6 rounded-xl bg-sunny text-ink font-display font-bold text-base flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                Lihat Skor Sementara
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

interface LeaderboardPhaseProps {
  roundNumber: number;
  totalRounds: number;
  players: Player[];
  closingLine: string;
  remainingSec: number;
  isHost: boolean;
  onNextRound: () => void;
}

export const LeaderboardPhaseView: React.FC<LeaderboardPhaseProps> = ({
  roundNumber,
  totalRounds,
  players,
  closingLine,
  remainingSec,
  isHost,
  onNextRound,
}) => {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const isFinalRound = roundNumber >= totalRounds;

  return (
    <div className="max-w-3xl mx-auto pb-20 space-y-6">
      <HostSpeechBubble message={closingLine} moodLabel="Host Ngakak · Skor Sementara" />

      <section className="neo-card p-5 sm:p-7 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            Papan Skor · Ronde {roundNumber}/{totalRounds}
          </h2>
          <span className="text-sm font-bold text-ink/60 tabular-nums">
            Lanjut otomatis dalam {remainingSec} dtk
          </span>
        </div>

        <ol className="space-y-3" data-testid="round-leaderboard-list">
          {sorted.map((p, index) => {
            const newRank = index + 1;
            const climbed = p.previousRank > newRank;
            return (
              <li
                key={p.id}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border-[2.5px] border-ink transition-transform ${
                  newRank === 1 ? 'bg-sunny/30 shadow-[0_4px_0_#1E293B]' : 'bg-cream/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-display text-2xl font-bold w-8 text-center text-ink tabular-nums">
                    #{newRank}
                  </span>
                  <span
                    className="w-11 h-11 rounded-xl border-2 border-ink flex items-center justify-center text-2xl shrink-0"
                    style={{ backgroundColor: p.avatar.bg }}
                    aria-hidden="true"
                  >
                    {p.avatar.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-display text-lg font-bold text-ink truncate">
                        {p.name}
                      </p>
                      {climbed && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-fresh">
                          <ArrowUp className="w-3.5 h-3.5" />
                          Naik Peringkat!
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-ink/60 tabular-nums">
                      +{p.lastRoundDelta} poin ronde ini
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-display text-2xl sm:text-3xl font-bold text-ink tabular-nums">
                    {p.score}
                  </p>
                  <p className="text-[11px] font-bold text-ink/55 uppercase">poin</p>
                </div>
              </li>
            );
          })}
        </ol>

        {isHost && (
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onNextRound}
              className="neo-btn h-13 px-6 rounded-xl bg-skyfun text-white font-display text-lg font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {isFinalRound ? 'Buka Podium Juara!' : `Gas ke Ronde ${roundNumber + 1}!`}
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
