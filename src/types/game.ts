export type Direction = 'across' | 'down';

export type ThemeCategory =
  | 'random'
  | 'kuliner'
  | 'benda_rumah'
  | 'tongkrongan';

export type GamePhase =
  | 'TITLE'
  | 'LOBBY'
  | 'INTRO'
  | 'PLAYING'
  | 'REVIEW'
  | 'LEADERBOARD'
  | 'PODIUM';

export type ViewMode = 'player' | 'host_stage';

export type RoomPlayStyle = 'solo_bot' | 'multi_room' | 'pass_and_play';

export type SyncBackendStatus = 'firebase' | 'websocket' | 'local';

export interface WordClue {
  id: string;
  number: number;
  direction: Direction;
  row: number;
  col: number;
  answer: string;
  hint: string;
  visualPrompt: string;
  emojiFallback: [string, string, string];
  funnyAngleHint: string;
  imageUrl?: string;
  cardBg?: string;
  cardAccent?: string;
}

export interface CrosswordRound {
  roundNumber: number;
  theme: string;
  category: ThemeCategory;
  gridSize: number;
  starredClueNumber: string;
  words: WordClue[];
  aiGenerated?: boolean;
}

export interface CandidateWordInput {
  answer: string;
  hint: string;
  visualPrompt: string;
  emojiFallback: [string, string, string];
  funnyAngleHint: string;
}

export interface PlayerAvatar {
  id: string;
  emoji: string;
  label: string;
  bg: string;
}

export interface PlayerProgress {
  solvedWordIds: string[];
  filledCellsCount: number;
  totalCellsCount: number;
  finishedAtMs?: number;
  hintsUsed: number;
  plesetanText: string;
  plesetanSubmitted: boolean;
}

export interface PlayerStats {
  totalExactWords: number;
  totalNearWords: number;
  totalWordsAttempted: number;
  totalHumorScore: number;
  totalVotesReceived: number;
  totalHintsUsed: number;
  totalPlesetanSubmitted: number;
  fastestFinishTimesMs: number[];
}

export interface Player {
  id: string;
  name: string;
  avatar: PlayerAvatar;
  isHost: boolean;
  isBot: boolean;
  botPersonality?: string;
  score: number;
  previousRank: number;
  lastRoundDelta: number;
  progress: PlayerProgress;
  stats: PlayerStats;
}

export interface PlesetanEvaluation {
  playerId: string;
  playerName: string;
  avatarEmoji: string;
  text: string;
  humorScore: number; // 0..30
  relevanceScore: number; // 0..20
  comment: string;
  votes: string[]; // voter playerIds
}

export interface RoundReviewData {
  hostOpeningLine: string;
  evaluations: PlesetanEvaluation[];
  closingTransition: string;
  usedFallbackAi: boolean;
}

export interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
  xPercent: number;
  createdAt: number;
}

export interface RoomSettings {
  theme: ThemeCategory;
  roundDurationSec: 45 | 60 | 75;
  soundEnabled: boolean;
  aiHostEnabled: boolean;
  playStyle: RoomPlayStyle;
  useAiRounds: boolean;
}

export interface FunnyAward {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  winnerId: string;
  winnerName: string;
  winnerAvatar: string;
  metricLabel: string;
  accentColor: string;
}

export interface RoomStateSnapshot {
  roomCode: string;
  phase: GamePhase;
  currentRoundIndex: number; // 0..4
  totalRounds: number;
  settings: RoomSettings;
  players: Player[];
  rounds: CrosswordRound[];
  phaseEndsAt: number;
  reviewData: RoundReviewData | null;
  hostMessage: string;
  activePassPlayerIndex: number;
  updatedAt: number;
}
