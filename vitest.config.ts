import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    pool: 'vmThreads',
    poolOptions: {
      vmThreads: {
        isolate: false
      }
    }
  }
})
