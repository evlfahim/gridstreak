/**
 * GridStreak — Validator tests.
 *
 * Verifies move validation, rule checking, and game state detection.
 */

import { describe, expect, it } from 'vitest';

import {
  validateMove,
  applyMove,
  checkRules,
  allRulesSatisfied,
  isSolved,
  isFailed,
  isGridComplete,
  matchesSolution,
  isCompleteButNotSolved,
  countMistakes,
  countEmptyCells,
  getProgress,
} from './validator.js';
import { generatePuzzle } from './generator.js';
import type { Cell, CellValue, Grid, Puzzle } from './types.js';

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
  difficulty: 'easy' | 'medium' | 'hard' = 'easy',
): Puzzle {
  return generatePuzzle(date, difficulty);
}

// ──────────────────────────────────────────────
// validateMove
// ──────────────────────────────────────────────

describe('validateMove', () => {
  it('returns isCorrect when value matches solution', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    // Find a non-fixed cell
    let targetRow = 0, targetCol = 0;
    for (let r = 0; r < grid.size.rows; r++) {
      for (let c = 0; c < grid.size.cols; c++) {
        if (!grid.cells[r][c].isFixed) {
          targetRow = r;
          targetCol = c;
          break;
        }
      }
    }
    const solutionVal = puzzle.solution.cells[targetRow][targetCol].value as CellValue;
    const result = validateMove(puzzle, grid, targetRow, targetCol, solutionVal);
    expect(result.isCorrect).toBe(true);
    expect(result.value).toBe(solutionVal);
    expect(result.solutionValue).toBe(solutionVal);
    expect(result.isFixed).toBe(false);
  });

  it('returns isCorrect false when value does not match solution', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    let targetRow = 0, targetCol = 0;
    for (let r = 0; r < grid.size.rows; r++) {
      for (let c = 0; c < grid.size.cols; c++) {
        if (!grid.cells[r][c].isFixed) {
          targetRow = r;
          targetCol = c;
          break;
        }
      }
    }
    const solutionVal = puzzle.solution.cells[targetRow][targetCol].value as CellValue;
    const wrongVal = solutionVal === 0 ? 1 : 0;
    const result = validateMove(puzzle, grid, targetRow, targetCol, wrongVal);
    expect(result.isCorrect).toBe(false);
    expect(result.value).toBe(wrongVal);
    expect(result.solutionValue).toBe(solutionVal);
  });

  it('marks fixed cells as isFixed', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    // Find a fixed cell
    let targetRow = 0, targetCol = 0;
    for (let r = 0; r < grid.size.rows; r++) {
      for (let c = 0; c < grid.size.cols; c++) {
        if (grid.cells[r][c].isFixed) {
          targetRow = r;
          targetCol = c;
          break;
        }
      }
    }
    const val = puzzle.solution.cells[targetRow][targetCol].value as CellValue;
    const result = validateMove(puzzle, grid, targetRow, targetCol, val);
    expect(result.isFixed).toBe(true);
  });

  it('returns correct row and col', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    const result = validateMove(puzzle, grid, 2, 3, 1);
    expect(result.row).toBe(2);
    expect(result.col).toBe(3);
  });

  it('works for all cells in a grid', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    for (let r = 0; r < grid.size.rows; r++) {
      for (let c = 0; c < grid.size.cols; c++) {
        const val = puzzle.solution.cells[r][c].value as CellValue;
        const result = validateMove(puzzle, grid, r, c, val);
        expect(result.row).toBe(r);
        expect(result.col).toBe(c);
        expect(result.value).toBe(val);
        expect(result.solutionValue).toBe(val);
      }
    }
  });
});

// ──────────────────────────────────────────────
// applyMove
// ──────────────────────────────────────────────

describe('applyMove', () => {
  it('returns a new grid without mutating the original', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    const originalValue = grid.cells[0][0].value;
    const newGrid = applyMove(grid, 0, 0, 1);
    expect(newGrid.cells[0][0].value).toBe(1);
    expect(grid.cells[0][0].value).toBe(originalValue);
  });

  it('preserves all other cells', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    const newGrid = applyMove(grid, 1, 1, 0);
    for (let r = 0; r < grid.size.rows; r++) {
      for (let c = 0; c < grid.size.cols; c++) {
        if (r === 1 && c === 1) continue;
        expect(newGrid.cells[r][c].value).toBe(grid.cells[r][c].value);
        expect(newGrid.cells[r][c].isFixed).toBe(grid.cells[r][c].isFixed);
      }
    }
  });

  it('preserves isFixed flag', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    let fixedRow = 0, fixedCol = 0;
    for (let r = 0; r < grid.size.rows; r++) {
      for (let c = 0; c < grid.size.cols; c++) {
        if (grid.cells[r][c].isFixed) {
          fixedRow = r;
          fixedCol = c;
          break;
        }
      }
    }
    const newGrid = applyMove(grid, fixedRow, fixedCol, 1);
    expect(newGrid.cells[fixedRow][fixedCol].isFixed).toBe(true);
  });

  it('works for all grid sizes', () => {
    for (const diff of ['easy' as const, 'medium' as const, 'hard' as const]) {
      const puzzle = makePuzzle('2025-01-01', diff);
      const grid = puzzle.initialGrid;
      const newGrid = applyMove(grid, 0, 0, 1);
      expect(newGrid.size.rows).toBe(grid.size.rows);
      expect(newGrid.size.cols).toBe(grid.size.cols);
    }
  });
});

// ──────────────────────────────────────────────
// Rule Checking
// ──────────────────────────────────────────────

describe('checkRules', () => {
  it('returns one result per rule', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const results = checkRules(puzzle.rules, puzzle.initialGrid);
    expect(results.length).toBe(puzzle.rules.length);
  });

  it('each result has the correct rule reference', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const results = checkRules(puzzle.rules, puzzle.initialGrid);
    for (let i = 0; i < puzzle.rules.length; i++) {
      expect(results[i].rule).toBe(puzzle.rules[i]);
    }
  });

  it('returns satisfied true/false for each rule', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const results = checkRules(puzzle.rules, puzzle.initialGrid);
    for (const r of results) {
      expect(typeof r.satisfied).toBe('boolean');
    }
  });

  it('provides explanation when not satisfied', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const results = checkRules(puzzle.rules, puzzle.initialGrid);
    const unsatisfied = results.filter(r => !r.satisfied);
    if (unsatisfied.length > 0) {
      for (const r of unsatisfied) {
        expect(r.explanation).toBeDefined();
        expect(typeof r.explanation).toBe('string');
      }
    }
  });
});

describe('allRulesSatisfied', () => {
  it('returns true when all rules pass', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    // Build a grid that exactly matches the solution
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(allRulesSatisfied(puzzle.rules, grid)).toBe(true);
  });

  it('returns false when at least one rule fails', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    // Build a grid with wrong values
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    // A 4×4 grid of all zeros will likely fail row_sum rules
    expect(allRulesSatisfied(puzzle.rules, grid)).toBe(false);
  });

  it('returns true for an empty grid with no rules', () => {
    const grid = makeGrid(4, 4, Array(4).fill(null).map(() => Array(4).fill(null)), Array(4).fill(null).map(() => Array(4).fill(0 as CellValue)));
    expect(allRulesSatisfied([], grid)).toBe(true);
  });
});

// ──────────────────────────────────────────────
// isGridComplete
// ──────────────────────────────────────────────

describe('isGridComplete', () => {
  it('returns true when all cells are filled', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(isGridComplete(grid)).toBe(true);
  });

  it('returns false when any cell is null', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = puzzle.initialGrid;
    expect(isGridComplete(grid)).toBe(false);
  });

  it('returns true for a 1×1 grid with value', () => {
    const grid = makeGrid(1, 1, [[1]], [[1]]);
    expect(isGridComplete(grid)).toBe(true);
  });

  it('returns false for a 1×1 grid with null', () => {
    const grid = makeGrid(1, 1, [[null]], [[1]]);
    expect(isGridComplete(grid)).toBe(false);
  });
});

// ──────────────────────────────────────────────
// matchesSolution
// ──────────────────────────────────────────────

describe('matchesSolution', () => {
  it('returns true when grids match exactly', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(matchesSolution(grid, puzzle.solution)).toBe(true);
  });

  it('returns false when any cell differs', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(matchesSolution(grid, puzzle.solution)).toBe(false);
  });

  it('returns false for different grid sizes', () => {
    const grid1 = makeGrid(4, 4, Array(4).fill(null).map(() => Array(4).fill(0 as CellValue)), Array(4).fill(null).map(() => Array(4).fill(0 as CellValue)));
    const grid2 = makeGrid(5, 5, Array(5).fill(null).map(() => Array(5).fill(0 as CellValue)), Array(5).fill(null).map(() => Array(5).fill(0 as CellValue)));
    expect(matchesSolution(grid1, grid2)).toBe(false);
  });

  it('returns true for two identical 1×1 grids', () => {
    const g1 = makeGrid(1, 1, [[1]], [[1]]);
    const g2 = makeGrid(1, 1, [[1]], [[1]]);
    expect(matchesSolution(g1, g2)).toBe(true);
  });
});

// ──────────────────────────────────────────────
// isSolved
// ──────────────────────────────────────────────

describe('isSolved', () => {
  it('returns true when grid matches solution and all rules pass', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(isSolved(puzzle, grid)).toBe(true);
  });

  it('returns false when grid does not match solution', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(isSolved(puzzle, grid)).toBe(false);
  });

  it('returns false when grid matches solution but rules fail (edge case)', () => {
    // This is theoretically impossible if the solution satisfies all rules,
    // but we test the logic anyway.
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    // Manually create a puzzle with a rule that the solution violates
    const badPuzzle: Puzzle = {
      ...puzzle,
      rules: [{
        id: 'bad-rule',
        type: 'row_sum',
        description: 'Row 1 must have 999 filled cells',
        constraints: { row: 0, target: 999 },
        minDifficulty: 'easy',
      }],
    };
    expect(isSolved(badPuzzle, grid)).toBe(false);
  });
});

// ──────────────────────────────────────────────
// isFailed
// ──────────────────────────────────────────────

describe('isFailed', () => {
  it('returns true when mistakes equal maxMistakes', () => {
    expect(isFailed(3, 3)).toBe(true);
  });

  it('returns true when mistakes exceed maxMistakes', () => {
    expect(isFailed(5, 3)).toBe(true);
  });

  it('returns false when mistakes are below maxMistakes', () => {
    expect(isFailed(2, 3)).toBe(false);
  });

  it('returns false when mistakes are zero', () => {
    expect(isFailed(0, 3)).toBe(false);
  });

  it('returns false when maxMistakes is zero and mistakes are zero', () => {
    expect(isFailed(0, 0)).toBe(false);
  });

  it('returns true when maxMistakes is zero and mistakes is one', () => {
    expect(isFailed(1, 0)).toBe(true);
  });
});

// ──────────────────────────────────────────────
// isCompleteButNotSolved
// ──────────────────────────────────────────────

describe('isCompleteButNotSolved', () => {
  it('returns true when all cells filled but wrong', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(isCompleteButNotSolved(puzzle, grid)).toBe(true);
  });

  it('returns false when grid is not complete', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    expect(isCompleteButNotSolved(puzzle, puzzle.initialGrid)).toBe(false);
  });

  it('returns false when grid is complete and correct', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(isCompleteButNotSolved(puzzle, grid)).toBe(false);
  });
});

// ──────────────────────────────────────────────
// countMistakes
// ──────────────────────────────────────────────

describe('countMistakes', () => {
  it('returns 0 when all cells match solution', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(countMistakes(grid, puzzle.solution)).toBe(0);
  });

  it('counts only non-null cells that differ from solution', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => 0 as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    // Every cell that is 0 in solution but 1 in grid (or vice versa) counts
    let expected = 0;
    for (let r = 0; r < puzzle.gridSize.rows; r++) {
      for (let c = 0; c < puzzle.gridSize.cols; c++) {
        if (puzzle.solution.cells[r][c].value !== 0) {
          expected++;
        }
      }
    }
    expect(countMistakes(grid, puzzle.solution)).toBe(expected);
  });

  it('ignores null cells', () => {
    const grid = makeGrid(2, 2, [[null, 1], [0, null]], [[1, 1], [0, 0]]);
    expect(countMistakes(grid, { size: { rows: 2, cols: 2 }, cells: grid.cells, solution: grid.solution })).toBe(0);
  });

  it('works for all difficulties', () => {
    for (const diff of ['easy' as const, 'medium' as const, 'hard' as const]) {
      const puzzle = makePuzzle('2025-01-01', diff);
      const grid = makeGrid(
        puzzle.gridSize.rows,
        puzzle.gridSize.cols,
        puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
        puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      );
      expect(countMistakes(grid, puzzle.solution)).toBe(0);
    }
  });
});

// ──────────────────────────────────────────────
// countEmptyCells
// ──────────────────────────────────────────────

describe('countEmptyCells', () => {
  it('returns 0 when all cells are filled', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(countEmptyCells(grid)).toBe(0);
  });

  it('counts null cells correctly', () => {
    const grid = makeGrid(2, 2, [[null, 1], [0, null]], [[1, 1], [0, 0]]);
    expect(countEmptyCells(grid)).toBe(2);
  });

  it('returns total cells for a fully null grid', () => {
    const grid = makeGrid(3, 3, Array(3).fill(null).map(() => Array(3).fill(null)), Array(3).fill(null).map(() => Array(3).fill(0 as CellValue)));
    expect(countEmptyCells(grid)).toBe(9);
  });
});

// ──────────────────────────────────────────────
// getProgress
// ──────────────────────────────────────────────

describe('getProgress', () => {
  it('returns 100 when all non-fixed cells are filled', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(getProgress(grid)).toBe(100);
  });

  it('returns 0 when no non-fixed cells are filled', () => {
    const puzzle = makePuzzle('2025-01-01', 'easy');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => null)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    expect(getProgress(grid)).toBe(0);
  });

  it('returns correct percentage for partial progress', () => {
    // 4×4 grid, 4 fixed cells, 12 non-fixed. Fill 2 of them → ~17%
    const cells: Cell[][] = [];
    for (let r = 0; r < 4; r++) {
      const row: Cell[] = [];
      for (let c = 0; c < 4; c++) {
        // First 2x2 are fixed; cells (2,0) and (2,1) are non-fixed but filled
        const isFixed = r < 2 && c < 2;
        const isFilled = !isFixed && r === 2 && c < 2;
        row.push({
          row: r, col: c,
          value: isFilled ? 1 : null,
          isFixed,
          isRevealed: false,
        });
      }
      cells.push(row);
    }
    const grid: Grid = {
      size: { rows: 4, cols: 4 },
      cells,
      solution: cells,
    };
    // 4 fixed, 12 non-fixed. 2 filled (non-fixed). 2/12 = 16.67% → 17%
    expect(getProgress(grid)).toBe(17);
  });

  it('returns 100 for a grid with no non-fixed cells', () => {
    const cells: Cell[][] = [];
    for (let r = 0; r < 2; r++) {
      const row: Cell[] = [];
      for (let c = 0; c < 2; c++) {
        row.push({ row: r, col: c, value: 1, isFixed: true, isRevealed: false });
      }
      cells.push(row);
    }
    const grid: Grid = { size: { rows: 2, cols: 2 }, cells, solution: cells };
    expect(getProgress(grid)).toBe(100);
  });

  it('returns values between 0 and 100', () => {
    const puzzle = makePuzzle('2025-01-01', 'medium');
    const grid = makeGrid(
      puzzle.gridSize.rows,
      puzzle.gridSize.cols,
      puzzle.solution.cells.map(r => r.map(() => null)),
      puzzle.solution.cells.map(r => r.map(c => c.value as CellValue)),
    );
    const progress = getProgress(grid);
    expect(progress).toBeGreaterThanOrEqual(0);
    expect(progress).toBeLessThanOrEqual(100);
  });
});
