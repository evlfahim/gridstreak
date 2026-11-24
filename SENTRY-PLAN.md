# GridStreak

> A browser-based daily logic puzzle game featuring date-seeded generation, adaptive difficulty, contextual hints, and a persistent streak system, all running offline with zero external dependencies.

Task: Puzzle game in the browser: daily generated logic puzzles with hints, difficulty levels and a streak counter #game #web

## Why it is better than what exists
- prathamsen2004/logic-looper (lacks structured hint system and difficulty tiers)
- AryanMashalkar/daily-puzzle-logic-game (missing offline support and core/UI separation)
- Balinti/daily-logic-puzzle-with-streak-rewards (over-relies on paid services like Supabase/Stripe)
- atharvanavgire10/PuzzleVerse--Daily-Logic-Puzzle-Engine (basic generation without deterministic daily seeding)

## Features
- Date-seeded deterministic puzzle generation for consistent daily challenges
- Three difficulty tiers with adaptive rule complexity and grid size
- Progressive hint system that reveals clues based on mistakes and difficulty
- Streak counter with interactive calendar heatmap visualization
- Offline-first PWA with IndexedDB persistence and zero external dependencies
- Modular architecture with core engine isolated from UI for easy testing and plugin wrapping

## Stack
TypeScript, Vite, React, Tailwind CSS, Vitest, idb, @vitejs/plugin-pwa

## Becoming a plugin
The core puzzle generation, validation, hint system, and streak logic are extracted into a standalone `@gridstreak/core` package with a clean public API. To use as a plugin, import the engine in any host app (React, Vue, or vanilla JS), instantiate it with a date string, and subscribe to state updates via a simple observer pattern. The UI package is decoupled and can be swapped or omitted entirely.

## Steps
- [x] 1. Scaffold Vite + React + TypeScript project, install Tailwind, PWA, Vitest, and idb, then verify setup with `npm test`.
- [x] 2. Define TypeScript interfaces for Grid, Rule, Puzzle, and GameState in `src/core/types.ts`.
- [x] 3. Implement a seeded PRNG and date-based puzzle generator in `src/core/generator.ts`, verified by `npm test`.
- [x] 4. Build the validation engine in `src/core/validator.ts` that checks moves against rules and solution, verified by `npm test`.
- [x] 5. Create the progressive hint system in `src/core/hints.ts` that adapts to difficulty and mistakes, verified by `npm test`.
- [x] 6. Implement streak tracking and heatmap data logic using IndexedDB in `src/core/streak.ts`, verified by `npm test`.
- [x] 7. Develop React UI components for the grid, rule cards, hint button, and streak heatmap modal, then verify with `npm run build`.
- [ ] 8. Configure the PWA service worker for offline caching and background sync, verified by `npm run build && ls dist/sw.js`.
- [ ] 9. Refactor the core engine into a standalone `@gridstreak/core` package with explicit barrel exports, verified by `npm test` in the package.
- [ ] 10. Update the main app to import from `@gridstreak/core` instead of local files, then verify functionality with `npm run dev`.
- [ ] 11. Write the final `README.md` containing run instructions, feature breakdown, and step-by-step plugin conversion guide, verified by `cat README.md`.
