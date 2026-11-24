/**
 * GridStreak — Streak tracking with IndexedDB persistence.
 *
 * Manages the player's solve streak, daily results, and heatmap data.
 * All data is persisted to IndexedDB so it survives page reloads and
 * works offline.
 */

import { openDB, type IDBPDatabase } from 'idb';

import type { Difficulty, StreakDay, StreakRecord } from './types.js';

// Re-export types for consumers
export type { StreakDay, StreakRecord } from './types.js';

// ──────────────────────────────────────────────
// IndexedDB Configuration
// ──────────────────────────────────────────────

const DB_NAME = 'gridstreak-db';
const DB_VERSION = 1;
const STORE_NAME = 'streak';

/**
 * Initialize (or upgrade) the IndexedDB database.
 *
 * Creates the object store if it does not exist.
 */
export async function initStreakDB(): Promise<IDBPDatabase> {
  const db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    },
  });
  return db;
}

// ──────────────────────────────────────────────
// Streak Record Helpers
// ──────────────────────────────────────────────

/**
 * Create a fresh, empty streak record.
 */
export function createStreakRecord(): StreakRecord {
  return {
    currentStreak: 0,
    longestStreak: 0,
    totalSolved: 0,
    totalAttempted: 0,
    history: {},
  };
}

/**
 * Add or update a day's result in the streak record.
 *
 * If the day already exists, the old result is replaced and counters
 * are adjusted accordingly.
 *
 * Returns a new StreakRecord with the day added and streaks recalculated.
 */
export function addStreakDay(
  record: StreakRecord,
  day: StreakDay,
): StreakRecord {
  const existing = record.history[day.date];
  let newTotalAttempted = record.totalAttempted;
  let newTotalSolved = record.totalSolved;

  if (existing) {
    // Adjust counters for the old value
    if (existing.solved) {
      newTotalSolved--;
    }
    // totalAttempted stays the same (we're replacing, not adding)
  } else {
    newTotalAttempted++;
  }

  if (day.solved) {
    newTotalSolved++;
  }

  const newHistory = { ...record.history, [day.date]: day };
  const newRecord: StreakRecord = {
    ...record,
    history: newHistory,
    totalAttempted: newTotalAttempted,
    totalSolved: newTotalSolved,
  };
  return calculateStreaks(newRecord);
}

/**
 * Recalculate current streak and longest streak from the full history.
 *
 * The current streak is the number of consecutive solved days ending
 * on or before `today`. The longest streak is the maximum consecutive
 * solved days ever recorded.
 *
 * @param today - Optional ISO date string to use as "today". Defaults to real today.
 */
export function calculateStreaks(
  record: StreakRecord,
  today?: string,
): StreakRecord {
  const refToday = today ?? getTodayISO();
  const dates = Object.keys(record.history).sort();
  if (dates.length === 0) {
    return { ...record, currentStreak: 0, longestStreak: 0 };
  }

  // Build a sorted array of solved dates
  const solvedDates: string[] = [];
  for (const date of dates) {
    if (record.history[date].solved) {
      solvedDates.push(date);
    }
  }

  if (solvedDates.length === 0) {
    return { ...record, currentStreak: 0, longestStreak: 0 };
  }

  // Calculate longest streak
  let longestStreak = 1;
  let currentRun = 1;
  for (let i = 1; i < solvedDates.length; i++) {
    if (areConsecutiveDays(solvedDates[i - 1], solvedDates[i])) {
      currentRun++;
      longestStreak = Math.max(longestStreak, currentRun);
    } else {
      currentRun = 1;
    }
  }

  // Calculate current streak (consecutive solved days ending on or before today)
  const currentStreak = computeCurrentStreak(solvedDates, refToday);

  return {
    ...record,
    currentStreak,
    longestStreak,
    currentStreakStart: currentStreak > 0
      ? getStreakStartDate(solvedDates, currentStreak, refToday)
      : undefined,
  };
}

/**
 * Check if two ISO date strings are consecutive calendar days (either order).
 */
export function areConsecutiveDays(a: string, b: string): boolean {
  const dateA = new Date(a + 'T00:00:00Z');
  const dateB = new Date(b + 'T00:00:00Z');
  const diffMs = Math.abs(dateB.getTime() - dateA.getTime());
  return diffMs === 86_400_000; // exactly 1 day
}

/**
 * Compute the current streak length — consecutive solved days ending
 * on or before `today`.
 *
 * @param solvedDates - Sorted array of solved date strings.
 * @param today - Reference date string.
 */
export function computeCurrentStreak(
  solvedDates: string[],
  today: string,
): number {
  if (solvedDates.length === 0) return 0;

  // Find the latest solved date on or before today
  let latestSolved: string | null = null;
  let latestIndex = -1;
  for (let i = solvedDates.length - 1; i >= 0; i--) {
    if (solvedDates[i] <= today) {
      latestSolved = solvedDates[i];
      latestIndex = i;
      break;
    }
  }

  if (latestSolved === null) return 0;

  // Check if the latest solved date is today or yesterday (streak still active)
  const latestDate = new Date(latestSolved + 'T00:00:00Z');
  const todayDate = new Date(today + 'T00:00:00Z');
  const diffMs = todayDate.getTime() - latestDate.getTime();
  const diffDays = diffMs / 86_400_000;

  if (diffDays > 1) return 0; // streak broken

  // Count consecutive days backwards from latestSolved
  let streak = 1;
  let currentDate = new Date(latestDate);
  for (let i = latestIndex - 1; i >= 0; i--) {
    const checkDate = new Date(solvedDates[i] + 'T00:00:00Z');
    const expectedPrev = new Date(currentDate.getTime() - 86_400_000);
    if (checkDate.getTime() === expectedPrev.getTime()) {
      streak++;
      currentDate = checkDate;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Get the start date of the current streak.
 */
export function getStreakStartDate(
  solvedDates: string[],
  streakLength: number,
  today: string,
): string {
  // Find the latest solved date on or before today
  let latestSolved: string | null = null;
  for (let i = solvedDates.length - 1; i >= 0; i--) {
    if (solvedDates[i] <= today) {
      latestSolved = solvedDates[i];
      break;
    }
  }

  if (latestSolved === null) return today;

  // Go back (streakLength - 1) days from latestSolved
  const latestDate = new Date(latestSolved + 'T00:00:00Z');
  const startDate = new Date(latestDate.getTime() - (streakLength - 1) * 86_400_000);
  return formatDate(startDate);
}

/**
 * Format a Date as ISO date string (YYYY-MM-DD).
 */
export function formatDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get today's date as an ISO string.
 */
export function getTodayISO(): string {
  return formatDate(new Date());
}

// ──────────────────────────────────────────────
// Heatmap Data
// ──────────────────────────────────────────────

/**
 * A single cell in the heatmap grid.
 */
export interface HeatmapCell {
  /** ISO date string (YYYY-MM-DD). */
  date: string;
  /** Whether the puzzle was solved. */
  solved: boolean;
  /** Number of mistakes (0 if not solved). */
  mistakes: number;
  /** Number of hints used (0 if not solved). */
  hintsUsed: number;
  /** Time in seconds to solve (0 if not solved). */
  timeSeconds: number;
  /** Intensity level 0-4 for coloring. */
  intensity: number;
}

/**
 * Generate heatmap data for a given date range.
 *
 * Fills in dates with no data as "no attempt" (intensity 0).
 *
 * @param startDate - Start date (inclusive).
 * @param endDate - End date (inclusive).
 */
export function getHeatmapData(
  record: StreakRecord,
  startDate: string,
  endDate: string,
): HeatmapCell[] {
  const cells: HeatmapCell[] = [];
  const start = new Date(startDate + 'T00:00:00Z');
  const end = new Date(endDate + 'T00:00:00Z');

  const current = new Date(start.getTime());
  while (current <= end) {
    const dateStr = formatDate(current);
    const dayData = record.history[dateStr];

    if (dayData) {
      cells.push({
        date: dateStr,
        solved: dayData.solved,
        mistakes: dayData.mistakes,
        hintsUsed: dayData.hintsUsed,
        timeSeconds: dayData.timeSeconds,
        intensity: dayData.solved ? 3 : 1,
      });
    } else {
      cells.push({
        date: dateStr,
        solved: false,
        mistakes: 0,
        hintsUsed: 0,
        timeSeconds: 0,
        intensity: 0,
      });
    }

    current.setTime(current.getTime() + 86_400_000);
  }

  return cells;
}

/**
 * Get the last N days of heatmap data, ending today.
 *
 * @param days - Number of days to include.
 * @param today - Optional reference date. Defaults to real today.
 */
export function getLastNDaysHeatmap(
  record: StreakRecord,
  days: number,
  today?: string,
): HeatmapCell[] {
  const refToday = today ?? getTodayISO();
  const todayDate = new Date(refToday + 'T00:00:00Z');
  const startDate = new Date(todayDate.getTime() - (days - 1) * 86_400_000);
  const startDateStr = formatDate(startDate);
  return getHeatmapData(record, startDateStr, refToday);
}

/**
 * Get the last 365 days of heatmap data for a full year view.
 */
export function getYearHeatmap(record: StreakRecord): HeatmapCell[] {
  return getLastNDaysHeatmap(record, 365);
}

// ──────────────────────────────────────────────
// IndexedDB Persistence
// ──────────────────────────────────────────────

/**
 * Save a streak record to IndexedDB.
 */
export async function saveStreakRecord(record: StreakRecord): Promise<void> {
  const db = await initStreakDB();
  await db.put(STORE_NAME, { id: 'main', ...record });
}

/**
 * Load a streak record from IndexedDB.
 *
 * Returns undefined if no record exists yet.
 */
export async function loadStreakRecord(): Promise<StreakRecord | undefined> {
  const db = await initStreakDB();
  const record = await db.get(STORE_NAME, 'main');
  if (!record) return undefined;
  return {
    currentStreak: record.currentStreak,
    longestStreak: record.longestStreak,
    currentStreakStart: record.currentStreakStart,
    totalSolved: record.totalSolved,
    totalAttempted: record.totalAttempted,
    history: record.history,
  };
}

/**
 * Clear all streak data from IndexedDB.
 */
export async function clearStreakData(): Promise<void> {
  const db = await initStreakDB();
  await db.delete(STORE_NAME, 'main');
}

// ──────────────────────────────────────────────
// Statistics
// ──────────────────────────────────────────────

/**
 * Compute overall statistics from a streak record.
 */
export interface StreakStats {
  /** Total puzzles solved. */
  totalSolved: number;
  /** Total puzzles attempted. */
  totalAttempted: number;
  /** Solve rate as a percentage (0-100). */
  solveRate: number;
  /** Average time to solve in seconds (0 if no solves). */
  avgTimeSeconds: number;
  /** Average mistakes per solved puzzle (0 if no solves). */
  avgMistakes: number;
  /** Average hints used per solved puzzle (0 if no solves). */
  avgHintsUsed: number;
  /** Current streak length. */
  currentStreak: number;
  /** Longest streak ever. */
  longestStreak: number;
  /** Most common difficulty played. */
  mostCommonDifficulty: Difficulty | null;
}

/**
 * Compute comprehensive statistics from a streak record.
 *
 * @param record - The streak record (already calculated).
 * @param today - Optional reference date for streak calculation.
 */
export function computeStats(
  record: StreakRecord,
  _today?: string,
): StreakStats {
  const solvedDays = Object.values(record.history).filter(d => d.solved);
  const attemptedDays = Object.values(record.history);

  const totalSolved = solvedDays.length;
  const totalAttempted = attemptedDays.length;
  const solveRate = totalAttempted > 0 ? Math.round((totalSolved / totalAttempted) * 100) : 0;

  let totalTime = 0;
  let totalMistakes = 0;
  let totalHints = 0;
  const difficultyCounts: Record<string, number> = {};

  for (const day of attemptedDays) {
    if (day.solved) {
      totalTime += day.timeSeconds;
      totalMistakes += day.mistakes;
      totalHints += day.hintsUsed;
    }
    difficultyCounts[day.difficulty] = (difficultyCounts[day.difficulty] || 0) + 1;
  }

  const avgTimeSeconds = totalSolved > 0 ? Math.round(totalTime / totalSolved) : 0;
  const avgMistakes = totalSolved > 0 ? Math.round((totalMistakes / totalSolved) * 10) / 10 : 0;
  const avgHintsUsed = totalSolved > 0 ? Math.round((totalHints / totalSolved) * 10) / 10 : 0;

  let mostCommonDifficulty: Difficulty | null = null;
  let maxCount = 0;
  for (const [diff, count] of Object.entries(difficultyCounts)) {
    if (count > maxCount) {
      maxCount = count;
      mostCommonDifficulty = diff as Difficulty;
    }
  }

  return {
    totalSolved,
    totalAttempted,
    solveRate,
    avgTimeSeconds,
    avgMistakes,
    avgHintsUsed,
    currentStreak: record.currentStreak,
    longestStreak: record.longestStreak,
    mostCommonDifficulty,
  };
}

/**
 * Get the last N days of daily results for the heatmap.
 *
 * @param days - Number of days to include.
 * @param today - Optional reference date. Defaults to real today.
 */
export function getRecentDays(
  record: StreakRecord,
  days: number,
  today?: string,
): StreakDay[] {
  const refToday = today ?? getTodayISO();
  const todayDate = new Date(refToday + 'T00:00:00Z');
  const startDate = new Date(todayDate.getTime() - (days - 1) * 86_400_000);

  const result: StreakDay[] = [];
  const current = new Date(startDate.getTime());
  const end = new Date(todayDate.getTime());

  while (current <= end) {
    const dateStr = formatDate(current);
    const dayData = record.history[dateStr];
    if (dayData) {
      result.push(dayData);
    }
    current.setTime(current.getTime() + 86_400_000);
  }

  return result;
}
