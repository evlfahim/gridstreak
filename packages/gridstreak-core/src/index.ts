/**
 * @gridstreak/core — Public API
 *
 * Re-exports all core engine modules so consumers can import from a
 * single entry point:
 *
 *   import { generatePuzzle, validateMove, createHintState, ... } from '@gridstreak/core';
 */

// ── Types ──
export type {
  Difficulty,
  DifficultyConfig,
  GridSize,
  CellValue,
  Cell,
  Grid,
  RuleType,
  Rule,
  Puzzle,
  GameState,
  StreakDay,
  StreakRecord,
  Hint,
  HintState,
  EngineEvent,
  EngineListener,
} from './types.js';

// ── Generator ──
export { createRNG, hashDate, generatePuzzle, DIFFICULTY_CONFIGS } from './generator.js';

// ── Validator ──
export type { MoveResult, RuleCheckResult } from './validator.js';
export {
  validateMove,
  applyMove,
  checkRules,
  allRulesSatisfied,
  isGridComplete,
  matchesSolution,
  isSolved,
  isFailed,
  isCompleteButNotSolved,
  countMistakes,
  countEmptyCells,
  getProgress,
} from './validator.js';

// ── Hints ──
export {
  generateHints,
  findDeducedCells,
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
} from './hints.js';

// ── Streak ──
export type { HeatmapCell, StreakStats } from './streak.js';
export {
  initStreakDB,
  createStreakRecord,
  addStreakDay,
  calculateStreaks,
  areConsecutiveDays,
  computeCurrentStreak,
  getStreakStartDate,
  formatDate,
  getTodayISO,
  getHeatmapData,
  getLastNDaysHeatmap,
  getYearHeatmap,
  saveStreakRecord,
  loadStreakRecord,
  clearStreakData,
  computeStats,
  getRecentDays,
} from './streak.js';
