// Fails the build when the home page prints a dollar amount that the cost
// model did not produce. Run after `astro build`, via `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { homePageFigures, HOME_INPUT } from '../src/lib/cost-math.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const homePath = path.join(root, 'dist', 'index.html');
const modelPath = path.join(root, 'data', 'cost-model.json');

if (!fs.existsSync(homePath)) {
  console.error('check-prices: dist/index.html is missing. Run `astro build` first.');
  process.exit(1);
}

const model = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
const { amounts, defaultScenario, scenarios } = homePageFigures(model);

const html = fs.readFileSync(homePath, 'utf8');
const amountPattern = /\$\s?([0-9][0-9,]*)(?:\.([0-9]+))?/g;
const found = new Map();
for (const match of html.matchAll(amountPattern)) {
  const value = Number(match[1].replaceAll(',', ''));
  if (!Number.isFinite(value)) continue;
  if (!found.has(value)) found.set(value, match[0].trim());
}

const unexpected = [...found.entries()].filter(([value]) => !amounts.has(Math.round(value)));
const missing = [];

// The default scenario must be the same figure in the lead, the static table,
// and the calculator. Count exact formatted occurrences for the low and high.
const fmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
for (const edge of [defaultScenario.total.low, defaultScenario.total.high]) {
  const text = fmt.format(edge);
  const count = html.split(text).length - 1;
  if (count < 3) missing.push(`${text} appears ${count} time(s), expected at least 3`);
}

const uiAmounts = [...amounts].sort((a, b) => a - b);

console.log('\nPrice check');
console.log('===========');
console.log(`  Home page dollar amounts found: ${found.size}`);
console.log(`  Amounts allowed by the cost model: ${uiAmounts.length}`);
console.log(`  Default scenario: ${fmt.format(scenarios[HOME_INPUT.path].total.low)}–${fmt.format(scenarios[HOME_INPUT.path].total.high)}`);

if (unexpected.length > 0) {
  console.error('\n  Amounts not produced by data/cost-model.json:');
  for (const [value, raw] of unexpected) console.error(`    ✗ ${raw} (${value})`);
}

if (missing.length > 0) {
  console.error('\n  Default range is not consistent across the page:');
  for (const line of missing) console.error(`    ✗ ${line}`);
}

if (unexpected.length > 0 || missing.length > 0) {
  console.error('\nPrice check failed.');
  process.exit(1);
}

console.log('\nAll home page amounts come from data/cost-model.json.');
