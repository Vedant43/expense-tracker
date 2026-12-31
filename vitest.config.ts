import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Password checks and database start-up are slow on a busy computer.
    testTimeout: 20_000,
    include: ['tests/**/*.test.{ts,tsx}'],
    globalSetup: 'tests/support/prepareEmptyDatabase.ts',
  },
});
