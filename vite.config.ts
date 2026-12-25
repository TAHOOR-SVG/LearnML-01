import {execFileSync} from 'node:child_process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'learnbit-public-pages',
        apply: 'build',
        writeBundle() {
          execFileSync(process.execPath, ['--import','tsx','scripts/public-pages.tsx'], {stdio:'inherit'});
        },
      },
      VitePWA({
        registerType: 'prompt',
        devOptions: {
          enabled: false,
        },
        includeAssets: [
          'icon.svg',
          'favicon.png',
          'apple-touch-icon.png',
          'og-image.png',
          'google010f1391b082e7a5.html',
          'sitemap.xml',
          'robots.txt',
        ],
        manifest: {
          id: '/',
          name: 'Learnbit',
          short_name: 'Learnbit',
          description:
            'Master Machine Learning, bit by bit. Interactive lessons, visual experiments, no-code ML Studio, and Python labs.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait-primary',
          theme_color: '#6842FA',
          background_color: '#FCFAF6',
          lang: 'en',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          globIgnores: ['**/pyodide/**', '**/*.wasm', '**/models/**', '**/assets/aistudio/**'],
          navigateFallback: '/app-shell.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/\.netlify\//,
            /^\/__\/auth\//,
            /^\/admin(\/|$)/,
            /^\/google010f1391b082e7a5\.html$/,
            /^\/sitemap\.xml$/,
            /^\/robots\.txt$/,
          ],
          runtimeCaching: [
            {
              // Never cache backend APIs, Netlify Functions, Firebase Auth/Firestore, or Gemini
              urlPattern: ({url}) =>
                url.pathname.startsWith('/api/') ||
                url.pathname.startsWith('/.netlify/') ||
                /identitytoolkit|securetoken|firestore\.googleapis|firebaseio|generativelanguage/i.test(
                  url.hostname,
                ),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'learnbit-google-fonts-css',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'learnbit-google-fonts-files',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const publicDir = path.resolve(__dirname, 'public');
          if (fs.existsSync(publicDir)) {
            for (const file of ['robots.txt', 'google010f1391b082e7a5.html']) {
              const srcFile = path.resolve(publicDir, file);
              const destFile = path.resolve(distDir, file);
              if (fs.existsSync(srcFile)) {
                fs.copyFileSync(srcFile, destFile);
              }
            }
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/recharts/')) {
              return 'vendor-recharts';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
