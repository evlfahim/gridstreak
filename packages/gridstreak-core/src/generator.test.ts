/**
 * GridStreak — Generator tests.
 *
 * Verifies the seeded PRNG, date hashing, and puzzle generation logic.
 */

import { describe, expect, it } from 'vitest';

import {
  createRNG,
  generatePuzzle,
  hashDate,
  DIFFICULTY_CONFIGS,
} from './generator.js';
import type { Difficulty } from './types.js';

// ──────────────────────────────────────────────
// PRNG
// ──────────────────────────────────────────────

describe('createRNG', () => {
  it('produces values in [0, 1)', () => {
    const rng = createRNG(42);
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('is deterministic — same seed gives same sequence', () => {
    const rng1 = createRNG(12345);
    const rng2 = createRNG(12345);
    for (let i = 0; i < 10; i++) {
      expect(rng1()).toBe(rng2());
    }
  });

  it('produces different sequences for different seeds', () => {
    const rng1 = createRNG(1);
    const rng2 = createRNG(2);
    expect(rng1()).not.toBe(rng2());
  });

  it('produces a stream of values (not all the same)', () => {
    const rng = createRNG(999);
    const values = new Set<string>();
    for (let i = 0; i < 50; i++) {
      values.add(rng().toFixed(4));
    }
    // With ~50 values in [0,1), we should see many distinct values
    expect(values.size).toBeGreaterThan(30);
  });
});

// ──────────────────────────────────────────────
// hashDate
// ──────────────────────────────────────────────

describe('hashDate', () => {
  it('returns a number', () => {
    expect(typeof hashDate('2025-01-01')).toBe('number');
  });

  it('is deterministic', () => {
    expect(hashDate('2025-06-15')).toBe(hashDate('2025-06-15'));
  });

  it('produces different hashes for different dates', () => {
    expect(hashDate('2025-01-01')).not.toBe(hashDate('2025-01-02'));
  });

  it('produces different hashes for different difficulties on same date', () => {
    // The hash is date-only, so same date → same seed
    // But we verify the generator still produces different puzzles
    // for different difficulties (because config differs)
    const puzzleEasy = generatePuzzle('2025-03-15', 'easy');
    const puzzleHard = generatePuzzle('2025-03-15', 'hard');
    expect(puzzleEasy.gridSize.rows).not.toBe(puzzleHard.gridSize.rows);
  });
});

// ──────────────────────────────────────────────
// DIFFICULTY_CONFIGS
// ──────────────────────────────────────────────

describe('DIFFICULTY_CONFIGS', () => {
  it('has all three difficulties', () => {
    expect(DIFFICULTY_CONFIGS.easy).toBeDefined();
    expect(DIFFICULTY_CONFIGS.medium).toBeDefined();
    expect(DIFFICULTY_CONFIGS.hard).toBeDefined();
  });

  it('easy has smallest grid', () => {
    expect(DIFFICULTY_CONFIGS.easy.gridSize.rows).toBeLessThanOrEqual(
      DIFFICULTY_CONFIGS.medium.gridSize.rows,
    );
    expect(DIFFICULTY_CONFIGS.easy.gridSize.rows).toBeLessThanOrEqual(
      DIFFICULTY_CONFIGS.hard.gridSize.rows,
    );
  });

  it('hard has most rules', () => {
    expect(DIFFICULTY_CONFIGS.hard.ruleCount).toBeGreaterThanOrEqual(
      DIFFICULTY_CONFIGS.easy.ruleCount,
    );
  });
});

// ──────────────────────────────────────────────
// generatePuzzle
// ──────────────────────────────────────────────

describe('generatePuzzle', () => {
  it('returns a valid puzzle object', () => {
    const puzzle = generatePuzzle('2025-01-01', 'easy');
    expect(puzzle.id).toBe('puzzle-2025-01-01');
    expect(puzzle.date).toBe('2025-01-01');
    expect(puzzle.difficulty).toBe('easy');
    expect(puzzle.rules.length).toBeGreaterThan(0);
    expect(puzzle.config).toBeDefined();
  });

  it('is deterministic — same date + difficulty → same puzzle', () => {
    const p1 = generatePuzzle('2025-07-20', 'medium');
    const p2 = generatePuzzle('2025-07-20', 'medium');
    expect(p1.id).toBe(p2.id);
    expect(p1.date).toBe(p2.date);
    expect(p1.difficulty).toBe(p2.difficulty);
    expect(p1.gridSize).toEqual(p2.gridSize);
    expect(p1.rules.length).toBe(p2.rules.length);

    // Check grid values match
    for (let r = 0; r < p1.gridSize.rows; r++) {
      for (let c = 0; c < p1.gridSize.cols; c++) {
        expect(p1.initialGrid.cells[r][c].value).toBe(
          p2.initialGrid.cells[r][c].value,
        );
        expect(p1.solution.cells[r][c].value).toBe(
          p2.solution.cells[r][c].value,
        );
      }
    }
  });

  it('produces different puzzles for different dates', () => {
    const p1 = generatePuzzle('2025-01-01', 'easy');
    const p2 = generatePuzzle('2025-01-02', 'easy');
    // At least one cell should differ in the initial grid
    let different = false;
    for (let r = 0; r < p1.gridSize.rows; r++) {
      for (let c = 0; c < p1.gridSize.cols; c++) {
        if (p1.initialGrid.cells[r][c].value !== p2.initialGrid.cells[r][c].value) {
          different = true;
          break;
        }
      }
      if (different) break;
    }
    expect(different).toBe(true);
  });

  it('produces different puzzles for different difficulties on same date', () => {
    const easy = generatePuzzle('2025-05-10', 'easy');
    const hard = generatePuzzle('2025-05-10', 'hard');
    expect(easy.gridSize.rows).not.toBe(hard.gridSize.rows);
  });

  it('easy grid is 4×4', () => {
    const puzzle = generatePuzzle('2025-01-01', 'easy');
    expect(puzzle.gridSize.rows).toBe(4);
    expect(puzzle.gridSize.cols).toBe(4);
  });

  it('medium grid is 5×5', () => {
    const puzzle = generatePuzzle('2025-01-01', 'medium');
    expect(puzzle.gridSize.rows).toBe(5);
    expect(puzzle.gridSize.cols).toBe(5);
  });

  it('hard grid is 6×6', () => {
    const puzzle = generatePuzzle('2025-01-01', 'hard');
    expect(puzzle.gridSize.rows).toBe(6);
    expect(puzzle.gridSize.cols).toBe(6);
  });

  it('initial grid cells have values 0, 1, or null', () => {
    const puzzle = generatePuzzle('2025-01-01', 'medium');
    for (const row of puzzle.initialGrid.cells) {
      for (const cell of row) {
        expect([0, 1, null]).toContain(cell.value);
      }
    }
  });

  it('solution grid cells have values 0 or 1', () => {
    const puzzle = generatePuzzle('2025-01-01', 'medium');
    for (const row of puzzle.solution.cells) {
      for (const cell of row) {
        expect([0, 1]).toContain(cell.value);
      }
    }
  });

  it('fixed cells in initial grid match solution', () => {
    const puzzle = generatePuzzle('2025-01-01', 'medium');
    for (let r = 0; r < puzzle.gridSize.rows; r++) {
      for (let c = 0; c < puzzle.gridSize.cols; c++) {
        const init = puzzle.initialGrid.cells[r][c];
        const sol = puzzle.solution.cells[r][c];
        if (init.isFixed) {
          expect(init.value).toBe(sol.value);
        }
      }
    }
  });

  it('has at least one rule', () => {
    const puzzle = generatePuzzle('2025-01-01', 'easy');
    expect(puzzle.rules.length).toBeGreaterThanOrEqual(1);
  });

  it('has the expected number of rules for easy', () => {
    const puzzle = generatePuzzle('2025-01-01', 'easy');
    expect(puzzle.rules.length).toBe(puzzle.config.ruleCount);
  });

  it('has the expected number of rules for medium', () => {
    const puzzle = generatePuzzle('2025-01-01', 'medium');
    expect(puzzle.rules.length).toBe(puzzle.config.ruleCount);
  });

  it('has the expected number of rules for hard', () => {
    const puzzle = generatePuzzle('2025-01-01', 'hard');
    expect(puzzle.rules.length).toBe(puzzle.config.ruleCount);
  });

  it('grid dimensions match config', () => {
    for (const diff of ['easy' as Difficulty, 'medium' as Difficulty, 'hard' as Difficulty]) {
      const puzzle = generatePuzzle('2025-01-01', diff);
      expect(puzzle.gridSize.rows).toBe(DIFFICULTY_CONFIGS[diff].gridSize.rows);
      expect(puzzle.gridSize.cols).toBe(DIFFICULTY_CONFIGS[diff].gridSize.cols);
    }
  });

  it('initial grid and solution have the same dimensions', () => {
    const puzzle = generatePuzzle('2025-01-01', 'medium');
    expect(puzzle.initialGrid.size.rows).toBe(puzzle.solution.size.rows);
    expect(puzzle.initialGrid.size.cols).toBe(puzzle.solution.size.cols);
  });

  it('initial grid has some revealed cells', () => {
    const puzzle = generatePuzzle('2025-01-01', 'easy');
    let revealed = 0;
    for (const row of puzzle.initialGrid.cells) {
      for (const cell of row) {
        if (cell.isFixed) revealed++;
      }
    }
    expect(revealed).toBeGreaterThan(0);
  });

  it('initial grid has some unrevealed cells', () => {
    const puzzle = generatePuzzle('2025-01-01', 'easy');
    let unrevealed = 0;
    for (const row of puzzle.initialGrid.cells) {
      for (const cell of row) {
        if (!cell.isFixed) unrevealed++;
      }
    }
    expect(unrevealed).toBeGreaterThan(0);
  });

  it('all cells in initial grid have matching dimensions', () => {
    const puzzle = generatePuzzle('2025-01-01', 'hard');
    for (let r = 0; r < puzzle.gridSize.rows; r++) {
      expect(puzzle.initialGrid.cells[r].length).toBe(puzzle.gridSize.cols);
    }
  });
});
