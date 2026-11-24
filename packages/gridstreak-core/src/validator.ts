/**
 * GridStreak — Validation engine.
 *
 * Checks player moves against the solution, validates rule satisfaction,
 * and determines game-over states (solved / failed / incomplete).
 */

import type { CellValue, Grid, Puzzle, Rule } from './types.js';

// ──────────────────────────────────────────────
// Move Validation
// ──────────────────────────────────────────────

/**
 * Result of validating a single cell move.
 */
export interface MoveResult {
  /** Whether the placed value matches the solution. */
  isCorrect: boolean;
  /** Whether the cell was fixed (pre-filled by the puzzle). */
  isFixed: boolean;
  /** The cell's row index. */
  row: number;
  /** The cell's column index. */
  col: number;
  /** The value the player placed. */
  value: CellValue;
  /** The correct solution value for this cell (0 or 1). */
  solutionValue: CellValue;
}

/**
 * Validate a player move (setting a cell value).
 *
 * Returns detailed information about the move, including whether it
 * matches the solution and whether the cell was fixed.
 */
export function validateMove(
  puzzle: Puzzle,
  currentGrid: Grid,
  row: number,
  col: number,
  value: CellValue,
): MoveResult {
  const cell = currentGrid.cells[row][col];
  const solutionCell = puzzle.solution.cells[row][col];

  return {
    isCorrect: value === solutionCell.value,
    isFixed: cell.isFixed,
    row,
    col,
    value,
    solutionValue: solutionCell.value as CellValue,
  };
}

/**
 * Apply a validated move to the current grid.
 *
 * Returns a new Grid object with the cell updated. Does not mutate
 * the original grid (immutable update).
 */
export function applyMove(
  currentGrid: Grid,
  row: number,
  col: number,
  value: CellValue,
): Grid {
  const newCells = currentGrid.cells.map(row => row.map(cell => ({ ...cell })));
  newCells[row][col] = { ...newCells[row][col], value };
  return { ...currentGrid, cells: newCells };
}

// ──────────────────────────────────────────────
// Rule Validation
// ──────────────────────────────────────────────

/**
 * Result of checking a single rule against the current grid.
 */
export interface RuleCheckResult {
  /** The rule being checked. */
  rule: Rule;
  /** Whether the rule is satisfied by the current grid. */
  satisfied: boolean;
  /** A human-readable explanation if the rule is not satisfied. */
  explanation?: string;
}

/**
 * Check a single rule type against the current grid.
 */
function checkRuleType(
  rule: Rule,
  grid: Grid,
): RuleCheckResult {
  const { type, constraints } = rule;

  switch (type) {
    case 'row_sum': {
      const row = Number(constraints.row);
      const target = Number(constraints.target);
      if (row < 0 || row >= grid.size.rows) {
        return { rule, satisfied: false, explanation: `Invalid row index ${row}` };
      }
      const filled = grid.cells[row].filter(c => c.value === 1).length;
      return {
        rule,
        satisfied: filled === target,
        explanation: `Row ${row + 1} has ${filled} filled cell(s), expected ${target}`,
      };
    }

    case 'col_sum': {
      const col = Number(constraints.col);
      const target = Number(constraints.target);
      if (col < 0 || col >= grid.size.cols) {
        return { rule, satisfied: false, explanation: `Invalid column index ${col}` };
      }
      const filled = grid.cells.map(r => r[col]).filter(c => c.value === 1).length;
      return {
        rule,
        satisfied: filled === target,
        explanation: `Column ${col + 1} has ${filled} filled cell(s), expected ${target}`,
      };
    }

    case 'no_adjacency': {
      let violation: string | undefined;
      outer:
      for (let r = 0; r < grid.size.rows; r++) {
        for (let c = 0; c < grid.size.cols; c++) {
          if (grid.cells[r][c].value === 1) {
            // Check right neighbor
            if (c + 1 < grid.size.cols && grid.cells[r][c + 1].value === 1) {
              violation = `Cells (${r + 1},${c + 1}) and (${r + 1},${c + 2}) are adjacent`;
              break outer;
            }
            // Check bottom neighbor
            if (r + 1 < grid.size.rows && grid.cells[r + 1][c].value === 1) {
              violation = `Cells (${r + 1},${c + 1}) and (${r + 2},${c + 1}) are adjacent`;
              break outer;
            }
          }
        }
      }
      return {
        rule,
        satisfied: violation === undefined,
        explanation: violation,
      };
    }

    case 'exclusion': {
      const row = Number(constraints.row);
      const col = Number(constraints.col);
      if (row < 0 || row >= grid.size.rows || col < 0 || col >= grid.size.cols) {
        return { rule, satisfied: false, explanation: `Invalid cell coordinates` };
      }
      const cell = grid.cells[row][col];
      return {
        rule,
        satisfied: cell.value === 0,
        explanation: `Cell (${row + 1},${col + 1}) is filled but must be empty`,
      };
    }

    case 'pattern': {
      const pattern = String(constraints.pattern);
      const startRow = Number(constraints.row);
      const startCol = Number(constraints.col);

      if (pattern === '2x2') {
        if (
          startRow + 1 < grid.size.rows &&
          startCol + 1 < grid.size.cols
        ) {
          const block = [
            grid.cells[startRow][startCol].value,
            grid.cells[startRow][startCol + 1].value,
            grid.cells[startRow + 1][startCol].value,
            grid.cells[startRow + 1][startCol + 1].value,
          ];
          const allFilled = block.every(v => v === 1);
          return {
            rule,
            satisfied: allFilled,
            explanation: `2×2 block at (${startRow + 1},${startCol + 1}) is not fully filled`,
          };
        }
        return { rule, satisfied: false, explanation: `Pattern coordinates out of bounds` };
      }

      return { rule, satisfied: false, explanation: `Unknown pattern type: ${pattern}` };
    }

    default: {
      return { rule, satisfied: false, explanation: `Unknown rule type: ${type}` };
    }
  }
}

/**
 * Check all rules against the current grid.
 *
 * Returns an array of results, one per rule.
 */
export function checkRules(rules: Rule[], grid: Grid): RuleCheckResult[] {
  return rules.map(rule => checkRuleType(rule, grid));
}

/**
 * Check if all rules are satisfied by the current grid.
 */
export function allRulesSatisfied(rules: Rule[], grid: Grid): boolean {
  return checkRules(rules, grid).every(r => r.satisfied);
}

// ──────────────────────────────────────────────
// Game State Checks
// ──────────────────────────────────────────────

/**
 * Check if the current grid is completely filled (all non-fixed cells have a value).
 */
export function isGridComplete(grid: Grid): boolean {
  for (const row of grid.cells) {
    for (const cell of row) {
      if (cell.value === null) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Check if the current grid matches the solution exactly.
 */
export function matchesSolution(grid: Grid, solution: Grid): boolean {
  if (grid.size.rows !== solution.size.rows || grid.size.cols !== solution.size.cols) {
    return false;
  }
  for (let r = 0; r < grid.size.rows; r++) {
    for (let c = 0; c < grid.size.cols; c++) {
      if (grid.cells[r][c].value !== solution.cells[r][c].value) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Check if the puzzle is solved: all cells match the solution AND all rules pass.
 */
export function isSolved(puzzle: Puzzle, currentGrid: Grid): boolean {
  return matchesSolution(currentGrid, puzzle.solution) && allRulesSatisfied(puzzle.rules, currentGrid);
}

/**
 * Check if the puzzle is failed: the player has exceeded the mistake budget.
 */
export function isFailed(mistakes: number, maxMistakes: number): boolean {
  return mistakes >= maxMistakes && (maxMistakes > 0 || mistakes > 0);
}

/**
 * Check if the puzzle is complete (all cells filled) but not yet solved.
 *
 * This is useful for showing a "check your answers" button.
 */
export function isCompleteButNotSolved(puzzle: Puzzle, currentGrid: Grid): boolean {
  return isGridComplete(currentGrid) && !isSolved(puzzle, currentGrid);
}

/**
 * Count the number of incorrect cells in the current grid.
 *
 * This is used to determine if the player has exceeded the mistake budget.
 */
export function countMistakes(currentGrid: Grid, solution: Grid): number {
  let mistakes = 0;
  for (let r = 0; r < currentGrid.size.rows; r++) {
    for (let c = 0; c < currentGrid.size.cols; c++) {
      const cell = currentGrid.cells[r][c];
      const sol = solution.cells[r][c];
      if (cell.value !== null && cell.value !== sol.value) {
        mistakes++;
      }
    }
  }
  return mistakes;
}

/**
 * Count the number of empty (unfilled) cells in the current grid.
 */
export function countEmptyCells(grid: Grid): number {
  let count = 0;
  for (const row of grid.cells) {
    for (const cell of row) {
      if (cell.value === null) {
        count++;
      }
    }
  }
  return count;
}

/**
 * Get the progress percentage (0-100) of the current grid.
 *
 * Progress is based on the number of filled cells vs total non-fixed cells.
 */
export function getProgress(grid: Grid): number {
  let total = 0;
  let filled = 0;
  for (const row of grid.cells) {
    for (const cell of row) {
      if (!cell.isFixed) {
        total++;
        if (cell.value !== null) {
          filled++;
        }
      }
    }
  }
  if (total === 0) return 100;
  return Math.round((filled / total) * 100);
}
