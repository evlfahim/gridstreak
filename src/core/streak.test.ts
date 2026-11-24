import { describe, it, expect, beforeEach, vi } from 'vitest';

import type { StreakDay, StreakRecord } from './types.js';

// ──────────────────────────────────────────────
// IndexedDB mock — hoisted by vi.mock
// ──────────────────────────────────────────────

interface MockStore {
  data: Map<string, any>;
}

const mockStores: Record<string, MockStore> = {};

function getStore(name: string): MockStore {
  if (!mockStores[name]) {
    mockStores[name] = { data: new Map() };
  }
  return mockStores[name];
}

const mockDB = {
  put: async (store: string, value: any) => {
    const s = getStore(store);
    s.data.set(value.id, value);
  },
  get: async (store: string, key: string) => {
    const s = getStore(store);
    return s.data.get(key);
  },
  delete: async (store: string, key: string) => {
    const s = getStore(store);
    s.data.delete(key);
  },
};

vi.mock('idb', () => ({
  openDB: async () => mockDB,
}));

// ──────────────────────────────────────────────
// Import after mock is set up
// ──────────────────────────────────────────────

import {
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
  initStreakDB,
} from './streak.js';

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

// TEST_TODAY is the reference "today" for all tests.
// Streak calculations consider a streak active only if the latest
// solved date is today or yesterday relative to this value.
const TEST_TODAY = '2025-01-05';

function makeDay(
  date: string,
  solved: boolean,
  mistakes = 0,
  hintsUsed = 0,
  timeSeconds = 0,
  difficulty: 'easy' | 'medium' | 'hard' = 'medium',
): StreakDay {
  return { date, solved, mistakes, hintsUsed, timeSeconds, difficulty };
}

function makeRecord(days: StreakDay[]): StreakRecord {
  let record = createStreakRecord();
  for (const day of days) {
    record = addStreakDay(record, day);
  }
  return record;
}

function resetMockDB(): void {
  for (const key of Object.keys(mockStores)) {
    mockStores[key].data.clear();
  }
}

// ──────────────────────────────────────────────
// createStreakRecord
// ──────────────────────────────────────────────

describe('createStreakRecord', () => {
  it('returns a fresh record with zeroed counters', () => {
    const record = createStreakRecord();
    expect(record.currentStreak).toBe(0);
    expect(record.longestStreak).toBe(0);
    expect(record.totalSolved).toBe(0);
    expect(record.totalAttempted).toBe(0);
    expect(record.history).toEqual({});
    expect(record.currentStreakStart).toBeUndefined();
  });
});

// ──────────────────────────────────────────────
// addStreakDay
// ──────────────────────────────────────────────

describe('addStreakDay', () => {
  it('adds a solved day and increments counters', () => {
    let record = createStreakRecord();
    const day = makeDay('2025-01-01', true, 0, 1, 120);
    record = addStreakDay(record, day);
    expect(record.totalSolved).toBe(1);
    expect(record.totalAttempted).toBe(1);
    expect(record.history['2025-01-01']).toEqual(day);
  });

  it('adds a failed day and increments attempted only', () => {
    let record = createStreakRecord();
    const day = makeDay('2025-01-01', false, 3, 2, 0);
    record = addStreakDay(record, day);
    expect(record.totalSolved).toBe(0);
    expect(record.totalAttempted).toBe(1);
    expect(record.history['2025-01-01']).toEqual(day);
  });

  it('overwrites an existing day', () => {
    let record = createStreakRecord();
    record = addStreakDay(record, makeDay('2025-01-01', true, 0, 1, 120));
    record = addStreakDay(record, makeDay('2025-01-01', false, 5, 3, 0));
    expect(record.history['2025-01-01'].solved).toBe(false);
    expect(record.history['2025-01-01'].mistakes).toBe(5);
    expect(record.totalSolved).toBe(0);
    expect(record.totalAttempted).toBe(1);
  });

  it('does not mutate the original record', () => {
    const record = createStreakRecord();
    const day = makeDay('2025-01-01', true, 0, 1, 120);
    const newRecord = addStreakDay(record, day);
    expect(newRecord).not.toBe(record);
    expect(record.totalAttempted).toBe(0);
    expect(newRecord.totalAttempted).toBe(1);
  });
});

// ──────────────────────────────────────────────
// calculateStreaks
// ──────────────────────────────────────────────

describe('calculateStreaks', () => {
  it('returns zero streaks for an empty record', () => {
    const record = createStreakRecord();
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreak).toBe(0);
    expect(result.longestStreak).toBe(0);
  });

  it('computes a single-day streak ending today', () => {
    // Date is today (TEST_TODAY), so streak is active
    const record = makeRecord([makeDay(TEST_TODAY, true, 0, 0, 60)]);
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreak).toBe(1);
    expect(result.longestStreak).toBe(1);
  });

  it('computes a multi-day consecutive streak ending today', () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', true),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreak).toBe(3);
    expect(result.longestStreak).toBe(3);
  });

  it('resets current streak on a gap', () => {
    const days = [
      makeDay('2025-01-01', true),
      makeDay('2025-01-02', true),
      makeDay('2025-01-04', true), // gap on Jan 3
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    // Latest solved is Jan 4 (yesterday), so current streak = 1
    // Longest streak = 2 (Jan 1-2)
    expect(result.longestStreak).toBe(2);
    expect(result.currentStreak).toBe(1);
  });

  it('ignores failed days for streak calculation', () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', false),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    // Latest solved is today, streak = 1 (Jan 4 was failed)
    expect(result.currentStreak).toBe(1);
    expect(result.longestStreak).toBe(1);
  });

  it('tracks longest streak across multiple runs', () => {
    const days = [
      makeDay('2025-01-01', true),
      makeDay('2025-01-02', true),
      makeDay('2025-01-03', true),
      makeDay('2025-01-05', true),
      makeDay('2025-01-06', true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, '2025-01-06');
    expect(result.longestStreak).toBe(3);
    expect(result.currentStreak).toBe(2);
  });

  it('sets currentStreakStart when streak is active', () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', true),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreakStart).toBe('2025-01-03');
  });

  it('does not set currentStreakStart when streak is zero', () => {
    const record = makeRecord([makeDay('2025-01-01', false)]);
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreakStart).toBeUndefined();
  });

  it('handles streak ending on today', () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', true),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreak).toBe(3);
    expect(result.longestStreak).toBe(3);
    expect(result.currentStreakStart).toBe('2025-01-03');
  });

  it('handles streak ending yesterday', () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    expect(result.currentStreak).toBe(2);
    expect(result.longestStreak).toBe(2);
    expect(result.currentStreakStart).toBe('2025-01-03');
  });

  it('returns zero current streak when latest solved is 2+ days ago', () => {
    const days = [
      makeDay('2025-01-01', true),
      makeDay('2025-01-02', true),
      makeDay('2025-01-03', true),
    ];
    const record = makeRecord(days);
    const result = calculateStreaks(record, TEST_TODAY);
    // Latest solved is Jan 3, today is Jan 5 → diff = 2 days → streak broken
    expect(result.currentStreak).toBe(0);
    // But longest streak should still be 3
    expect(result.longestStreak).toBe(3);
  });
});

// ──────────────────────────────────────────────
// areConsecutiveDays
// ──────────────────────────────────────────────

describe('areConsecutiveDays', () => {
  it('returns true for consecutive days', () => {
    expect(areConsecutiveDays('2025-01-01', '2025-01-02')).toBe(true);
  });

  it('returns true for consecutive days in reverse', () => {
    expect(areConsecutiveDays('2025-01-02', '2025-01-01')).toBe(true);
  });

  it('returns false for the same day', () => {
    expect(areConsecutiveDays('2025-01-01', '2025-01-01')).toBe(false);
  });

  it('returns false for non-consecutive days', () => {
    expect(areConsecutiveDays('2025-01-01', '2025-01-03')).toBe(false);
  });

  it('handles month boundaries', () => {
    expect(areConsecutiveDays('2025-01-31', '2025-02-01')).toBe(true);
  });

  it('handles year boundaries', () => {
    expect(areConsecutiveDays('2024-12-31', '2025-01-01')).toBe(true);
  });
});

// ──────────────────────────────────────────────
// computeCurrentStreak
// ──────────────────────────────────────────────

describe('computeCurrentStreak', () => {
  it('returns 0 for empty array', () => {
    expect(computeCurrentStreak([], TEST_TODAY)).toBe(0);
  });

  it('returns 0 if latest solved is more than 1 day ago', () => {
    const solved = ['2025-01-01', '2025-01-02'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(0);
  });

  it('returns 1 if solved yesterday', () => {
    const solved = ['2025-01-04'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(1);
  });

  it('returns 1 if solved today', () => {
    const solved = ['2025-01-05'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(1);
  });

  it('returns correct streak for consecutive days ending today', () => {
    const solved = ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(5);
  });

  it('returns correct streak for consecutive days ending yesterday', () => {
    const solved = ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(4);
  });

  it('ignores future dates', () => {
    const solved = ['2025-01-03', '2025-01-04', '2025-01-06'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(2);
  });

  it('handles single solved day today', () => {
    const solved = ['2025-01-05'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(1);
  });

  it('handles single solved day yesterday', () => {
    const solved = ['2025-01-04'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(1);
  });

  it('returns 0 when all dates are in the future', () => {
    const solved = ['2025-01-06', '2025-01-07'];
    expect(computeCurrentStreak(solved, TEST_TODAY)).toBe(0);
  });
});

// ──────────────────────────────────────────────
// getStreakStartDate
// ──────────────────────────────────────────────

describe('getStreakStartDate', () => {
  it('returns the correct start date for a streak of 3', () => {
    const solved = ['2025-01-01', '2025-01-02', '2025-01-03'];
    expect(getStreakStartDate(solved, 3, '2025-01-03')).toBe('2025-01-01');
  });

  it('returns the same date for a streak of 1', () => {
    const solved = ['2025-01-03'];
    expect(getStreakStartDate(solved, 1, '2025-01-03')).toBe('2025-01-03');
  });

  it('returns the correct start date for a streak of 5', () => {
    const solved = ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05'];
    expect(getStreakStartDate(solved, 5, TEST_TODAY)).toBe('2025-01-01');
  });
});

// ──────────────────────────────────────────────
// formatDate / getTodayISO
// ──────────────────────────────────────────────

describe('formatDate', () => {
  it('formats a date as YYYY-MM-DD', () => {
    expect(formatDate(new Date(Date.UTC(2025, 0, 1)))).toBe('2025-01-01');
  });

  it('pads single-digit months and days', () => {
    expect(formatDate(new Date(Date.UTC(2025, 2, 5)))).toBe('2025-03-05');
  });
});

describe('getTodayISO', () => {
  it('returns today as YYYY-MM-DD', () => {
    const today = new Date();
    const expected = formatDate(today);
    expect(getTodayISO()).toBe(expected);
  });
});

// ──────────────────────────────────────────────
// Heatmap data
// ──────────────────────────────────────────────

describe('getHeatmapData', () => {
  it('generates cells for the full date range', () => {
    const record = makeRecord([
      makeDay('2025-01-01', true, 0, 1, 60),
      makeDay('2025-01-03', false, 2, 0, 0),
    ]);
    const cells = getHeatmapData(record, '2025-01-01', '2025-01-03');
    expect(cells).toHaveLength(3);
    expect(cells[0].date).toBe('2025-01-01');
    expect(cells[0].solved).toBe(true);
    expect(cells[0].intensity).toBe(3);
    expect(cells[1].date).toBe('2025-01-02');
    expect(cells[1].solved).toBe(false);
    expect(cells[1].intensity).toBe(0);
    expect(cells[2].date).toBe('2025-01-03');
    expect(cells[2].solved).toBe(false);
    expect(cells[2].intensity).toBe(1);
  });

  it('fills in missing dates as no attempt', () => {
    const record = createStreakRecord();
    const cells = getHeatmapData(record, '2025-01-01', '2025-01-03');
    expect(cells).toHaveLength(3);
    for (const cell of cells) {
      expect(cell.intensity).toBe(0);
      expect(cell.solved).toBe(false);
    }
  });
});

describe('getLastNDaysHeatmap', () => {
  it('returns the correct number of days', () => {
    const record = createStreakRecord();
    const cells = getLastNDaysHeatmap(record, 7, TEST_TODAY);
    expect(cells).toHaveLength(7);
  });

  it('ends on the reference date', () => {
    const record = createStreakRecord();
    const cells = getLastNDaysHeatmap(record, 30, TEST_TODAY);
    expect(cells[cells.length - 1].date).toBe(TEST_TODAY);
  });

  it('includes data from history', () => {
    const days = [
      makeDay('2025-01-03', true, 0, 1, 60),
      makeDay('2025-01-04', true, 1, 0, 90),
    ];
    const record = makeRecord(days);
    const cells = getLastNDaysHeatmap(record, 5, TEST_TODAY);
    expect(cells).toHaveLength(5);
    expect(cells[2].date).toBe('2025-01-03');
    expect(cells[2].solved).toBe(true);
    expect(cells[3].date).toBe('2025-01-04');
    expect(cells[3].solved).toBe(true);
  });
});

describe('getYearHeatmap', () => {
  it('returns 365 days', () => {
    const record = createStreakRecord();
    const cells = getYearHeatmap(record);
    expect(cells).toHaveLength(365);
  });
});

// ──────────────────────────────────────────────
// IndexedDB persistence (mocked)
// ──────────────────────────────────────────────

describe('IndexedDB persistence', () => {
  beforeEach(() => {
    resetMockDB();
  });

  it('saves and loads a streak record', async () => {
    const record = makeRecord([
      makeDay('2025-01-01', true, 0, 1, 60),
      makeDay('2025-01-02', true, 1, 0, 90),
    ]);
    await saveStreakRecord(record);
    const loaded = await loadStreakRecord();
    expect(loaded).toBeDefined();
    expect(loaded!.totalSolved).toBe(2);
    expect(loaded!.totalAttempted).toBe(2);
    expect(loaded!.history['2025-01-01'].solved).toBe(true);
    expect(loaded!.history['2025-01-02'].mistakes).toBe(1);
  });

  it('returns undefined for a fresh database', async () => {
    const loaded = await loadStreakRecord();
    expect(loaded).toBeUndefined();
  });

  it('clears all data', async () => {
    const record = createStreakRecord();
    await saveStreakRecord(record);
    await clearStreakData();
    const loaded = await loadStreakRecord();
    expect(loaded).toBeUndefined();
  });

  it('persists streak calculations', async () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', true),
      makeDay(TEST_TODAY, true),
    ];
    let record = createStreakRecord();
    for (const day of days) {
      record = addStreakDay(record, day);
    }
    record = calculateStreaks(record, TEST_TODAY);
    await saveStreakRecord(record);
    const loaded = await loadStreakRecord();
    expect(loaded!.currentStreak).toBe(3);
    expect(loaded!.longestStreak).toBe(3);
  });
});

// ──────────────────────────────────────────────
// computeStats
// ──────────────────────────────────────────────

describe('computeStats', () => {
  it('returns zero stats for an empty record', () => {
    const record = createStreakRecord();
    const stats = computeStats(record, TEST_TODAY);
    expect(stats.totalSolved).toBe(0);
    expect(stats.totalAttempted).toBe(0);
    expect(stats.solveRate).toBe(0);
    expect(stats.avgTimeSeconds).toBe(0);
    expect(stats.avgMistakes).toBe(0);
    expect(stats.avgHintsUsed).toBe(0);
    expect(stats.mostCommonDifficulty).toBeNull();
  });

  it('computes correct solve rate', () => {
    const days = [
      makeDay('2025-01-01', true, 0, 1, 60),
      makeDay('2025-01-02', false, 3, 2, 0),
      makeDay('2025-01-03', true, 0, 0, 120),
    ];
    const record = makeRecord(days);
    const stats = computeStats(record, TEST_TODAY);
    expect(stats.totalSolved).toBe(2);
    expect(stats.totalAttempted).toBe(3);
    expect(stats.solveRate).toBe(67); // 2/3 = 66.67%, rounded to 67
  });

  it('computes average time and mistakes', () => {
    const days = [
      makeDay('2025-01-01', true, 1, 1, 60),
      makeDay('2025-01-02', true, 3, 2, 120),
      makeDay('2025-01-03', false, 5, 3, 0),
    ];
    const record = makeRecord(days);
    const stats = computeStats(record, TEST_TODAY);
    expect(stats.avgTimeSeconds).toBe(90); // (60 + 120) / 2
    expect(stats.avgMistakes).toBe(2); // (1 + 3) / 2
    expect(stats.avgHintsUsed).toBe(1.5); // (1 + 2) / 2
  });

  it('tracks most common difficulty', () => {
    const days = [
      makeDay('2025-01-01', true, 0, 0, 60, 'easy'),
      makeDay('2025-01-02', true, 0, 0, 60, 'easy'),
      makeDay('2025-01-03', true, 0, 0, 60, 'medium'),
    ];
    const record = makeRecord(days);
    const stats = computeStats(record, TEST_TODAY);
    expect(stats.mostCommonDifficulty).toBe('easy');
  });

  it('includes streak info in stats', () => {
    const days = [
      makeDay('2025-01-03', true),
      makeDay('2025-01-04', true),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const calculated = calculateStreaks(record, TEST_TODAY);
    const stats = computeStats(calculated, TEST_TODAY);
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
  });
});

// ──────────────────────────────────────────────
// getRecentDays
// ──────────────────────────────────────────────

describe('getRecentDays', () => {
  it('returns days within the range', () => {
    const days = [
      makeDay('2025-01-01', true),
      makeDay('2025-01-03', false),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const recent = getRecentDays(record, 5, TEST_TODAY);
    expect(recent).toHaveLength(3);
    expect(recent[0].date).toBe('2025-01-01');
    expect(recent[1].date).toBe('2025-01-03');
    expect(recent[2].date).toBe(TEST_TODAY);
  });

  it('excludes days outside the range', () => {
    const days = [
      makeDay('2025-01-01', true),
      makeDay('2025-01-03', false),
      makeDay(TEST_TODAY, true),
    ];
    const record = makeRecord(days);
    const recent = getRecentDays(record, 3, TEST_TODAY);
    expect(recent).toHaveLength(2);
    expect(recent[0].date).toBe('2025-01-03');
    expect(recent[1].date).toBe(TEST_TODAY);
  });

  it('returns empty array when no days in range', () => {
    const record = createStreakRecord();
    const recent = getRecentDays(record, 5, TEST_TODAY);
    expect(recent).toHaveLength(0);
  });
});

// ──────────────────────────────────────────────
// initStreakDB
// ──────────────────────────────────────────────

describe('initStreakDB', () => {
  it('returns a mock database connection', async () => {
    const db = await initStreakDB();
    expect(db).toBeDefined();
    expect(db.put).toBeDefined();
    expect(db.get).toBeDefined();
    expect(db.delete).toBeDefined();
  });
});
