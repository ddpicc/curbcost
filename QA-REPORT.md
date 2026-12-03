# Stage 1 QA report

**Build:** 2026-12-03 · Astro 5.18.2 · Node 22.16.0
**Production preview:** `http://localhost:4322` (`npm run build && npx astro preview --port 4322`)
**Live deployment:** https://curbcost.pages.dev

## Acceptance checklist

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | `npm run build` has no errors and produces 14 HTML files | Pass | `Build verification` prints 14 pages built, all checks passed |
| 2 | Every page has a unique, correct `<title>`, description, canonical, and one H1 | Pass | `scripts/verify-build.mjs` checks each page (titles ≤ 60, descriptions 140–160) |
| 3 | With JavaScript disabled, the home page still shows the cost range table and full article | Pass | Chrome with script execution disabled: static table has 4 rows, default estimate `$46,590`, article copy present, `noscript` note shown |
| 4 | Calculator updates immediately, share URL restores state, mobile has no horizontal scroll | Pass | All four routes tested; changing inputs rewrites `?p=&u=&c=&s=&m=`; reload restores values; 390px document width = 390 |
| 5 | Permit table has 51 rows, sorts, filters, and shows `—` + `Verifying` for unverified rows | Pass | 51 `<tr data-row>`; sorting by fee puts TX $309 → FL $347 → nulls last; state filter AZ shows 1 row; status filter verified shows 6 |
| 6 | Every row with a value has `source_url` and `verified_date` | Pass | 6 verified rows checked by the build script; 45 rows remain pending with blank fees |
| 7 | JSON-LD is syntactically valid (local script) | Pass | `npm run validate`: 14 pages, 0 errors |
| 8 | Sitemap contains all pages; robots.txt is correct | Pass | 14 URLs, no OG images; `robots.txt` allows all and points to `sitemap-index.xml` |
| 9 | No external images, third-party scripts, or web fonts | Pass | Build script scans every page; no `<img src="http…">`, no external `<script src>`, no Google Fonts |
| 10 | Mobile Lighthouse: Performance ≥ 95, SEO 100, Accessibility ≥ 95, LCP < 2.0s | Pass | 100 / 100 / 100 / 100 on home, permit table, startup guide, Arizona page; LCP 0.9–1.4s |

## Lighthouse (mobile, simulated 4G, production build)

| Page | Performance | Accessibility | Best practices | SEO | LCP | FCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 | 1.2 s | 1.1 s | 0 ms | 0 |
| `/food-truck-permit-cost/` | 100 | 100 | 100 | 100 | 1.2 s | 1.1 s | 0 ms | 0 |
| `/food-truck-startup-cost/` | 100 | 100 | 100 | 100 | 0.9 s | 0.8 s | 0 ms | 0 |
| `/permits/arizona/` | 100 | 100 | 100 | 100 | 0.9 s | 0.8 s | 0 ms | 0 |

Reproduce:

```bash
npm run build
npx astro preview --port 4322
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  npx lighthouse http://localhost:4322/ \
  --only-categories=performance,accessibility,best-practices,seo \
  --form-factor=mobile --screenEmulation.mobile=true --throttling-method=simulate
```

## Accessibility (axe-core)

axe-core 4.14.1 was injected into every page through Chrome DevTools Protocol.

- 14 pages at 1440px: **0 violations**
- 14 pages at 390px: **0 violations**

Fixed during QA: brand link `aria-label` mismatch, share-button label mismatch, and a scrollable table region without keyboard focus.

## Calculator QA

- Default: used truck / taco / Arizona / no commissary → `$46,590–$152,700`.
- Used → new → DIY → trailer routes all compute without console errors.
- Selecting Trailer sets the trailer unit; switching back to Used resets the unit to truck.
- Selecting the Trailer unit switches the route to Trailer.
- Kiosk multiplier applies on used/new/DIY.
- URL round-trip: `?p=new&u=truck&c=burger&s=TX&m=1` restores path, state, menu, commissary flag, and total.
- Gzip size of the lazy calculator chunk: **4.7 KB** (limit 15 KB).

## Permit data status

Verified against official pages during this session:

| State | Row status | What was verified |
|---|---|---|
| Arizona | Verified | No statewide fee; Maricopa County $290–$610/yr by type |
| California | Verified | No statewide fee; Los Angeles County $325–$761/yr by risk |
| Florida | Verified | $347/yr + $50 application; $178.50 half-year |
| New York | Verified | No statewide fee outside NYC; NYC $200 two-year unit permit + $50 license |
| Texas | Verified | Type I $309; Type II $618 + $400; Type III $876 + $500 |
| Washington | Verified | No statewide fee; King County $630–$1,260/yr by risk |

**45 rows remain `pending`.** They show `—` and a `Verifying` badge. This is intentional: the project rules forbid filling a fee from memory. Adding more states only requires following the workflow in `README.md`.

## Responsive checks

- 390px: all 14 pages have `document.scrollWidth === 390`; tables switch to labeled stacked rows.
- 768 / 820 / 1024 / 1280px: home, permit table, startup guide, Arizona, and Maricopa pages have no page-level horizontal overflow.
- Calculator: single column below 900px; no horizontal scroll.

## Known gaps before launch

1. Set `PUBLIC_SITE_URL` to the production origin before the deployment build; otherwise canonical URLs, `og:image`, sitemap, and robots.txt use `http://localhost:4321`.
2. Replace the placeholder contact email (`PUBLIC_CONTACT_EMAIL`) with a real inbox.
3. Verify more permit rows if research capacity allows; keep unverified rows blank.
4. Re-check the linked agency pages before relying on any state guide commercially. Fees and forms change.
