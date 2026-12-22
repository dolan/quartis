import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base + docs/ outDir so GitHub Pages can publish directly from main /docs
  base: './',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: 5173,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
