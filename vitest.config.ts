import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/**/*.{test,spec}.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/*.d.ts', '**/test/**'],
    },
  },
  resolve: {
    alias: {
      '@lytics/playwright-annotations': resolve(__dirname, 'packages/annotations/src'),
      '@lytics/playwright-reporter': resolve(__dirname, 'packages/reporter/src'),
      '@lytics/playwright-adapters': resolve(__dirname, 'packages/adapters/src'),
      '@lytics/playwright-adapters-internal': resolve(__dirname, 'packages/adapters-internal/src'),
      '@lytics/playwright-journey': resolve(__dirname, 'packages/journey/src'),
    },
  },
});