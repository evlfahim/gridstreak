/**
 * GridStreak — Puzzle generator with seeded PRNG.
 *
 * Deterministic daily puzzles: the same date always produces the same puzzle.
 */

import type {
  Cell,
  CellValue,
  Difficulty,
  DifficultyConfig,
  Grid,
  GridSize,
  Puzzle,
  Rule,
} from './types.js';

// ──────────────────────────────────────────────
// Seeded PRNG (Mulberry32)
// ──────────────────────────────────────────────

/**
 * Creates a deterministic pseudo-random number generator from a numeric seed.
 * Returns a function that produces values in [0, 1).
 */
export function createRNG(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hashes an ISO date string (YYYY-MM-DD) into a 32-bit integer seed.
 */
export function hashDate(date: string): number {
  let h = 0;
  for (let i = 0; i < date.length; i++) {
    h = (Math.imul(31, h) + date.charCodeAt(i)) | 0;
  }
  return h;
}

// ──────────────────────────────────────────────
// Difficulty Configuration
// ──────────────────────────────────────────────

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  easy: { gridSize: { rows: 4, cols: 4 }, maxMistakes: 5, ruleCount: 3, hintBudget: 3 },
  medium: { gridSize: { rows: 5, cols: 5 }, maxMistakes: 3, ruleCount: 4, hintBudget: 4 },
  hard: { gridSize: { rows: 6, cols: 6 }, maxMistakes: 2, ruleCount: 5, hintBudget: 5 },
};

// ──────────────────────────────────────────────
// Grid Helpers
// ──────────────────────────────────────────────

function createCell(row: number, col: number, value: CellValue | null): Cell {
  return { row, col, value, isFixed: false, isRevealed: false };
}

/**
 * Generate a random binary solution grid.
 * Each cell is independently 0 or 1 with ~50% probability.
 */
function generateSolutionGrid(size: GridSize, rng: () => number): Cell[][] {
  const cells: Cell[][] = [];
  for (let r = 0; r < size.rows; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < size.cols; c++) {
      row.push(createCell(r, c, rng() > 0.5 ? 1 : 0));
    }
    cells.push(row);
  }
  return cells;
}

/**
 * Create the initial grid shown to the player.
 * Some cells are revealed (fixed to their solution value),
 * the rest are null (player must deduce them).
 */
function generateInitialGrid(
  solution: Cell[][],
  size: GridSize,
  rng: () => number,
  difficulty: Difficulty,
): Cell[][] {
  const revealChance: Record<Difficulty, number> = { easy: 0.5, medium: 0.35, hard: 0.2 };
  const chance = revealChance[difficulty];

  const cells: Cell[][] = [];
  for (let r = 0; r < size.rows; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < size.cols; c++) {
      const isRevealed = rng() < chance;
      const cell = createCell(r, c, isRevealed ? solution[r][c].value : null);
      if (isRevealed) {
        cell.isFixed = true;
      }
      row.push(cell);
    }
    cells.push(row);
  }
  return cells;
}

// ──────────────────────────────────────────────
// Rule Generation
// ──────────────────────────────────────────────

/**
 * Generate candidate rules derived from the solution grid.
 * Rules are always consistent with the solution.
 */
function generateRuleCandidates(
  solution: Cell[][],
  size: GridSize,
  rng: () => number,
): Rule[] {
  const candidates: Rule[] = [];
  let id = 0;

  // Row sum rules — one per row
  for (let r = 0; r < size.rows; r++) {
    const target = solution[r].filter(c => c.value === 1).length;
    candidates.push({
      id: `rule-${id++}`,
      type: 'row_sum',
      description: `Row ${r + 1} must contain exactly ${target} filled cell(s)`,
      constraints: { row: r, target },
      minDifficulty: 'easy',
    });
  }

  // Column sum rules — one per column
  for (let c = 0; c < size.cols; c++) {
    const target = solution.map(row => row[c]).filter(v => v.value === 1).length;
    candidates.push({
      id: `rule-${id++}`,
      type: 'col_sum',
      description: `Column ${c + 1} must contain exactly ${target} filled cell(s)`,
      constraints: { col: c, target },
      minDifficulty: 'easy',
    });
  }

  // No adjacency — only if the solution satisfies it
  let hasAdjacency = false;
  outer:
  for (let r = 0; r < size.rows && !hasAdjacency; r++) {
    for (let c = 0; c < size.cols && !hasAdjacency; c++) {
      if (solution[r][c].value === 1) {
        if (r + 1 < size.rows && solution[r + 1][c].value === 1) hasAdjacency = true;
        if (c + 1 < size.cols && solution[r][c + 1].value === 1) hasAdjacency = true;
      }
    }
  }
  if (!hasAdjacency) {
    candidates.push({
      id: `rule-${id++}`,
      type: 'no_adjacency',
      description: 'No two filled cells may be orthogonally adjacent',
      constraints: {},
      minDifficulty: 'medium',
    });
  }

  // Exclusion rules — pick up to 3 cells that are 0
  const zeroCells: [number, number][] = [];
  for (let r = 0; r < size.rows; r++) {
    for (let c = 0; c < size.cols; c++) {
      if (solution[r][c].value === 0) {
        zeroCells.push([r, c]);
      }
    }
  }
  // Fisher-Yates shuffle
  for (let i = zeroCells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [zeroCells[i], zeroCells[j]] = [zeroCells[j], zeroCells[i]];
  }
  for (let i = 0; i < Math.min(3, zeroCells.length); i++) {
    const [r, c] = zeroCells[i];
    candidates.push({
      id: `rule-${id++}`,
      type: 'exclusion',
      description: `Cell at row ${r + 1}, column ${c + 1} must remain empty`,
      constraints: { row: r, col: c },
      minDifficulty: 'medium',
    });
  }

  // Pattern rule — check for a 2×2 block of 1s
  for (let r = 0; r < size.rows - 1; r++) {
    for (let c = 0; c < size.cols - 1; c++) {
      if (
        solution[r][c].value === 1 &&
        solution[r][c + 1].value === 1 &&
        solution[r + 1][c].value === 1 &&
        solution[r + 1][c + 1].value === 1
      ) {
        candidates.push({
          id: `rule-${id++}`,
          type: 'pattern',
          description: `A 2×2 block of filled cells exists near row ${r + 1}, column ${c + 1}`,
          constraints: { pattern: '2x2', row: r, col: c },
          minDifficulty: 'hard',
        });
        break;
      }
    }
    if (candidates.find(r => r.type === 'pattern')) break;
  }

  return candidates;
}

/**
 * Select a subset of rules based on difficulty and the desired count.
 */
function selectRules(
  candidates: Rule[],
  difficulty: Difficulty,
  ruleCount: number,
  rng: () => number,
): Rule[] {
  const diffOrder: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

  // Filter candidates by difficulty
  const eligible = candidates.filter(
    r => diffOrder[r.minDifficulty] <= diffOrder[difficulty],
  );

  // Shuffle eligible rules
  for (let i = eligible.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
  }

  const selected = eligible.slice(0, ruleCount);

  // Fallback: ensure at least 1 rule
  if (selected.length === 0 && eligible.length > 0) {
    selected.push(eligible[0]);
  }

  return selected;
}

// ──────────────────────────────────────────────
// Main Generator
// ──────────────────────────────────────────────

/**
 * Generate a deterministic daily puzzle from a date string and difficulty.
 *
 * The same date always produces the same puzzle (deterministic via seeded PRNG).
 */
export function generatePuzzle(date: string, difficulty: Difficulty = 'medium'): Puzzle {
  const seed = hashDate(date);
  const rng = createRNG(seed);
  const config = DIFFICULTY_CONFIGS[difficulty];
  const size = config.gridSize;

  // 1. Generate solution grid
  const solutionCells = generateSolutionGrid(size, rng);

  // 2. Generate and select rules based on solution
  const candidates = generateRuleCandidates(solutionCells, size, rng);
  const rules = selectRules(candidates, difficulty, config.ruleCount, rng);

  // 3. Generate initial grid (some cells revealed)
  const initialCells = generateInitialGrid(solutionCells, size, rng, difficulty);

  // 4. Build Grid objects
  const solutionGrid: Grid = {
    size,
    cells: solutionCells,
    solution: solutionCells,
  };

  const initialGrid: Grid = {
    size,
    cells: initialCells,
    solution: solutionCells,
  };

  return {
    id: `puzzle-${date}`,
    date,
    difficulty,
    gridSize: size,
    rules,
    solution: solutionGrid,
    initialGrid,
    config,
  };
}
