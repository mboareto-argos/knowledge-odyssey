import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

import pkg from './package.json' with { type: 'json' };

/**
 * Where the site is served from. The root everywhere (dev, tests, preview);
 * the deploy sets BASE_PATH=/knowledge-odyssey/ for GitHub Pages (ADR 0026).
 */
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  // Shown at the foot of the title screen.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    // An installable app that works offline (ADR 0026). Only in builds: the dev server has no service worker.
    VitePWA({
      // A new version waits until every tab of the app is closed, so an update never reloads a page mid-sentence.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-64.png'],
      manifest: {
        name: 'The Knowledge Odyssey',
        short_name: 'Odyssey',
        description: 'A pixel-art journey through Machine Learning: places to study, evidence to record and bosses to face.',
        lang: 'en',
        theme_color: '#0b0912',
        background_color: '#0b0912',
        display: 'standalone',
        orientation: 'any',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything the build makes, the room's chunk included: after the first visit the whole journey opens offline.
        globPatterns: ['**/*.{js,css,html,png,woff,woff2,opus}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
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
