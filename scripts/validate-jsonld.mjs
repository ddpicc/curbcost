import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
  );

// 404.html is noindex and carries no structured data by design.
const files = walk(DIST).filter(
  (file) =>
    file.endsWith('.html') &&
    !file.includes(`${path.sep}og${path.sep}`) &&
    path.basename(file) !== '404.html',
);
const errors = [];
const summary = [];
const absolute = (value) => typeof value === 'string' && /^https?:\/\//.test(value);

const check = (condition, message) => {
  if (!condition) errors.push(message);
};

const validate = (block, page) => {
  const type = Array.isArray(block['@type']) ? block['@type'].join(',') : block['@type'];
  check(block['@context'] === 'https://schema.org', `${page}: @context is not https://schema.org`);
  check(Boolean(type), `${page}: missing @type`);

  switch (type) {
    case 'WebApplication':
      check(Boolean(block.name), `${page}: WebApplication missing name`);
      check(absolute(block.url), `${page}: WebApplication url is not absolute`);
      check(Boolean(block.applicationCategory), `${page}: WebApplication missing applicationCategory`);
      check(Boolean(block.offers), `${page}: WebApplication missing offers`);
      break;
    case 'Organization':
      check(Boolean(block.name), `${page}: Organization missing name`);
      check(absolute(block.url), `${page}: Organization url is not absolute`);
      break;
    case 'WebSite':
      check(Boolean(block.name), `${page}: WebSite missing name`);
      check(absolute(block.url), `${page}: WebSite url is not absolute`);
      break;
    case 'Article':
      check(Boolean(block.headline), `${page}: Article missing headline`);
      check(Boolean(block.description), `${page}: Article missing description`);
      check(Boolean(block.datePublished), `${page}: Article missing datePublished`);
      check(Boolean(block.author), `${page}: Article missing author`);
      check(Boolean(block.publisher), `${page}: Article missing publisher`);
      check(Boolean(block.mainEntityOfPage), `${page}: Article missing mainEntityOfPage`);
      check(Array.isArray(block.image) && block.image.every(absolute), `${page}: Article image is not absolute`);
      break;
    case 'FAQPage':
      check(Array.isArray(block.mainEntity) && block.mainEntity.length >= 2, `${page}: FAQPage needs at least 2 questions`);
      for (const question of block.mainEntity ?? []) {
        check(question['@type'] === 'Question', `${page}: FAQPage entry is not a Question`);
        check(Boolean(question.name), `${page}: FAQ question missing name`);
        check(Boolean(question.acceptedAnswer?.text), `${page}: FAQ question missing acceptedAnswer`);
      }
      break;
    case 'Dataset':
      check(Boolean(block.name), `${page}: Dataset missing name`);
      check(block.temporalCoverage === '2026', `${page}: Dataset temporalCoverage is not 2026`);
      check(Boolean(block.license), `${page}: Dataset missing license`);
      check(Array.isArray(block.sourceOrganization) && block.sourceOrganization.length > 0, `${page}: Dataset missing sourceOrganization`);
      check(absolute(block.url), `${page}: Dataset url is not absolute`);
      break;
    case 'BreadcrumbList':
      check(Array.isArray(block.itemListElement) && block.itemListElement.length >= 2, `${page}: BreadcrumbList too short`);
      block.itemListElement?.forEach((item, i) => {
        check(item['@type'] === 'ListItem', `${page}: breadcrumb item is not a ListItem`);
        check(item.position === i + 1, `${page}: breadcrumb position mismatch`);
        check(Boolean(item.name), `${page}: breadcrumb item missing name`);
      });
      break;
    default:
      break;
  }
};

for (const file of files) {
  const rel = file.replace(`${DIST}${path.sep}`, '').replaceAll(path.sep, '/');
  const page = rel === 'index.html' ? '/' : rel.replace(/index\.html$/, '');
  const html = fs.readFileSync(file, 'utf8');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => match[1]);

  if (blocks.length === 0) {
    errors.push(`${page}: no JSON-LD blocks`);
    continue;
  }

  let types = [];
  for (const [i, raw] of blocks.entries()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => validate(item, page));
        types = types.concat(parsed.map((item) => item['@type']));
      } else {
        validate(parsed, page);
        types.push(parsed['@type']);
      }
    } catch (error) {
      errors.push(`${page}: block ${i + 1} is not valid JSON (${error.message})`);
    }
  }
  summary.push(`${page.padEnd(46)} ${blocks.length} block(s): ${types.join(', ')}`);
}

console.log('JSON-LD validation');
console.log('==================');
for (const line of summary) console.log(`  ${line}`);

if (errors.length > 0) {
  console.error(`\n${errors.length} error(s):`);
  for (const error of errors) console.error(`  ✗ ${error}`);
  process.exit(1);
}
console.log(`\nAll JSON-LD blocks parse and pass the local schema checks (${files.length} pages).`);
