import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lightbulb,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  cellKey,
  evaluateRoundGridScore,
  generateRoomCode,
  getWordCells,
  getWordTypedString,
  sanitizeNickname,
  sanitizePlesetanInput,
  sanitizeRoomCode,
} from './game/crosswordEngine';
import {
  BOT_PERSONAS,
  PLAYER_AVATARS,
  selectRoundsForTheme,
  STATIC_ROUNDS,
} from './game/staticRounds';
import {
  evaluatePlesetanWithAi,
  requestAiRound,
  requestWittyHint,
  type SubmissionForEval,
} from './services/aiClient';
import { RoomSyncClient } from './services/roomSync';
import type {
  CrosswordRound,
  FloatingReaction,
  GamePhase,
  Player,
  PlayerAvatar,
  RoomSettings,
  RoomStateSnapshot,
  RoundReviewData,
  SyncBackendStatus,
  ViewMode,
  WordClue,
} from './types/game';
import { soundEngine } from './utils/soundEngine';
import { ClueVisualCard } from './components/ClueVisualCard';
import { CrosswordBoard } from './components/CrosswordBoard';
import { HostSpeechBubble } from './components/HostSpeechBubble';
import { LandingScreen } from './components/LandingScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { PodiumScreen } from './components/PodiumScreen';
import { ReactionDock } from './components/ReactionDock';
import { LeaderboardPhaseView, ReviewPhaseView } from './components/ReviewAndLeaderboard';
import { TitleEmblem } from './components/TitleEmblem';

const TOTAL_ROUNDS = 5;

function createEmptyProgress(totalCells: number) {
  return {
    solvedWordIds: [] as string[],
    filledCellsCount: 0,
    totalCellsCount: totalCells,
    hintsUsed: 0,
    plesetanText: '',
    plesetanSubmitted: false,
  };
}

function createPlayer(params: {
  id: string;
  name: string;
  avatar: PlayerAvatar;
  isHost: boolean;
  isBot: boolean;
  botPersonality?: string;
}): Player {
  return {
    id: params.id,
    name: params.name,
    avatar: params.avatar,
    isHost: params.isHost,
    isBot: params.isBot,
    botPersonality: params.botPersonality,
    score: 0,
    previousRank: 1,
    lastRoundDelta: 0,
    progress: createEmptyProgress(16),
    stats: {
      totalExactWords: 0,
      totalNearWords: 0,
      totalWordsAttempted: 0,
      totalHumorScore: 0,
      totalVotesReceived: 0,
      totalHintsUsed: 0,
      totalPlesetanSubmitted: 0,
      fastestFinishTimesMs: [],
    },
  };
}

function countUniqueCells(round: CrosswordRound): number {
  const set = new Set<string>();
  for (const w of round.words) {
    for (const c of getWordCells(w)) {
      set.add(cellKey(c.row, c.col));
    }
  }
  return set.size;
}

export default function App() {
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialRoomParam = sanitizeRoomCode(urlParams.get('room') || '');
  const autostartParam = urlParams.get('autostart') === '1';

  const [localPlayerId] = useState(() => `p-${Math.random().toString(36).slice(2, 9)}`);
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [isPaused, setIsPaused] = useState(false);
  const [roomCode, setRoomCode] = useState(() => generateRoomCode());
  const [viewMode, setViewMode] = useState<ViewMode>('player');
  const [syncStatus, setSyncStatus] = useState<SyncBackendStatus>('local');

  const [settings, setSettings] = useState<RoomSettings>({
    theme: 'random',
    roundDurationSec: 60,
    soundEnabled: true,
    aiHostEnabled: true,
    playStyle: 'solo_bot',
    useAiRounds: false,
  });

  const [players, setPlayers] = useState<Player[]>([]);
  const [rounds, setRounds] = useState<CrosswordRound[]>(() => selectRoundsForTheme('random', TOTAL_ROUNDS));
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);
  const [activePassPlayerIndex, setActivePassPlayerIndex] = useState(0);

  // Per-round interactive grid state
  const [cellValues, setCellValues] = useState<Record<string, string>>({});
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});
  const [activeWordId, setActiveWordId] = useState<string>('1-mendatar');
  const [activeCellKey, setActiveCellKey] = useState<string | null>(null);
  const [solvedWordIds, setSolvedWordIds] = useState<string[]>([]);
  const [shakingWordId, setShakingWordId] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintLoading, setHintLoading] = useState(false);
  const [plesetanInput, setPlesetanInput] = useState('');
  const [plesetanSubmitted, setPlesetanSubmitted] = useState(false);
  const [plesetanFeedback, setPlesetanFeedback] = useState<string | null>(null);

  // Round timers & review state
  const [remainingSec, setRemainingSec] = useState(60);
  const [roundStartedAt, setRoundStartedAt] = useState(Date.now());
  const [myFinishedAtMs, setMyFinishedAtMs] = useState<number | undefined>(undefined);
  const [hostMessage, setHostMessage] = useState(
    'Siapin jari & imajinasi! Tebak gambarnya, isi silangnya, bikin pecah!',
  );
  const [reviewData, setReviewData] = useState<RoundReviewData | null>(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [myVotedTargetId, setMyVotedTargetId] = useState<string | null>(null);

  // AI generation & live reactions
  const [generatingAiRounds, setGeneratingAiRounds] = useState(false);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const syncRef = useRef<RoomSyncClient | null>(null);
  const lastTickSoundRef = useRef<number>(-1);
  const phaseLockedRef = useRef(false);
  const prefetchedRoundIndicesRef = useRef<Set<number>>(new Set());

  const currentRound = rounds[currentRoundIndex] ?? STATIC_ROUNDS[0];
  const activeWord: WordClue =
    currentRound.words.find((w) => w.id === activeWordId) ?? currentRound.words[0];
  const starredWord: WordClue =
    currentRound.words.find((w) => w.id === currentRound.starredClueNumber) ?? currentRound.words[0];

  const localPlayer = players.find((p) => p.id === localPlayerId);
  const isHost = localPlayer?.isHost ?? true;

  // Keep body data-state synced for accessibility & game shell state machine
  useEffect(() => {
    let bodyState = 'title';
    if (isPaused) bodyState = 'paused';
    else if (phase === 'TITLE' || phase === 'LOBBY') bodyState = 'title';
    else if (phase === 'PODIUM') bodyState = 'gameover';
    else bodyState = 'playing';
    document.body.dataset.state = bodyState;
  }, [phase, isPaused]);

  // Keep Web Audio mute state synced
  useEffect(() => {
    soundEngine.setMuted(!settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Add floating reaction with automatic cleanup
  const pushReaction = useCallback((reaction: FloatingReaction) => {
    setReactions((prev) => [...prev.slice(-18), reaction]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 2600);
  }, []);

  // Initialize RoomSyncClient once
  useEffect(() => {
    const client = new RoomSyncClient({
      onState: (snapshot) => {
        setRoomCode(snapshot.roomCode);
        setSettings(snapshot.settings);
        setPlayers(snapshot.players);
        setRounds(snapshot.rounds);
        setCurrentRoundIndex(snapshot.currentRoundIndex);
        setPhase(snapshot.phase);
        setReviewData(snapshot.reviewData);
        setHostMessage(snapshot.hostMessage);
        setActivePassPlayerIndex(snapshot.activePassPlayerIndex);
      },
      onReaction: (reaction) => {
        pushReaction(reaction);
      },
      onStatusChange: (status) => {
        setSyncStatus(status);
      },
    });
    syncRef.current = client;
    return () => {
      client.disconnect();
    };
  }, [pushReaction]);

  // Broadcast snapshot when host mutates key state in multi_room
  const broadcastHostSnapshot = useCallback(
    (overrides?: Partial<RoomStateSnapshot>) => {
      if (!isHost || !syncRef.current) return;
      const snap: RoomStateSnapshot = {
        roomCode,
        phase,
        currentRoundIndex,
        totalRounds: TOTAL_ROUNDS,
        settings,
        players,
        rounds,
        phaseEndsAt: Date.now() + remainingSec * 1000,
        reviewData,
        hostMessage,
        activePassPlayerIndex,
        updatedAt: Date.now(),
        ...overrides,
      };
      syncRef.current.syncHostState(snap);
    },
    [
      isHost,
      roomCode,
      phase,
      currentRoundIndex,
      settings,
      players,
      rounds,
      remainingSec,
      reviewData,
      hostMessage,
      activePassPlayerIndex,
    ],
  );

  // Reset round board state cleanly
  const prepareRoundBoard = useCallback((round: CrosswordRound, durationSec: number) => {
    const firstWord = round.words[0];
    setCellValues({});
    setRevealedCells({});
    setSolvedWordIds([]);
    setShakingWordId(null);
    setHintsUsed(0);
    setPlesetanInput('');
    setPlesetanSubmitted(false);
    setPlesetanFeedback(null);
    setMyVotedTargetId(null);
    setReviewData(null);
    setMyFinishedAtMs(undefined);
    setActiveWordId(firstWord.id);
    setActiveCellKey(cellKey(firstWord.row, firstWord.col));
    setRemainingSec(durationSec);
    setRoundStartedAt(Date.now());
    lastTickSoundRef.current = -1;
    phaseLockedRef.current = false;
  }, []);

  // Begin playing a specific round index
  const startRoundIntro = useCallback(
    (roundIdx: number, roundList: CrosswordRound[], activeSettings: RoomSettings, skipIntro = false) => {
      const targetRound = roundList[roundIdx] ?? STATIC_ROUNDS[0];
      const totalCells = countUniqueCells(targetRound);

      setCurrentRoundIndex(roundIdx);
      setPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          progress: createEmptyProgress(totalCells),
        })),
      );
      prepareRoundBoard(targetRound, activeSettings.roundDurationSec);
      setHostMessage(
        `Ronde ${roundIdx + 1}: "${targetRound.theme}"! Awas ketawa duluan sebelum kotaknya penuh!`,
      );

      if (skipIntro) {
        setPhase('PLAYING');
        setRemainingSec(activeSettings.roundDurationSec);
      } else {
        setPhase('INTRO');
        setRemainingSec(4);
      }
      soundEngine.playPop(2);
    },
    [prepareRoundBoard],
  );

  // Quick Play (Solo vs Bot)
  const handleQuickPlay = useCallback(
    (nickname: string, avatar: PlayerAvatar) => {
      const code = generateRoomCode();
      const human = createPlayer({
        id: localPlayerId,
        name: nickname,
        avatar,
        isHost: true,
        isBot: false,
      });
      const bots = BOT_PERSONAS.map((b) =>
        createPlayer({
          id: b.id,
          name: b.name,
          avatar: b.avatar,
          isHost: false,
          isBot: true,
          botPersonality: b.personality,
        }),
      );
      const nextPlayers = [human, ...bots];
      const nextSettings: RoomSettings = { ...settings, playStyle: 'solo_bot' };
      const nextRounds = selectRoundsForTheme(nextSettings.theme, TOTAL_ROUNDS);

      setRoomCode(code);
      setSettings(nextSettings);
      setPlayers(nextPlayers);
      setRounds(nextRounds);
      setViewMode('player');
      setIsPaused(false);
      startRoundIntro(0, nextRounds, nextSettings, false);
    },
    [localPlayerId, settings, startRoundIntro],
  );

  // Support ?autostart=1 for instant entry into active Round 1 gameplay
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (autostartParam && !autostartDoneRef.current) {
      autostartDoneRef.current = true;
      const human = createPlayer({
        id: localPlayerId,
        name: 'Pemain Demo',
        avatar: PLAYER_AVATARS[0],
        isHost: true,
        isBot: false,
      });
      const bots = BOT_PERSONAS.map((b) =>
        createPlayer({
          id: b.id,
          name: b.name,
          avatar: b.avatar,
          isHost: false,
          isBot: true,
          botPersonality: b.personality,
        }),
      );
      const nextRounds = selectRoundsForTheme('random', TOTAL_ROUNDS);
      setPlayers([human, ...bots]);
      setRounds(nextRounds);
      startRoundIntro(0, nextRounds, settings, true);
    }
  }, [autostartParam, localPlayerId, settings, startRoundIntro]);

  // Create Room (Host Lobby)
  const handleCreateRoom = async (nickname: string, avatar: PlayerAvatar) => {
    const code = generateRoomCode();
    const human = createPlayer({
      id: localPlayerId,
      name: nickname,
      avatar,
      isHost: true,
      isBot: false,
    });
    const bots = BOT_PERSONAS.slice(0, 2).map((b) =>
      createPlayer({
        id: b.id,
        name: b.name,
        avatar: b.avatar,
        isHost: false,
        isBot: true,
        botPersonality: b.personality,
      }),
    );
    const nextPlayers = [human, ...bots];
    const nextRounds = selectRoundsForTheme(settings.theme, TOTAL_ROUNDS);

    setRoomCode(code);
    setPlayers(nextPlayers);
    setRounds(nextRounds);
    setPhase('LOBBY');
    soundEngine.playPop(1);

    await syncRef.current?.createRoom(
      {
        roomCode: code,
        phase: 'LOBBY',
        currentRoundIndex: 0,
        totalRounds: TOTAL_ROUNDS,
        settings,
        players: nextPlayers,
        rounds: nextRounds,
        phaseEndsAt: Date.now(),
        reviewData: null,
        hostMessage,
        activePassPlayerIndex: 0,
        updatedAt: Date.now(),
      },
      localPlayerId,
    );
  };

  // Join Room
  const handleJoinRoom = async (
    code: string,
    nickname: string,
    avatar: PlayerAvatar,
  ): Promise<string | null> => {
    const player = createPlayer({
      id: localPlayerId,
      name: nickname,
      avatar,
      isHost: false,
      isBot: false,
    });
    const res = await syncRef.current?.joinRoom(code, player);
    if (!res?.ok || !res.snapshot) {
      return res?.error || 'Room tidak ditemukan.';
    }
    setRoomCode(res.snapshot.roomCode);
    setSettings(res.snapshot.settings);
    setPlayers(res.snapshot.players);
    setRounds(res.snapshot.rounds);
    setCurrentRoundIndex(res.snapshot.currentRoundIndex);
    setPhase(res.snapshot.phase);
    setViewMode('player');
    soundEngine.playWordCorrect();
    return null;
  };

  // Lobby Settings Update
  const handleUpdateSettings = (patch: Partial<RoomSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (patch.theme && patch.theme !== settings.theme) {
      const themedRounds = selectRoundsForTheme(patch.theme, TOTAL_ROUNDS);
      setRounds(themedRounds);
      broadcastHostSnapshot({ settings: next, rounds: themedRounds });
    } else {
      broadcastHostSnapshot({ settings: next });
    }
  };

  const handleAddBot = () => {
    const existingIds = new Set(players.map((p) => p.id));
    const available = BOT_PERSONAS.find((b) => !existingIds.has(b.id));
    const botIdx = players.filter((p) => p.isBot).length;
    const persona = available ?? BOT_PERSONAS[botIdx % BOT_PERSONAS.length];
    const botPlayer = createPlayer({
      id: available ? persona.id : `bot-${Date.now().toString(36)}`,
      name: available ? persona.name : `${persona.name} #${botIdx + 1}`,
      avatar: PLAYER_AVATARS[(players.length + 1) % PLAYER_AVATARS.length],
      isHost: false,
      isBot: true,
      botPersonality: persona.personality,
    });
    const nextPlayers = [...players, botPlayer];
    setPlayers(nextPlayers);
    broadcastHostSnapshot({ players: nextPlayers });
    soundEngine.playPop(2);
  };

  const handleAddLocalPlayer = (name: string) => {
    const p = createPlayer({
      id: `local-${Date.now().toString(36)}`,
      name: sanitizeNickname(name),
      avatar: PLAYER_AVATARS[players.length % PLAYER_AVATARS.length],
      isHost: false,
      isBot: false,
    });
    const nextPlayers = [...players, p];
    setPlayers(nextPlayers);
    broadcastHostSnapshot({ players: nextPlayers });
    soundEngine.playPop(3);
  };

  const handleRemovePlayer = (pid: string) => {
    const nextPlayers = players.filter((p) => p.id !== pid);
    setPlayers(nextPlayers);
    broadcastHostSnapshot({ players: nextPlayers });
  };

  const handleGenerateAiRounds = async () => {
    setGeneratingAiRounds(true);
    setAiStatusNote('Sedang meracik soal TTS baru via Gemini & memvalidasi persilangan 7×7...');
    const { round, fromAi } = await requestAiRound(settings.theme, 1);
    setGeneratingAiRounds(false);
    if (fromAi) {
      const updated = [round, ...rounds.slice(1)];
      setRounds(updated);
      setSettings((s) => ({ ...s, useAiRounds: true }));
      setAiStatusNote(`Berhasil! Ronde 1 baru "${round.theme}" (${round.words.length} kata) siap dimainkan.`);
      broadcastHostSnapshot({ rounds: updated });
      soundEngine.playWordCorrect();
    } else {
      setAiStatusNote('API AI sedang sibuk — otomatis memakai 5 ronde bank soal tervalidasi yang siap dimainkan!');
    }
  };

  // Pre-fetch next AI round in background during Review if AI rounds enabled
  useEffect(() => {
    if (phase !== 'REVIEW' || !settings.useAiRounds) return;
    const nextIdx = currentRoundIndex + 1;
    if (nextIdx >= TOTAL_ROUNDS || prefetchedRoundIndicesRef.current.has(nextIdx)) return;
    prefetchedRoundIndicesRef.current.add(nextIdx);

    void requestAiRound(settings.theme, nextIdx + 1).then(({ round, fromAi }) => {
      if (!fromAi) return;
      setRounds((prev) => prev.map((r, idx) => (idx === nextIdx ? round : r)));
    });
  }, [phase, currentRoundIndex, settings.useAiRounds, settings.theme]);

  // Transition from PLAYING -> REVIEW (evaluate grid scores + AI Host plesetan)
  const enterReviewPhase = useCallback(async () => {
    if (phaseLockedRef.current) return;
    phaseLockedRef.current = true;

    const elapsedMs = myFinishedAtMs ?? Date.now() - roundStartedAt;
    const myGridEval = evaluateRoundGridScore({
      round: currentRound,
      cellValues,
      elapsedMs,
      durationSec: settings.roundDurationSec,
      hintsUsed,
    });

    if (myGridEval.exactCount < currentRound.words.length) {
      soundEngine.playBuzzer();
    } else {
      soundEngine.playWordCorrect();
    }

    // Build submissions for Starred Clue plesetan spotlight
    const myCleanPlesetan = sanitizePlesetanInput(plesetanInput);
    const submissions: SubmissionForEval[] = [];

    const activeActorId =
      settings.playStyle === 'pass_and_play'
        ? players[activePassPlayerIndex]?.id ?? localPlayerId
        : localPlayerId;

    const activeActor = players.find((p) => p.id === activeActorId);
    if (activeActor && myCleanPlesetan.length > 0) {
      submissions.push({
        playerId: activeActor.id,
        playerName: activeActor.name,
        avatarEmoji: activeActor.avatar.emoji,
        text: myCleanPlesetan,
      });
    }

    // Add bot or other remote players' plesetan submissions
    for (const p of players) {
      if (p.id === activeActorId) continue;
      if (p.isBot) {
        const persona =
          BOT_PERSONAS.find((b) => b.id === p.id || p.name.startsWith(b.name)) ?? BOT_PERSONAS[0];
        const answerPool = persona.plesetanByAnswer[starredWord.answer];
        const chosen = answerPool
          ? answerPool[(currentRoundIndex + p.name.length) % answerPool.length]
          : persona.genericPlesetan[(currentRoundIndex + p.name.length) % persona.genericPlesetan.length];
        submissions.push({
          playerId: p.id,
          playerName: p.name,
          avatarEmoji: p.avatar.emoji,
          text: chosen,
        });
      } else if (p.progress.plesetanText.trim()) {
        submissions.push({
          playerId: p.id,
          playerName: p.name,
          avatarEmoji: p.avatar.emoji,
          text: p.progress.plesetanText.trim(),
        });
      }
    }

    // Store base grid scores now, then add AI humor + votes before leaderboard
    const rankedBefore = [...players].sort((a, b) => b.score - a.score);
    const rankMap = new Map(rankedBefore.map((p, i) => [p.id, i + 1]));

    setPlayers((prev) =>
      prev.map((p) => {
        const prevRank = rankMap.get(p.id) ?? 1;
        if (p.id === activeActorId) {
          return {
            ...p,
            previousRank: prevRank,
            lastRoundDelta: myGridEval.totalGridPoints,
            score: p.score + myGridEval.totalGridPoints,
            stats: {
              ...p.stats,
              totalExactWords: p.stats.totalExactWords + myGridEval.exactCount,
              totalNearWords: p.stats.totalNearWords + myGridEval.nearCount,
              totalWordsAttempted: p.stats.totalWordsAttempted + currentRound.words.length,
              totalHintsUsed: p.stats.totalHintsUsed + hintsUsed,
              totalPlesetanSubmitted:
                p.stats.totalPlesetanSubmitted + (myCleanPlesetan.length > 0 ? 1 : 0),
              fastestFinishTimesMs: myFinishedAtMs
                ? [...p.stats.fastestFinishTimesMs, myFinishedAtMs]
                : p.stats.fastestFinishTimesMs,
            },
          };
        }

        if (p.isBot) {
          const persona =
            BOT_PERSONAS.find((b) => b.id === p.id || p.name.startsWith(b.name)) ?? BOT_PERSONAS[0];
          const botSolved = Math.max(
            1,
            Math.min(
              currentRound.words.length,
              Math.round(currentRound.words.length * persona.accuracyRate + (Math.random() - 0.5)),
            ),
          );
          const botSpeedBonus = botSolved === currentRound.words.length ? 12 : 0;
          const botHints = Math.random() < 0.3 ? 1 : 0;
          const botGridPts = Math.max(0, botSolved * 100 + botSpeedBonus - botHints * 10);
          const botFinishMs = (persona.speedRangeSec[0] + Math.random() * 14) * 1000;
          return {
            ...p,
            previousRank: prevRank,
            lastRoundDelta: botGridPts,
            score: p.score + botGridPts,
            stats: {
              ...p.stats,
              totalExactWords: p.stats.totalExactWords + botSolved,
              totalWordsAttempted: p.stats.totalWordsAttempted + currentRound.words.length,
              totalHintsUsed: p.stats.totalHintsUsed + botHints,
              totalPlesetanSubmitted: p.stats.totalPlesetanSubmitted + 1,
              fastestFinishTimesMs:
                botSolved === currentRound.words.length
                  ? [...p.stats.fastestFinishTimesMs, botFinishMs]
                  : p.stats.fastestFinishTimesMs,
            },
          };
        }

        return { ...p, previousRank: prevRank, lastRoundDelta: 0 };
      }),
    );

    setPhase('REVIEW');
    setRemainingSec(28);
    setLoadingReview(true);

    const evalResult = await evaluatePlesetanWithAi({
      theme: currentRound.theme,
      starredWord,
      submissions: submissions.slice(0, 4),
      aiHostEnabled: settings.aiHostEnabled,
    });

    // Simulate bot votes on other players' submissions (never self-vote)
    const withBotVotes = evalResult.evaluations.map((ev) => ({ ...ev, votes: [...ev.votes] }));
    const bots = players.filter((p) => p.isBot);
    for (const bot of bots) {
      const candidates = withBotVotes.filter((ev) => ev.playerId !== bot.id);
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (!pick.votes.includes(bot.id)) {
          pick.votes.push(bot.id);
        }
      }
    }

    const finalReview: RoundReviewData = {
      ...evalResult,
      evaluations: withBotVotes,
    };
    setReviewData(finalReview);
    setLoadingReview(false);
    setHostMessage(finalReview.hostOpeningLine);
  }, [
    activePassPlayerIndex,
    cellValues,
    currentRound,
    currentRoundIndex,
    hintsUsed,
    localPlayerId,
    myFinishedAtMs,
    players,
    plesetanInput,
    roundStartedAt,
    settings.aiHostEnabled,
    settings.playStyle,
    settings.roundDurationSec,
    starredWord,
  ]);

  // Proceed from REVIEW -> LEADERBOARD (apply humor + vote ngakak points)
  const proceedToLeaderboard = useCallback(() => {
    if (reviewData) {
      const evalByPlayer = new Map(reviewData.evaluations.map((ev) => [ev.playerId, ev]));
      setPlayers((prev) =>
        prev.map((p) => {
          const ev = evalByPlayer.get(p.id);
          if (!ev) return p;
          const aiBonus = ev.humorScore + ev.relevanceScore;
          const voteBonus = ev.votes.length * 15;
          const bonusTotal = aiBonus + voteBonus;
          return {
            ...p,
            score: p.score + bonusTotal,
            lastRoundDelta: p.lastRoundDelta + bonusTotal,
            stats: {
              ...p.stats,
              totalHumorScore: p.stats.totalHumorScore + aiBonus,
              totalVotesReceived: p.stats.totalVotesReceived + ev.votes.length,
            },
          };
        }),
      );
    }
    setPhase('LEADERBOARD');
    setRemainingSec(8);
    soundEngine.playPop(3);
  }, [reviewData]);

  // Proceed from LEADERBOARD -> Next Round or PODIUM
  const handleNextRound = useCallback(() => {
    if (currentRoundIndex + 1 >= TOTAL_ROUNDS) {
      setPhase('PODIUM');
      soundEngine.playFanfare();
      return;
    }
    if (settings.playStyle === 'pass_and_play') {
      const humanCount = players.filter((p) => !p.isBot).length;
      if (humanCount > 0) {
        setActivePassPlayerIndex((prev) => (prev + 1) % humanCount);
      }
    }
    startRoundIntro(currentRoundIndex + 1, rounds, settings, false);
  }, [currentRoundIndex, players, rounds, settings, startRoundIntro]);

  // Master countdown timer for INTRO, PLAYING, REVIEW, LEADERBOARD
  useEffect(() => {
    if (isPaused) return;
    if (phase !== 'INTRO' && phase !== 'PLAYING' && phase !== 'REVIEW' && phase !== 'LEADERBOARD') {
      return;
    }

    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          return 0;
        }
        const next = prev - 1;
        if (phase === 'PLAYING' && next <= 10 && next > 0 && lastTickSoundRef.current !== next) {
          lastTickSoundRef.current = next;
          soundEngine.playTick(next <= 5);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, isPaused]);

  // Trigger phase transitions when remainingSec hits 0
  useEffect(() => {
    if (isPaused || remainingSec > 0) return;
    if (phase === 'INTRO') {
      setPhase('PLAYING');
      setRemainingSec(settings.roundDurationSec);
      setRoundStartedAt(Date.now());
    } else if (phase === 'PLAYING') {
      void enterReviewPhase();
    } else if (phase === 'REVIEW' && !loadingReview) {
      proceedToLeaderboard();
    } else if (phase === 'LEADERBOARD') {
      handleNextRound();
    }
  }, [
    remainingSec,
    phase,
    isPaused,
    loadingReview,
    settings.roundDurationSec,
    enterReviewPhase,
    proceedToLeaderboard,
    handleNextRound,
  ]);

  // Realistic bot progress & live reactions during PLAYING phase
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) return;
    const bots = players.filter((p) => p.isBot);
    if (bots.length === 0) return;

    const interval = window.setInterval(() => {
      const pickBot = bots[Math.floor(Math.random() * bots.length)];
      if (!pickBot) return;

      // Increment bot solved word progress gradually
      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id !== pickBot.id) return p;
          if (p.progress.solvedWordIds.length >= currentRound.words.length) return p;
          const nextWord = currentRound.words[p.progress.solvedWordIds.length];
          if (!nextWord) return p;
          return {
            ...p,
            progress: {
              ...p.progress,
              solvedWordIds: [...p.progress.solvedWordIds, nextWord.id],
            },
          };
        }),
      );

      // Occasional playful bot emoji reaction
      if (Math.random() < 0.45) {
        const pool = ['😂', '🔥', '🤯', '👏'];
        const emoji = pool[Math.floor(Math.random() * pool.length)];
        pushReaction({
          id: `bot-r-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          emoji,
          senderName: pickBot.name,
          xPercent: 14 + Math.floor(Math.random() * 72),
          createdAt: Date.now(),
        });
      }
    }, 6500);

    return () => window.clearInterval(interval);
  }, [phase, isPaused, players.length, currentRound.words, pushReaction]);

  // Global keyboard shortcuts (Escape/P for pause, M for mute) when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (e.key === 'Escape' && (phase === 'PLAYING' || phase === 'REVIEW' || phase === 'INTRO')) {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      } else if (!isInput && (e.key === 'p' || e.key === 'P') && phase === 'PLAYING') {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      } else if (!isInput && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  // --- Crossword Interaction Handlers ---
  const checkSolvedWords = useCallback(
    (nextValues: Record<string, string>, touchedWordId: string) => {
      const nextSolved: string[] = [];
      let newlySolved = false;

      for (const w of currentRound.words) {
        const typed = getWordTypedString(w, nextValues);
        if (typed === w.answer) {
          nextSolved.push(w.id);
          if (!solvedWordIds.includes(w.id)) {
            newlySolved = true;
          }
        }
      }

      if (newlySolved) {
        soundEngine.playWordCorrect();
      } else {
        // Check if user just filled the last letter of touchedWordId and it's wrong -> playful shake
        const touched = currentRound.words.find((w) => w.id === touchedWordId);
        if (touched) {
          const typed = getWordTypedString(touched, nextValues);
          if (typed.length === touched.answer.length && typed !== touched.answer) {
            setShakingWordId(touched.id);
            soundEngine.playWordShake();
            window.setTimeout(() => setShakingWordId(null), 360);
          }
        }
      }

      setSolvedWordIds(nextSolved);

      if (nextSolved.length === currentRound.words.length && !myFinishedAtMs) {
        const finishedTime = Date.now() - roundStartedAt;
        setMyFinishedAtMs(finishedTime);
        setHostMessage(
          `Wihhh ngebut banget! Semua ${currentRound.words.length} kata beres! Jangan lupa kirim Bonus Plesetan ⭐ ya!`,
        );
      }

      const filledCellsCount = Object.values(nextValues).filter(Boolean).length;
      const myProgress = {
        solvedWordIds: nextSolved,
        filledCellsCount,
        totalCellsCount: countUniqueCells(currentRound),
        finishedAtMs: myFinishedAtMs,
        hintsUsed,
        plesetanText: plesetanInput,
        plesetanSubmitted,
      };
      setPlayers((prev) =>
        prev.map((p) => (p.id === localPlayerId ? { ...p, progress: myProgress } : p)),
      );
      syncRef.current?.sendPlayerProgress(myProgress);
    },
    [
      currentRound,
      hintsUsed,
      localPlayerId,
      myFinishedAtMs,
      plesetanInput,
      plesetanSubmitted,
      roundStartedAt,
      solvedWordIds,
    ],
  );

  const handleSelectCell = (
    row: number,
    col: number,
    preferredWordId?: string,
    allowToggle = false,
  ) => {
    const key = cellKey(row, col);
    const matchingWords = currentRound.words.filter((w) =>
      getWordCells(w).some((c) => c.row === row && c.col === col),
    );
    if (matchingWords.length === 0) return;

    if (preferredWordId && matchingWords.some((w) => w.id === preferredWordId)) {
      setActiveWordId(preferredWordId);
    } else if (allowToggle && activeCellKey === key && matchingWords.length > 1) {
      // Toggle direction only on deliberate re-click of already focused intersection or Spacebar
      const other = matchingWords.find((w) => w.id !== activeWordId) ?? matchingWords[0];
      setActiveWordId(other.id);
    } else if (!matchingWords.some((w) => w.id === activeWordId)) {
      setActiveWordId(matchingWords[0].id);
    }
    setActiveCellKey(key);
  };

  const handleSelectWord = (word: WordClue) => {
    setActiveWordId(word.id);
    const cells = getWordCells(word);
    setActiveCellKey(cellKey(cells[0].row, cells[0].col));
    soundEngine.playPop(0);
  };

  const handleChangeCell = (row: number, col: number, letter: string) => {
    const key = cellKey(row, col);
    const nextValues = { ...cellValues, [key]: letter };
    setCellValues(nextValues);
    if (letter) {
      soundEngine.playPop((row + col) % 4);
      // Auto-advance to next cell in active word
      const cells = getWordCells(activeWord);
      const idx = cells.findIndex((c) => c.row === row && c.col === col);
      if (idx >= 0 && idx < cells.length - 1) {
        const nextCell = cells[idx + 1];
        setActiveCellKey(cellKey(nextCell.row, nextCell.col));
      }
    }
    checkSolvedWords(nextValues, activeWord.id);
  };

  const handleBackspaceCell = (row: number, col: number) => {
    const key = cellKey(row, col);
    if (cellValues[key]) {
      const nextValues = { ...cellValues, [key]: '' };
      setCellValues(nextValues);
      checkSolvedWords(nextValues, activeWord.id);
      return;
    }
    const cells = getWordCells(activeWord);
    const idx = cells.findIndex((c) => c.row === row && c.col === col);
    if (idx > 0) {
      const prevCell = cells[idx - 1];
      const prevKey = cellKey(prevCell.row, prevCell.col);
      const nextValues = { ...cellValues, [prevKey]: '' };
      setCellValues(nextValues);
      setActiveCellKey(prevKey);
      checkSolvedWords(nextValues, activeWord.id);
    }
  };

  const handleMoveArrow = (row: number, col: number, dr: number, dc: number) => {
    const nr = row + dr;
    const nc = col + dc;
    const hasLetter = currentRound.words.some((w) =>
      getWordCells(w).some((c) => c.row === nr && c.col === nc),
    );
    if (hasLetter) {
      handleSelectCell(nr, nc);
    }
  };

  const handleSwitchWord = () => {
    const idx = currentRound.words.findIndex((w) => w.id === activeWord.id);
    const next = currentRound.words[(idx + 1) % currentRound.words.length];
    if (next) handleSelectWord(next);
  };

  // Hint handler (-10 pts, max 2 per round)
  const handleUseHint = async () => {
    if (hintsUsed >= 2 || hintLoading) return;
    const cells = getWordCells(activeWord);
    const missing = cells.filter((c) => cellValues[cellKey(c.row, c.col)] !== c.letter);
    if (missing.length === 0) return;

    const pick = missing[Math.floor(Math.random() * missing.length)];
    const k = cellKey(pick.row, pick.col);
    const nextValues = { ...cellValues, [k]: pick.letter };
    setCellValues(nextValues);
    setRevealedCells((prev) => ({ ...prev, [k]: true }));
    setHintsUsed((h) => h + 1);
    soundEngine.playPop(4);
    checkSolvedWords(nextValues, activeWord.id);

    setHintLoading(true);
    const pattern = cells
      .map((c) => nextValues[cellKey(c.row, c.col)] || '_')
      .join(' ');
    const witty = await requestWittyHint({
      word: activeWord,
      revealedPattern: pattern,
      aiHostEnabled: settings.aiHostEnabled,
    });
    setHintLoading(false);
    setHostMessage(witty);
  };

  // Submit Bonus Plesetan
  const handleSubmitPlesetan = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlesetanInput(plesetanInput);
    if (clean.length < 3) {
      setPlesetanFeedback('Tulis plesetan minimal 3 karakter biar Host Ngakak bisa ketawa!');
      return;
    }
    setPlesetanInput(clean);
    setPlesetanSubmitted(true);
    setPlesetanFeedback('Terkirim! Siap masuk panggung Spotlight pas Review nanti.');
    soundEngine.playVote();
    syncRef.current?.sendPlayerProgress({
      solvedWordIds,
      filledCellsCount: Object.values(cellValues).filter(Boolean).length,
      totalCellsCount: countUniqueCells(currentRound),
      finishedAtMs: myFinishedAtMs,
      hintsUsed,
      plesetanText: clean,
      plesetanSubmitted: true,
    });
  };

  // Vote Ngakak in Review Phase
  const handleVoteNgakak = (targetPlayerId: string) => {
    if (targetPlayerId === localPlayerId || !reviewData) return;
    setMyVotedTargetId(targetPlayerId);
    soundEngine.playVote();
    syncRef.current?.sendVote(targetPlayerId);

    setReviewData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        evaluations: prev.evaluations.map((ev) => {
          const filtered = ev.votes.filter((id) => id !== localPlayerId);
          if (ev.playerId === targetPlayerId) {
            return { ...ev, votes: [...filtered, localPlayerId] };
          }
          return { ...ev, votes: filtered };
        }),
      };
    });
  };

  // Live Emoji Reaction
  const handleSendReaction = (emoji: string) => {
    soundEngine.playPop(2);
    const senderName = localPlayer?.name || 'Kamu';
    const reaction = syncRef.current?.sendReaction(emoji, senderName);
    if (reaction && syncStatus === 'websocket') {
      // Server echoes reactions back; avoid double local echo in ws mode
      return;
    }
    if (!reaction) {
      pushReaction({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        emoji,
        senderName,
        xPercent: 14 + Math.floor(Math.random() * 72),
        createdAt: Date.now(),
      });
    }
  };

  // Play Again (Fresh session, rotated themes)
  const handlePlayAgain = () => {
    const rotated = [...STATIC_ROUNDS.slice(1), STATIC_ROUNDS[0]].map((r, i) => ({
      ...r,
      roundNumber: i + 1,
    }));
    setRounds(rotated);
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        score: 0,
        previousRank: 1,
        lastRoundDelta: 0,
        progress: createEmptyProgress(countUniqueCells(rotated[0])),
        stats: {
          totalExactWords: 0,
          totalNearWords: 0,
          totalWordsAttempted: 0,
          totalHumorScore: 0,
          totalVotesReceived: 0,
          totalHintsUsed: 0,
          totalPlesetanSubmitted: 0,
          fastestFinishTimesMs: [],
        },
      })),
    );
    setIsPaused(false);
    startRoundIntro(0, rotated, settings, false);
  };

  // --- Screen Routing ---
  if (phase === 'TITLE') {
    return (
      <LandingScreen
        initialRoomCode={initialRoomParam}
        soundEnabled={settings.soundEnabled}
        onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
        onQuickPlay={handleQuickPlay}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
      />
    );
  }

  if (phase === 'LOBBY') {
    return (
      <LobbyScreen
        roomCode={roomCode}
        players={players}
        localPlayerId={localPlayerId}
        settings={settings}
        viewMode={viewMode}
        syncStatus={syncStatus}
        generatingAiRounds={generatingAiRounds}
        aiStatusNote={aiStatusNote}
        onUpdateSettings={handleUpdateSettings}
        onChangeViewMode={setViewMode}
        onAddBot={handleAddBot}
        onAddLocalPlayer={handleAddLocalPlayer}
        onRemovePlayer={handleRemovePlayer}
        onGenerateAiRounds={handleGenerateAiRounds}
        onStartGame={() => startRoundIntro(0, rounds, settings, false)}
        onLeaveLobby={() => setPhase('TITLE')}
      />
    );
  }

  if (phase === 'PODIUM') {
    return (
      <PodiumScreen
        players={players}
        onPlayAgain={handlePlayAgain}
        onBackToTitle={() => {
          setIsPaused(false);
          setPhase('TITLE');
        }}
      />
    );
  }

  const starredTypedPreview = getWordCells(starredWord)
    .map((c) => cellValues[cellKey(c.row, c.col)] || '_')
    .join(' ');

  const myScore = localPlayer?.score ?? 0;
  const activePassPlayer =
    settings.playStyle === 'pass_and_play'
      ? players[activePassPlayerIndex % Math.max(1, players.length)]
      : null;

  return (
    <div className="min-h-screen bg-confetti-dots px-3 sm:px-6 pt-3 pb-24">
      {/* Compact Game HUD Header */}
      <header className="max-w-6xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <TitleEmblem compact />
          <span className="hidden sm:inline text-xs font-bold text-ink/65 tabular-nums">
            Room {roomCode} · Ronde {currentRoundIndex + 1}/{TOTAL_ROUNDS} · {currentRound.theme}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Timer readout */}
          <div
            className={`px-3 py-1.5 rounded-xl border-[2.5px] border-ink shadow-[0_3px_0_#1E293B] font-display font-bold text-base sm:text-lg tabular-nums flex items-center gap-1.5 ${
              phase === 'PLAYING' && remainingSec <= 10
                ? 'bg-coral text-white'
                : 'bg-sunny text-ink'
            }`}
            aria-label={`Sisa waktu ${remainingSec} detik`}
            data-testid="hud-timer"
          >
            <Clock className="w-4 h-4" />
            {remainingSec}s
          </div>

          {/* Score readout */}
          <div
            className="px-3 py-1.5 rounded-xl bg-white border-[2.5px] border-ink shadow-[0_3px_0_#1E293B] font-display font-bold text-base sm:text-lg text-ink tabular-nums"
            data-testid="hud-score"
          >
            {myScore} pts
          </div>

          {/* View Mode toggle for Host */}
          {isHost && phase === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'player' ? 'host_stage' : 'player'))}
              title={viewMode === 'host_stage' ? 'Pindah ke Tampilan Pemain' : 'Pindah ke Layar Host Share Screen'}
              aria-label={viewMode === 'host_stage' ? 'Pindah ke Tampilan Pemain' : 'Pindah ke Layar Host Share Screen'}
              className="neo-btn bg-white h-10 px-3 rounded-xl text-xs font-bold text-ink hidden md:flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {viewMode === 'host_stage' ? (
                <>
                  <Smartphone className="w-4 h-4" />
                  Mode Pemain
                </>
              ) : (
                <>
                  <Monitor className="w-4 h-4" />
                  Layar Host
                </>
              )}
            </button>
          )}

          {/* Mute & Pause compact icon controls */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
            }}
            aria-label={settings.soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            className="neo-btn bg-white w-10 h-10 rounded-xl flex items-center justify-center text-ink cursor-pointer"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5 text-coral" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setIsPaused(true);
            }}
            aria-label="Jeda permainan"
            className="neo-btn bg-white w-10 h-10 rounded-xl flex items-center justify-center text-ink cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile round summary line */}
      <p className="sm:hidden max-w-6xl mx-auto mb-3 text-xs font-bold text-ink/70">
        Ronde {currentRoundIndex + 1}/{TOTAL_ROUNDS} · {currentRound.theme} · {solvedWordIds.length}/{currentRound.words.length} kata
      </p>

      {/* PHASE: INTRO */}
      {phase === 'INTRO' && (
        <main className="max-w-2xl mx-auto py-8">
          <div className="neo-card p-6 sm:p-10 bg-white text-center space-y-5">
            <p className="font-display text-sm font-bold uppercase tracking-widest text-star">
              Ronde {currentRoundIndex + 1} dari {TOTAL_ROUNDS}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-ink [text-wrap:balance]">
              {currentRound.theme}
            </h1>
            {activePassPlayer && (
              <p className="font-display text-lg font-bold text-coral">
                Giliran Pass &amp; Play: {activePassPlayer.avatar.emoji} {activePassPlayer.name}!
              </p>
            )}
            <HostSpeechBubble message={hostMessage} />
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setPhase('PLAYING');
                  setRemainingSec(settings.roundDurationSec);
                  setRoundStartedAt(Date.now());
                }}
                className="neo-btn h-13 px-7 rounded-xl bg-sunny text-ink font-display text-lg font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-ink" />
                Gas Mulai Sekarang! ({remainingSec}s)
              </button>
            </div>
          </div>
        </main>
      )}

      {/* PHASE: PLAYING */}
      {phase === 'PLAYING' && (
        <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Active Clue Spotlight Card — First on Mobile, Top-Right on Desktop */}
          <section className="lg:col-span-6 lg:col-start-7 lg:row-start-1 neo-card p-3.5 sm:p-5 bg-white">
            <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
              <h2 className="font-display text-base sm:text-xl font-bold text-ink">
                Soal {activeWord.number} {activeWord.direction === 'across' ? 'Mendatar' : 'Menurun'} · {activeWord.answer.length} Huruf
              </h2>
              <span className="text-xs font-bold text-ink/60 whitespace-nowrap">
                Tap buat zoom
              </span>
            </div>

            <div className="hidden sm:block">
              <ClueVisualCard
                clue={activeWord}
                isStarred={activeWord.id === currentRound.starredClueNumber}
              />
            </div>
            <div className="sm:hidden">
              <ClueVisualCard
                clue={activeWord}
                isStarred={activeWord.id === currentRound.starredClueNumber}
                compact
              />
            </div>

            <div className="mt-3">
              <p className="text-xs font-extrabold uppercase tracking-wide text-skyfun">
                Kisi-Kisi Receh
              </p>
              <p className="mt-0.5 text-sm sm:text-lg font-bold text-ink leading-snug">
                {activeWord.hint}
              </p>
            </div>
          </section>

          {/* Interactive 7x7 Grid + Clue Selector — Second on Mobile, Left Column on Desktop */}
          <section className="lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:row-span-3 space-y-4">
            <div className="neo-card p-3.5 sm:p-5 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-ink">
                    {viewMode === 'host_stage'
                      ? 'Papan Layar Utama (Share Screen)'
                      : activePassPlayer
                        ? `Giliran ${activePassPlayer.avatar.emoji} ${activePassPlayer.name}`
                        : 'Papan TTS Mini 7×7'}
                  </h2>
                  <p className="text-xs font-semibold text-ink/60 tabular-nums" data-testid="solved-count">
                    Selesai {solvedWordIds.length}/{currentRound.words.length} kata · Klik kotak atau nomor soal
                  </p>
                </div>

                {viewMode === 'player' && (
                  <button
                    type="button"
                    disabled={hintsUsed >= 2 || hintLoading}
                    onClick={handleUseHint}
                    className="neo-btn h-10 px-3.5 rounded-xl bg-skyfun text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4" />
                    {hintLoading ? 'Mikir...' : `Hint (-10) · ${2 - hintsUsed}x`}
                  </button>
                )}
              </div>

              {/* Interactive 7x7 Grid */}
              <div className="flex justify-center">
                <CrosswordBoard
                  round={currentRound}
                  cellValues={cellValues}
                  activeWordId={activeWord.id}
                  activeCellKey={activeCellKey}
                  solvedWordIds={solvedWordIds}
                  shakingWordId={shakingWordId}
                  revealedCells={revealedCells}
                  readOnly={viewMode === 'host_stage'}
                  size={viewMode === 'host_stage' ? 'large' : 'normal'}
                  onSelectCell={handleSelectCell}
                  onChangeCell={handleChangeCell}
                  onBackspaceCell={handleBackspaceCell}
                  onMoveArrow={handleMoveArrow}
                  onSwitchWord={handleSwitchWord}
                />
              </div>

              {/* Clue switcher buttons (Mendatar / Menurun) */}
              <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Pilih nomor soal TTS">
                {currentRound.words.map((w) => {
                  const isSelected = w.id === activeWord.id;
                  const isSolved = solvedWordIds.includes(w.id);
                  const isStar = w.id === currentRound.starredClueNumber;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleSelectWord(w)}
                      className={`p-2.5 rounded-xl border-2 border-ink text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-sunny text-ink shadow-[0_3px_0_#1E293B]'
                          : isSolved
                            ? 'bg-mint/20 text-ink'
                            : 'bg-cream/60 hover:bg-cream text-ink'
                      }`}
                    >
                      <span className="font-display font-bold text-xs sm:text-sm truncate">
                        {w.number} {w.direction === 'across' ? 'Mendatar' : 'Menurun'} ({w.answer.length})
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {isStar && <Star className="w-3.5 h-3.5 fill-star text-star" aria-label="Gambar Bintang" />}
                        {isSolved && <CheckCircle2 className="w-4 h-4 text-fresh" aria-label="Tepat" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Player Progress Feed (no spoilers) */}
            <div className="neo-card p-4 bg-white">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h3 className="font-display text-base font-bold text-ink">
                  Progres Pemain Live
                </h3>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void enterReviewPhase()}
                    className="neo-btn h-9 px-3.5 rounded-xl bg-coral text-white font-display font-bold text-xs whitespace-nowrap cursor-pointer"
                  >
                    Selesai &amp; Lanjut Review
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {players.map((p) => {
                  const count =
                    p.id === localPlayerId
                      ? solvedWordIds.length
                      : p.progress.solvedWordIds.length;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-cream/65 border-2 border-ink/15"
                    >
                      <span className="text-xs sm:text-sm font-bold text-ink truncate">
                        {p.avatar.emoji} {p.name}
                      </span>
                      <span className="text-xs font-extrabold text-ink/70 tabular-nums whitespace-nowrap">
                        {count}/{currentRound.words.length} kata
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bonus Plesetan + AI Host Bubble — Below Grid on Mobile, Bottom-Right on Desktop */}
          <div className="lg:col-span-6 lg:col-start-7 lg:row-start-2 space-y-4">
            {viewMode === 'player' && (
              <form
                onSubmit={handleSubmitPlesetan}
                className="neo-card p-4 sm:p-5 bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Star className="w-5 h-5 fill-sunny text-ink" />
                    <h3 className="font-display text-base sm:text-lg font-bold text-ink">
                      Bonus Plesetan — Gambar Bintang
                    </h3>
                  </div>
                  <span className="text-xs font-extrabold text-star tabular-nums whitespace-nowrap">
                    +50 AI + Vote 😂
                  </span>
                </div>

                <p className="mt-1 text-xs sm:text-sm font-medium text-ink/75">
                  {starredWord.funnyAngleHint}
                </p>
                <p className="mt-1 text-xs font-bold text-ink/55 font-mono tracking-widest">
                  Huruf silang: {starredTypedPreview}
                </p>

                <div className="mt-3 flex gap-2">
                  <label htmlFor="plesetan-input" className="sr-only">
                    Jawaban plesetan kocakmu untuk Gambar Bintang
                  </label>
                  <input
                    id="plesetan-input"
                    data-plesetan-input="true"
                    type="text"
                    maxLength={80}
                    value={plesetanInput}
                    onChange={(e) => {
                      setPlesetanInput(e.target.value);
                      if (plesetanSubmitted) setPlesetanSubmitted(false);
                      if (plesetanFeedback) setPlesetanFeedback(null);
                    }}
                    placeholder="Tulis tebakan paling kocakmu (maks 80 huruf)..."
                    className="flex-1 h-11 px-3.5 rounded-xl border-[2.5px] border-ink bg-cream/60 text-sm font-semibold text-ink focus:bg-white focus:outline-none focus:ring-3 focus:ring-star"
                  />
                  <button
                    type="submit"
                    className={`neo-btn h-11 px-4 rounded-xl font-display font-bold text-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      plesetanSubmitted ? 'bg-mint text-white' : 'bg-star text-white'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    {plesetanSubmitted ? 'Tersimpan' : 'Kirim'}
                  </button>
                </div>

                {plesetanFeedback && (
                  <p className="mt-2 text-xs font-bold text-star" role="status">
                    {plesetanFeedback}
                  </p>
                )}
              </form>
            )}

            <HostSpeechBubble message={hostMessage} compact />
          </div>
        </main>
      )}

      {/* PHASE: REVIEW */}
      {phase === 'REVIEW' && (
        <ReviewPhaseView
          round={currentRound}
          cellValues={cellValues}
          reviewData={reviewData}
          loadingReview={loadingReview}
          localPlayerId={localPlayerId}
          myVotedTargetId={myVotedTargetId}
          remainingSec={remainingSec}
          isHost={isHost}
          onVote={handleVoteNgakak}
          onProceedToLeaderboard={proceedToLeaderboard}
        />
      )}

      {/* PHASE: LEADERBOARD */}
      {phase === 'LEADERBOARD' && (
        <LeaderboardPhaseView
          roundNumber={currentRoundIndex + 1}
          totalRounds={TOTAL_ROUNDS}
          players={players}
          closingLine={
            reviewData?.closingTransition || 'Mantap jiwa! Siap-siap ronde berikutnya!'
          }
          remainingSec={remainingSec}
          isHost={isHost}
          onNextRound={handleNextRound}
        />
      )}

      {/* Floating Live Reactions + Compact Dock */}
      <ReactionDock reactions={reactions} onSendReaction={handleSendReaction} />

      {/* Pause Modal (Escape / P) */}
      {isPaused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          className="fixed inset-0 z-50 bg-ink/70 flex items-center justify-center p-4"
        >
          <div className="neo-card w-full max-w-sm p-6 bg-white text-center space-y-4">
            <Sparkles className="w-10 h-10 text-sunny mx-auto" />
            <h2 className="font-display text-2xl font-bold text-ink">
              Permainan Dijeda
            </h2>
            <p className="text-sm text-ink/70 tabular-nums">
              Ronde {currentRoundIndex + 1}/{TOTAL_ROUNDS} · Skor {myScore} pts · Sisa {remainingSec}s
            </p>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsPaused(false)}
                className="neo-btn w-full h-12 rounded-xl bg-sunny text-ink font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-ink" />
                Lanjut Main
              </button>
              <button
                type="button"
                onClick={handlePlayAgain}
                className="neo-btn w-full h-11 rounded-xl bg-skyfun text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Ulang dari Ronde 1
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPaused(false);
                  setPhase('TITLE');
                }}
                className="neo-btn w-full h-11 rounded-xl bg-white text-ink font-display font-bold text-sm cursor-pointer"
              >
                Keluar ke Halaman Awal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
