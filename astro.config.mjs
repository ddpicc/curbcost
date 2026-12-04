// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE_URL } from './site.config.mjs';

const site = SITE_URL;

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/og/') && !page.endsWith('/404/'),
      changefreq: 'monthly',
      lastmod: new Date('2026-12-03'),
    }),
  ],
  devToolbar: { enabled: false },
});
