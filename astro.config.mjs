// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE_URL } from './site.config.mjs';
import { readLatestVerifiedDate } from './src/lib/permit-fees-csv.mjs';

const site = SITE_URL;
// Newest verified_date in data/permit-fees.csv, so sitemap dates follow the data.
const lastVerified = readLatestVerifiedDate();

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
      // Omitted when no row is verified yet, rather than inventing a date.
      ...(lastVerified ? { lastmod: new Date(lastVerified) } : {}),
    }),
  ],
  devToolbar: { enabled: false },
});
