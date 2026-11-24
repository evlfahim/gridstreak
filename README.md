# GridStreak

A browser-based daily logic puzzle game featuring date-seeded generation, adaptive difficulty, contextual hints, and a persistent streak system, all running offline with zero external dependencies.

## Features

- **Date-seeded deterministic puzzle generation** for consistent daily challenges
- **Three difficulty tiers** with adaptive rule complexity and grid size
- **Progressive hint system** that reveals clues based on mistakes and difficulty
- **Streak counter** with interactive calendar heatmap visualization
- **Offline-first PWA** with IndexedDB persistence and zero external dependencies
- **Modular architecture** with core engine isolated from UI for easy testing and plugin wrapping

## Stack

- TypeScript, Vite, React, Tailwind CSS, Vitest, idb, @vitejs/plugin-pwa

## Getting Started

### Prerequisites

- Node.js 22+
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

This will start the Vite development server on `http://localhost:5173`.

### Build

```bash
npm run build
```

This will create a production-ready build in the `dist/` directory.

### Preview

```bash
npm run preview
```

### Tests

```bash
npm test
```

## Architecture

### Core Engine (`src/core/`)

The core puzzle generation, validation, hint system, and streak logic are isolated in the `src/core/` directory:

- **`types.ts`** - TypeScript interfaces for Grid, Rule, Puzzle, and GameState
- **`generator.ts`** - Seeded PRNG and date-based puzzle generator
- **`validator.ts`** - Validation engine that checks moves against rules and solution
- **`hints.ts`** - Progressive hint system that adapts to difficulty and mistakes
- **`streak.ts`** - Streak tracking and heatmap data logic using IndexedDB

### UI Components (`src/components/`)

- **Grid** - Interactive puzzle grid
- **RuleCards** - Displays puzzle rules
- **HintButton** - Progressive hint system UI
- **StreakHeatmap** - Calendar heatmap visualization

### Plugin Usage

The core engine can be used as a standalone package. To use it in any host app (React, Vue, or vanilla JS):

```typescript
import { PuzzleEngine } from '@gridstreak/core'

const engine = new PuzzleEngine('2025-01-15')
engine.subscribe((state) => {
  console.log('Puzzle state:', state)
})
```

## PWA

GridStreak is a Progressive Web App that works offline. The service worker caches all assets and the puzzle data is persisted in IndexedDB.

## License

MIT
