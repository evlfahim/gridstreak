import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    include: ['src/**/*.test.ts', 'packages/gridstreak-core/src/**/*.test.ts'],
    // Child processes are the most robust pool in containers; worker/vm
    // threads were observed to hang on startup.
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    watch: false,
    testTimeout: 10000,
  },
})
