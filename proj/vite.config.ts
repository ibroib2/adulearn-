import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['apple-touch-icon.png', 'logo.png'],
        manifest: {
          name: 'AduLearn Student LMS',
          short_name: 'AduLearn',
          description: 'Courses, GPA planner and study tools for students.',
          theme_color: '#4f46e5',
          background_color: '#0b0f19',
          display: 'standalone',
          start_url: '/',
          icons: [
            {src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png'},
            {src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png'},
            {src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
          runtimeCaching: [
            {
              // Public catalogue data: show last known copy when offline. Never cache auth/user/admin/payment calls.
              urlPattern: ({url}) => /^\/api\/(courses\/all|instructors|testimonials)/.test(url.pathname),
              handler: 'NetworkFirst',
              options: {cacheName: 'api-public', networkTimeoutSeconds: 5, expiration: {maxEntries: 30, maxAgeSeconds: 7 * 24 * 3600}},
            },
            {
              urlPattern: ({url}) => url.origin.includes('fonts.googleapis.com') || url.origin.includes('fonts.gstatic.com'),
              handler: 'StaleWhileRevalidate',
              options: {cacheName: 'google-fonts'},
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
