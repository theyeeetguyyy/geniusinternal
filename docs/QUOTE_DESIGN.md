# Proposal document: design system

The customer proposal is the company's main sales document. One React document renders everywhere: the editor preview, the customer link `/q/<token>`, the print view `/print/quotes/<id>` and the PDF (headless Chromium prints the print view).

Preview the designs any time with a fictional customer: `/print/sample?design=bold`, `?design=clean`, `?design=royal` (add `&all=1` for the optional pages).

## Files
| What | Where |
|---|---|
| Data shape, defaults, templates merge, subsidy rule | `src/lib/quote/defaults.ts` |
| Numbers (generation, GST split, subsidy, savings, payback, IRR, EMI) | `src/lib/quote/engine/calc.js` via `src/lib/quote/compute.ts` |
| Charts and engineering drawings (SVG, mm units) | `src/lib/quote/engine/charts.js`, `drawings.js` |
| 3D model of the client's plant (Three.js, rendered in the editor) | `src/lib/quote/engine/scene3d.js` |
| Page components | `src/components/quote-doc/pages-1.tsx` (cover, about, system with components), `pages-2.tsx` (price, savings, process and warranty), `pages-3.tsx` (order and contact, site, drawings, bom, compare), `pages-4.tsx` (structure, gallery, thanks) |
| Template price list | `src/lib/quote/price-list.ts` (`priceFor(list, kWp)`) |
| Structure zoom points (per photo) and callout wording | `src/lib/quote/structure.ts` |
| Templates (what a template keeps) | `src/lib/quote/templates.ts` |
| Tokens, A4 layout, the three designs | `src/components/quote-doc/quote-doc.css` |
| Fonts embedded in PDFs (Geist, Geist Mono, Instrument Serif) | `src/components/quote-doc/fonts.css` → `public/quote/fonts` |
| Photos and brand logos | `public/quote/photos`, `public/quote/logos`, `public/brand` |

## Pages
Core (on by default, 8 pages): Cover · Why Genius Solar (photos, proprietor's note, facts band, credentials, brands) · Your system (3D model with numbered pins, 4 key numbers, components table with brand logos) · Structure (photo with zoom-in circles, spec table, trust badges; low structures get the side-view drawing) · Price and payment (cost after subsidy, price lines, included items, payment stages, EMI) · Savings (year-1, payback, 25-year, IRR, monthly units, unit cost, savings chart, CO₂) · Process and warranty (steps, warranty bars, response promise, free service) · Order and contact (order summary, UPI QR for the booking amount, bank details, documents needed, terms, signatures, contact with office and WhatsApp QR codes).

Optional: Our work and awards · Site and roof layout · Engineering drawings · Full bill of materials · How to compare quotes · Thank-you page.

Every inner page has a title band (eyebrow, title with an accent word, intro). When the price is missing the document says "On request" and hides payback, IRR and EMI instead of printing ₹0.

## Designs
Set per quote (`meta.design`) or per page (`pages[i].design`), so pages can be mixed.
| Design | Feel | Cover |
|---|---|---|
| **Bold** (default) | deep navy `#0c1a35` panels, sun gold `#f5a300` accent, image-led | full-bleed photo fading into navy, glowing sun motif, giant kWp |
| **Clean** | white editorial, navy ink, gold sparingly, serif italic accents | split: text column + full-height photo |
| **Royal** | bright brand blue `#1f36a8`, white cards, gold | arched photo frame, gold wave, fact cards |

All designs share structure; differences come from CSS custom properties on `.qd-page[data-design=…]` plus three cover layouts.

## Rules
- A4 = 210 × 297 mm. Title band 50 mm; body box: top 56 mm, sides 13 mm, bottom 15 mm. Type in pt, spacing in mm. One block per page grows (`flex: 1`) so pages never end in a gap.
- Images are absolutely positioned inside `.photo` frames so their natural size never pushes the layout.
- If a page's body overflows, the editor outlines it red and names it: shorten text or remove rows.
- Copy: short sentences, plain words, no em dashes, never name a competitor. `*word*` = accent. Tokens like `{kwp}`, `{client}`, `{annual}`, `{installDays}`, `{moduleBrand}`, `{inverterBrand}`, `{moduleTech}`, `{structureLine}` fill in live, so components and warranty follow the chosen products.
- Numbers come only from `compute()`; never type a calculated figure into copy.
- Charts follow the dataviz rules: thin marks, one axis, direct labels, text in ink colours.

## PDF pipeline
`GET /api/quotes/<id>/pdf` (signed-in, RLS) or `GET /api/q/<token>/pdf` (customer link on) → HMAC token (5 min) → Chromium opens `/print/quotes/<id>?token=…` → `page.pdf({ format: "A4", printBackground, preferCSSPageSize })`. On Vercel the binary comes from `@sparticuz/chromium` (traced via `outputFileTracingIncludes` in `next.config.ts`; keys are globs). Locally the installed Chrome is used. `node scripts/pdf-local.mjs <url> <out.pdf>` renders any page for visual checks.

## Adding a page
1. Add the id to `PageId`, `PAGE_LABELS`, `PAGE_ORDER` and `CORE_PAGES`/`OPTIONAL_PAGES` in `defaults.ts`, and copy in `DEFAULT_QUOTE.copy`. Saved quotes get the new page next to the page it follows (`resolveQuote`, covered by `defaults.test.ts`).
2. Write the component (use `Page`, `Heading`, `.card`, `.hero-card`), register it in `document.tsx`.
3. Check all three designs at `/print/sample?design=…&all=1` and with `scripts/pdf-local.mjs`.
