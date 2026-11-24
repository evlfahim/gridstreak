import { describe, it, expect } from 'vitest'
import type {
  Difficulty,
  DifficultyConfig,
  GridSize,
  CellValue,
  Cell,
  Grid,
  RuleType,
  Rule,
  Puzzle,
  GameState,
  StreakDay,
  StreakRecord,
  Hint,
  HintState,
  EngineEvent,
  EngineListener,
} from './types'

describe('core/types', () => {
  it('defines Difficulty as a union of string literals', () => {
    const d1: Difficulty = 'easy'
    const d2: Difficulty = 'medium'
    const d3: Difficulty = 'hard'
    expect([d1, d2, d3]).toHaveLength(3)
  })

  it('defines GridSize with rows and cols', () => {
    const size: GridSize = { rows: 5, cols: 5 }
    expect(size.rows).toBe(5)
    expect(size.cols).toBe(5)
  })

  it('defines CellValue as 0 or 1', () => {
    const v0: CellValue = 0
    const v1: CellValue = 1
    expect(v0).toBe(0)
    expect(v1).toBe(1)
  })

  it('defines Cell with all required fields', () => {
    const cell: Cell = {
      row: 0,
      col: 0,
      value: 1,
      isFixed: true,
      isRevealed: false,
    }
    expect(cell.row).toBe(0)
    expect(cell.col).toBe(0)
    expect(cell.value).toBe(1)
    expect(cell.isFixed).toBe(true)
    expect(cell.isRevealed).toBe(false)
  })

  it('defines Grid with size, cells, and solution', () => {
    const grid: Grid = {
      size: { rows: 3, cols: 3 },
      cells: [
        [
          { row: 0, col: 0, value: 1, isFixed: true, isRevealed: false },
          { row: 0, col: 1, value: 0, isFixed: false, isRevealed: false },
          { row: 0, col: 2, value: null, isFixed: false, isRevealed: false },
        ],
        [
          { row: 1, col: 0, value: 0, isFixed: false, isRevealed: false },
          { row: 1, col: 1, value: 1, isFixed: true, isRevealed: false },
          { row: 1, col: 2, value: null, isFixed: false, isRevealed: false },
        ],
        [
          { row: 2, col: 0, value: null, isFixed: false, isRevealed: false },
          { row: 2, col: 1, value: null, isFixed: false, isRevealed: false },
          { row: 2, col: 2, value: 1, isFixed: true, isRevealed: false },
        ],
      ],
      solution: [
        [
          { row: 0, col: 0, value: 1, isFixed: true, isRevealed: false },
          { row: 0, col: 1, value: 0, isFixed: false, isRevealed: false },
          { row: 0, col: 2, value: 0, isFixed: false, isRevealed: false },
        ],
        [
          { row: 1, col: 0, value: 0, isFixed: false, isRevealed: false },
          { row: 1, col: 1, value: 1, isFixed: true, isRevealed: false },
          { row: 1, col: 2, value: 0, isFixed: false, isRevealed: false },
        ],
        [
          { row: 2, col: 0, value: 0, isFixed: false, isRevealed: false },
          { row: 2, col: 1, value: 0, isFixed: false, isRevealed: false },
          { row: 2, col: 2, value: 1, isFixed: true, isRevealed: false },
        ],
      ],
    }
    expect(grid.size.rows).toBe(3)
    expect(grid.size.cols).toBe(3)
    expect(grid.cells.length).toBe(3)
    expect(grid.cells[0].length).toBe(3)
    expect(grid.solution.length).toBe(3)
  })

  it('defines RuleType as a union of string literals', () => {
    const types: RuleType[] = [
      'row_sum',
      'col_sum',
      'no_adjacency',
      'pattern',
      'exclusion',
    ]
    expect(types).toHaveLength(5)
  })

  it('defines Rule with all required fields', () => {
    const rule: Rule = {
      id: 'rule-1',
      type: 'row_sum',
      description: 'Each row must contain exactly 3 filled cells.',
      constraints: { target: 3, rows: [0, 1, 2] },
      minDifficulty: 'easy',
    }
    expect(rule.id).toBe('rule-1')
    expect(rule.type).toBe('row_sum')
    expect(rule.description).toContain('row')
    expect(rule.minDifficulty).toBe('easy')
  })

  it('defines DifficultyConfig with all required fields', () => {
    const config: DifficultyConfig = {
      gridSize: { rows: 5, cols: 5 },
      maxMistakes: 3,
      ruleCount: 4,
      hintBudget: 3,
    }
    expect(config.gridSize.rows).toBe(5)
    expect(config.maxMistakes).toBe(3)
    expect(config.ruleCount).toBe(4)
    expect(config.hintBudget).toBe(3)
  })

  it('defines Puzzle with all required fields', () => {
    const puzzle: Puzzle = {
      id: 'puzzle-2026-01-01',
      date: '2026-01-01',
      difficulty: 'easy',
      gridSize: { rows: 5, cols: 5 },
      rules: [
        {
          id: 'r1',
          type: 'row_sum',
          description: 'Row sum rule.',
          constraints: { target: 3 },
          minDifficulty: 'easy',
        },
      ],
      solution: {
        size: { rows: 5, cols: 5 },
        cells: Array.from({ length: 5 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) => ({
            row: r,
            col: c,
            value: 0,
            isFixed: false,
            isRevealed: false,
          })),
        ),
        solution: Array.from({ length: 5 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) => ({
            row: r,
            col: c,
            value: 0,
            isFixed: false,
            isRevealed: false,
          })),
        ),
      },
      initialGrid: {
        size: { rows: 5, cols: 5 },
        cells: Array.from({ length: 5 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) => ({
            row: r,
            col: c,
            value: null,
            isFixed: false,
            isRevealed: false,
          })),
        ),
        solution: Array.from({ length: 5 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) => ({
            row: r,
            col: c,
            value: 0,
            isFixed: false,
            isRevealed: false,
          })),
        ),
      },
      config: {
        gridSize: { rows: 5, cols: 5 },
        maxMistakes: 3,
        ruleCount: 1,
        hintBudget: 3,
      },
    }
    expect(puzzle.id).toBe('puzzle-2026-01-01')
    expect(puzzle.date).toBe('2026-01-01')
    expect(puzzle.difficulty).toBe('easy')
    expect(puzzle.rules.length).toBe(1)
  })

  it('defines GameState with all required fields', () => {
    const puzzle: Puzzle = {
      id: 'puzzle-2026-01-01',
      date: '2026-01-01',
      difficulty: 'easy',
      gridSize: { rows: 3, cols: 3 },
      rules: [],
      solution: {
        size: { rows: 3, cols: 3 },
        cells: [],
        solution: [],
      },
      initialGrid: {
        size: { rows: 3, cols: 3 },
        cells: [],
        solution: [],
      },
      config: { gridSize: { rows: 3, cols: 3 }, maxMistakes: 3, ruleCount: 0, hintBudget: 3 },
    }
    const state: GameState = {
      puzzle,
      currentGrid: {
        size: { rows: 3, cols: 3 },
        cells: [],
        solution: [],
      },
      mistakes: 0,
      hintsUsed: 0,
      hintsAvailable: 3,
      isSolved: false,
      isFailed: false,
      startTime: Date.now(),
      lastMoveTime: Date.now(),
    }
    expect(state.mistakes).toBe(0)
    expect(state.isSolved).toBe(false)
    expect(state.isFailed).toBe(false)
    expect(typeof state.startTime).toBe('number')
  })

  it('defines StreakDay with all required fields', () => {
    const day: StreakDay = {
      date: '2026-01-01',
      solved: true,
      mistakes: 1,
      hintsUsed: 2,
      timeSeconds: 120,
      difficulty: 'easy',
    }
    expect(day.solved).toBe(true)
    expect(day.timeSeconds).toBe(120)
  })

  it('defines StreakRecord with all required fields', () => {
    const record: StreakRecord = {
      currentStreakStart: '2026-01-01',
      currentStreak: 5,
      longestStreak: 10,
      totalSolved: 20,
      totalAttempted: 25,
      history: {
        '2026-01-01': {
          date: '2026-01-01',
          solved: true,
          mistakes: 0,
          hintsUsed: 1,
          timeSeconds: 60,
          difficulty: 'easy',
        },
      },
    }
    expect(record.currentStreak).toBe(5)
    expect(record.longestStreak).toBe(10)
    expect(record.totalSolved).toBe(20)
    expect(Object.keys(record.history)).toHaveLength(1)
  })

  it('defines Hint with all required fields', () => {
    const hint: Hint = {
      id: 'hint-1',
      level: 1,
      text: 'Try filling cells in the top-left corner.',
      revealedCells: [[0, 0], [0, 1]],
    }
    expect(hint.level).toBe(1)
    expect(hint.revealedCells).toEqual([[0, 0], [0, 1]])
  })

  it('defines HintState with all required fields', () => {
    const hintState: HintState = {
      hints: [
        { id: 'h1', level: 1, text: 'General hint.', revealedCells: undefined },
        { id: 'h2', level: 2, text: 'Specific hint.', revealedCells: [[0, 0]] },
      ],
      nextIndex: 0,
      revealedCells: new Set<string>(),
    }
    expect(hintState.nextIndex).toBe(0)
    expect(hintState.revealedCells.size).toBe(0)
  })

  it('defines EngineEvent as a discriminated union', () => {
    const moveEvent: EngineEvent = {
      type: 'move',
      grid: {
        size: { rows: 3, cols: 3 },
        cells: [],
        solution: [],
      },
      mistakes: 1,
    }
    expect(moveEvent.type).toBe('move')

    const solvedEvent: EngineEvent = {
      type: 'solved',
      timeSeconds: 60,
    }
    expect(solvedEvent.type).toBe('solved')

    const failedEvent: EngineEvent = {
      type: 'failed',
      timeSeconds: 120,
    }
    expect(failedEvent.type).toBe('failed')

    const hintEvent: EngineEvent = {
      type: 'hint',
      hint: { id: 'h1', level: 1, text: 'Hint text.', revealedCells: undefined },
      revealedCells: new Set<string>(),
    }
    expect(hintEvent.type).toBe('hint')

    const streakEvent: EngineEvent = {
      type: 'streakUpdated',
      record: {
        currentStreak: 1,
        longestStreak: 1,
        totalSolved: 1,
        totalAttempted: 1,
        history: {},
      },
    }
    expect(streakEvent.type).toBe('streakUpdated')
  })

  it('defines EngineListener as a function type', () => {
    const listener: EngineListener = (event) => {
      switch (event.type) {
        case 'move':
          expect(event.mistakes).toBeTypeOf('number')
          break
        case 'solved':
          expect(event.timeSeconds).toBeTypeOf('number')
          break
        case 'failed':
          expect(event.timeSeconds).toBeTypeOf('number')
          break
        case 'hint':
          expect(event.hint.text).toBeTypeOf('string')
          break
        case 'streakUpdated':
          expect(event.record.currentStreak).toBeTypeOf('number')
          break
      }
    }
    expect(typeof listener).toBe('function')
  })
})
