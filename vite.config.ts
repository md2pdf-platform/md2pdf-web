import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  resolve: {
    // The 'worker' export condition selects DOM-free builds for packages
    // that ship browser/worker variants (decode-named-character-reference,
    // hast-util-from-html-isomorphic). Without it the preview worker crashes
    // on `document is not defined` at module evaluation. In this dependency
    // tree the condition only affects those two packages, and their worker
    // builds are the universal defaults that work on the main thread too.
    conditions: ['worker'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'og-image.svg', 'static/og-img.png'],
      workbox: {
        // woff2 covers the KaTeX fonts: precaching them keeps math
        // rendering offline and lets exportHtml() fetch them for data-URI
        // embedding even without a network.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // The render worker inlines the whole markdown pipeline plus
        // mermaid (~3.6 MB) — workers cannot share lazy chunks with the
        // main bundle, so it must be precached whole for offline use.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        name: 'md2pdf – Markdown to PDF',
        short_name: 'md2pdf',
        description:
          'Offline Markdown to PDF: edit, preview and print to PDF in the browser',
        theme_color: '#1b1b1f',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '.',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
