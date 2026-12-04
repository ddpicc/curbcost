// Single source of truth for the public origin. When the final domain is
// chosen, change PRODUCTION_URL here only; astro.config.mjs, src/lib/site.ts,
// robots.txt, canonical/OG tags, and scripts/verify-build.mjs all read it.
export const PRODUCTION_URL = 'https://foodtruckcosts.com';

export const SITE_URL = (process.env.PUBLIC_SITE_URL || PRODUCTION_URL).replace(/\/$/, '');
