import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/engine/test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60000,
  },
});
