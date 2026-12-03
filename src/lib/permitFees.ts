import fs from 'node:fs';
import path from 'node:path';

export type PermitStatus = 'verified' | 'pending';

export interface PermitFeeRow {
  state: string;
  state_abbr: string;
  agency_name: string;
  agency_url: string;
  state_fee_usd: number | null;
  local_fee_note: string;
  renewal_period: string;
  processing_time_days: number | null;
  source_url: string;
  verified_date: string;
  status: PermitStatus;
}

/** Minimal RFC 4180 parser: handles quoted fields, escaped quotes, CRLF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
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

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
  }

  return rows;
}

const filePath = path.join(process.cwd(), 'data', 'permit-fees.csv');
const raw = fs.readFileSync(filePath, 'utf8');
const [header, ...rows] = parseCsv(raw);

const index = Object.fromEntries(header.map((name, i) => [name.trim(), i]));

const emptyToNull = (value: string | undefined) => {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? null : trimmed;
};

export const permitFees: PermitFeeRow[] = rows
  .map((row) => {
    const fee = emptyToNull(row[index.state_fee_usd]);
    const processing = emptyToNull(row[index.processing_time_days]);
    return {
      state: row[index.state].trim(),
      state_abbr: row[index.state_abbr].trim(),
      agency_name: (row[index.agency_name] ?? '').trim(),
      agency_url: (row[index.agency_url] ?? '').trim(),
      state_fee_usd: fee === null ? null : Number(fee),
      local_fee_note: (row[index.local_fee_note] ?? '').trim(),
      renewal_period: (row[index.renewal_period] ?? '').trim(),
      processing_time_days: processing === null ? null : Number(processing),
      source_url: (row[index.source_url] ?? '').trim(),
      verified_date: (row[index.verified_date] ?? '').trim(),
      status: ((row[index.status] ?? 'pending').trim() as PermitStatus) || 'pending',
    };
  })
  .sort((a, b) => a.state.localeCompare(b.state));

export const verifiedPermitFees = permitFees.filter((row) => row.status === 'verified');

export const permitStats = {
  total: permitFees.length,
  verified: verifiedPermitFees.length,
  pending: permitFees.filter((row) => row.status === 'pending').length,
  lastVerified: verifiedPermitFees
    .map((row) => row.verified_date)
    .filter(Boolean)
    .sort()
    .at(-1) ?? null,
};
