import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths also work under https://<user>.github.io/<repo>/.
  base: './',
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/**/*.test.ts'] },
});
