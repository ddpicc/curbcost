// Dependency-free reader for data/permit-fees.csv, shared by the Astro config
// (which cannot import the TypeScript lib) and the build guards in scripts/.
// The CSV is the single source of truth for verification dates: nothing that
// ships should carry a hand-written "last updated" date.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PERMIT_FEES_CSV = path.join(HERE, '..', '..', 'data', 'permit-fees.csv');

/** Minimal RFC 4180 parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') inQuotes = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') field += char;
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
  }

  return rows;
}

/** Rows as objects keyed by the header, trimmed. */
export function parsePermitFees(text) {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const index = Object.fromEntries(header.map((name, i) => [name.trim(), i]));
  return rows.map((row) => {
    const record = {};
    for (const [name, i] of Object.entries(index)) record[name] = (row[i] ?? '').trim();
    return record;
  });
}

/**
 * Latest verified_date among rows marked verified, as an ISO `YYYY-MM-DD`
 * string, or null when no row is verified yet.
 */
export function latestVerifiedDateFromText(text) {
  const dates = parsePermitFees(text)
    .filter((row) => row.status === 'verified')
    .map((row) => row.verified_date)
    .filter(Boolean)
    .sort();
  return dates.at(-1) ?? null;
}

export function readLatestVerifiedDate(csvPath = PERMIT_FEES_CSV) {
  return latestVerifiedDateFromText(fs.readFileSync(csvPath, 'utf8'));
}
