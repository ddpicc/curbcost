# CurbCost — food truck cost calculator and permit index

**Live:** https://foodtruckcosts.com  
**Repository:** https://github.com/ddpicc/curbcost

A 14-page static site about what it costs to start a food truck in the United States. The two core assets are a startup cost calculator on the home page and a 50-state (plus DC) permit fee table with official sources and verification dates.

Built with Astro 5, hand-written CSS, and one small vanilla TypeScript module. No UI framework, no CSS framework, no web fonts, no analytics, no third-party images.

## Quick start

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # builds dist/ and runs the build verification script
npm run preview      # serve the production build locally
npm run validate     # validate every JSON-LD block in dist/
```

The production origin lives in `site.config.mjs` (`https://foodtruckcosts.com`). Canonical URLs, sitemap, robots.txt, JSON-LD, and `og:image` all derive from it. `PUBLIC_SITE_URL` can override it for a one-off build:

```bash
PUBLIC_SITE_URL=https://foodtruckcosts.com npm run build
```

Optional contact address (defaults to a placeholder):

```bash
PUBLIC_CONTACT_EMAIL=hello@your-domain.com npm run build
```

## Pages (14)

| URL | Purpose |
| --- | --- |
| `/` | Calculator, cost ranges, three build routes, cost components, FAQ |
| `/food-truck-permit-cost/` | Sortable/filterable 51-row permit table, fee layers, method |
| `/food-truck-startup-cost/` | Full startup cost breakdown, scenarios, working capital |
| `/permits/arizona/` | State guide, county + city permit order |
| `/permits/texas/` | DSHS statewide mobile food vendor license |
| `/permits/florida/` | DBPR mobile food dispensing vehicle license |
| `/permits/new-york/` | NYC vs. county-issued permits outside NYC |
| `/permits/arizona/phoenix/` | City mobile food vending license |
| `/permits/arizona/mesa/` | City mobile food vendor license |
| `/permits/arizona/maricopa-county/` | County food permit by type |
| `/about/` | Who runs the site, method, funding |
| `/contact/` | Email correction channel |
| `/privacy/` | No-tracking privacy statement |
| `/affiliate-disclosure/` | Affiliate policy and current status |

## Project layout

```text
data/
  permit-fees.csv        # 51 rows; source + verified_date required for verified rows
  cost-model.json        # calculator assumptions, each with source + estimate:true
src/
  components/            # CostCalculator, PermitTable, AffiliateSlot, SourceLink, ...
  config/affiliates.ts   # empty slots by default; URL comes from config only
  layouts/BaseLayout.astro
  lib/                   # calculator model, CSV loader, SEO/JSON-LD helpers
  pages/                 # 14 page routes + /og/[slug].png + /robots.txt
  scripts/               # lazy-loaded calculator and permit-table enhancements
  styles/global.css      # design tokens and all layout/component styles
scripts/
  verify-build.mjs       # build acceptance checks
  validate-jsonld.mjs    # JSON-LD parsing and schema checks
```

## Adding or correcting permit data

`data/permit-fees.csv` has 11 columns:

```
state,state_abbr,agency_name,agency_url,state_fee_usd,local_fee_note,
renewal_period,processing_time_days,source_url,verified_date,status
```

Rules:

1. Do not fill a fee from memory, a blog, or another directory.
2. Open the official government page yourself.
3. Fill the fee, `source_url`, and `verified_date` (ISO `YYYY-MM-DD`).
4. Set `status` to `verified`. Leave `state_fee_usd` empty when the state does not issue a statewide license and explain the local scope in `local_fee_note`.
5. If you cannot verify the figure, leave the row `pending`. The UI renders `—` and a `Verifying` badge. That is the correct state, not a failure.

`npm run build` fails if a `verified` row is missing a source or date, or if the row count is not 51.

Every number in `data/cost-model.json` carries a `source` object and `estimate: true`. Where a state has a verified range, the calculator uses it; otherwise it uses the national median and says so in the UI.

## Calculator

- Vanilla TypeScript, dynamically imported on idle; ~4.7 KB gzip.
- Inputs: build route, unit type, menu, state, commissary access.
- Updates immediately; no submit button.
- State is stored in the URL (`?p=used&u=truck&c=taco&s=AZ&m=0`) and restored on load.
- No input is uploaded. All math is local.
- With JavaScript disabled, the server-rendered default estimate, static cost table, and full article remain readable.

## Affiliate slots

Edit `src/config/affiliates.ts`. A slot renders only when both `name` and `url` are non-empty. When active it renders an `Ad` label and a link with `rel="sponsored nofollow noopener noreferrer"`. URLs are never hard-coded in pages.

## SEO and OG images

- `<title>`, meta description, canonical, OG/Twitter tags, and one H1 per page.
- JSON-LD: `WebApplication` + `Organization` + `WebSite` on the home page, `Article` + `FAQPage` + `BreadcrumbList` on guides, `Dataset` + `BreadcrumbList` on the permit table, `Article` + `BreadcrumbList` on state/city pages.
- `src/pages/og/[slug].png.ts` generates 14 PNGs (1200×630) at build time with Sharp.
- `sitemap-index.xml` / `sitemap-0.xml` come from `@astrojs/sitemap`; `robots.txt` is generated from the site origin in `site.config.mjs`.

## Deployment (Cloudflare Pages)

```bash
PUBLIC_SITE_URL=https://foodtruckcosts.com npm run build
npx wrangler pages deploy dist
```

For a Git-connected Cloudflare Pages project:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `PUBLIC_SITE_URL=https://foodtruckcosts.com`
- Node version: 20 or newer (the project is tested on Node 22)

## QA

`npm run build` runs `scripts/verify-build.mjs`, which checks:

- exactly 14 HTML pages and all expected routes
- title ≤ 60 characters, description 140–160 characters
- absolute canonical, one H1, `lang="en-US"`
- OG image exists on disk for every page
- JSON-LD parses
- no external images, scripts, or web fonts
- 51 permit rows, `Verifying` badge and `—` placeholders present
- sitemap has 14 URLs and no OG images; robots.txt points at the sitemap
- calculator bundle ≤ 15 KB gzip
- CSV integrity for verified rows

`npm run validate` parses every JSON-LD block and checks the required properties for each schema type.

See `QA-REPORT.md` for the stage 1 acceptance results, Lighthouse scores, and accessibility audit.

## Before launch

- Confirm `site.config.mjs` still points at the live domain.
- Replace the placeholder `PUBLIC_CONTACT_EMAIL` with a real inbox.
- Verify the remaining 45 permit rows if you have the research capacity; keep them pending until then.
- Re-run `npm run build` and `npm run validate`.
- Review the state/city pages against the linked agency pages before relying on them commercially.

## License and disclaimer

The site content is for general information only. Fees, rules, and processing times change and vary by city and county. Confirm every requirement with the agency named on the page. Nothing here is legal, tax, or financial advice.
