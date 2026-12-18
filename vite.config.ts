import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// base: no GitHub Pages o site fica em /rotina-ferias/. A etapa deploy ajusta se o repositório mudar de nome.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/rotina-ferias/' : '/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon-32.png', 'icons/icon-180.png', 'icons/icon.svg'],
      manifest: {
        name: 'Gradus',
        short_name: 'Gradus',
        description: 'Rotina de férias: 91 dias, missões diárias, XP e Hard Mode.',
        lang: 'pt-BR',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B0B0B',
        theme_color: '#0B0B0B',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/design\.html$/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      input: { main: r('./index.html'), design: r('./design.html') },
    },
  },
}));
