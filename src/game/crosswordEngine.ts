import type {
  CandidateWordInput,
  CrosswordRound,
  Direction,
  FunnyAward,
  Player,
  ThemeCategory,
  WordClue,
} from '../types/game.ts';

export interface GridCellMeta {
  row: number;
  col: number;
  letter: string | null;
  number: number | null;
  wordIds: string[];
  isStarred: boolean;
}

export interface GridValidationResult {
  valid: boolean;
  errors: string[];
  intersectionCount: number;
  cellMap: Map<string, GridCellMeta>;
}

const BANNED_WORDS = [
  'anjing',
  'bangsat',
  'kontol',
  'memek',
  'ngentot',
  'bajingan',
  'jancok',
  'asu',
  'goblog',
  'goblok',
  'tolol',
  'babi',
  'pepek',
  'pantek',
];

const CARD_PALETTES: Array<{ bg: string; accent: string }> = [
  { bg: '#FFF3CD', accent: '#FFB703' },
  { bg: '#DFF6FF', accent: '#00B4D8' },
  { bg: '#FFE0EC', accent: '#FF5D8F' },
  { bg: '#E3FCEF', accent: '#2EC4B6' },
  { bg: '#F0E6FF', accent: '#9B5DE5' },
];

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 20);
  return filterMildProfanity(cleaned);
}

export function sanitizePlesetanInput(raw: string): string {
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return filterMildProfanity(cleaned);
}

export function sanitizeLetter(raw: string): string {
  const match = raw.toUpperCase().match(/[A-Z]/);
  return match ? match[0] : '';
}

export function sanitizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

export function filterMildProfanity(text: string): string {
  let result = text;
  for (const word of BANNED_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    result = result.replace(regex, (m) => `${m[0]}${'*'.repeat(Math.max(2, m.length - 1))}`);
  }
  return result;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function getWordCells(word: Pick<WordClue, 'row' | 'col' | 'direction' | 'answer'>): Array<{
  row: number;
  col: number;
  letter: string;
  index: number;
}> {
  const answer = word.answer.toUpperCase();
  const cells: Array<{ row: number; col: number; letter: string; index: number }> = [];
  for (let i = 0; i < answer.length; i += 1) {
    cells.push({
      row: word.direction === 'down' ? word.row + i : word.row,
      col: word.direction === 'across' ? word.col + i : word.col,
      letter: answer[i],
      index: i,
    });
  }
  return cells;
}

export function buildGridMatrix(round: CrosswordRound): GridCellMeta[][] {
  const size = round.gridSize;
  const grid: GridCellMeta[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      row: r,
      col: c,
      letter: null,
      number: null,
      wordIds: [],
      isStarred: false,
    })),
  );

  for (const word of round.words) {
    const cells = getWordCells(word);
    for (const c of cells) {
      if (c.row < 0 || c.row >= size || c.col < 0 || c.col >= size) continue;
      const cell = grid[c.row][c.col];
      cell.letter = c.letter;
      if (!cell.wordIds.includes(word.id)) {
        cell.wordIds.push(word.id);
      }
      if (c.index === 0) {
        cell.number = cell.number === null ? word.number : Math.min(cell.number, word.number);
      }
      if (word.id === round.starredClueNumber) {
        cell.isStarred = true;
      }
    }
  }

  return grid;
}

export function validateCrosswordRound(round: CrosswordRound): GridValidationResult {
  const errors: string[] = [];
  const size = round.gridSize;
  const letterGrid: Array<Array<string | null>> = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null),
  );
  const wordIdsAtCell = new Map<string, string[]>();
  const directionAtCell = new Map<string, Set<Direction>>();
  const cellMap = new Map<string, GridCellMeta>();

  if (round.words.length < 3) {
    errors.push(`Round ${round.roundNumber} must have at least 3 words, got ${round.words.length}`);
  }

  // 1. Place words and check bounds & exact intersection match
  for (const word of round.words) {
    const upper = word.answer.toUpperCase();
    if (!/^[A-Z]{3,7}$/.test(upper)) {
      errors.push(`Word ${word.id} ("${word.answer}") must be 3-7 A-Z letters.`);
    }
    const cells = getWordCells({ ...word, answer: upper });

    for (const c of cells) {
      if (c.row < 0 || c.row >= size || c.col < 0 || c.col >= size) {
        errors.push(`Word ${word.id} goes out of bounds at (${c.row}, ${c.col}).`);
        continue;
      }
      const key = cellKey(c.row, c.col);
      const existing = letterGrid[c.row][c.col];
      if (existing !== null && existing !== c.letter) {
        errors.push(
          `Letter conflict at (${c.row}, ${c.col}): existing "${existing}" vs "${c.letter}" (${word.id}).`,
        );
      }
      letterGrid[c.row][c.col] = c.letter;

      const list = wordIdsAtCell.get(key) ?? [];
      list.push(word.id);
      wordIdsAtCell.set(key, list);

      const dirs = directionAtCell.get(key) ?? new Set<Direction>();
      if (dirs.has(word.direction)) {
        errors.push(`Overlapping same-direction words at (${c.row}, ${c.col}) for ${word.id}.`);
      }
      dirs.add(word.direction);
      directionAtCell.set(key, dirs);
    }
  }

  // 2. Check no unintended adjacent parallel touching or word extensions
  for (const word of round.words) {
    const cells = getWordCells(word);
    const beforeRow = word.direction === 'down' ? word.row - 1 : word.row;
    const beforeCol = word.direction === 'across' ? word.col - 1 : word.col;
    const afterRow =
      word.direction === 'down' ? word.row + word.answer.length : word.row;
    const afterCol =
      word.direction === 'across' ? word.col + word.answer.length : word.col;

    if (
      beforeRow >= 0 &&
      beforeRow < size &&
      beforeCol >= 0 &&
      beforeCol < size &&
      letterGrid[beforeRow][beforeCol] !== null
    ) {
      errors.push(`Word ${word.id} has touching letter immediately before start.`);
    }
    if (
      afterRow >= 0 &&
      afterRow < size &&
      afterCol >= 0 &&
      afterCol < size &&
      letterGrid[afterRow][afterCol] !== null
    ) {
      errors.push(`Word ${word.id} has touching letter immediately after end.`);
    }

    for (const c of cells) {
      if (c.row < 0 || c.row >= size || c.col < 0 || c.col >= size) continue;
      const key = cellKey(c.row, c.col);
      const dirs = directionAtCell.get(key);
      const isIntersection = (dirs?.size ?? 0) > 1;
      if (isIntersection) continue;

      const perpNeighbors =
        word.direction === 'across'
          ? [
              [c.row - 1, c.col],
              [c.row + 1, c.col],
            ]
          : [
              [c.row, c.col - 1],
              [c.row, c.col + 1],
            ];

      for (const [nr, nc] of perpNeighbors) {
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && letterGrid[nr][nc] !== null) {
          errors.push(
            `Word ${word.id} has unintended perpendicular neighbor at (${nr}, ${nc}) next to (${c.row}, ${c.col}).`,
          );
        }
      }
    }
  }

  // 3. Check connectivity & intersection count
  let intersectionCount = 0;
  for (const [key, list] of wordIdsAtCell.entries()) {
    if (list.length > 1) {
      intersectionCount += 1;
    }
    const [r, c] = key.split(',').map(Number);
    cellMap.set(key, {
      row: r,
      col: c,
      letter: letterGrid[r][c],
      number: null,
      wordIds: list,
      isStarred: list.includes(round.starredClueNumber),
    });
  }

  if (intersectionCount < Math.max(1, round.words.length - 1)) {
    errors.push(`Not enough intersections (${intersectionCount}) for ${round.words.length} words.`);
  }

  // Connectivity BFS over words
  if (round.words.length > 0) {
    const visited = new Set<string>([round.words[0].id]);
    const queue = [round.words[0].id];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const ids of wordIdsAtCell.values()) {
        if (ids.includes(curr)) {
          for (const other of ids) {
            if (!visited.has(other)) {
              visited.add(other);
              queue.push(other);
            }
          }
        }
      }
    }
    if (visited.size !== round.words.length) {
      errors.push(`Crossword words are disconnected (${visited.size}/${round.words.length} connected).`);
    }
  }

  if (!round.words.some((w) => w.id === round.starredClueNumber)) {
    errors.push(`Starred clue "${round.starredClueNumber}" does not match any word ID.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    intersectionCount,
    cellMap,
  };
}

/**
 * Deterministic 7x7 crossword layout generator.
 * Takes 4-8 candidate Indonesian words (4-7 letters) and computes a valid,
 * conflict-free 7x7 grid with 3-4 intersecting words.
 */
export function buildCrosswordRoundFromCandidates(params: {
  roundNumber: number;
  theme: string;
  category: ThemeCategory;
  candidates: CandidateWordInput[];
  gridSize?: number;
  aiGenerated?: boolean;
}): CrosswordRound | null {
  const size = params.gridSize ?? 7;
  const cleaned = params.candidates
    .map((c) => ({
      ...c,
      answer: c.answer.toUpperCase().replace(/[^A-Z]/g, ''),
    }))
    .filter((c) => c.answer.length >= 4 && c.answer.length <= 7);

  // Deduplicate answers
  const uniqueMap = new Map<string, CandidateWordInput>();
  for (const c of cleaned) {
    if (!uniqueMap.has(c.answer)) {
      uniqueMap.set(c.answer, c);
    }
  }
  const pool = Array.from(uniqueMap.values()).sort((a, b) => b.answer.length - a.answer.length);
  if (pool.length < 3) return null;

  interface PlacedTemp {
    candidate: CandidateWordInput;
    row: number;
    col: number;
    direction: Direction;
  }

  const canPlace = (
    placed: PlacedTemp[],
    answer: string,
    row: number,
    col: number,
    direction: Direction,
  ): { ok: boolean; intersections: number } => {
    if (row < 0 || col < 0) return { ok: false, intersections: 0 };
    if (direction === 'across' && col + answer.length > size) return { ok: false, intersections: 0 };
    if (direction === 'down' && row + answer.length > size) return { ok: false, intersections: 0 };

    const grid: Array<Array<string | null>> = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => null),
    );
    const dirMap = new Map<string, Set<Direction>>();

    for (const p of placed) {
      for (let i = 0; i < p.candidate.answer.length; i += 1) {
        const r = p.direction === 'down' ? p.row + i : p.row;
        const c = p.direction === 'across' ? p.col + i : p.col;
        grid[r][c] = p.candidate.answer[i];
        const k = cellKey(r, c);
        const set = dirMap.get(k) ?? new Set<Direction>();
        set.add(p.direction);
        dirMap.set(k, set);
      }
    }

    // Check before/after cells
    const beforeR = direction === 'down' ? row - 1 : row;
    const beforeC = direction === 'across' ? col - 1 : col;
    const afterR = direction === 'down' ? row + answer.length : row;
    const afterC = direction === 'across' ? col + answer.length : col;
    if (beforeR >= 0 && beforeC >= 0 && beforeR < size && beforeC < size && grid[beforeR][beforeC]) {
      return { ok: false, intersections: 0 };
    }
    if (afterR >= 0 && afterC >= 0 && afterR < size && afterC < size && grid[afterR][afterC]) {
      return { ok: false, intersections: 0 };
    }

    let intersections = 0;
    for (let i = 0; i < answer.length; i += 1) {
      const r = direction === 'down' ? row + i : row;
      const c = direction === 'across' ? col + i : col;
      const existing = grid[r][c];
      const existingDirs = dirMap.get(cellKey(r, c));

      if (existing !== null) {
        if (existing !== answer[i]) return { ok: false, intersections: 0 };
        if (existingDirs?.has(direction)) return { ok: false, intersections: 0 };
        intersections += 1;
      } else {
        // Must not touch perpendicular letters
        const neighbors =
          direction === 'across'
            ? [
                [r - 1, c],
                [r + 1, c],
              ]
            : [
                [r, c - 1],
                [r, c + 1],
              ];
        for (const [nr, nc] of neighbors) {
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] !== null) {
            return { ok: false, intersections: 0 };
          }
        }
      }
    }

    if (placed.length > 0 && intersections === 0) {
      return { ok: false, intersections: 0 };
    }
    return { ok: true, intersections };
  };

  let bestPlacement: PlacedTemp[] = [];

  // Try each word as anchor near row 1..2
  for (let anchorIdx = 0; anchorIdx < Math.min(pool.length, 4); anchorIdx += 1) {
    const anchor = pool[anchorIdx];
    const startCol = Math.max(0, Math.floor((size - anchor.answer.length) / 2));
    const startRow = 1;
    const placed: PlacedTemp[] = [
      { candidate: anchor, row: startRow, col: startCol, direction: 'across' },
    ];
    const used = new Set<string>([anchor.answer]);

    const tryAddNext = () => {
      if (placed.length >= 4) return;
      let bestMove: { candidate: CandidateWordInput; row: number; col: number; direction: Direction; score: number } | null = null;

      for (const cand of pool) {
        if (used.has(cand.answer)) continue;
        for (const p of placed) {
          const nextDir: Direction = p.direction === 'across' ? 'down' : 'across';
          for (let pi = 0; pi < p.candidate.answer.length; pi += 1) {
            const pLetter = p.candidate.answer[pi];
            const pr = p.direction === 'down' ? p.row + pi : p.row;
            const pc = p.direction === 'across' ? p.col + pi : p.col;

            for (let ci = 0; ci < cand.answer.length; ci += 1) {
              if (cand.answer[ci] !== pLetter) continue;
              const nr = nextDir === 'down' ? pr - ci : pr;
              const nc = nextDir === 'across' ? pc - ci : pc;
              const check = canPlace(placed, cand.answer, nr, nc, nextDir);
              if (check.ok) {
                const centerDist = Math.abs(nr - 2) + Math.abs(nc - 2);
                const score = check.intersections * 10 - centerDist;
                if (!bestMove || score > bestMove.score) {
                  bestMove = { candidate: cand, row: nr, col: nc, direction: nextDir, score };
                }
              }
            }
          }
        }
      }

      if (bestMove) {
        placed.push({
          candidate: bestMove.candidate,
          row: bestMove.row,
          col: bestMove.col,
          direction: bestMove.direction,
        });
        used.add(bestMove.candidate.answer);
        tryAddNext();
      }
    };

    tryAddNext();
    if (placed.length > bestPlacement.length) {
      bestPlacement = placed;
    }
    if (bestPlacement.length >= 4) break;
  }

  if (bestPlacement.length < 3) return null;

  // Assign standard crossword clue numbers (top-to-bottom, left-to-right)
  const startCoordToNumber = new Map<string, number>();
  const sortedStarts = [...bestPlacement].sort((a, b) =>
    a.row !== b.row ? a.row - b.row : a.col - b.col,
  );
  let nextNum = 1;
  for (const p of sortedStarts) {
    const k = cellKey(p.row, p.col);
    if (!startCoordToNumber.has(k)) {
      startCoordToNumber.set(k, nextNum);
      nextNum += 1;
    }
  }

  const words: WordClue[] = sortedStarts.map((p, idx) => {
    const num = startCoordToNumber.get(cellKey(p.row, p.col)) ?? idx + 1;
    const dirLabel = p.direction === 'across' ? 'mendatar' : 'menurun';
    const palette = CARD_PALETTES[(params.roundNumber + idx) % CARD_PALETTES.length];
    return {
      id: `${num}-${dirLabel}`,
      number: num,
      direction: p.direction,
      row: p.row,
      col: p.col,
      answer: p.candidate.answer,
      hint: p.candidate.hint,
      visualPrompt: p.candidate.visualPrompt,
      emojiFallback: p.candidate.emojiFallback,
      funnyAngleHint: p.candidate.funnyAngleHint,
      cardBg: palette.bg,
      cardAccent: palette.accent,
    };
  });

  const built: CrosswordRound = {
    roundNumber: params.roundNumber,
    theme: params.theme,
    category: params.category,
    gridSize: size,
    starredClueNumber: words[0].id,
    words,
    aiGenerated: params.aiGenerated ?? true,
  };

  const validation = validateCrosswordRound(built);
  return validation.valid ? built : null;
}

export function levenshteinDistance(a: string, b: string): number {
  const s1 = a.toUpperCase();
  const s2 = b.toUpperCase();
  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export interface WordScoreResult {
  wordId: string;
  typed: string;
  answer: string;
  status: 'exact' | 'near' | 'miss';
  points: number;
}

export function evaluateWordInput(typed: string, answer: string): Omit<WordScoreResult, 'wordId'> {
  const cleanTyped = typed.toUpperCase().replace(/[^A-Z]/g, '');
  const cleanAnswer = answer.toUpperCase();
  if (cleanTyped === cleanAnswer) {
    return { typed: cleanTyped, answer: cleanAnswer, status: 'exact', points: 100 };
  }
  if (cleanTyped.length === cleanAnswer.length) {
    const dist = levenshteinDistance(cleanTyped, cleanAnswer);
    if (dist === 1) {
      return { typed: cleanTyped, answer: cleanAnswer, status: 'near', points: 55 };
    }
    if (dist === 2 && cleanAnswer.length >= 6) {
      return { typed: cleanTyped, answer: cleanAnswer, status: 'near', points: 30 };
    }
  } else if (cleanTyped.length >= cleanAnswer.length - 1 && levenshteinDistance(cleanTyped, cleanAnswer) === 1) {
    return { typed: cleanTyped, answer: cleanAnswer, status: 'near', points: 35 };
  }
  return { typed: cleanTyped, answer: cleanAnswer, status: 'miss', points: 0 };
}

export function calculateSpeedBonus(elapsedMs: number, durationSec: number, allExact: boolean): number {
  if (!allExact) return 0;
  const durationMs = durationSec * 1000;
  const remainingRatio = Math.max(0, Math.min(1, (durationMs - elapsedMs) / durationMs));
  return Math.round(5 + remainingRatio * 20); // +5 to +25
}

export function calculateHintPenalty(hintsUsed: number): number {
  return Math.min(2, Math.max(0, hintsUsed)) * 10;
}

export function getWordTypedString(
  word: WordClue,
  cellValues: Record<string, string>,
): string {
  return getWordCells(word)
    .map((c) => cellValues[cellKey(c.row, c.col)] || '')
    .join('');
}

export function evaluateRoundGridScore(params: {
  round: CrosswordRound;
  cellValues: Record<string, string>;
  elapsedMs: number;
  durationSec: number;
  hintsUsed: number;
}): {
  wordResults: WordScoreResult[];
  exactCount: number;
  nearCount: number;
  wordPoints: number;
  speedBonus: number;
  hintPenalty: number;
  totalGridPoints: number;
} {
  const wordResults: WordScoreResult[] = params.round.words.map((w) => {
    const typed = getWordTypedString(w, params.cellValues);
    const res = evaluateWordInput(typed, w.answer);
    return { wordId: w.id, ...res };
  });

  const exactCount = wordResults.filter((r) => r.status === 'exact').length;
  const nearCount = wordResults.filter((r) => r.status === 'near').length;
  const wordPoints = wordResults.reduce((acc, r) => acc + r.points, 0);
  const allExact = exactCount === params.round.words.length;
  const speedBonus = calculateSpeedBonus(params.elapsedMs, params.durationSec, allExact);
  const hintPenalty = calculateHintPenalty(params.hintsUsed);
  const totalGridPoints = Math.max(0, wordPoints + speedBonus - hintPenalty);

  return {
    wordResults,
    exactCount,
    nearCount,
    wordPoints,
    speedBonus,
    hintPenalty,
    totalGridPoints,
  };
}

export function computeFunnyAwards(players: Player[]): FunnyAward[] {
  if (players.length === 0) return [];

  const byHumor = [...players].sort(
    (a, b) =>
      b.stats.totalHumorScore +
      b.stats.totalVotesReceived * 15 -
      (a.stats.totalHumorScore + a.stats.totalVotesReceived * 15),
  )[0];

  const byAccuracy = [...players].sort(
    (a, b) => b.stats.totalExactWords - a.stats.totalExactWords || b.score - a.score,
  )[0];

  const avgTime = (p: Player) =>
    p.stats.fastestFinishTimesMs.length > 0
      ? p.stats.fastestFinishTimesMs.reduce((s, v) => s + v, 0) /
        p.stats.fastestFinishTimesMs.length
      : Number.POSITIVE_INFINITY;

  const bySpeed = [...players].sort((a, b) => avgTime(a) - avgTime(b))[0];

  const byHints = [...players].sort(
    (a, b) => b.stats.totalHintsUsed - a.stats.totalHintsUsed,
  )[0];

  const byConfidence = [...players].sort(
    (a, b) => b.stats.totalPlesetanSubmitted - a.stats.totalPlesetanSubmitted || b.score - a.score,
  )[0];

  const awards: FunnyAward[] = [
    {
      id: 'raja-plesetan',
      title: 'Raja / Ratu Plesetan',
      subtitle: 'Komika dadakan paling bikin pecah ruangan',
      emoji: '👑',
      winnerId: byHumor.id,
      winnerName: byHumor.name,
      winnerAvatar: byHumor.avatar.emoji,
      metricLabel: `${byHumor.stats.totalHumorScore} pts humor · ${byHumor.stats.totalVotesReceived} vote`,
      accentColor: '#9B5DE5',
    },
    {
      id: 'detektif-tts',
      title: 'Detektif TTS',
      subtitle: 'Kamus berjalan anti salah ketik',
      emoji: '🕵️',
      winnerId: byAccuracy.id,
      winnerName: byAccuracy.name,
      winnerAvatar: byAccuracy.avatar.emoji,
      metricLabel: `${byAccuracy.stats.totalExactWords} kata tepat sasaran`,
      accentColor: '#2EC4B6',
    },
    {
      id: 'jari-kilat',
      title: 'Jari Kilat',
      subtitle: 'Ngetik lebih cepat dari sinyal Wi-Fi kosan',
      emoji: '⚡',
      winnerId: bySpeed.id,
      winnerName: bySpeed.name,
      winnerAvatar: bySpeed.avatar.emoji,
      metricLabel:
        avgTime(bySpeed) < Number.POSITIVE_INFINITY
          ? `Rata-rata ${(avgTime(bySpeed) / 1000).toFixed(1)} dtk`
          : 'Santai tapi pasti',
      accentColor: '#FFB703',
    },
    {
      id: 'pejuang-hint',
      title: 'Pejuang Hint',
      subtitle: 'Malu bertanya sesat di kotak silang',
      emoji: '💡',
      winnerId: byHints.id,
      winnerName: byHints.name,
      winnerAvatar: byHints.avatar.emoji,
      metricLabel: `${byHints.stats.totalHintsUsed}x minta bocoran`,
      accentColor: '#00B4D8',
    },
    {
      id: 'percaya-diri',
      title: 'Percaya Diri Tinggi',
      subtitle: 'Yang penting ngirim tebakan kocak dulu!',
      emoji: '🎤',
      winnerId: byConfidence.id,
      winnerName: byConfidence.name,
      winnerAvatar: byConfidence.avatar.emoji,
      metricLabel: `${byConfidence.stats.totalPlesetanSubmitted} plesetan terkirim`,
      accentColor: '#FF5D8F',
    },
  ];

  return awards;
}
