import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { SITE_URL } from '../site.config.mjs';
import { readLatestVerifiedDate } from '../src/lib/permit-fees-csv.mjs';

const DIST = 'dist';

const SITE = SITE_URL;
const EXPECTED_PAGES = [
  '/',
  '/food-truck-permit-cost/',
  '/food-truck-startup-cost/',
  '/permits/arizona/',
  '/permits/texas/',
  '/permits/florida/',
  '/permits/new-york/',
  '/permits/california/',
  '/permits/washington/',
  '/permits/illinois/',
  '/permits/pennsylvania/',
  '/permits/michigan/',
  '/permits/north-carolina/',
  '/permits/georgia/',
  '/permits/ohio/',
  '/permits/colorado/',
  '/permits/virginia/',
  '/permits/tennessee/',
  '/permits/connecticut/',
  '/permits/massachusetts/',
  '/permits/minnesota/',
  '/permits/missouri/',
  '/permits/oregon/',
  '/permits/maryland/',
  '/permits/new-jersey/',
  '/permits/indiana/',
  '/permits/kentucky/',
  '/permits/south-carolina/',
  '/permits/oklahoma/',
  '/permits/utah/',
  '/permits/alabama/',
  '/permits/louisiana/',
  '/permits/nevada/',
  '/permits/iowa/',
  '/permits/arkansas/',
  '/permits/mississippi/',
  '/permits/new-mexico/',
  '/permits/wyoming/',
  '/permits/wisconsin/',
  '/permits/maine/',
  '/permits/new-hampshire/',
  '/permits/delaware/',
  '/permits/arizona/phoenix/',
  '/permits/arizona/mesa/',
  '/permits/arizona/maricopa-county/',
  '/about/',
  '/contact/',
  '/privacy/',
  '/affiliate-disclosure/',
];

const failures = [];
const notes = [];
const fail = (message) => failures.push(message);
const pass = (message) => notes.push(message);

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
  );

const decode = (value) =>
  value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");

const htmlFiles = walk(DIST).filter((file) => file.endsWith('.html'));
const pageFiles = htmlFiles.filter(
  (file) => !file.includes(`${path.sep}og${path.sep}`) && path.basename(file) !== '404.html',
);

const routeFor = (file) => {
  const rel = path.relative(DIST, file).replaceAll(path.sep, '/');
  if (rel === 'index.html') return '/';
  return `/${rel.replace(/index\.html$/, '')}`;
};

if (pageFiles.length !== EXPECTED_PAGES.length) {
  fail(`Expected ${EXPECTED_PAGES.length} HTML pages, found ${pageFiles.length}`);
} else {
  pass(`${pageFiles.length} HTML pages built`);
}

const routes = new Set(pageFiles.map(routeFor));
for (const expected of EXPECTED_PAGES) {
  if (!routes.has(expected)) fail(`Missing page: ${expected}`);
}

for (const file of pageFiles) {
  const route = routeFor(file);
  const html = fs.readFileSync(file, 'utf8');

  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/);
  const title = titleMatch ? decode(titleMatch[1]).trim() : '';
  if (!title) fail(`${route}: missing title`);
  else if (title.length > 60) fail(`${route}: title is ${title.length} chars (max 60): ${title}`);

  const description = decode((html.match(/<meta name="description" content="([\s\S]*?)"/) || [])[1] || '').trim();
  if (description.length < 140 || description.length > 160) {
    fail(`${route}: description is ${description.length} chars (need 140–160)`);
  }

  const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || '';
  const expectedCanonical = new URL(route, SITE).href;
  if (canonical !== expectedCanonical) fail(`${route}: canonical ${canonical} != ${expectedCanonical}`);

  if (!/<html lang="en-US">/.test(html)) fail(`${route}: missing lang="en-US"`);

  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  if (h1Count !== 1) fail(`${route}: ${h1Count} H1 elements (need exactly 1)`);

  const ogImage = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || '';
  if (!ogImage.startsWith(`${SITE}/og/`) || !ogImage.endsWith('.png')) {
    fail(`${route}: og:image is not an absolute PNG under /og/`);
  } else {
    const local = path.join(DIST, new URL(ogImage).pathname);
    if (!fs.existsSync(local)) fail(`${route}: og:image file missing at ${local}`);
  }

  for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(block[1]);
    } catch (error) {
      fail(`${route}: invalid JSON-LD (${error.message})`);
    }
  }

  if (/<img[^>]+src="https?:\/\//i.test(html)) fail(`${route}: external image request found`);
  if (/<script[^>]+src="https?:\/\//i.test(html)) fail(`${route}: external script found`);
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html)) fail(`${route}: web font request found`);
}

if (pageFiles.length > 0) pass('All pages checked for title, description, canonical, H1, OG, JSON-LD, and external requests');

// No build artifact may leak a dev origin or the old preview host.
const FORBIDDEN_HOSTS = ['localhost', 'curbcost.pages.dev'];

// 404 page: must exist on disk so Cloudflare Pages can serve a real 404.
const notFoundPath = path.join(DIST, '404.html');
if (!fs.existsSync(notFoundPath)) {
  fail('dist/404.html is missing');
} else {
  const notFound = fs.readFileSync(notFoundPath, 'utf8');
  if (!notFound.includes('Page not found')) fail('404 page is missing its heading');
  if (!/name="robots" content="noindex/.test(notFound)) fail('404 page is not noindex');
  if (!notFound.includes('href="/"')) fail('404 page has no link home');
  if (!notFound.includes('href="/food-truck-permit-cost/"')) fail('404 page has no link to permit costs');
  const staleHosts = FORBIDDEN_HOSTS.filter((host) => notFound.includes(host));
  if (staleHosts.length > 0) fail(`404 page contains ${staleHosts.join(', ')}`);
  else pass('404.html exists, is noindex, and links home and to permit costs');
}

// No placeholder identity may ship: .example is a reserved TLD and example.com
// is reserved for docs, so either one in a contact field tells crawlers the
// details are fake.
const PLACEHOLDER_PATTERNS = [
  [/\.example\b/i, '.example (reserved TLD)'],
  [/example\.com/i, 'example.com'],
  [/\bTODO\b/, 'TODO marker'],
];

const textOutputs = walk(DIST).filter((file) => /\.(html|xml|txt)$/.test(file));
for (const file of textOutputs) {
  const body = fs.readFileSync(file, 'utf8');
  for (const host of FORBIDDEN_HOSTS) {
    if (body.includes(host)) fail(`${path.relative(DIST, file)} contains ${host}`);
  }
  for (const [pattern, label] of PLACEHOLDER_PATTERNS) {
    const hit = body.match(pattern);
    if (hit) fail(`${path.relative(DIST, file)} contains placeholder ${label}: ${hit[0]}`);
  }
}

// Permit table rows
const permitHtml = fs.readFileSync(path.join(DIST, 'food-truck-permit-cost', 'index.html'), 'utf8');
const permitRows = (permitHtml.match(/<tr\s+data-row/g) || []).length;
if (permitRows !== 51) fail(`Permit table has ${permitRows} rows (expected 51)`);
else pass('Permit table renders 51 rows (50 states + DC)');

if (!permitHtml.includes('Verifying')) fail('Permit table is missing the Verifying badge');
if (!permitHtml.includes('—')) fail('Permit table is missing the em-dash placeholder');

// Sitemap
const sitemapPath = path.join(DIST, 'sitemap-0.xml');
if (!fs.existsSync(sitemapPath)) {
  fail('sitemap-0.xml missing');
} else {
  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  if (locs.length !== EXPECTED_PAGES.length) {
    fail(`Sitemap has ${locs.length} URLs (expected ${EXPECTED_PAGES.length})`);
  }
  for (const expected of EXPECTED_PAGES) {
    const absolute = new URL(expected, SITE).href;
    if (!locs.includes(absolute)) fail(`Sitemap missing ${absolute}`);
  }
  if (locs.some((loc) => loc.includes('/og/'))) fail('Sitemap contains OG images');
  if (locs.length === EXPECTED_PAGES.length) pass(`${locs.length} URLs in sitemap`);

  // Sitemap dates must equal the newest verified_date in the CSV; a hand-typed
  // lastmod silently goes stale every time a state is verified.
  const csvLatest = readLatestVerifiedDate();
  const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((match) => match[1]);
  if (!csvLatest) {
    if (lastmods.length > 0) fail('Sitemap carries lastmod values but no CSV row is verified');
  } else if (lastmods.length === 0) {
    fail(`Sitemap has no lastmod values (CSV latest verified_date is ${csvLatest})`);
  } else {
    const expected = new Date(csvLatest).toISOString();
    const wrong = lastmods.filter((value) => value !== expected);
    if (wrong.length > 0) {
      fail(`Sitemap lastmod ${wrong[0]} != CSV latest verified_date ${expected} (${wrong.length}/${lastmods.length} entries)`);
    } else {
      pass(`Sitemap lastmod matches the CSV latest verified_date (${expected})`);
    }
  }
}

// robots.txt
const robotsPath = path.join(DIST, 'robots.txt');
if (!fs.existsSync(robotsPath)) {
  fail('robots.txt missing');
} else {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  if (!robots.includes('Allow: /')) fail('robots.txt does not allow crawling');
  if (!robots.includes(`Sitemap: ${SITE}/sitemap-index.xml`)) fail('robots.txt sitemap URL is wrong');
  else pass('robots.txt allows crawling and points to sitemap');
}

// Calculator static fallback and bundle size
const home = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
if (!home.includes('Four ways in, four different budgets')) fail('Homepage static cost table missing');
if (!home.includes('id="cost-ranges"')) fail('Homepage no-JS cost range section missing');
if (!home.includes('What a food truck')) fail('Homepage article copy missing');
else pass('Homepage static cost table and article copy present without JS');

// Organization nodes must not advertise a contact address until a real mailbox
// exists; a placeholder in JSON-LD is worse than no email at all.
const collectOrgEmails = (node, hits = []) => {
  if (Array.isArray(node)) {
    for (const item of node) collectOrgEmails(item, hits);
    return hits;
  }
  if (node && typeof node === 'object') {
    if (node['@type'] === 'Organization' && 'email' in node) hits.push(node.email);
    for (const value of Object.values(node)) collectOrgEmails(value, hits);
  }
  return hits;
};
const homeJsonLd = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
  (block) => {
    try {
      return JSON.parse(block[1]);
    } catch {
      return null;
    }
  },
);
const orgEmails = homeJsonLd.flatMap((node) => collectOrgEmails(node));
if (orgEmails.length > 0) fail(`Homepage Organization JSON-LD exposes email: ${orgEmails.join(', ')}`);
else pass('Homepage Organization JSON-LD carries no email field');

const astroDir = path.join(DIST, '_astro');
const calcFile = fs.existsSync(astroDir)
  ? fs.readdirSync(astroDir).find((name) => name.startsWith('calculator-client.') && name.endsWith('.js'))
  : null;
if (!calcFile) {
  fail('calculator-client bundle not found');
} else {
  const source = fs.readFileSync(path.join(astroDir, calcFile));
  const gzip = zlib.gzipSync(source, { level: 9 }).length;
  if (gzip > 15 * 1024) fail(`Calculator bundle is ${(gzip / 1024).toFixed(1)} KB gzip (limit 15 KB)`);
  else pass(`Calculator bundle ${(gzip / 1024).toFixed(1)} KB gzip`);
}

// CSV integrity: every non-pending row needs a source and date
const csv = fs.readFileSync(path.join('data', 'permit-fees.csv'), 'utf8');
const parseCsvLine = (line) => {
  const values = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      values.push(field);
      field = '';
    } else field += char;
  }
  values.push(field);
  return values;
};

const [csvHeader, ...csvRows] = csv.trim().split(/\r?\n/);
const columns = parseCsvLine(csvHeader);
const index = Object.fromEntries(columns.map((name, i) => [name, i]));
let verifiedRows = 0;
for (const line of csvRows) {
  const row = parseCsvLine(line);
  if (row[index.status] === 'verified') {
    verifiedRows += 1;
    if (!row[index.source_url]?.trim()) fail(`CSV ${row[0]}: verified row has no source_url`);
    if (!row[index.verified_date]?.trim()) fail(`CSV ${row[0]}: verified row has no verified_date`);
    if (row[index.state_fee_usd]?.trim() && Number.isNaN(Number(row[index.state_fee_usd]))) {
      fail(`CSV ${row[0]}: state_fee_usd is not numeric`);
    }
  }
  if (row.length !== columns.length) fail(`CSV ${row[0]}: ${row.length} columns, expected ${columns.length}`);
}
pass(`CSV integrity: ${csvRows.length} rows, ${verifiedRows} verified, all sourced`);

// The homepage states how many state fee schedules are verified. That sentence
// must come from permitStats, never a hard-coded number, so it cannot drift as
// rows are verified. Compare what shipped against the CSV.
const homeVerified = home.match(/([\d,]+)\s+state fee schedules verified/);
if (!homeVerified) {
  fail('Homepage is missing the "state fee schedules verified" count');
} else {
  const shown = Number(homeVerified[1].replaceAll(',', ''));
  if (shown !== verifiedRows) {
    fail(`Homepage says ${shown} state fee schedules verified but the CSV has ${verifiedRows} verified rows`);
  } else {
    pass(`Homepage verified count matches the CSV (${verifiedRows})`);
  }
}

console.log('\nBuild verification');
console.log('==================');
for (const note of notes) console.log(`  ✓ ${note}`);
for (const failure of failures) console.log(`  ✗ ${failure}`);

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll checks passed.');
