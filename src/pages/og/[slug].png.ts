import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { ogEntries, type OgEntry } from '../../lib/og';

export const prerender = true;

export const getStaticPaths: GetStaticPaths = () =>
  ogEntries.map((entry) => ({ params: { slug: entry.slug }, props: { entry } }));

const escapeXml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const wrap = (text: string, maxChars: number, maxLines = 3) => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
};

const svg = (entry: OgEntry) => {
  const lines = wrap(entry.title, 27, 3);
  const startY = lines.length === 1 ? 300 : lines.length === 2 ? 270 : 238;
  const title = lines
    .map((line, i) => `<tspan x="84" y="${startY + i * 82}">${escapeXml(line)}</tspan>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M60 0H0V60" fill="none" stroke="#ffffff" stroke-opacity="0.055" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="82%" cy="18%" r="62%">
      <stop offset="0%" stop-color="#c2410c" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#c2410c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#1c1917"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="0" y="0" width="12" height="630" fill="#c2410c"/>
  <rect x="84" y="72" width="48" height="48" rx="10" fill="#c2410c"/>
  <text x="108" y="106" font-family="ui-monospace, Menlo, monospace" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle" letter-spacing="-1">CC</text>
  <text x="150" y="104" font-family="Georgia, 'Times New Roman', serif" font-size="30" font-weight="600" fill="#fafaf9">CurbCost</text>
  <text x="84" y="176" font-family="ui-monospace, Menlo, monospace" font-size="18" letter-spacing="4" fill="#a8a29e">${escapeXml(entry.kicker.toUpperCase())}</text>
  <text font-family="Georgia, 'Times New Roman', serif" font-size="70" font-weight="600" fill="#fafaf9" letter-spacing="-2">${title}</text>
  <rect x="84" y="536" width="56" height="3" fill="#c2410c"/>
  <text x="84" y="580" font-family="ui-monospace, Menlo, monospace" font-size="17" letter-spacing="1.5" fill="#a8a29e">CURBCOST.COM</text>
  <text x="1116" y="580" font-family="ui-monospace, Menlo, monospace" font-size="17" letter-spacing="1.5" fill="#a8a29e" text-anchor="end">2026 COST INDEX</text>
</svg>`;
};

export const GET: APIRoute = async ({ props }) => {
  const entry = (props as { entry: OgEntry }).entry;
  const png = await sharp(Buffer.from(svg(entry)))
    .png({ compressionLevel: 9 })
    .toBuffer();

  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
