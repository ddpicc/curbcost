import { SITE_URL } from '../../site.config.mjs';

export const SITE = {
  name: 'CurbCost',
  legalName: 'CurbCost',
  tagline: 'Independent food truck cost research',
  description:
    'Estimate what it costs to start and run a food truck, and check mobile food permit fees state by state.',
  url: (import.meta.env.PUBLIC_SITE_URL || SITE_URL).replace(/\/$/, ''),
  // Empty until the domain mailbox is live. Pages render the address only
  // when this is set, so no placeholder can reach the public build.
  email: (import.meta.env.PUBLIC_CONTACT_EMAIL || '').trim(),
  lastUpdated: '2026-12-07',
  locale: 'en-US',
};

export const NAV = [
  { href: '/food-truck-startup-cost/', label: 'Startup costs' },
  { href: '/food-truck-permit-cost/', label: 'Permit costs' },
  { href: '/permits/arizona/', label: 'State guides' },
  { href: '/about/', label: 'About' },
];
