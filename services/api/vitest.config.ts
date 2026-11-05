import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

// Unit tests: no database, no network.
export default defineConfig({
  // SWC emits the decorator metadata Nest needs for constructor injection. esbuild does not.
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['test/**/*.test.ts'],
    exclude: ['test/e2e/**', 'node_modules/**'],
  },
});
