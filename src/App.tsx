/**
 * GridStreak — Main Application
 *
 * Wires the core engine (generator, validator, hints, streak) to React UI
 * components. Manages game state, timer, and persistence.
 */

import { useState, useEffect, useCallback, useRef } from 'react';

import { generatePuzzle } from './core/generator.js';
import {
  applyMove,
  validateMove,
  checkRules,
  isSolved as checkIsSolved,
  isFailed as checkIsFailed,
} from './core/validator.js';
import {
  createHintState,
  getNextHint,
  advanceHint,
  applyHintReveal,
  getRemainingHints,
  getTotalHints,
} from './core/hints.js';
import {
  createStreakRecord,
  addStreakDay,
  saveStreakRecord,
  loadStreakRecord,
  getLastNDaysHeatmap,
  getRecentDays,
  computeStats,
  getTodayISO,
} from './core/streak.js';
import type {
  CellValue,
  Difficulty,
  GameState,
  Grid,
  HintState,
} from './core/types.js';
import type { Hint } from './core/types.js';
import type { StreakRecord, StreakDay, HeatmapCell, StreakStats } from './core/streak.js';

import { GridComponent } from './components/Grid.js';
import { RuleCards } from './components/RuleCards.js';
import { HintButton } from './components/HintButton.js';
import { HeatmapModal } from './components/HeatmapModal.js';

// ──────────────────────────────────────────────
// Main App
// ──────────────────────────────────────────────

export default function App() {
  // ── Difficulty selection ──
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);

  // ── Game state ──
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [currentGrid, setCurrentGrid] = useState<Grid | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [gameOver, setGameOver] = useState<'solved' | 'failed' | null>(null);
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  // ── Hint state ──
  const [hintState, setHintState] = useState<HintState | null>(null);
  const [currentHint, setCurrentHint] = useState<Hint | null>(null);

  // ── Streak state ──
  const [streakRecord, setStreakRecord] = useState<StreakRecord | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);

  // ── Timer ref ──
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load streak on mount ──
  useEffect(() => {
    loadStreakRecord().then((record) => {
      if (record) {
        setStreakRecord(record);
      } else {
        setStreakRecord(createStreakRecord());
      }
    });
  }, []);

  // ── Timer effect ──
  useEffect(() => {
    if (gameOver) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameOver, startTime]);

  // ── Start game ──
  const startGame = useCallback((diff: Difficulty) => {
    const today = getTodayISO();
    const puzzle = generatePuzzle(today, diff);
    const hs = createHintState(puzzle);

    setDifficulty(diff);
    setGameState({
      puzzle,
      currentGrid: puzzle.initialGrid,
      mistakes: 0,
      hintsUsed: 0,
      hintsAvailable: puzzle.config.hintBudget,
      isSolved: false,
      isFailed: false,
      startTime: Date.now(),
      lastMoveTime: Date.now(),
    });
    setCurrentGrid(puzzle.initialGrid);
    setMistakes(0);
    setHintsUsed(0);
    setGameOver(null);
    setStartTime(Date.now());
    setElapsed(0);
    setHintState(hs);
    setCurrentHint(null);
  }, []);

  // ── Cell click handler ──
  const handleCellClick = useCallback((row: number, col: number) => {
    if (!gameState || !currentGrid || gameOver) return;

    const cell = currentGrid.cells[row][col];
    if (cell.isFixed) return;

    // Cycle: null → 1 → 0 → null
    let newValue: CellValue;
    if (cell.value === null) {
      newValue = 1;
    } else if (cell.value === 1) {
      newValue = 0;
    } else {
      // value is 0, cycle back to null (clear)
      const newGrid = applyMove(currentGrid, row, col, null as unknown as CellValue);
      setCurrentGrid(newGrid);
      return;
    }

    // Validate the move
    const result = validateMove(gameState.puzzle, currentGrid, row, col, newValue);

    // Check if it's a mistake (wrong value placed)
    if (!result.isCorrect) {
      const newMistakes = mistakes + 1;
      setMistakes(newMistakes);

      // Check if failed
      if (checkIsFailed(newMistakes, gameState.puzzle.config.maxMistakes)) {
        const newGrid = applyMove(currentGrid, row, col, newValue);
        setCurrentGrid(newGrid);
        setGameOver('failed');
        if (timerRef.current) clearInterval(timerRef.current);

        // Save failed attempt to streak
        const day: StreakDay = {
          date: getTodayISO(),
          solved: false,
          mistakes: newMistakes,
          hintsUsed,
          timeSeconds: Math.floor((Date.now() - startTime) / 1000),
          difficulty: gameState.puzzle.difficulty,
        };
        setStreakRecord((prev: StreakRecord | null) => {
          if (!prev) return prev;
          const updated = addStreakDay(prev, day);
          saveStreakRecord(updated);
          return updated;
        });
        return;
      }
    }

    // Apply the move
    const newGrid = applyMove(currentGrid, row, col, newValue);
    setCurrentGrid(newGrid);

    // Check if solved
    if (checkIsSolved(gameState.puzzle, newGrid)) {
      setGameOver('solved');
      if (timerRef.current) clearInterval(timerRef.current);

      const timeSeconds = Math.floor((Date.now() - startTime) / 1000);

      // Save solved to streak
      const day: StreakDay = {
        date: getTodayISO(),
        solved: true,
        mistakes,
        hintsUsed,
        timeSeconds,
        difficulty: gameState.puzzle.difficulty,
      };
      setStreakRecord((prev: StreakRecord | null) => {
        if (!prev) return prev;
        const updated = addStreakDay(prev, day);
        saveStreakRecord(updated);
        return updated;
      });
    }
  }, [gameState, currentGrid, gameOver, mistakes, hintsUsed, startTime]);

  // ── Hint handler ──
  const handleHint = useCallback(() => {
    if (!hintState || !difficulty || gameOver) return;

    const hint = getNextHint(hintState, difficulty, mistakes);
    if (!hint) return;

    const newHintState = advanceHint(hintState);
    const hintStateWithReveal = applyHintReveal(newHintState, hint);

    setHintState(hintStateWithReveal);
    setCurrentHint(hint);
    setHintsUsed((prev) => prev + 1);

    // Apply revealed cells to the grid
    if (hint.revealedCells && hint.revealedCells.length > 0 && currentGrid) {
      let grid = currentGrid;
      for (const [row, col] of hint.revealedCells) {
        const solValue = gameState?.puzzle.solution.cells[row][col].value;
        if (solValue !== null && !grid.cells[row][col].isFixed) {
          grid = applyMove(grid, row, col, solValue as CellValue);
        }
      }
      setCurrentGrid(grid);
    }
  }, [hintState, difficulty, gameOver, mistakes, currentGrid, gameState]);

  // ── Compute derived data ──
  const ruleChecks = currentGrid
    ? checkRules(gameState?.puzzle.rules || [], currentGrid)
    : [];

  const errorCells = new Set<string>();
  if (currentGrid && gameState) {
    for (let r = 0; r < currentGrid.size.rows; r++) {
      for (let c = 0; c < currentGrid.size.cols; c++) {
        const cell = currentGrid.cells[r][c];
        const solCell = gameState.puzzle.solution.cells[r][c];
        if (cell.value !== null && cell.value !== solCell.value) {
          errorCells.add(`${r},${c}`);
        }
      }
    }
  }

  const stats: StreakStats = streakRecord ? computeStats(streakRecord) : {
    totalSolved: 0,
    totalAttempted: 0,
    solveRate: 0,
    avgTimeSeconds: 0,
    avgMistakes: 0,
    avgHintsUsed: 0,
    currentStreak: 0,
    longestStreak: 0,
    mostCommonDifficulty: null,
  };

  const heatmapData: HeatmapCell[] = streakRecord
    ? getLastNDaysHeatmap(streakRecord, 90)
    : [];

  const recentDays = streakRecord
    ? getRecentDays(streakRecord, 7)
    : [];

  const remainingHints = hintState ? getRemainingHints(hintState) : 0;
  const totalHints = hintState ? getTotalHints(hintState) : 0;

  // ── Format elapsed time ──
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // ── Difficulty selector ──
  if (!difficulty) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-6 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950">
        <div className="text-center space-y-4">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">
            GridStreak
          </h1>
          <p className="text-slate-400 text-lg">
            Daily logic puzzles. Keep your streak alive.
          </p>
        </div>

        <div className="flex flex-col gap-3 w-full max-w-xs">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => (
            <button
              key={diff}
              onClick={() => startGame(diff)}
              className={`px-6 py-4 rounded-xl font-semibold text-lg transition-all duration-200 ${
                diff === 'easy'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : diff === 'medium'
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-red-600 hover:bg-red-500 text-white'
              }`}
            >
              {diff.charAt(0).toUpperCase() + diff.slice(1)}
              <span className="block text-xs font-normal opacity-75 mt-1">
                {diff === 'easy' ? '4×4 grid · 3 rules · 5 mistakes' :
                 diff === 'medium' ? '5×5 grid · 4 rules · 3 mistakes' :
                 '6×6 grid · 5 rules · 2 mistakes'}
              </span>
            </button>
          ))}
        </div>

        {streakRecord && (
          <button
            onClick={() => setShowHeatmap(true)}
            className="mt-4 text-sm text-slate-400 hover:text-white transition-colors"
          >
            📊 View Streak & Statistics
          </button>
        )}
      </div>
    );
  }

  // ── Game screen ──
  return (
    <div className="min-h-screen flex flex-col items-center p-4 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950">
      {/* Header */}
      <div className="w-full max-w-lg flex items-center justify-between mb-4">
        <button
          onClick={() => { setDifficulty(null); setGameState(null); }}
          className="text-sm text-slate-400 hover:text-white transition-colors"
        >
          ← Back
        </button>
        <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-emerald-400 bg-clip-text text-transparent">
          GridStreak
        </h1>
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono text-slate-300">
            {formatTime(elapsed)}
          </span>
          <button
            onClick={() => setShowHeatmap(true)}
            className="text-sm text-slate-400 hover:text-white transition-colors"
            aria-label="View streak statistics"
          >
            📊
          </button>
        </div>
      </div>

      {/* Difficulty badge */}
      <div className="mb-4">
        <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
          difficulty === 'easy' ? 'bg-emerald-900/50 text-emerald-300' :
          difficulty === 'medium' ? 'bg-amber-900/50 text-amber-300' :
          'bg-red-900/50 text-red-300'
        }`}>
          {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
        </span>
      </div>

      {/* Streak badge */}
      {streakRecord && streakRecord.currentStreak > 0 && (
        <div className="mb-4 flex items-center gap-1 text-amber-400">
          <span className="text-lg">🔥</span>
          <span className="font-bold">{streakRecord.currentStreak}</span>
          <span className="text-sm">day streak</span>
        </div>
      )}

      {/* Game over overlay */}
      {gameOver && (
        <div className="mb-4 p-4 rounded-xl w-full max-w-md text-center">
          {gameOver === 'solved' ? (
            <div className="space-y-2">
              <div className="text-2xl font-bold text-emerald-400">🎉 Solved!</div>
              <div className="text-sm text-slate-300">
                Time: {formatTime(elapsed)} · Mistakes: {mistakes} · Hints: {hintsUsed}
              </div>
              <button
                onClick={() => startGame(difficulty)}
                className="mt-2 px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold transition-colors"
              >
                Play Again
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-2xl font-bold text-red-400">💀 Failed</div>
              <div className="text-sm text-slate-300">
                You exceeded the mistake budget. Try again!
              </div>
              <button
                onClick={() => startGame(difficulty)}
                className="mt-2 px-6 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg font-semibold transition-colors"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      )}

      {/* Rules */}
      {gameState && (
        <div className="w-full max-w-md mb-4">
          <h2 className="text-sm font-semibold text-slate-400 mb-2">Rules</h2>
          <RuleCards rules={gameState.puzzle.rules} ruleChecks={ruleChecks} />
        </div>
      )}

      {/* Grid */}
      {currentGrid && (
        <div className="mb-4">
          <GridComponent
            grid={currentGrid}
            onCellClick={handleCellClick}
            revealedCells={hintState?.revealedCells || new Set()}
            errorCells={errorCells}
            disabled={gameOver !== null}
          />
        </div>
      )}

      {/* Hint button */}
      {gameState && (
        <div className="mb-4 w-full max-w-md">
          <HintButton
            onHint={handleHint}
            remainingHints={remainingHints}
            totalHints={totalHints}
            currentHint={currentHint}
            disabled={gameOver !== null}
            mistakes={mistakes}
          />
        </div>
      )}

      {/* Progress bar */}
      {currentGrid && gameState && (
        <div className="w-full max-w-md mb-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Progress</span>
            <span>{getProgress(currentGrid)}%</span>
          </div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${getProgress(currentGrid)}%` }}
            />
          </div>
        </div>
      )}

      {/* Heatmap Modal */}
      <HeatmapModal
        isOpen={showHeatmap}
        onClose={() => setShowHeatmap(false)}
        stats={stats}
        heatmapData={heatmapData}
        recentDays={recentDays}
      />
    </div>
  );
}

/**
 * Count the number of filled (non-null) non-fixed cells as a percentage.
 */
function getProgress(grid: Grid): number {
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
