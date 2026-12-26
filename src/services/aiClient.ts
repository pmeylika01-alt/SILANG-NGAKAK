import {
  OFFLINE_HOST_CLOSERS,
  OFFLINE_HOST_OPENERS,
  OFFLINE_ROAST_COMMENTS,
  STATIC_ROUNDS,
} from '../game/staticRounds';
import type {
  CrosswordRound,
  PlesetanEvaluation,
  RoundReviewData,
  ThemeCategory,
  WordClue,
} from '../types/game';

async function fetchJsonWithTimeout<T>(url: string, body: unknown, timeoutMs = 9500): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(typeof data?.error === 'string' ? data.error : `HTTP ${res.status}`);
    }
    return data as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function requestAiRound(
  theme: ThemeCategory,
  roundNumber: number,
): Promise<{ round: CrosswordRound; fromAi: boolean }> {
  try {
    const data = await fetchJsonWithTimeout<{ round: CrosswordRound }>(
      '/api/ai/generate-round',
      { theme, roundNumber },
      9500,
    );
    if (data?.round && Array.isArray(data.round.words) && data.round.words.length >= 3) {
      return { round: data.round, fromAi: true };
    }
  } catch {
    // Graceful fallback to validated static round bank
  }

  const fallback = STATIC_ROUNDS[(roundNumber - 1) % STATIC_ROUNDS.length];
  return {
    round: { ...fallback, roundNumber, aiGenerated: false },
    fromAi: false,
  };
}

export interface SubmissionForEval {
  playerId: string;
  playerName: string;
  avatarEmoji: string;
  text: string;
}

export function buildOfflineReview(
  submissions: SubmissionForEval[],
  starredWord: WordClue,
): RoundReviewData {
  const keywords = [
    starredWord.answer.toLowerCase(),
    ...starredWord.hint
      .toLowerCase()
      .replace(/[^a-z\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  ];

  const commentOffset = starredWord.answer.length + submissions.length;
  const evaluations: PlesetanEvaluation[] = submissions.map((sub, idx) => {
    const lower = sub.text.toLowerCase();
    const matchesKeyword = keywords.some((kw) => lower.includes(kw.slice(0, 4)));
    const hasLength = sub.text.length >= 16;
    const humorScore = Math.min(30, 18 + ((sub.text.length * 3 + idx * 5) % 12));
    const relevanceScore = Math.min(20, (matchesKeyword ? 14 : 9) + (hasLength ? 4 : 2));
    const comment =
      OFFLINE_ROAST_COMMENTS[(commentOffset + idx) % OFFLINE_ROAST_COMMENTS.length];

    return {
      playerId: sub.playerId,
      playerName: sub.playerName,
      avatarEmoji: sub.avatarEmoji,
      text: sub.text,
      humorScore,
      relevanceScore,
      comment,
      votes: [],
    };
  });

  return {
    hostOpeningLine:
      OFFLINE_HOST_OPENERS[Math.floor(Math.random() * OFFLINE_HOST_OPENERS.length)],
    evaluations,
    closingTransition:
      OFFLINE_HOST_CLOSERS[Math.floor(Math.random() * OFFLINE_HOST_CLOSERS.length)],
    usedFallbackAi: true,
  };
}

export async function evaluatePlesetanWithAi(params: {
  theme: string;
  starredWord: WordClue;
  submissions: SubmissionForEval[];
  aiHostEnabled: boolean;
}): Promise<RoundReviewData> {
  if (!params.aiHostEnabled || params.submissions.length === 0) {
    return buildOfflineReview(params.submissions, params.starredWord);
  }

  try {
    const data = await fetchJsonWithTimeout<{
      hostOpeningLine: string;
      evaluations: Array<{
        playerId: string;
        humorScore: number;
        relevanceScore: number;
        comment: string;
      }>;
      closingTransition: string;
    }>(
      '/api/ai/evaluate-plesetan',
      {
        theme: params.theme,
        starredAnswer: params.starredWord.answer,
        hint: params.starredWord.hint,
        funnyAngleHint: params.starredWord.funnyAngleHint,
        submissions: params.submissions.map((s) => ({
          playerId: s.playerId,
          playerName: s.playerName,
          text: s.text,
        })),
      },
      9500,
    );

    const evalMap = new Map(data.evaluations.map((e) => [e.playerId, e]));
    const evaluations: PlesetanEvaluation[] = params.submissions.map((sub, idx) => {
      const aiEv = evalMap.get(sub.playerId);
      return {
        playerId: sub.playerId,
        playerName: sub.playerName,
        avatarEmoji: sub.avatarEmoji,
        text: sub.text,
        humorScore: aiEv ? aiEv.humorScore : 20,
        relevanceScore: aiEv ? aiEv.relevanceScore : 14,
        comment:
          aiEv?.comment ||
          OFFLINE_ROAST_COMMENTS[idx % OFFLINE_ROAST_COMMENTS.length],
        votes: [],
      };
    });

    return {
      hostOpeningLine: data.hostOpeningLine,
      evaluations,
      closingTransition: data.closingTransition,
      usedFallbackAi: false,
    };
  } catch {
    return buildOfflineReview(params.submissions, params.starredWord);
  }
}

export async function requestWittyHint(params: {
  word: WordClue;
  revealedPattern: string;
  aiHostEnabled: boolean;
}): Promise<string> {
  const localFallback = `Petunjuk kilat: ${params.word.funnyAngleHint} (${params.word.answer.length} huruf, diawali "${params.word.answer[0]}")`;
  if (!params.aiHostEnabled) return localFallback;

  try {
    const data = await fetchJsonWithTimeout<{ hintText: string }>(
      '/api/ai/hint',
      {
        hint: params.word.hint,
        revealedPattern: params.revealedPattern,
        funnyAngleHint: params.word.funnyAngleHint,
      },
      6000,
    );
    return data.hintText || localFallback;
  } catch {
    return localFallback;
  }
}
