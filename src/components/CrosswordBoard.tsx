import React, { useEffect, useMemo, useRef } from 'react';
import { Star } from 'lucide-react';
import { buildGridMatrix, cellKey, getWordCells, sanitizeLetter } from '../game/crosswordEngine';
import type { CrosswordRound, Direction, WordClue } from '../types/game';

interface CrosswordBoardProps {
  round: CrosswordRound;
  cellValues: Record<string, string>;
  activeWordId: string;
  activeCellKey: string | null;
  solvedWordIds: string[];
  shakingWordId: string | null;
  revealedCells: Record<string, boolean>;
  revealAnswers?: boolean;
  readOnly?: boolean;
  size?: 'normal' | 'large' | 'compact';
  onSelectCell: (row: number, col: number, preferredWordId?: string, allowToggle?: boolean) => void;
  onChangeCell: (row: number, col: number, letter: string) => void;
  onBackspaceCell: (row: number, col: number) => void;
  onMoveArrow: (row: number, col: number, dr: number, dc: number) => void;
  onSwitchWord: () => void;
}

export const CrosswordBoard: React.FC<CrosswordBoardProps> = ({
  round,
  cellValues,
  activeWordId,
  activeCellKey,
  solvedWordIds,
  shakingWordId,
  revealedCells,
  revealAnswers = false,
  readOnly = false,
  size = 'normal',
  onSelectCell,
  onChangeCell,
  onBackspaceCell,
  onMoveArrow,
  onSwitchWord,
}) => {
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const lastClickedCellRef = useRef<string | null>(null);

  useEffect(() => {
    lastClickedCellRef.current = null;
  }, [round.roundNumber]);

  const matrix = useMemo(() => buildGridMatrix(round), [round]);

  const wordMap = useMemo(() => {
    const map = new Map<string, WordClue>();
    for (const w of round.words) map.set(w.id, w);
    return map;
  }, [round.words]);

  const activeWord = wordMap.get(activeWordId) ?? round.words[0];

  const activeWordCellSet = useMemo(() => {
    const set = new Set<string>();
    if (!activeWord) return set;
    for (const c of getWordCells(activeWord)) {
      set.add(cellKey(c.row, c.col));
    }
    return set;
  }, [activeWord]);

  const solvedCellSet = useMemo(() => {
    const set = new Set<string>();
    for (const wid of solvedWordIds) {
      const w = wordMap.get(wid);
      if (!w) continue;
      for (const c of getWordCells(w)) {
        set.add(cellKey(c.row, c.col));
      }
    }
    return set;
  }, [solvedWordIds, wordMap]);

  const shakingCellSet = useMemo(() => {
    const set = new Set<string>();
    if (!shakingWordId) return set;
    const w = wordMap.get(shakingWordId);
    if (!w) return set;
    for (const c of getWordCells(w)) {
      set.add(cellKey(c.row, c.col));
    }
    return set;
  }, [shakingWordId, wordMap]);

  // Keep focused input aligned with activeCellKey during gameplay
  useEffect(() => {
    if (readOnly || !activeCellKey) return;
    const el = inputRefs.current[activeCellKey];
    if (el && document.activeElement !== el) {
      // Only move focus when another input inside the crossword isn't intentionally outside (like plesetan textarea)
      const activeTag = document.activeElement?.tagName;
      const isPlesetanFocus = document.activeElement?.getAttribute('data-plesetan-input') === 'true';
      if (!isPlesetanFocus && (activeTag === 'INPUT' || activeTag === 'BODY' || activeTag === 'BUTTON')) {
        el.focus({ preventScroll: true });
      }
    }
  }, [activeCellKey, readOnly]);

  const cellSizeClass =
    size === 'large'
      ? 'w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-2xl sm:text-3xl'
      : size === 'compact'
        ? 'w-9 h-9 sm:w-11 sm:h-11 text-lg sm:text-xl'
        : 'w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 text-xl sm:text-2xl';

  return (
    <div
      className="inline-block p-2.5 sm:p-3.5 rounded-2xl bg-ink/5 border-[2.5px] border-ink/15"
      role="grid"
      aria-label={`Papan TTS ${round.theme}`}
      data-testid="crossword-board"
    >
      <div
        className="grid gap-1 sm:gap-1.5"
        style={{ gridTemplateColumns: `repeat(${round.gridSize}, minmax(0, 1fr))` }}
      >
        {matrix.map((rowArr, r) =>
          rowArr.map((cell, c) => {
            const key = cellKey(r, c);
            if (!cell.letter) {
              return (
                <div
                  key={key}
                  className={`${cellSizeClass} rounded-lg bg-transparent pointer-events-none`}
                  aria-hidden="true"
                />
              );
            }

            const isActiveWord = activeWordCellSet.has(key);
            const isActiveCell = !readOnly && activeCellKey === key;
            const isSolved = solvedCellSet.has(key);
            const isShaking = shakingCellSet.has(key);
            const isHintRevealed = Boolean(revealedCells[key]);
            const displayVal = revealAnswers ? cell.letter : (cellValues[key] || '');
            const userTyped = cellValues[key] || '';
            const revealMismatch = revealAnswers && userTyped !== cell.letter;

            let bgClass = 'bg-white text-ink';
            if (revealAnswers) {
              bgClass = revealMismatch
                ? 'bg-sunny/30 text-ink'
                : 'bg-mint text-white';
            } else if (isSolved) {
              bgClass = 'bg-mint text-white';
            } else if (isActiveCell) {
              bgClass = 'bg-sunny text-ink ring-3 ring-ink';
            } else if (isActiveWord) {
              bgClass = cell.isStarred ? 'bg-star/15 text-ink' : 'bg-skyfun/18 text-ink';
            } else if (isHintRevealed) {
              bgClass = 'bg-sunny/25 text-ink';
            }

            const directionLabel = (dir: Direction) => (dir === 'across' ? 'Mendatar' : 'Menurun');
            const firstWord = wordMap.get(cell.wordIds[0]);
            const ariaLabel = firstWord
              ? `Kotak baris ${r + 1} kolom ${c + 1}, soal ${firstWord.number} ${directionLabel(firstWord.direction)}`
              : `Kotak baris ${r + 1} kolom ${c + 1}`;

            return (
              <div
                key={key}
                className={`relative ${cellSizeClass} rounded-xl border-[2.5px] border-ink shadow-[0_3px_0_#1E293B] transition-transform duration-150 ${bgClass} ${
                  isSolved ? 'animate-cell-pop' : ''
                } ${isShaking ? 'animate-cell-shake' : ''}`}
              >
                {cell.number !== null && (
                  <span
                    className={`absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-extrabold leading-none pointer-events-none select-none ${
                      isSolved || (revealAnswers && !revealMismatch) ? 'text-white/90' : 'text-ink/75'
                    }`}
                  >
                    {cell.number}
                  </span>
                )}
                {cell.isStarred && cell.number !== null && (
                  <Star
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3 absolute top-0.5 right-0.5 fill-sunny text-ink pointer-events-none"
                    aria-hidden="true"
                  />
                )}

                {readOnly ? (
                  <div className="w-full h-full flex items-center justify-center font-display font-bold select-none">
                    {displayVal}
                  </div>
                ) : (
                  <input
                    ref={(el) => {
                      inputRefs.current[key] = el;
                    }}
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={2}
                    value={displayVal}
                    aria-label={ariaLabel}
                    data-cell-key={key}
                    onClick={() => {
                      const shouldToggle = lastClickedCellRef.current === key && activeCellKey === key;
                      lastClickedCellRef.current = key;
                      onSelectCell(r, c, undefined, shouldToggle);
                    }}
                    onFocus={() => {
                      if (activeCellKey !== key) {
                        onSelectCell(r, c, undefined, false);
                      }
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw) {
                        onChangeCell(r, c, '');
                        return;
                      }
                      // Take the last typed A-Z character so overwriting existing letters feels effortless
                      const lastChar = sanitizeLetter(raw.slice(-1));
                      if (lastChar) {
                        onChangeCell(r, c, lastChar);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace') {
                        e.preventDefault();
                        onBackspaceCell(r, c);
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        onMoveArrow(r, c, 0, 1);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        onMoveArrow(r, c, 0, -1);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        onMoveArrow(r, c, 1, 0);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        onMoveArrow(r, c, -1, 0);
                      } else if (e.key === 'Tab') {
                        e.preventDefault();
                        onSwitchWord();
                      } else if (e.key === ' ') {
                        e.preventDefault();
                        onSelectCell(r, c, undefined, true);
                      }
                    }}
                    className="w-full h-full bg-transparent text-center font-display font-bold uppercase focus:outline-none cursor-pointer caret-transparent select-none"
                  />
                )}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
};
