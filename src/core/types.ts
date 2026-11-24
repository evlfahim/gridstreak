/**
 * GridStreak — Core type definitions.
 *
 * These interfaces describe the domain model for the daily logic puzzle:
 * grids, rules, puzzles, and game state. They are intentionally
 * decoupled from any UI framework so the core engine can be reused
 * in React, Vue, or vanilla JS host apps.
 */

// ──────────────────────────────────────────────
// Difficulty
// ──────────────────────────────────────────────

/** Three difficulty tiers that control grid size, rule complexity, and mistake budget. */
export type Difficulty = 'easy' | 'medium' | 'hard';

/** Configuration tied to a specific difficulty level. */
export interface DifficultyConfig {
  /** Grid dimensions (rows × cols). */
  gridSize: GridSize;
  /** Maximum mistakes allowed before the game is lost. */
  maxMistakes: number;
  /** Number of rules the player must satisfy. */
  ruleCount: number;
  /** Number of progressive hints the player receives. */
  hintBudget: number;
}

// ──────────────────────────────────────────────
// Grid & Cells
// ──────────────────────────────────────────────

/** Square grid dimensions. */
export interface GridSize {
  rows: number;
  cols: number;
}

/** A single cell value — 0 = empty/unfilled, 1 = filled. */
export type CellValue = 0 | 1;

/** A single cell in the grid. */
export interface Cell {
  /** Row index (0-based). */
  row: number;
  /** Column index (0-based). */
  col: number;
  /** Current value (null means the cell has not been set by the player). */
  value: CellValue | null;
  /** Whether this cell was pre-filled by the puzzle generator. */
  isFixed: boolean;
  /** Whether this cell has been revealed by a hint. */
  isRevealed: boolean;
}

/** A 2-D grid of cells. */
export interface Grid {
  /** Grid dimensions. */
  size: GridSize;
  /** Row-major cell matrix. */
  cells: Cell[][];
  /** The correct solution grid (same shape). */
  solution: Cell[][];
}

// ──────────────────────────────────────────────
// Rules
// ──────────────────────────────────────────────

/**
 * Supported rule types. Each rule type carries its own constraint
 * payload via the `constraints` record.
 */
export type RuleType =
  /** The row must contain exactly N filled cells. */
  | 'row_sum'
  /** The column must contain exactly N filled cells. */
  | 'col_sum'
  /** No two filled cells may be orthogonally adjacent. */
  | 'no_adjacency'
  /** A specific pattern must appear (e.g. a 2×2 block). */
  | 'pattern'
  /** A cell or region must NOT be filled. */
  | 'exclusion';

/**
 * A constraint that the player must satisfy when filling the grid.
 *
 * The `constraints` record is type-flexible so each rule type can
 * carry its own shape of data without bloating the interface.
 */
export interface Rule {
  /** Unique identifier within the puzzle. */
  id: string;
  /** The kind of constraint. */
  type: RuleType;
  /** Human-readable description shown to the player. */
  description: string;
  /** Typed constraint data (e.g. { target: 3 } for row_sum). */
  constraints: Record<string, unknown>;
  /** Minimum difficulty at which this rule type appears. */
  minDifficulty: Difficulty;
}

// ──────────────────────────────────────────────
// Puzzle
// ──────────────────────────────────────────────

/**
 * A complete daily puzzle instance.
 *
 * Puzzles are deterministically generated from a date string so that
 * every player sees the same puzzle on the same day.
 */
export interface Puzzle {
  /** Stable unique ID (derived from the date). */
  id: string;
  /** ISO date string (YYYY-MM-DD) this puzzle belongs to. */
  date: string;
  /** Difficulty tier. */
  difficulty: Difficulty;
  /** Grid dimensions. */
  gridSize: GridSize;
  /** All rules the player must satisfy. */
  rules: Rule[];
  /** The correct solution grid. */
  solution: Grid;
  /** The initial grid shown to the player (some cells pre-filled). */
  initialGrid: Grid;
  /** Difficulty configuration (mistake budget, hint budget, etc.). */
  config: DifficultyConfig;
}

// ──────────────────────────────────────────────
// Game State
// ──────────────────────────────────────────────

/**
 * The mutable state of a single game session.
 *
 * This is what the UI binds to and what the engine mutates in response
 * to player moves, hint requests, and time passage.
 */
export interface GameState {
  /** The puzzle being played. */
  puzzle: Puzzle;
  /** The player's current grid state (mutated by moves). */
  currentGrid: Grid;
  /** Number of incorrect moves so far. */
  mistakes: number;
  /** Number of hints used. */
  hintsUsed: number;
  /** Total hints available (from difficulty config). */
  hintsAvailable: number;
  /** Whether the puzzle has been solved. */
  isSolved: boolean;
  /** Whether the player has exceeded the mistake budget. */
  isFailed: boolean;
  /** Epoch-ms timestamp when the session started. */
  startTime: number;
  /** Epoch-ms timestamp of the last move. */
  lastMoveTime: number;
  /** Epoch-ms timestamp when the puzzle was completed (if solved). */
  completedAt?: number;
  /** Epoch-ms timestamp when the puzzle was failed (if failed). */
  failedAt?: number;
}

// ──────────────────────────────────────────────
// Streak
// ──────────────────────────────────────────────

/** A single day's result stored in the streak history. */
export interface StreakDay {
  /** ISO date string (YYYY-MM-DD). */
  date: string;
  /** Whether the puzzle was solved. */
  solved: boolean;
  /** Number of mistakes made (0 if not solved). */
  mistakes: number;
  /** Number of hints used (0 if not solved). */
  hintsUsed: number;
  /** Time in seconds to solve (0 if not solved). */
  timeSeconds: number;
  /** Difficulty level played. */
  difficulty: Difficulty;
}

/**
 * The full streak record persisted to IndexedDB.
 *
 * The `currentStreak` and `longestStreak` are derived from the
 * `history` array but cached for fast reads.
 */
export interface StreakRecord {
  /** ISO date of the current streak start (null if no active streak). */
  currentStreakStart?: string;
  /** Length of the current consecutive-solve streak (days). */
  currentStreak: number;
  /** Longest consecutive-solve streak ever achieved (days). */
  longestStreak: number;
  /** Total puzzles solved. */
  totalSolved: number;
  /** Total puzzles attempted. */
  totalAttempted: number;
  /** Per-day results, keyed by date string. */
  history: Record<string, StreakDay>;
}

// ──────────────────────────────────────────────
// Hints
// ──────────────────────────────────────────────

/**
 * A single hint that reveals information about the puzzle.
 *
 * Hints are progressive: early hints are more general, later hints
 * reveal specific cell values.
 */
export interface Hint {
  /** Unique identifier. */
  id: string;
  /** The hint level (1 = most general, N = most specific). */
  level: number;
  /** Human-readable hint text. */
  text: string;
  /**
   * If set, the cells this hint reveals (row, col pairs).
   * null means the hint is purely informational.
   */
  revealedCells?: [number, number][];
}

/**
 * Hint state for a single puzzle session.
 *
 * Tracks which hints have been shown so the engine can serve the next
 * unused hint on demand.
 */
export interface HintState {
  /** All hints for this puzzle, ordered by level. */
  hints: Hint[];
  /** Index of the next hint to show. */
  nextIndex: number;
  /** Set of revealed cell coordinates as "row,col" strings. */
  revealedCells: Set<string>;
}

// ──────────────────────────────────────────────
// Engine Events (Observer pattern)
// ──────────────────────────────────────────────

/**
 * Events emitted by the core engine.
 *
 * Host apps subscribe to these to update the UI reactively.
 */
export type EngineEvent =
  /** A move was made (grid changed). */
  | { type: 'move'; grid: Grid; mistakes: number }
  /** A hint was revealed. */
  | { type: 'hint'; hint: Hint; revealedCells: Set<string> }
  /** The puzzle was solved. */
  | { type: 'solved'; timeSeconds: number }
  /** The player failed (exceeded mistake budget). */
  | { type: 'failed'; timeSeconds: number }
  /** The streak was updated after solving. */
  | { type: 'streakUpdated'; record: StreakRecord };

/** Callback signature for engine event listeners. */
export type EngineListener = (event: EngineEvent) => void;
