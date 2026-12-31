import icons from 'unplugin-icons/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [icons({ compiler: 'jsx', jsx: 'react' })],
  test: {
    // Each file starts its own database, and too many at once run out of memory.
    maxWorkers: 4,
    // Password checks and database start-up are slow on a busy computer.
    testTimeout: 20_000,
    include: ['tests/**/*.test.{ts,tsx}'],
    globalSetup: 'tests/support/prepareEmptyDatabase.ts',
  },
});
