/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { publicApiPattern } from './src/utils/apiCache.ts';

export default defineConfig(({ mode }) => {
  const isTest = mode === 'test';

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Tests don't need a service worker or a bundle report (and have no VITE_API_URL)
      !isTest &&
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['favicon.svg'],
          manifest: {
            name: 'Booking — бронювання ресурсів',
            short_name: 'Booking',
            description: 'Бронювання спільних ресурсів: перегляд, пошук і керування бронюваннями.',
            lang: 'uk',
            start_url: '/',
            display: 'standalone',
            theme_color: '#2563eb',
            background_color: '#ffffff',
            icons: [
              { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
              { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
              { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
              {
                src: 'maskable-icon-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
              },
            ],
          },
          workbox: {
            // The app shell opens on any address, also offline
            navigateFallback: 'index.html',
            runtimeCaching: [
              {
                // Only GET requests are matched: changes are never cached or replayed
                urlPattern: publicApiPattern(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL),
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'public-api',
                  networkTimeoutSeconds: 5,
                  expiration: { maxEntries: 50, maxAgeSeconds: 5 * 60 },
                },
              },
            ],
          },
        }),
      // `npm run build` writes stats.html: what each chunk is made of, with gzip sizes
      !isTest && visualizer({ filename: 'stats.html', gzipSize: true }),
    ],
    // Makes the "@/" alias from tsconfig.app.json work in Vite too
    resolve: { tsconfigPaths: true },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      clearMocks: true,
    },
  };
});
