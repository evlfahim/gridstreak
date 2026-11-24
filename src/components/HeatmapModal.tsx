/**
 * GridStreak — Streak Heatmap Modal
 *
 * Displays a GitHub-style heatmap of solve history, current streak info,
 * and overall statistics.
 */

import type { HeatmapCell, StreakDay, StreakStats } from '../core/streak.js';

interface HeatmapModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: StreakStats;
  heatmapData: HeatmapCell[];
  recentDays: StreakDay[];
}

/**
 * Get the color class for a heatmap cell based on intensity.
 */
function getHeatmapColor(intensity: number): string {
  switch (intensity) {
    case 0: return 'bg-slate-800';
    case 1: return 'bg-red-900/60';
    case 2: return 'bg-amber-900/60';
    case 3: return 'bg-emerald-600';
    default: return 'bg-slate-800';
  }
}

/**
 * Get the tooltip text for a heatmap cell.
 */
function getHeatmapTooltip(cell: HeatmapCell): string {
  if (!cell.solved && cell.intensity === 0) {
    return 'No attempt';
  }
  if (!cell.solved) {
    return `Failed on ${cell.date}`;
  }
  return `Solved on ${cell.date} — ${cell.timeSeconds}s, ${cell.mistakes} mistakes, ${cell.hintsUsed} hints`;
}

/**
 * Format a date string for display.
 */
function formatDateShort(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00Z');
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Format seconds into a human-readable time.
 */
function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function HeatmapModal({ isOpen, onClose, stats, heatmapData, recentDays }: HeatmapModalProps) {
  if (!isOpen) return null;

  // Group heatmap data into weeks for the calendar view
  const weeks: HeatmapCell[][] = [];
  let currentWeek: HeatmapCell[] = [];

  if (heatmapData.length > 0) {
    // Start from the first day of the week containing the first date
    const firstDate = new Date(heatmapData[0].date + 'T00:00:00Z');
    const startDayOfWeek = firstDate.getUTCDay();

    // Add padding days at the start
    for (let i = 0; i < startDayOfWeek; i++) {
      currentWeek.push({
        date: '',
        solved: false,
        mistakes: 0,
        hintsUsed: 0,
        timeSeconds: 0,
        intensity: 0,
      });
    }

    for (const cell of heatmapData) {
      currentWeek.push(cell);
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }

    // Fill the last week
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push({
          date: '',
          solved: false,
          mistakes: 0,
          hintsUsed: 0,
          timeSeconds: 0,
          intensity: 0,
        });
      }
      weeks.push(currentWeek);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Streak statistics"
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <h2 className="text-xl font-bold text-white">Streak & Statistics</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* Streak badges */}
          <div className="flex gap-4">
            <div className="flex-1 bg-slate-800/50 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-amber-400">{stats.currentStreak}</div>
              <div className="text-xs text-slate-400 mt-1">Current Streak</div>
            </div>
            <div className="flex-1 bg-slate-800/50 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-emerald-400">{stats.longestStreak}</div>
              <div className="text-xs text-slate-400 mt-1">Longest Streak</div>
            </div>
          </div>

          {/* Heatmap */}
          <div>
            <h3 className="text-sm font-semibold text-slate-300 mb-2">Activity Heatmap</h3>
            {heatmapData.length > 0 ? (
              <div>
                {/* Week day labels */}
                <div className="flex gap-1 mb-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <div key={i} className="w-3 h-4 flex items-center justify-center text-[10px] text-slate-500">
                      {d}
                    </div>
                  ))}
                </div>
                {/* Heatmap rows (weeks) */}
                <div className="space-y-1">
                  {weeks.map((week, wi) => (
                    <div key={wi} className="flex gap-1">
                      {week.map((cell, ci) => (
                        <div
                          key={ci}
                          className={`w-3 h-3 rounded-sm ${getHeatmapColor(cell.intensity)} ${
                            cell.date ? 'cursor-help' : ''
                          }`}
                          title={cell.date ? getHeatmapTooltip(cell) : ''}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                {/* Date labels */}
                <div className="flex gap-1 mt-1 text-[10px] text-slate-500">
                  {heatmapData.length > 0 && (
                    <>
                      <span>{formatDateShort(heatmapData[0].date)}</span>
                      <span className="flex-1" />
                      <span>{formatDateShort(heatmapData[heatmapData.length - 1].date)}</span>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500 text-center py-4">No activity yet. Start playing!</p>
            )}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Less</span>
            <div className="w-3 h-3 rounded-sm bg-slate-800" />
            <div className="w-3 h-3 rounded-sm bg-red-900/60" />
            <div className="w-3 h-3 rounded-sm bg-amber-900/60" />
            <div className="w-3 h-3 rounded-sm bg-emerald-600" />
            <span>More</span>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-lg font-bold text-white">{stats.totalSolved}</div>
              <div className="text-xs text-slate-400">Solved</div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-lg font-bold text-white">{stats.totalAttempted}</div>
              <div className="text-xs text-slate-400">Attempted</div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-lg font-bold text-white">{stats.solveRate}%</div>
              <div className="text-xs text-slate-400">Solve Rate</div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-lg font-bold text-white">{formatTime(stats.avgTimeSeconds)}</div>
              <div className="text-xs text-slate-400">Avg Time</div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-lg font-bold text-white">{stats.avgMistakes}</div>
              <div className="text-xs text-slate-400">Avg Mistakes</div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-lg font-bold text-white">{stats.avgHintsUsed}</div>
              <div className="text-xs text-slate-400">Avg Hints</div>
            </div>
          </div>

          {/* Recent days */}
          {recentDays.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-2">Recent Days</h3>
              <div className="space-y-1">
                {recentDays.map((day, i) => (
                  <div key={i} className="flex items-center justify-between text-sm bg-slate-800/30 rounded-lg px-3 py-2">
                    <span className="text-slate-300">{formatDateShort(day.date)}</span>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        day.solved ? 'bg-emerald-900/50 text-emerald-300' : 'bg-red-900/50 text-red-300'
                      }`}>
                        {day.solved ? 'Solved' : 'Failed'}
                      </span>
                      {day.solved && (
                        <span className="text-xs text-slate-400">{formatTime(day.timeSeconds)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
