import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {defineConfig} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveSafeBasePath(): string {
  if (process.env.GITHUB_ACTIONS === 'true') {
    const ghRaw = (process.env.VITE_BASE_PATH || '').trim();
    const ghClean = ghRaw.replace(/^\/+|\/+$/g, '');
    if (!ghClean || /^[-_.~]+$/.test(ghClean) || /^(?:none|null|undefined|false|empty|n\/a|na)$/i.test(ghClean)) {
      return '/';
    }
    return ghRaw.startsWith('/') ? (ghRaw.endsWith('/') ? ghRaw : `${ghRaw}/`) : `/${ghClean}/`;
  }
  const raw = (process.env.VITE_BASE_PATH || '').trim().replace(/^['"]+|['"]+$/g, '').trim();
  const strippedSlashes = raw.replace(/^\/+|\/+$/g, '');
  if (
    !raw ||
    !strippedSlashes ||
    /^[-_.~—–]+$/.test(strippedSlashes) ||
    /^(?:none|null|undefined|false|empty|default|n\/a|na)$/i.test(strippedSlashes) ||
    /^https?:\/\//i.test(raw) ||
    raw.includes('github.io') ||
    /^PRIZEFORDICE/i.test(strippedSlashes) ||
    !/^[a-z0-9][a-z0-9/_-]*$/i.test(strippedSlashes)
  ) {
    return '/';
  }
  return `/${strippedSlashes}/`;
}

export default defineConfig(() => {
  return {
    base: resolveSafeBasePath(),
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        useCredentials: true,
        includeAssets: [
          'favicon.ico',
          'favicon-48x48.png',
          'favicon-96x96.png',
          'favicon-192x192.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'offline.html',
        ],
        manifest: {
          id: '/',
          name: 'PRIZE FOR DICE',
          short_name: 'PRIZE FOR DICE',
          description:
            'PRIZE FOR DICE - เว็บไซต์ที่จัดทำขึ้นเพื่อประชาสัมพันธ์ข่าวสาร ตารางงาน และผลงานของวง DICE เพื่อให้แฟนคลับและผู้ที่สนใจรู้จัก DICE มากขึ้น',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#900DEC',
          background_color: '#900DEC',
          lang: 'th',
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
        injectManifest: {
          rollupFormat: 'iife',
          globPatterns: [
            'assets/*.{js,css,woff,woff2}',
            'pwa-*.png',
            'apple-touch-icon.png',
            'favicon*.png',
            'favicon.ico',
            'offline.html',
          ],
          globIgnores: ['**/assets/aistudio/**', '**/uploads/**', '**/src/assets/**'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          enabled: false,
          type: 'module',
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
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
    optimizeDeps: {
      holdUntilCrawlEnd: true,
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'lucide-react',
        '@supabase/supabase-js',
        'firebase/app',
        'firebase/auth',
        'zustand',
      ],
    },
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/node_modules/three/')) return 'vendor-three';
            if (id.includes('/node_modules/motion/') || id.includes('/node_modules/framer-motion/')) {
              return 'vendor-motion';
            }
            if (id.includes('/node_modules/@supabase/')) return 'vendor-supabase';
            if (id.includes('/node_modules/firebase/') || id.includes('/node_modules/@firebase/')) {
              return 'vendor-firebase';
            }
            if (id.includes('/node_modules/lucide-react/')) return 'vendor-lucide';
            if (
              id.includes('/node_modules/react/') ||
              id.includes('/node_modules/react-dom/') ||
              id.includes('/node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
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
