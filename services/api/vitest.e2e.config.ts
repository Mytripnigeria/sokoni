import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

// End-to-end tests run the real Nest app against the sokoni_test database, one file at a time.
export default defineConfig({
  // SWC emits the decorator metadata Nest needs for constructor injection. esbuild does not.
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['test/e2e/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
