# GridStreak

> A browser-based daily logic puzzle game with date-seeded generation, adaptive hints, and a persistent streak system — fully offline, zero external dependencies.

## Screenshots

| Desktop | Mobile |
|---|---|
| ![Desktop](docs/screenshots/desktop.png) | ![Mobile](docs/screenshots/mobile.png) |

## Why GridStreak

| Project | What it does | What's missing |
|---|---|---|
| **GridStreak** (this) | Daily logic puzzles with deterministic seeding, 3 difficulty tiers, progressive hints, streak heatmap, offline PWA | — |
| [logic-looper](https://github.com/prathamsen2004/logic-looper) | Basic daily logic puzzle | No structured hint system, no difficulty tiers |
| [daily-puzzle-logic-game](https://github.com/AryanMashalkar/daily-puzzle-logic-game) | Daily puzzle engine | No offline support, core and UI tightly coupled |
| [daily-puzzle-with-streak-rewards](https://github.com/Balinti/daily-puzzle-with-streak-rewards) | Streak-based puzzle with rewards | Over-relies on paid services (Supabase, Stripe) |
| [PuzzleVerse](https://github.com/atharvanavgire10/PuzzleVerse--Daily-Logic-Puzzle-Engine) | Daily puzzle engine | No deterministic daily seeding, basic generation only |

## Features

- **Date-seeded deterministic generation** — the same calendar date always produces the same puzzle, so every player sees the same daily challenge.
- **Three difficulty tiers** — Easy (4×4, 3 rules, 5 mistakes), Medium (5×5, 4 rules, 3 mistakes), Hard (6×6, 5 rules, 2 mistakes).
- **Progressive hint system** — four levels of hints (rule reminders → row/column guidance → logical deductions → direct cell reveals), unlocked adaptively based on mistakes.
- **Streak counter with heatmap** — tracks consecutive daily solves, total stats, and renders a GitHub-style calendar heatmap.
- **Offline-first PWA** — Workbox precaches all assets; IndexedDB persists streak data across sessions; works fully offline.
- **Modular core engine** — puzzle generation, validation, hints, and streak logic are fully isolated in `@gridstreak/core` and can be imported into any host app (React, Vue, Svelte, vanilla JS).

## Stack

| Layer | Technology |
|---|---|
| Build | Vite 6 |
| Language | TypeScript 5.7 |
| UI | React 19 + Tailwind CSS 3 |
| Testing | Vitest 2 (jsdom) |
| Persistence | IndexedDB via `idb` |
| PWA | `vite-plugin-pwa` (Workbox) |

## Getting Started

### Prerequisites

- Node.js 22+
- npm (bundled with Node)

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Starts the Vite dev server on `http://localhost:5173` with hot-reload.

### Build

```bash
npm run build
```

Produces a production-ready bundle in `dist/`.

### Preview

```bash
npm run preview
```

Serves the `dist/` output locally so you can verify the production build.

### Tests

```bash
npm test
```

Runs all Vitest suites (core engine + React components). Use `npm run test:watch` for watch mode.

## Architecture

```
├── packages/gridstreak-core/   ← Standalone core engine (importable package)
│   ├── src/
│   │   ├── types.ts            ← All domain interfaces
│   │   ├── generator.ts        ← Seeded PRNG, date hashing, puzzle generation
│   │   ├── validator.ts        ← Move validation, rule checking, game-over states
│   │   ├── hints.ts            ← Progressive hint generation & state management
│   │   ├── streak.ts           ← Streak tracking, heatmap, IndexedDB persistence
│   │   └── index.ts            ← Barrel re-export (public API)
│   ├── package.json
│   ├── tsconfig.json
│   └── vitest.config.ts
│
├── src/                        ← Main React application
│   ├── App.tsx                 ← Game state, timer, persistence wiring
│   ├── main.tsx                ← Entry point
│   ├── index.css               ← Tailwind directives + custom styles
│   ├── components/             ← React UI components
│   │   ├── Grid.tsx            ← Interactive puzzle grid
│   │   ├── RuleCards.tsx       ← Rule display with pass/fail indicators
│   │   ├── HintButton.tsx      ← Hint request button with state display
│   │   └── HeatmapModal.tsx    ← Calendar heatmap + statistics overlay
│   └── core/                   ← (legacy mirror of core package)
│
├── vite.config.ts              ← Vite + React + PWA plugins
├── tsconfig.json               ← Path aliases (@gridstreak/core)
├── tailwind.config.js          ← Tailwind configuration
└── package.json                ← Root workspace manifest
```

## Core Engine API

The core engine is a framework-agnostic library with **no UI dependencies**. Import it from any JavaScript project:

```typescript
import {
  // ── Types ──
  type Difficulty,
  type DifficultyConfig,
  type GridSize,
  type CellValue,
  type Cell,
  type Grid,
  type RuleType,
  type Rule,
  type Puzzle,
  type GameState,
  type StreakDay,
  type StreakRecord,
  type Hint,
  type HintState,
  type EngineEvent,
  type EngineListener,
  type HeatmapCell,
  type StreakStats,
  type MoveResult,
  type RuleCheckResult,

  // ── Generator ──
  createRNG,
  hashDate,
  generatePuzzle,
  DIFFICULTY_CONFIGS,

  // ── Validator ──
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

  // ── Hints ──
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

  // ── Streak ──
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
} from '@gridstreak/core';
```

### Difficulty Configuration

```typescript
const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  easy:   { gridSize: { rows: 4, cols: 4 }, maxMistakes: 5, ruleCount: 3, hintBudget: 3 },
  medium: { gridSize: { rows: 5, cols: 5 }, maxMistakes: 3, ruleCount: 4, hintBudget: 4 },
  hard:   { gridSize: { rows: 6, cols: 6 }, maxMistakes: 2, ruleCount: 5, hintBudget: 5 },
};
```

### Rule Types

| Type | Description |
|---|---|
| `row_sum` | A specific row must contain exactly N filled cells |
| `col_sum` | A specific column must contain exactly N filled cells |
| `no_adjacency` | No two filled cells may be orthogonally adjacent |
| `exclusion` | A specific cell must remain empty |
| `pattern` | A specific pattern (e.g. 2×2 block) must appear |

## Plugin Conversion Guide

The core engine is designed to be used as a standalone package in any host application. Follow these steps to integrate `@gridstreak/core` into a new or existing project.

### Step 1 — Install the core package

```bash
# From the GridStreak monorepo root, after building the core package:
npm install @gridstreak/core

# Or, if using a local path during development:
npm install file:./packages/gridstreak-core
```

### Step 2 — Import the engine

```typescript
import {
  generatePuzzle,
  validateMove,
  applyMove,
  checkRules,
  isSolved,
  isFailed,
  createHintState,
  getNextHint,
  advanceHint,
  applyHintReveal,
  getProgress,
  createStreakRecord,
  addStreakDay,
  saveStreakRecord,
  loadStreakRecord,
  computeStats,
  getTodayISO,
} from '@gridstreak/core';

import type {
  Difficulty,
  Puzzle,
  Grid,
  GameState,
  HintState,
  StreakRecord,
  StreakDay,
  MoveResult,
  RuleCheckResult,
} from '@gridstreak/core';
```

### Step 3 — Generate a daily puzzle

```typescript
const today = getTodayISO(); // "2025-01-15"
const puzzle: Puzzle = generatePuzzle(today, 'medium');

// puzzle contains:
//   - puzzle.rules       → array of Rule objects
//   - puzzle.initialGrid → the starting grid (some cells pre-filled)
//   - puzzle.solution    → the correct solution grid
//   - puzzle.config      → difficulty config (mistake budget, hint budget, etc.)
```

### Step 4 — Handle player moves

```typescript
function handleCellClick(row: number, col: number, currentGrid: Grid, puzzle: Puzzle): Grid {
  const cell = currentGrid.cells[row][col];
  if (cell.isFixed) return currentGrid; // pre-filled cells cannot be changed

  // Cycle: null → 1 → 0 → null
  let newValue: CellValue;
  if (cell.value === null) {
    newValue = 1;
  } else if (cell.value === 1) {
    newValue = 0;
  } else {
    // value is 0, cycle back to null (clear)
    return applyMove(currentGrid, row, col, 0 as CellValue);
  }

  // Validate the move
  const result: MoveResult = validateMove(puzzle, currentGrid, row, col, newValue);

  // Check if the move is correct
  if (!result.isCorrect) {
    // Increment mistake counter (host app responsibility)
    // Check game-over: isFailed(mistakes + 1, puzzle.config.maxMistakes)
  }

  // Apply the move immutably
  return applyMove(currentGrid, row, col, newValue);
}
```

### Step 5 — Check game state

```typescript
// Is the puzzle solved?
if (isSolved(puzzle, currentGrid)) {
  console.log('Puzzle solved!');
}

// Are all rules satisfied?
if (allRulesSatisfied(puzzle.rules, currentGrid)) {
  console.log('All rules satisfied!');
}

// Check individual rule results
const ruleResults: RuleCheckResult[] = checkRules(puzzle.rules, currentGrid);
for (const r of ruleResults) {
  if (!r.satisfied) {
    console.log(`Rule violated: ${r.explanation}`);
  }
}

// Progress percentage
const progress = getProgress(currentGrid); // 0–100
```

### Step 6 — Use the hint system

```typescript
// Create initial hint state
let hintState: HintState = createHintState(puzzle);

// Request the next hint
const hint = getNextHint(hintState, 'medium', mistakes);
if (hint) {
  console.log(`Hint (level ${hint.level}): ${hint.text}`);

  // Advance the hint state
  hintState = advanceHint(hintState);

  // If the hint reveals cells, apply them
  if (hint.revealedCells) {
    hintState = applyHintReveal(hintState, hint);
    // Host app should update the grid with revealed cell values
  }
}

// Check remaining hints
const remaining = getRemainingHints(hintState);
const total = getTotalHints(hintState);
```

### Step 7 — Track streaks

```typescript
// Load existing streak record (async, uses IndexedDB)
let record: StreakRecord | undefined = await loadStreakRecord();
if (!record) {
  record = createStreakRecord();
}

// After solving a puzzle, record the day
const day: StreakDay = {
  date: getTodayISO(),
  solved: true,
  mistakes: 2,
  hintsUsed: 1,
  timeSeconds: 120,
  difficulty: 'medium',
};
record = addStreakDay(record, day);

// Save back to IndexedDB (async)
await saveStreakRecord(record);

// Compute statistics
const stats: StreakStats = computeStats(record);
console.log(`Solve rate: ${stats.solveRate}%`);
console.log(`Current streak: ${stats.currentStreak} days`);

// Get heatmap data for the last 90 days
const heatmap = getLastNDaysHeatmap(record, 90);
```

### Step 8 — Build your UI

The core engine is **completely decoupled from any UI framework**. You can use:

- **React** — bind state to React hooks (`useState`, `useEffect`)
- **Vue** — use `ref()` / `reactive()` to hold engine state
- **Svelte** — use reactive statements
- **Vanilla JS** — update the DOM directly

Subscribe to state changes by calling engine functions and updating your UI layer accordingly. The engine functions are pure (except for IndexedDB operations) and return new objects rather than mutating inputs, making them easy to integrate with any reactive framework.

### Step 9 — (Optional) Use the observer pattern

The engine supports an event-based observer pattern for reactive updates:

```typescript
type EngineEvent =
  | { type: 'move'; grid: Grid; mistakes: number }
  | { type: 'hint'; hint: Hint; revealedCells: Set<string> }
  | { type: 'solved'; timeSeconds: number }
  | { type: 'failed'; timeSeconds: number }
  | { type: 'streakUpdated'; record: StreakRecord };

type EngineListener = (event: EngineEvent) => void;

// Host app subscribes to events
const listener: EngineListener = (event) => {
  switch (event.type) {
    case 'move':
      // Update grid display
      break;
    case 'solved':
      // Show celebration, update streak
      break;
    // ...
  }
};
```

## PWA

GridStreak is a Progressive Web App. Key features:

- **Offline caching** — Workbox precaches all production assets (HTML, JS, CSS, manifest)
- **Auto-update** — The service worker checks for updates and reloads when a new version is available
- **IndexedDB persistence** — Streak data survives page reloads and works fully offline
- **Standalone mode** — The web app manifest configures the app to launch in a standalone browser window

Install the PWA by opening the site in a supported browser (Chrome, Edge, Firefox) and using the "Install" prompt or "Add to Home Screen" on mobile.

## License

MIT
