import { defineConfig } from 'vite';

export default defineConfig({
  root: 'frontend',
  build: { outDir: '../dist', emptyOutDir: true },
  server: { proxy: { '/tools': 'http://localhost:3000', '/reset': 'http://localhost:3000' } },
});
