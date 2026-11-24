/**
 * GridStreak — Hint Button Component
 *
 * Provides a button to request the next hint, with adaptive display
 * based on remaining hints and current mistake count.
 */

import type { Hint } from '../core/types.js';

interface HintButtonProps {
  onHint: () => void;
  remainingHints: number;
  totalHints: number;
  currentHint?: Hint | null;
  disabled?: boolean;
  mistakes: number;
}

export function HintButton({ onHint, remainingHints, totalHints, currentHint, disabled = false, mistakes }: HintButtonProps) {
  const isOutOfHints = remainingHints <= 0;

  return (
    <div className="w-full max-w-md space-y-3">
      <button
        onClick={onHint}
        disabled={disabled || isOutOfHints}
        className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold transition-all duration-200 ${
          isOutOfHints
            ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
            : 'bg-amber-600 hover:bg-amber-500 text-white hover:shadow-lg hover:shadow-amber-500/20 active:scale-[0.98]'
        }`}
        aria-label={`Get hint. ${remainingHints} hints remaining out of ${totalHints}.`}
      >
        {/* Lightbulb icon */}
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18h6" />
          <path d="M10 22h4" />
          <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
        </svg>
        <span>
          {isOutOfHints ? 'No hints remaining' : 'Get Hint'}
        </span>
        <span className="text-xs opacity-75">
          ({remainingHints}/{totalHints})
        </span>
      </button>

      {/* Mistake warning */}
      {mistakes > 0 && (
        <p className="text-xs text-amber-400 text-center">
          ⚠ {mistakes} mistake{mistakes !== 1 ? 's' : ''} — hints may be limited
        </p>
      )}

      {/* Current hint display */}
      {currentHint && (
        <div className="bg-indigo-900/40 border border-indigo-700/50 rounded-lg p-3">
          <p className="text-sm text-indigo-200">
            💡 {currentHint.text}
          </p>
          {currentHint.revealedCells && currentHint.revealedCells.length > 0 && (
            <p className="text-xs text-indigo-300/70 mt-1">
              Revealed: {currentHint.revealedCells.map(([r, c]) => `(${r + 1},${c + 1})`).join(', ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
