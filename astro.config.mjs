import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';

// SSR via Vercel adapter so /admin, /api, and the SSE /api/live/stream
// endpoint can read cookies and stream responses. Marketing pages should
// opt back into static rendering with `export const prerender = true`
// at the top of each .astro page.
export default defineConfig({
  site: 'https://www.model-pickleball.com',
  output: 'server',
  adapter: vercel({
    webAnalytics: { enabled: true },
  }),
  integrations: [react(), mdx(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  server: {
    port: 4321,
    host: true,
  },
});
