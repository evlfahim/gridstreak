# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-11-24

### Added

- **Date-seeded deterministic puzzle generation** — puzzles are generated from a hash of the calendar date, ensuring every player sees the same daily challenge.
- **Three difficulty tiers** — Easy (4×4 grid, 3 rules, 5 mistakes), Medium (5×5, 4 rules, 3 mistakes), Hard (6×6, 5 rules, 2 mistakes).
- **Five rule types** — `row_sum`, `col_sum`, `no_adjacency`, `exclusion`, and `pattern` constraints.
- **Progressive hint system** — four levels of hints (rule reminders → row/column guidance → logical deductions → direct cell reveals), unlocked adaptively based on mistakes made.
- **Streak counter with calendar heatmap** — tracks consecutive daily solves, total stats, and renders a GitHub-style heatmap.
- **Offline-first PWA** — Workbox precaches all assets; IndexedDB persists streak data across sessions; works fully offline.
- **Modular core engine** (`@gridstreak/core`) — puzzle generation, validation, hints, and streak logic are fully isolated in a standalone package importable by any host app (React, Vue, Svelte, vanilla JS).
- **Observer pattern** — engine events (`move`, `hint`, `solved`, `failed`, `streakUpdated`) for reactive UI updates.
- **Vitest test suite** — 477 tests across 11 test files covering generator, validator, hints, streak, types, and React components.
- **Screenshots** — desktop and mobile mockups in `docs/screenshots/`.

[0.1.0]: https://github.com/owner/gridstreak/releases/tag/v0.1.0
