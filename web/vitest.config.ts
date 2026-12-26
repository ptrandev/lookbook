import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      // Fallow reads coverage-final.json for its CRAP score.
      reporter: ['text-summary', 'json'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/**/*.test.{ts,tsx}', 'src/test-utils.tsx', 'src/lib/api-types.ts'],
      thresholds: {
        lines: 80,
        branches: 80,
        'src/{lib,hooks}/**': { lines: 85, branches: 85 },
      },
    },
  },
});
