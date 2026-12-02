import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        artBible: resolve(import.meta.dirname, 'art.html'),
        style: resolve(import.meta.dirname, 'style.html'),
      },
    },
  },
  test: {
    environment: 'node',
  },
});
