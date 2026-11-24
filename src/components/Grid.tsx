/**
 * GridStreak — Puzzle Grid Component
 *
 * Renders the interactive game grid where players click cells to toggle
 * their value (filled / empty). Fixed cells (pre-filled by the puzzle)
 * are shown as unchangeable. Revealed cells (from hints) are highlighted.
 */

import type { Cell, Grid } from '../core/types.js';

interface GridProps {
  grid: Grid;
  onCellClick: (row: number, col: number) => void;
  revealedCells: Set<string>;
  errorCells?: Set<string>;
  disabled?: boolean;
}

/**
 * Determine the CSS class for a cell based on its state.
 */
function getCellClass(cell: Cell, revealed: boolean, isError: boolean): string {
  const base = 'w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center text-lg font-bold rounded-md transition-all duration-200 select-none cursor-pointer border-2';

  if (cell.isFixed) {
    return `${base} bg-slate-700 border-slate-500 text-slate-300`;
  }

  if (revealed) {
    if (cell.value === 1) {
      return `${base} bg-emerald-600 border-emerald-400 text-white`;
    }
    return `${base} bg-slate-800 border-slate-600 text-slate-400`;
  }

  if (isError) {
    if (cell.value === 1) {
      return `${base} bg-red-600 border-red-400 text-white`;
    }
    return `${base} bg-slate-800 border-red-400 text-red-300`;
  }

  if (cell.value === 1) {
    return `${base} bg-indigo-600 border-indigo-400 text-white`;
  }

  if (cell.value === 0) {
    return `${base} bg-slate-800 border-slate-600 text-slate-400`;
  }

  return `${base} bg-slate-800 border-slate-600 hover:bg-slate-700 hover:border-slate-400`;
}

/**
 * Render a filled cell indicator (■) or empty (○).
 */
function CellContent(cell: Cell, revealed: boolean): React.ReactNode {
  if (cell.value === 1) {
    return <span className="text-white">■</span>;
  }
  if (cell.value === 0) {
    return <span className="text-slate-500">○</span>;
  }
  if (revealed) {
    return <span className="text-emerald-300">■</span>;
  }
  return null;
}

export function GridComponent({ grid, onCellClick, revealedCells, errorCells = new Set(), disabled = false }: GridProps) {
  return (
    <div className="flex flex-col items-center gap-2">
      {/* Column headers */}
      <div className="flex gap-1">
        <div className="w-10 h-6 sm:w-12 sm:h-6" />
        {grid.cells[0].map((_, c) => (
          <div key={c} className="w-10 h-6 sm:w-12 sm:h-6 flex items-center justify-center text-xs font-semibold text-slate-400">
            {c + 1}
          </div>
        ))}
      </div>

      {/* Grid rows */}
      {grid.cells.map((row, r) => (
        <div key={r} className="flex gap-1">
          {/* Row header */}
          <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center text-xs font-semibold text-slate-400">
            {r + 1}
          </div>
          {/* Cells */}
          {row.map((cell, c) => {
            const key = `${r},${c}`;
            const isRevealed = revealedCells.has(key);
            const isError = errorCells.has(key);
            return (
              <button
                key={c}
                className={getCellClass(cell, isRevealed, isError)}
                onClick={() => !disabled && onCellClick(r, c)}
                disabled={disabled || cell.isFixed}
                aria-label={`Row ${r + 1}, Column ${c + 1}, ${cell.value === null ? 'empty' : cell.value === 1 ? 'filled' : 'empty'}`}
              >
                {CellContent(cell, isRevealed)}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
