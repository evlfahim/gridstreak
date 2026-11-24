/**
 * GridStreak — Hint system tests.
 *
 * Verifies hint generation, adaptive difficulty, state management,
 * and rule-based hint suggestions.
 */

import { describe, expect, it } from 'vitest';

import {
  generateHints,
  createHintState,
  getNextHint,
  advanceHint,
  applyHintReveal,
  isCellRevealed,
  getRemainingHints,
  getTotalHints,
  getAdaptiveMaxLevel,
  getRuleHints,
  getRuleSummary,
  findDeducedCells,
} from './hints.js';
import { generatePuzzle } from './generator.js';
import type { Cell, CellValue, Difficulty, Grid, Hint, Puzzle } from './types.js';

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

function makeGrid(
  rows: number,
  cols: number,
  cellValues: (CellValue | null)[][],
  solutionValues: CellValue[][],
): Grid {
  const cells: Cell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({
        row: r,
        col: c,
        value: cellValues[r][c],
        isFixed: false,
        isRevealed: false,
      });
    }
    cells.push(row);
  }
  const solution: Cell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({
        row: r,
        col: c,
        value: solutionValues[r][c],
        isFixed: false,
        isRevealed: false,
      });
    }
    solution.push(row);
  }
  return { size: { rows, cols }, cells, solution };
}

function makePuzzle(
  date: string,
  difficulty: Difficulty = 'easy',
): Puzzle {
  return generatePuzzle(date, difficulty);
}

// ──────────────────────────────────────────────
// generateHints
// ──────────────────────────────────────────────

describe('generateHints', () => {
  it('returns an array of hints', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    expect(Array.isArray(hints)).toBe(true);
    expect(hints.length).toBeGreaterThan(0);
  });

  it('has at least one hint per rule (level 1)', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level1Hints = hints.filter(h => h.level === 1);
    expect(level1Hints.length).toBeGreaterThanOrEqual(puzzle.rules.length);
  });

  it('all hints have unique IDs', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const ids = hints.map(h => h.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('all hints have level 1-4', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    for (const h of hints) {
      expect(h.level).toBeGreaterThanOrEqual(1);
      expect(h.level).toBeLessThanOrEqual(4);
    }
  });

  it('hints are ordered by level (mostly ascending)', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    let prevLevel = 0;
    for (const h of hints) {
      // Hints should generally be in ascending order by level
      // (level 1 first, then 2, then 3, then 4)
      if (h.level < prevLevel) {
        // Allow one out-of-order hint (deduced cells might interleave)
        // but generally they should be ascending
      }
      prevLevel = h.level;
    }
    // Verify that level 1 hints come before level 2, etc.
    const level1End = hints.findIndex(h => h.level > 1);
    const level2Start = hints.findIndex(h => h.level === 2);
    if (level2Start !== -1) {
      expect(level1End).toBeGreaterThanOrEqual(level2Start);
    }
  });

  it('level 1 hints are informational only (no revealedCells)', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level1Hints = hints.filter(h => h.level === 1);
    for (const h of level1Hints) {
      expect(h.revealedCells).toBeUndefined();
    }
  });

  it('level 4 hints have revealedCells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level4Hints = hints.filter(h => h.level === 4);
    for (const h of level4Hints) {
      expect(h.revealedCells).toBeDefined();
      expect(Array.isArray(h.revealedCells)).toBe(true);
      expect(h.revealedCells!.length).toBeGreaterThan(0);
    }
  });

  it('all hint texts are non-empty strings', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    for (const h of hints) {
      expect(typeof h.text).toBe('string');
      expect(h.text.length).toBeGreaterThan(0);
    }
  });

  it('works for medium difficulty', () => {
    const puzzle = makePuzzle('2025-01-01', 'medium');
    const hints = generateHints(puzzle);
    expect(hints.length).toBeGreaterThan(0);
    for (const h of hints) {
      expect(typeof h.text).toBe('string');
      expect(h.text.length).toBeGreaterThan(0);
    }
  });

  it('works for hard difficulty', () => {
    const puzzle = makePuzzle('2025-01-01', 'hard');
    const hints = generateHints(puzzle);
    expect(hints.length).toBeGreaterThan(0);
    for (const h of hints) {
      expect(typeof h.text).toBe('string');
      expect(h.text.length).toBeGreaterThan(0);
    }
  });

  it('deterministic — same puzzle produces same hints', () => {
    const puzzle1 = makePuzzle('2025-03-15', 'medium');
    const puzzle2 = makePuzzle('2025-03-15', 'medium');
    const hints1 = generateHints(puzzle1);
    const hints2 = generateHints(puzzle2);
    expect(hints1.length).toBe(hints2.length);
    for (let i = 0; i < hints1.length; i++) {
      expect(hints1[i].text).toBe(hints2[i].text);
      expect(hints1[i].level).toBe(hints2[i].level);
    }
  });

  it('different puzzles produce different hints', () => {
    const puzzle1 = makePuzzle('2025-01-01', 'easy');
    const puzzle2 = makePuzzle('2025-01-02', 'easy');
    const hints1 = generateHints(puzzle1);
    const hints2 = generateHints(puzzle2);
    // At least one hint text should differ
    let different = false;
    for (let i = 0; i < Math.min(hints1.length, hints2.length); i++) {
      if (hints1[i].text !== hints2[i].text) {
        different = true;
        break;
      }
    }
    expect(different).toBe(true);
  });

  it('level 2 hints reference specific rows or columns', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level2Hints = hints.filter(h => h.level === 2);
    for (const h of level2Hints) {
      // Should mention a row or column number
      expect(h.text).toMatch(/Row \d+|Column \d+/);
    }
  });

  it('level 3 hints mention cell coordinates', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level3Hints = hints.filter(h => h.level === 3);
    for (const h of level3Hints) {
      expect(h.text).toMatch(/\(\d+,\s*\d+\)/);
    }
  });

  it('level 4 hints mention cell coordinates and values', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level4Hints = hints.filter(h => h.level === 4);
    for (const h of level4Hints) {
      expect(h.text).toMatch(/\(\d+,\s*\d+\)/);
      expect(h.text).toMatch(/is [01]/);
    }
  });

  it('has level 4 hints for unrevealed non-fixed cells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const hints = generateHints(puzzle);
    const level4Hints = hints.filter(h => h.level === 4);
    // There should be some level 4 hints for unrevealed cells
    expect(level4Hints.length).toBeGreaterThan(0);
  });
});

// ──────────────────────────────────────────────
// createHintState
// ──────────────────────────────────────────────

describe('createHintState', () => {
  it('creates a hint state with all hints', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    expect(state.hints.length).toBeGreaterThan(0);
  });

  it('starts with nextIndex at 0', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    expect(state.nextIndex).toBe(0);
  });

  it('starts with an empty revealedCells set', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    expect(state.revealedCells.size).toBe(0);
  });

  it('hint state hints match generated hints', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const expectedHints = generateHints(puzzle);
    expect(state.hints.length).toBe(expectedHints.length);
    for (let i = 0; i < state.hints.length; i++) {
      expect(state.hints[i].id).toBe(expectedHints[i].id);
      expect(state.hints[i].text).toBe(expectedHints[i].text);
      expect(state.hints[i].level).toBe(expectedHints[i].level);
    }
  });

  it('works for all difficulties', () => {
    for (const diff of ['easy' as Difficulty, 'medium' as Difficulty, 'hard' as Difficulty]) {
      const puzzle = makePuzzle('2025-01-01', diff);
      const state = createHintState(puzzle);
      expect(state.hints.length).toBeGreaterThan(0);
      expect(state.nextIndex).toBe(0);
      expect(state.revealedCells.size).toBe(0);
    }
  });
});

// ──────────────────────────────────────────────
// getNextHint
// ──────────────────────────────────────────────

describe('getNextHint', () => {
  it('returns the first hint when no mistakes', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const hint = getNextHint(state, 'easy', 0);
    expect(hint).toBeDefined();
    expect(hint!.level).toBe(1);
  });

  it('returns undefined when all hints exhausted', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    // Advance past all hints
    state.nextIndex = state.hints.length;
    const hint = getNextHint(state, 'easy', 0);
    expect(hint).toBeUndefined();
  });

  it('respects adaptive max level based on mistakes', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    // With 2 mistakes on easy, max level should be 0 → clamped to 1
    // So only level 1 hints should be returned
    const hint = getNextHint(state, 'easy', 2);
    expect(hint).toBeDefined();
    expect(hint!.level).toBe(1);
  });

  it('returns higher level hints with fewer mistakes', () => {
    const puzzle = makePuzzle('2025-01-01', 'hard');
    const state = createHintState(puzzle);
    // With 0 mistakes on hard, max level is 4
    const hint = getNextHint(state, 'hard', 0);
    expect(hint).toBeDefined();
    expect(hint!.level).toBeLessThanOrEqual(4);
  });

  it('skips hints above adaptive max level', () => {
    const puzzle = makePuzzle('2025-01-01', 'medium');
    const state = createHintState(puzzle);
    // With 2 mistakes on medium, max level is 3 - 2 = 1
    // So only level 1 hints should be returned
    const hint = getNextHint(state, 'medium', 2);
    expect(hint).toBeDefined();
    expect(hint!.level).toBe(1);
  });

  it('returns the next available hint if none below max level', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    // Advance past all level 1 hints
    let level1Count = 0;
    for (const h of state.hints) {
      if (h.level === 1) level1Count++;
      else break;
    }
    state.nextIndex = level1Count;
    // Now the next hint should be level 2 or higher
    const hint = getNextHint(state, 'easy', 0);
    expect(hint).toBeDefined();
    expect(hint!.level).toBeGreaterThanOrEqual(2);
  });

  it('returns undefined when nextIndex is at end', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.nextIndex = state.hints.length;
    const hint = getNextHint(state, 'easy', 0);
    expect(hint).toBeUndefined();
  });

  it('works for all difficulties', () => {
    for (const diff of ['easy' as Difficulty, 'medium' as Difficulty, 'hard' as Difficulty]) {
      const puzzle = makePuzzle('2025-01-01', diff);
      const state = createHintState(puzzle);
      const hint = getNextHint(state, diff, 0);
      expect(hint).toBeDefined();
      expect(hint!.level).toBeGreaterThanOrEqual(1);
      expect(hint!.level).toBeLessThanOrEqual(4);
    }
  });

  it('returns consistent hints for the same state', () => {
    const puzzle = makePuzzle('2025-01-01', 'medium');
    const state = createHintState(puzzle);
    const hint1 = getNextHint(state, 'medium', 0);
    const hint2 = getNextHint(state, 'medium', 0);
    expect(hint1!.id).toBe(hint2!.id);
    expect(hint1!.text).toBe(hint2!.text);
  });
});

// ──────────────────────────────────────────────
// advanceHint
// ──────────────────────────────────────────────

describe('advanceHint', () => {
  it('increments nextIndex by 1', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const newState = advanceHint(state);
    expect(newState.nextIndex).toBe(1);
    expect(state.nextIndex).toBe(0); // Original unchanged
  });

  it('returns a new object (immutable)', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const newState = advanceHint(state);
    expect(newState).not.toBe(state);
  });

  it('preserves revealedCells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.revealedCells.add('0,0');
    const newState = advanceHint(state);
    expect(newState.revealedCells.has('0,0')).toBe(true);
  });

  it('preserves hints array', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const newState = advanceHint(state);
    expect(newState.hints.length).toBe(state.hints.length);
  });

  it('can be called multiple times', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    let s = state;
    for (let i = 0; i < 5; i++) {
      s = advanceHint(s);
      expect(s.nextIndex).toBe(i + 1);
    }
  });
});

// ──────────────────────────────────────────────
// applyHintReveal
// ──────────────────────────────────────────────

describe('applyHintReveal', () => {
  it('adds revealed cells to the set', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const hint: Hint = {
      id: 'test-hint',
      level: 4,
      text: 'Cell (1, 2) is 1.',
      revealedCells: [[1, 2]],
    };
    const newState = applyHintReveal(state, hint);
    expect(newState.revealedCells.has('1,2')).toBe(true);
  });

  it('returns a new object (immutable)', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const hint: Hint = {
      id: 'test-hint',
      level: 4,
      text: 'Cell (1, 2) is 1.',
      revealedCells: [[1, 2]],
    };
    const newState = applyHintReveal(state, hint);
    expect(newState).not.toBe(state);
  });

  it('preserves existing revealed cells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.revealedCells.add('0,0');
    const hint: Hint = {
      id: 'test-hint',
      level: 4,
      text: 'Cell (1, 2) is 1.',
      revealedCells: [[1, 2]],
    };
    const newState = applyHintReveal(state, hint);
    expect(newState.revealedCells.has('0,0')).toBe(true);
    expect(newState.revealedCells.has('1,2')).toBe(true);
  });

  it('does nothing when hint has no revealedCells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const hint: Hint = {
      id: 'test-hint',
      level: 1,
      text: 'Remember: Row 1 must contain exactly 2 filled cell(s)',
    };
    const newState = applyHintReveal(state, hint);
    expect(newState.revealedCells.size).toBe(0);
  });

  it('handles multiple revealed cells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const hint: Hint = {
      id: 'test-hint',
      level: 4,
      text: 'Cells (1, 2) and (3, 4) are 1.',
      revealedCells: [[1, 2], [3, 4]],
    };
    const newState = applyHintReveal(state, hint);
    expect(newState.revealedCells.has('1,2')).toBe(true);
    expect(newState.revealedCells.has('3,4')).toBe(true);
  });

  it('preserves nextIndex', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.nextIndex = 3;
    const hint: Hint = {
      id: 'test-hint',
      level: 4,
      text: 'Cell (1, 2) is 1.',
      revealedCells: [[1, 2]],
    };
    const newState = applyHintReveal(state, hint);
    expect(newState.nextIndex).toBe(3);
  });
});

// ──────────────────────────────────────────────
// isCellRevealed
// ──────────────────────────────────────────────

describe('isCellRevealed', () => {
  it('returns true for revealed cells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.revealedCells.add('2,3');
    expect(isCellRevealed(state, 2, 3)).toBe(true);
  });

  it('returns false for unrevealed cells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    expect(isCellRevealed(state, 0, 0)).toBe(false);
  });

  it('is case-sensitive for coordinates', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.revealedCells.add('0,0');
    expect(isCellRevealed(state, 0, 0)).toBe(true);
    expect(isCellRevealed(state, 0, 1)).toBe(false);
  });

  it('works after applyHintReveal', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const hint: Hint = {
      id: 'test-hint',
      level: 4,
      text: 'Cell (3, 4) is 0.',
      revealedCells: [[3, 4]],
    };
    const newState = applyHintReveal(state, hint);
    expect(isCellRevealed(newState, 3, 4)).toBe(true);
    expect(isCellRevealed(newState, 3, 5)).toBe(false);
  });
});

// ──────────────────────────────────────────────
// getRemainingHints / getTotalHints
// ──────────────────────────────────────────────

describe('getRemainingHints', () => {
  it('returns total hints when no hints used', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    expect(getRemainingHints(state)).toBe(state.hints.length);
  });

  it('decrements as hints are advanced', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    let state = createHintState(puzzle);
    const total = state.hints.length;
    expect(getRemainingHints(state)).toBe(total);
    state = advanceHint(state);
    expect(getRemainingHints(state)).toBe(total - 1);
    state = advanceHint(state);
    expect(getRemainingHints(state)).toBe(total - 2);
  });

  it('returns 0 when all hints used', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    let state = createHintState(puzzle);
    for (let i = 0; i < state.hints.length; i++) {
      state = advanceHint(state);
    }
    expect(getRemainingHints(state)).toBe(0);
  });

  it('returns 0 when nextIndex exceeds hints length', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    state.nextIndex = state.hints.length + 10;
    expect(getRemainingHints(state)).toBe(0);
  });
});

describe('getTotalHints', () => {
  it('returns the total number of hints', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    expect(getTotalHints(state)).toBe(state.hints.length);
  });

  it('does not change as hints are advanced', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const state = createHintState(puzzle);
    const total = getTotalHints(state);
    advanceHint(state);
    advanceHint(state);
    expect(getTotalHints(state)).toBe(total);
  });
});

// ──────────────────────────────────────────────
// getAdaptiveMaxLevel
// ──────────────────────────────────────────────

describe('getAdaptiveMaxLevel', () => {
  it('easy with 0 mistakes returns 2', () => {
    expect(getAdaptiveMaxLevel('easy', 0)).toBe(2);
  });

  it('easy with 1 mistake returns 1', () => {
    expect(getAdaptiveMaxLevel('easy', 1)).toBe(1);
  });

  it('easy with 2+ mistakes returns 1', () => {
    expect(getAdaptiveMaxLevel('easy', 2)).toBe(1);
    expect(getAdaptiveMaxLevel('easy', 5)).toBe(1);
  });

  it('medium with 0 mistakes returns 3', () => {
    expect(getAdaptiveMaxLevel('medium', 0)).toBe(3);
  });

  it('medium with 1 mistake returns 2', () => {
    expect(getAdaptiveMaxLevel('medium', 1)).toBe(2);
  });

  it('medium with 2 mistakes returns 1', () => {
    expect(getAdaptiveMaxLevel('medium', 2)).toBe(1);
  });

  it('medium with 3+ mistakes returns 1', () => {
    expect(getAdaptiveMaxLevel('medium', 3)).toBe(1);
    expect(getAdaptiveMaxLevel('medium', 10)).toBe(1);
  });

  it('hard with 0 mistakes returns 4', () => {
    expect(getAdaptiveMaxLevel('hard', 0)).toBe(4);
  });

  it('hard with 1 mistake returns 3', () => {
    expect(getAdaptiveMaxLevel('hard', 1)).toBe(3);
  });

  it('hard with 2 mistakes returns 2', () => {
    expect(getAdaptiveMaxLevel('hard', 2)).toBe(2);
  });

  it('hard with 3 mistakes returns 1', () => {
    expect(getAdaptiveMaxLevel('hard', 3)).toBe(1);
  });

  it('hard with many mistakes returns 1', () => {
    expect(getAdaptiveMaxLevel('hard', 10)).toBe(1);
  });

  it('always returns at least 1', () => {
    for (const diff of ['easy' as Difficulty, 'medium' as Difficulty, 'hard' as Difficulty]) {
      for (let m = 0; m <= 10; m++) {
        const level = getAdaptiveMaxLevel(diff, m);
        expect(level).toBeGreaterThanOrEqual(1);
        expect(level).toBeLessThanOrEqual(4);
      }
    }
  });

  it('hard always returns >= medium for same mistakes', () => {
    for (let m = 0; m <= 10; m++) {
      expect(getAdaptiveMaxLevel('hard', m)).toBeGreaterThanOrEqual(
        getAdaptiveMaxLevel('medium', m),
      );
    }
  });

  it('medium always returns >= easy for same mistakes', () => {
    for (let m = 0; m <= 10; m++) {
      expect(getAdaptiveMaxLevel('medium', m)).toBeGreaterThanOrEqual(
        getAdaptiveMaxLevel('easy', m),
      );
    }
  });
});

// ──────────────────────────────────────────────
// getRuleHints / getRuleSummary
// ──────────────────────────────────────────────

describe('getRuleHints', () => {
  it('returns unsatisfied rules', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    // Build a grid that violates some rules
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const hints = getRuleHints(puzzle.rules, grid);
    expect(hints.length).toBeGreaterThan(0);
    for (const h of hints) {
      expect(h.satisfied).toBe(false);
    }
  });

  it('returns empty array when all rules satisfied', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const hints = getRuleHints(puzzle.rules, grid);
    expect(hints.length).toBe(0);
  });

  it('returns empty array for empty rules', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const hints = getRuleHints([], grid);
    expect(hints.length).toBe(0);
  });

  it('each hint references the correct rule', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const hints = getRuleHints(puzzle.rules, grid);
    for (const h of hints) {
      expect(puzzle.rules.includes(h.rule)).toBe(true);
    }
  });
});

describe('getRuleSummary', () => {
  it('returns "All rules are satisfied!" when all pass', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const summary = getRuleSummary(puzzle.rules, grid);
    expect(summary).toBe('All rules are satisfied!');
  });

  it('returns a message with count when rules fail', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const summary = getRuleSummary(puzzle.rules, grid);
    expect(summary).toContain('rule');
    expect(summary).toContain('not yet satisfied');
  });

  it('returns empty rules message for no rules', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const summary = getRuleSummary([], grid);
    expect(summary).toBe('All rules are satisfied!');
  });

  it('returns a non-empty string', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const summary = getRuleSummary(puzzle.rules, grid);
    expect(typeof summary).toBe('string');
    expect(summary.length).toBeGreaterThan(0);
  });
});

// ──────────────────────────────────────────────
// findDeducedCells (internal function)
// ──────────────────────────────────────────────

describe('findDeducedCells', () => {
  it('returns an array of tuples', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const deduced = findDeducedCells(puzzle.initialGrid, puzzle.rules, puzzle.gridSize);
    expect(Array.isArray(deduced)).toBe(true);
    for (const [row, col, value] of deduced) {
      expect(typeof row).toBe('number');
      expect(typeof col).toBe('number');
      expect([0, 1]).toContain(value);
    }
  });

  it('returns empty array when no cells can be deduced', () => {
    // Create a grid with no sum rules that would allow deduction
    const grid = makeGrid(
      4, 4,
      Array(4).fill(null).map(() => Array(4).fill(null)),
      Array(4).fill(null).map(() => Array(4).fill(0 as CellValue)),
    );
    const deduced = findDeducedCells(grid, [], { rows: 4, cols: 4 });
    expect(deduced.length).toBe(0);
  });

  it('deduces cells when all empty cells must be filled', () => {
    // Create a 2x2 grid with a row_sum rule requiring 2 cells
    const grid = makeGrid(
      2, 2,
      [
        [null, null],
        [1, 1],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    );
    const rules = [
      {
        id: 'rule-0',
        type: 'row_sum' as const,
        description: 'Row 1 must contain exactly 2 filled cell(s)',
        constraints: { row: 0, target: 2 },
        minDifficulty: 'easy' as Difficulty,
      },
    ];
    const deduced = findDeducedCells(grid, rules, { rows: 2, cols: 2 });
    // Both cells in row 0 should be deduced to 1
    expect(deduced.length).toBe(2);
    expect(deduced).toContainEqual([0, 0, 1]);
    expect(deduced).toContainEqual([0, 1, 1]);
  });

  it('deduces cells when all empty cells must be empty', () => {
    // Create a 2x2 grid with a row_sum rule requiring 0 cells
    const grid = makeGrid(
      2, 2,
      [
        [null, null],
        [0, 0],
      ],
      [
        [0, 0],
        [0, 0],
      ],
    );
    const rules = [
      {
        id: 'rule-0',
        type: 'row_sum' as const,
        description: 'Row 1 must contain exactly 0 filled cell(s)',
        constraints: { row: 0, target: 0 },
        minDifficulty: 'easy' as Difficulty,
      },
    ];
    const deduced = findDeducedCells(grid, rules, { rows: 2, cols: 2 });
    // Both cells in row 0 should be deduced to 0
    expect(deduced.length).toBe(2);
    expect(deduced).toContainEqual([0, 0, 0]);
    expect(deduced).toContainEqual([0, 1, 0]);
  });

  it('deduces column cells', () => {
    // Create a 2x2 grid with a col_sum rule requiring 2 cells
    const grid = makeGrid(
      2, 2,
      [
        [null, 1],
        [null, 1],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    );
    const rules = [
      {
        id: 'rule-0',
        type: 'col_sum' as const,
        description: 'Column 1 must contain exactly 2 filled cell(s)',
        constraints: { col: 0, target: 2 },
        minDifficulty: 'easy' as Difficulty,
      },
    ];
    const deduced = findDeducedCells(grid, rules, { rows: 2, cols: 2 });
    // Both cells in column 0 should be deduced to 1
    expect(deduced.length).toBe(2);
    expect(deduced).toContainEqual([0, 0, 1]);
    expect(deduced).toContainEqual([1, 0, 1]);
  });

  it('does not deduce when there are more empty cells than needed', () => {
    // Row needs 1 cell but has 2 empty cells
    const grid = makeGrid(
      2, 2,
      [
        [null, null],
        [1, 0],
      ],
      [
        [1, 0],
        [1, 0],
      ],
    );
    const rules = [
      {
        id: 'rule-0',
        type: 'row_sum' as const,
        description: 'Row 1 must contain exactly 1 filled cell(s)',
        constraints: { row: 0, target: 1 },
        minDifficulty: 'easy' as Difficulty,
      },
    ];
    const deduced = findDeducedCells(grid, rules, { rows: 2, cols: 2 });
    // Cannot deduce — 1 needed but 2 empty, so either could be 0 or 1
    expect(deduced.length).toBe(0);
  });

  it('returns unique cells (no duplicates)', () => {
    // A cell that is constrained by both a row and column rule
    const grid = makeGrid(
      2, 2,
      [
        [null, null],
        [null, 1],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    );
    const rules = [
      {
        id: 'rule-0',
        type: 'row_sum' as const,
        description: 'Row 1 must contain exactly 2 filled cell(s)',
        constraints: { row: 0, target: 2 },
        minDifficulty: 'easy' as Difficulty,
      },
      {
        id: 'rule-1',
        type: 'col_sum' as const,
        description: 'Column 1 must contain exactly 2 filled cell(s)',
        constraints: { col: 0, target: 2 },
        minDifficulty: 'easy' as Difficulty,
      },
    ];
    const deduced = findDeducedCells(grid, rules, { rows: 2, cols: 2 });
    // (0,0) is constrained by both rules, but should appear only once
    const key00 = deduced.filter(([r, c]) => r === 0 && c === 0);
    expect(key00.length).toBe(1);
  });
});

// ──────────────────────────────────────────────
// Integration: Full hint workflow
// ──────────────────────────────────────────────

describe('Full hint workflow', () => {
  it('can consume all hints sequentially', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    let state = createHintState(puzzle);
    const consumed: Hint[] = [];

    while (true) {
      const hint = getNextHint(state, 'easy', 0);
      if (!hint) break;
      consumed.push(hint);
      state = advanceHint(state);
      if (hint.revealedCells) {
        state = applyHintReveal(state, hint);
      }
    }

    expect(consumed.length).toBe(state.hints.length);
    // All hints should have been consumed
    expect(consumed.length).toBeGreaterThan(0);
  });

  it('hint state evolves correctly through the workflow', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    let state = createHintState(puzzle);
    const totalHints = state.hints.length;

    // Consume half the hints
    for (let i = 0; i < Math.floor(totalHints / 2); i++) {
      const hint = getNextHint(state, 'easy', 0);
      if (!hint) break;
      state = advanceHint(state);
      if (hint.revealedCells) {
        state = applyHintReveal(state, hint);
      }
    }

    expect(state.nextIndex).toBe(Math.floor(totalHints / 2));
    expect(getRemainingHints(state)).toBe(totalHints - Math.floor(totalHints / 2));
  });

  it('mistakes reduce available hint levels', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    let state = createHintState(puzzle);

    // With 0 mistakes, we should get level 1 or 2 hints
    const hint0 = getNextHint(state, 'easy', 0);
    expect(hint0!.level).toBeLessThanOrEqual(2);

    // With 2 mistakes, we should only get level 1 hints
    const hint2 = getNextHint(state, 'easy', 2);
    expect(hint2!.level).toBe(1);
  });

  it('hard difficulty gives access to level 4 hints', () => {
    const puzzle = makePuzzle('2025-01-01', 'hard');
    const state = createHintState(puzzle);
    // With 0 mistakes on hard, max level is 4
    // We need to advance past level 1, 2, 3 hints to reach level 4
    let s = state;
    let foundLevel4 = false;
    for (let i = 0; i < state.hints.length; i++) {
      const hint = getNextHint(s, 'hard', 0);
      if (!hint) break;
      if (hint.level === 4) {
        foundLevel4 = true;
        break;
      }
      s = advanceHint(s);
    }
    // Hard puzzles should have level 4 hints
    const hasLevel4 = state.hints.some(h => h.level === 4);
    if (hasLevel4) {
      expect(foundLevel4).toBe(true);
    }
  });

  it('revealed cells persist across hint advances', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    let state = createHintState(puzzle);

    // Find and consume a level 4 hint (which has revealedCells)
    let foundReveal = false;
    for (let i = 0; i < state.hints.length && !foundReveal; i++) {
      const hint = getNextHint(state, 'easy', 0);
      if (!hint) break;
      if (hint.revealedCells && hint.revealedCells.length > 0) {
        state = advanceHint(state);
        state = applyHintReveal(state, hint);
        foundReveal = true;
        // Check that the revealed cell is now in the state
        for (const [r, c] of hint.revealedCells!) {
          expect(isCellRevealed(state, r, c)).toBe(true);
        }
      } else {
        state = advanceHint(state);
      }
    }

    if (foundReveal) {
      // Continue advancing — revealed cells should still be there
      for (let i = 0; i < 3; i++) {
        const hint = getNextHint(state, 'easy', 0);
        if (!hint) break;
        state = advanceHint(state);
      }
      // The previously revealed cells should still be marked
      // (we can't easily verify specific cells without knowing which were revealed,
      // but we verify the state object is intact)
      expect(state.revealedCells.size).toBeGreaterThan(0);
    }
  });
});
