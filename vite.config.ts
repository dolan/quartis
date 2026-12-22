import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built bundle works on any GitHub Pages subpath (/<repo>/) or custom domain
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
