/**
 * GridStreak — Progressive hint system.
 *
 * Generates adaptive hints based on difficulty, mistakes, and puzzle state.
 * Hints are progressive: early hints are more general, later hints reveal
 * specific cell values.
 */

import type {
  CellValue,
  Difficulty,
  Grid,
  GridSize,
  Hint,
  HintState,
  Puzzle,
  Rule,
} from './types.js';

import { checkRules, type RuleCheckResult } from './validator.js';

// ──────────────────────────────────────────────
// Hint Generation
// ──────────────────────────────────────────────

/**
 * Generate all hints for a puzzle, ordered by increasing specificity.
 *
 * The hint levels are:
 *   1 — General rule reminders (always available)
 *   2 — Rule-specific guidance (which row/column is close to being satisfied)
 *   3 — Cell-specific logical deductions
 *   4 — Direct cell value reveals (most specific)
 */
export function generateHints(puzzle: Puzzle): Hint[] {
  const { rules, gridSize, solution, initialGrid } = puzzle;
  const hints: Hint[] = [];
  let id = 0;

  // Level 1: General rule reminders
  for (const rule of rules) {
    hints.push({
      id: `hint-${id++}`,
      level: 1,
      text: `Remember: ${rule.description}`,
    });
  }

  // Level 2: Rule-specific guidance — find rows/cols that are close to satisfying their sum rules
  for (const rule of rules) {
    if (rule.type === 'row_sum') {
      const row = Number(rule.constraints.row);
      const target = Number(rule.constraints.target);
      const filled = initialGrid.cells[row].filter(c => c.value === 1).length;
      const empty = initialGrid.cells[row].filter(c => c.value === null).length;
      if (filled < target && filled + empty >= target) {
        hints.push({
          id: `hint-${id++}`,
          level: 2,
          text: `Row ${row + 1} needs ${target - filled} more filled cell(s) out of ${empty} empty cell(s).`,
        });
      }
    } else if (rule.type === 'col_sum') {
      const col = Number(rule.constraints.col);
      const target = Number(rule.constraints.target);
      const filled = initialGrid.cells.map(r => r[col]).filter(c => c.value === 1).length;
      const empty = initialGrid.cells.map(r => r[col]).filter(c => c.value === null).length;
      if (filled < target && filled + empty >= target) {
        hints.push({
          id: `hint-${id++}`,
          level: 2,
          text: `Column ${col + 1} needs ${target - filled} more filled cell(s) out of ${empty} empty cell(s).`,
        });
      }
    }
  }

  // Level 3: Cell-specific logical deductions
  // Find cells where the value can be logically deduced from row/col sums
  const deducedCells = findDeducedCells(initialGrid, rules, gridSize);
  for (const [row, col, value] of deducedCells) {
    hints.push({
      id: `hint-${id++}`,
      level: 3,
      text: `Cell (${row + 1}, ${col + 1}) can be logically deduced to be ${value}.`,
    });
  }

  // Level 4: Direct cell value reveals for unrevealed cells
  // Pick cells that are not fixed and not already deduced
  const deducedSet = new Set(deducedCells.map(([r, c]) => `${r},${c}`));
  for (let r = 0; r < gridSize.rows; r++) {
    for (let c = 0; c < gridSize.cols; c++) {
      if (!initialGrid.cells[r][c].isFixed && !deducedSet.has(`${r},${c}`)) {
        const solValue = solution.cells[r][c].value;
        if (solValue !== null) {
          hints.push({
            id: `hint-${id++}`,
            level: 4,
            text: `Cell (${r + 1}, ${c + 1}) is ${solValue}.`,
            revealedCells: [[r, c]],
          });
        }
      }
    }
  }

  return hints;
}

/**
 * Find cells whose value can be logically deduced from row/col sum constraints.
 *
 * For each row/col with a sum rule, if the number of remaining empty cells
 * equals the number of cells still needed to reach the target, all remaining
 * empty cells must be filled (or all must be empty).
 */
export function findDeducedCells(
  grid: Grid,
  rules: Rule[],
  size: GridSize,
): [number, number, CellValue][] {
  const deduced: [number, number, CellValue][] = [];
  const deducedSet = new Set<string>();

  for (const rule of rules) {
    if (rule.type === 'row_sum') {
      const row = Number(rule.constraints.row);
      const target = Number(rule.constraints.target);
      const filled = grid.cells[row].filter(c => c.value === 1).length;
      const empty: number[] = [];
      for (let c = 0; c < size.cols; c++) {
        if (grid.cells[row][c].value === null) {
          empty.push(c);
        }
      }
      const needed = target - filled;
      if (needed === empty.length && needed >= 0) {
        // All empty cells must be filled
        for (const c of empty) {
          const key = `${row},${c}`;
          if (!deducedSet.has(key)) {
            deduced.push([row, c, 1]);
            deducedSet.add(key);
          }
        }
      } else if (needed === 0) {
        // All empty cells must be empty
        for (const c of empty) {
          const key = `${row},${c}`;
          if (!deducedSet.has(key)) {
            deduced.push([row, c, 0]);
            deducedSet.add(key);
          }
        }
      }
    } else if (rule.type === 'col_sum') {
      const col = Number(rule.constraints.col);
      const target = Number(rule.constraints.target);
      const filled = grid.cells.map(r => r[col]).filter(c => c.value === 1).length;
      const empty: number[] = [];
      for (let r = 0; r < size.rows; r++) {
        if (grid.cells[r][col].value === null) {
          empty.push(r);
        }
      }
      const needed = target - filled;
      if (needed === empty.length && needed >= 0) {
        for (const r of empty) {
          const key = `${r},${col}`;
          if (!deducedSet.has(key)) {
            deduced.push([r, col, 1]);
            deducedSet.add(key);
          }
        }
      } else if (needed === 0) {
        for (const r of empty) {
          const key = `${r},${col}`;
          if (!deducedSet.has(key)) {
            deduced.push([r, col, 0]);
            deducedSet.add(key);
          }
        }
      }
    }
  }

  return deduced;
}

// ──────────────────────────────────────────────
// Hint State Management
// ──────────────────────────────────────────────

/**
 * Create a new hint state for a puzzle.
 */
export function createHintState(puzzle: Puzzle): HintState {
  const hints = generateHints(puzzle);
  return {
    hints,
    nextIndex: 0,
    revealedCells: new Set<string>(),
  };
}

/**
 * Get the next available hint for the current state.
 *
 * Returns undefined if all hints have been shown.
 */
export function getNextHint(
  hintState: HintState,
  difficulty: Difficulty,
  mistakes: number,
): Hint | undefined {
  if (hintState.nextIndex >= hintState.hints.length) {
    return undefined;
  }

  // Adaptive hint level based on mistakes
  const maxLevel = getAdaptiveMaxLevel(difficulty, mistakes);

  // Find the next hint that is at or below the adaptive max level
  for (let i = hintState.nextIndex; i < hintState.hints.length; i++) {
    if (hintState.hints[i].level <= maxLevel) {
      return hintState.hints[i];
    }
  }

  // If no hint at or below max level, return the next available hint anyway
  return hintState.nextIndex < hintState.hints.length
    ? hintState.hints[hintState.nextIndex]
    : undefined;
}

/**
 * Advance the hint state after showing a hint.
 *
 * Returns a new HintState with the next index advanced.
 */
export function advanceHint(hintState: HintState): HintState {
  return {
    ...hintState,
    nextIndex: hintState.nextIndex + 1,
  };
}

/**
 * Apply a hint's revealed cells to the hint state.
 *
 * Returns a new HintState with the revealed cells added.
 */
export function applyHintReveal(
  hintState: HintState,
  hint: Hint,
): HintState {
  if (!hint.revealedCells) {
    return hintState;
  }

  const newRevealed = new Set(hintState.revealedCells);
  for (const [row, col] of hint.revealedCells) {
    newRevealed.add(`${row},${col}`);
  }

  return {
    ...hintState,
    revealedCells: newRevealed,
  };
}

/**
 * Check if a specific cell has been revealed by a hint.
 */
export function isCellRevealed(hintState: HintState, row: number, col: number): boolean {
  return hintState.revealedCells.has(`${row},${col}`);
}

/**
 * Get the count of remaining hints.
 */
export function getRemainingHints(hintState: HintState): number {
  const remaining = hintState.hints.length - hintState.nextIndex;
  return Math.max(0, remaining);
}

/**
 * Get the total number of hints available.
 */
export function getTotalHints(hintState: HintState): number {
  return hintState.hints.length;
}

// ──────────────────────────────────────────────
// Adaptive Difficulty
// ──────────────────────────────────────────────

/**
 * Determine the maximum hint level to show based on difficulty and mistakes.
 *
 * More mistakes → lower max level (more specific hints available sooner).
 * Harder difficulties → higher max level (more specific hints available).
 */
export function getAdaptiveMaxLevel(difficulty: Difficulty, mistakes: number): number {
  const baseMax: Record<Difficulty, number> = {
    easy: 2,
    medium: 3,
    hard: 4,
  };

  const base = baseMax[difficulty];

  // Each mistake reduces the max level by 1, but not below 1
  const reduction = Math.min(mistakes, base - 1);
  return Math.max(1, base - reduction);
}

// ──────────────────────────────────────────────
// Rule-Based Hint Suggestions
// ──────────────────────────────────────────────

/**
 * Get hints about which rules are currently violated.
 *
 * This helps the player understand what they need to fix.
 */
export function getRuleHints(rules: Rule[], grid: Grid): RuleCheckResult[] {
  return checkRules(rules, grid).filter(r => !r.satisfied);
}

/**
 * Get a summary of unsatisfied rules as a single hint text.
 */
export function getRuleSummary(rules: Rule[], grid: Grid): string {
  const unsatisfied = getRuleHints(rules, grid);
  if (unsatisfied.length === 0) {
    return 'All rules are satisfied!';
  }
  return `${unsatisfied.length} rule(s) not yet satisfied: ${unsatisfied.map(r => r.explanation).join('; ')}`;
}
