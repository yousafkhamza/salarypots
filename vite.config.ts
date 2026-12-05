import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// On GitHub Actions the repo name becomes the base path (https://<user>.github.io/<repo>/).
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.VITE_BASE ?? (repo ? `/${repo}/` : '/');
const owner = process.env.GITHUB_REPOSITORY?.split('/')[0]?.toLowerCase();

/** Absolute URL of the deployed site, used for canonical/OG tags, robots.txt and sitemap.xml. */
const siteUrl = (
  process.env.VITE_SITE_URL || (owner && repo ? `https://${owner}.github.io/${repo}/` : `http://localhost:4173${base}`)
).replace(/\/?$/, '/');

/** Fills __SITE_URL__ / __BUILD_DATE__ in index.html and writes robots.txt + sitemap.xml. */
function seo(): Plugin {
  const today = new Date().toISOString().slice(0, 10);
  return {
    name: 'salarypots-seo',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl).replaceAll('__BUILD_DATE__', today),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n` });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${siteUrl}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`,
      });
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    react(),
    seo(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png', 'og-image.png'],
      manifest: {
        id: './',
        name: 'SalaryPots — split your salary into pots',
        short_name: 'SalaryPots',
        description: 'Free, private salary splitter and budget planner. Split one salary into pots across all your bank accounts — works offline.',
        lang: 'en',
        dir: 'ltr',
        categories: ['finance', 'productivity', 'utilities'],
        theme_color: '#0f766e',
        background_color: '#f6f8f8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
});
