import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCrosswordRoundFromCandidates,
  calculateHintPenalty,
  calculateSpeedBonus,
  computeFunnyAwards,
  evaluateRoundGridScore,
  evaluateWordInput,
  filterMildProfanity,
  sanitizePlesetanInput,
  validateCrosswordRound,
} from './crosswordEngine';
import { PLAYER_AVATARS, STATIC_ROUNDS } from './staticRounds';
import type { Player } from '../types/game';

test('all 5 static rounds pass strict 7x7 crossword validation with zero conflicts', () => {
  assert.equal(STATIC_ROUNDS.length, 5);
  for (const round of STATIC_ROUNDS) {
    const res = validateCrosswordRound(round);
    assert.equal(
      res.valid,
      true,
      `Round ${round.roundNumber} (${round.theme}) failed validation: ${res.errors.join('; ')}`,
    );
    assert.ok(res.intersectionCount >= round.words.length - 1);
  }
});

test('deterministic grid builder constructs a valid 7x7 crossword from candidate words', () => {
  const built = buildCrosswordRoundFromCandidates({
    roundNumber: 2,
    theme: 'Tes Otomatis',
    category: 'kuliner',
    candidates: [
      {
        answer: 'BAKSO',
        hint: 'Bola daging berkuah',
        visualPrompt: 'Meatball boss',
        emojiFallback: ['🍜', '😎', '⚾'],
        funnyAngleHint: 'Kenapa pakai kacamata?',
      },
      {
        answer: 'BUBUR',
        hint: 'Aduk vs tidak diaduk',
        visualPrompt: 'Porridge debate',
        emojiFallback: ['🥣', '⚔️', '🥄'],
        funnyAngleHint: 'Tim mana nih?',
      },
      {
        answer: 'SAUS',
        hint: 'Merah pendamping gorengan',
        visualPrompt: 'Sauce hero',
        emojiFallback: ['🌶️', '🦸', '🍟'],
        funnyAngleHint: 'Pahlawan gorengan',
      },
      {
        answer: 'BOLU',
        hint: 'Kue empuk arisan',
        visualPrompt: 'Cake on pillow',
        emojiFallback: ['🍰', '☁️', '🎉'],
        funnyAngleHint: 'Empuk banget!',
      },
    ],
  });

  assert.ok(built, 'Expected valid built crossword round');
  const check = validateCrosswordRound(built);
  assert.equal(check.valid, true, check.errors.join('; '));
  assert.ok(built.words.length >= 3);
});

test('word evaluation scores exact, near-miss fuzzy match, and miss accurately', () => {
  const exact = evaluateWordInput('BAKSO', 'BAKSO');
  assert.equal(exact.status, 'exact');
  assert.equal(exact.points, 100);

  const nearOneOff = evaluateWordInput('BAKSA', 'BAKSO');
  assert.equal(nearOneOff.status, 'near');
  assert.equal(nearOneOff.points, 55);

  const miss = evaluateWordInput('ZZZXX', 'BAKSO');
  assert.equal(miss.status, 'miss');
  assert.equal(miss.points, 0);
});

test('round grid scoring combines word points, speed bonus, and hint penalty', () => {
  const round = STATIC_ROUNDS[0];
  const perfectCells: Record<string, string> = {};
  for (const w of round.words) {
    for (let i = 0; i < w.answer.length; i += 1) {
      const r = w.direction === 'down' ? w.row + i : w.row;
      const c = w.direction === 'across' ? w.col + i : w.col;
      perfectCells[`${r},${c}`] = w.answer[i];
    }
  }

  const score = evaluateRoundGridScore({
    round,
    cellValues: perfectCells,
    elapsedMs: 15000,
    durationSec: 60,
    hintsUsed: 1,
  });

  assert.equal(score.exactCount, round.words.length);
  assert.equal(score.wordPoints, 400);
  assert.equal(score.speedBonus, calculateSpeedBonus(15000, 60, true));
  assert.equal(score.hintPenalty, calculateHintPenalty(1));
  assert.equal(score.totalGridPoints, 400 + score.speedBonus - 10);
});

test('input sanitizer trims, clamps length to 80, and filters mild profanity', () => {
  const longText = '  Ini jawaban super lucu banget   '.repeat(5);
  assert.ok(sanitizePlesetanInput(longText).length <= 80);

  const censored = filterMildProfanity('Dasar goblok tapi lucu');
  assert.equal(censored.includes('goblok'), false);
  assert.equal(censored.includes('g*****'), true);
});

test('funny awards assign distinct categories from session stats', () => {
  const makePlayer = (id: string, name: string, overrides: Partial<Player['stats']>): Player => ({
    id,
    name,
    avatar: PLAYER_AVATARS[0],
    isHost: id === 'p1',
    isBot: id !== 'p1',
    score: 500,
    previousRank: 1,
    lastRoundDelta: 100,
    progress: {
      solvedWordIds: [],
      filledCellsCount: 0,
      totalCellsCount: 16,
      hintsUsed: 0,
      plesetanText: '',
      plesetanSubmitted: false,
    },
    stats: {
      totalExactWords: 4,
      totalNearWords: 0,
      totalWordsAttempted: 4,
      totalHumorScore: 20,
      totalVotesReceived: 1,
      totalHintsUsed: 0,
      totalPlesetanSubmitted: 1,
      fastestFinishTimesMs: [30000],
      ...overrides,
    },
  });

  const players = [
    makePlayer('p1', 'Rina', { totalHumorScore: 140, totalVotesReceived: 5 }),
    makePlayer('p2', 'Budi', { totalExactWords: 18, fastestFinishTimesMs: [12000] }),
    makePlayer('p3', 'Ucok', { totalHintsUsed: 5, totalPlesetanSubmitted: 5 }),
  ];

  const awards = computeFunnyAwards(players);
  assert.equal(awards.length, 5);
  assert.equal(awards.find((a) => a.id === 'raja-plesetan')?.winnerName, 'Rina');
  assert.equal(awards.find((a) => a.id === 'detektif-tts')?.winnerName, 'Budi');
  assert.equal(awards.find((a) => a.id === 'pejuang-hint')?.winnerName, 'Ucok');
});
