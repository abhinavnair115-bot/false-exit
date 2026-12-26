import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100000,
    emptyOutDir: true
  },
  server: {
    port: 5173,
    host: true
  }
});
