/* frontend/vite.config.js */
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { visualizer } from 'rollup-plugin-visualizer';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/images': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      }
    }
  },
  resolve: {
    dedupe: ['react', 'react-dom']
  },
  optimizeDeps: {
    entries: [
      'index.html',
      'src/**/*.{js,jsx}'
    ],
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-router-dom',
      'react-helmet-async',
      '@react-oauth/google',
      'react-i18next',
      'i18next',
      'lucide-react',
      'zustand',
      'glisse'
    ]
  },
  plugins: [
    react(),
    // Mantenemos esto porque reduce el peso de las imágenes sin romper el código
    ViteImageOptimizer({
      test: /\.(jpe?g|png|gif|tiff|webp|svg|avif)$/i,
      svg: {
        multipass: true,
        plugins: [
          {
            name: 'preset-default',
            params: {
              overrides: {
                // Configuración por defecto
              },
            },
          },
          'removeDimensions',
        ],
      },
      png: { quality: 75 },
      jpeg: { quality: 75 },
      webp: { quality: 75, lossless: false },
    }),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        name: 'Pro Fitness Glass',
        short_name: 'Pro Fitness Glass',
        description: 'Tu compañero de fitness definitivo para registrar entrenamientos y progreso.',
        display: 'standalone',
        
        
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.webp',
            sizes: '192x192',
            type: 'image/webp',
          },
          {
            src: 'pwa-512x512.webp',
            sizes: '512x512',
            type: 'image/webp',
          },
          {
            src: 'pwa-512x512.webp',
            sizes: '512x512',
            type: 'image/webp',
            purpose: 'any maskable',
          },
        ],
      },
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      injectManifest: {
        globPatterns: [
          'index.html',
          'theme-init.js',
          'storage-bootstrap.js',
          'manifest.webmanifest',
          'favicon.ico',
          'logo.webp',
          'pwa-*.webp',
        ],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      devOptions: {
        enabled: false, // <-- APAGADO para evitar dolores de cabeza con la caché en móviles durante el desarrollo
        type: 'module',
      }
    }),
    visualizer({
      filename: 'stats.html',
      gzipSize: true,
      brotliSize: true,
    }),
    {
      name: 'non-blocking-splash-css',
      enforce: 'post',
      transformIndexHtml(html) {
        const releaseVersion = JSON.parse(
          readFileSync(new URL('./public/version.json', import.meta.url), 'utf8')
        ).version;
        const appVersionMeta = `<meta name="pfg-app-version" content="${String(releaseVersion).replace(/"/g, '&quot;')}">`;
        const storageBootstrap = `<script src="/storage-bootstrap.js"></script>`;

        // 1. Eliminar modulepreload pesados innecesarios en el arranque inicial
        let cleaned = html.replace(/<link\s+[^>]*rel=["']modulepreload["'][^>]*href=["'][^"']*vendor-recharts[^"']*["'][^>]*>\s*/gi, '');
        // 2. Iniciar descarga inmediata desde <head> sin bloquear el splash inline en 0ms:
        //    - modulepreload + script type="module" (diferido por spec) van en <head>
        //    - CSS mantiene <link rel="stylesheet"> al final de <body> para pintar el splash al instante,
        //      pero añade <link rel="preload" as="style"> en <head> para descargar en paralelo desde el byte 1
        const cssLinks = cleaned.match(/<link\s+[^>]*rel=["']stylesheet["'][^>]*>/gi) || [];
        const scriptTags = cleaned.match(/<script\s+type=["']module["'][^>]*><\/script>/gi) || [];
        const preloadLinks = cleaned.match(/<link\s+[^>]*rel=["']modulepreload["'][^>]*>/gi) || [];
        for (const tag of [...cssLinks, ...scriptTags, ...preloadLinks]) {
          cleaned = cleaned.replace(tag, '');
        }
        const cssPreloads = cssLinks
          .map((tag) => {
            const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
            return hrefMatch ? `<link rel="preload" as="style" crossorigin href="${hrefMatch[1]}">` : '';
          })
          .filter(Boolean);
        const injectedInHead = [appVersionMeta, ...cssPreloads, ...preloadLinks, ...scriptTags].join('\n  ');
        const injectedAtBodyEnd = [...cssLinks, storageBootstrap].join('\n  ');
        cleaned = cleaned.replace('</head>', `  ${injectedInHead}\n</head>`);
        return cleaned.replace('</body>', `  ${injectedAtBodyEnd}\n</body>`);
      },
    },
  ],
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 1500, 
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/') ||
              id.includes('/react-router') ||
              id.includes('/@remix-run/router') ||
              id.includes('/use-sync-external-store/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('/recharts/') || id.includes('/d3-')) {
              return 'vendor-recharts';
            }
            if (id.includes('/lucide-react/') || id.includes('/react-icons/') || id.includes('/@heroicons/')) {
              return 'vendor-icons';
            }
          }
        }
      }
    }
  },
});








