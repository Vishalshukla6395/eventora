import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['apps/api/tests/**/*.test.js', 'packages/shared/**/*.test.js'],
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 180000,
    setupFiles: ['./apps/api/tests/setup.js'],
  },
});
