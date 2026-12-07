# Current state

_Last updated: 2026-12-07 (session 5)._

## Live
- App: **https://geniusinternal.vercel.app** (Vercel project `geniusinternal`, auto-deploys from GitHub `main`).
- Supabase project `nijzmovxzczynuhxkxlu` (Mumbai). Migrations 0100–1800 applied. Signups off, anonymous off, min password 8.
- People: owner `GS-001` and a manager `GS-003` (neither takes calls). No callers yet.
- Data the owner made while trying the app: items with codes 1–3 (the 14 seeded items are switched off), 1 supplier, 2 projects, 1 draft quote (`GSS/26/1021`, no price yet), 6 hand stock entries from before purchases existed (they stay in the ledger and count on the project page). No purchases or sales documents yet.
- Next numbers: quote `GSS/26/1022`, purchase `PUR/26-27/001`, sale `SAL/26-27/001`, item code `4`.

## Built and verified
- Checks: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (10 unit tests), `npm run db:test` (11 groups incl. purchases/sales and the session 4 cost/date fixes, rolled back on prod) all pass.
- Proposal: all three designs, all 14 pages, and the "price missing" and "low structure" cases render with no page overflow on screen and in a headless-Chrome PDF (`/print/sample?design=…&all=1&price=0&structure=low`).
- **Not yet clicked through signed in** (session 3 could not create a test login on production): the new inventory screens (items, purchases, sales, stock ledger, correct stock), the quote editor, templates and the new-quote form. They pass typecheck, lint and build; check them once on a laptop and a phone (see Next steps).

## What changed in session 5 (2026-12-07)
- **Plant size from the panel's watt**: kWp = number of panels × watt per panel. Panel items in Inventory had no watt saved, so quotes fell back to 600 W (e.g. 8 × "ADANI PANAL 625 DCR" showed 4.80 kWp, not 5.00). The watt now comes from the item's spec, else from its name/model; it is editable next to the panel count in the editor and new-quote form. Items show "Watt per panel" / "Inverter size" up front. Unit tests in `src/lib/quote/product-specs.test.ts`.

## What changed in session 4
- **Click to edit the quote**: click or tap any block on the preview; the editor opens that card or section, scrolls to the field, flashes it and puts the cursor in it (D18). Click-tested on laptop and phone sizes with a temporary page (removed): 13 kinds of block land on the right field and row.
- **Inventory review and fixes** (D19, migration 1800): only the newest bill sets an item's cost price; "last bought at" follows edits and deletes; a bill's date change moves its ledger entries; Correct stock can pick the godown for every kind of entry. Stock quantities were already right; these fix rates and dates.

## What changed in session 3
- **Inventory = Purchases + Sales.** A purchase is a supplier bill (items, qty, rate before GST, GST per line, totals with GST); saving it fills the godown. A sale is material sent to a project or customer; saving it empties the godown. Both stay editable and deletable: the database posts only the difference to the append-only ledger and a delete posts the reversal (D15). Rates fill in from the last purchase; a switch decides whether a purchase also updates the items' cost price.
- **Items**: code numbered automatically; cost price before GST with GST 5/12/18 % (or any rate) and the cost with GST shown everywhere (list, item page, stock value). No selling price. "Correct stock" handles opening stock, returns, damage and count corrections. Project page shows material sent per item with value at cost.
- **Quotes**: the editor opens full screen (the app top bar no longer covers its toolbar). One page: Customer, System, Price first; everything else in optional sections. Templates live on Quotes → Templates, open in the same editor, and carry a price list by plant size. New quote = template or copy of an old quote + customer + size + price (D17).
- **Proposal design**: bold title band on every page, 8 pages by default, balanced layouts, nothing printed that does not apply (D16).

## Known issues / notes
- Quotes `GSS/26/1026` and `GSS/26/1027` were saved with 600 W for "ADANI PANAL 625 DCR" (4.80 kWp instead of 5.00). They were not changed: open each, type 625 in "Watt per panel", save (and resend if already shared).
- Items "ADANI 630 DCR PANELS" and "PREMIER 610 WATT DCR" have no category, so the quote panel picker does not list them: set their category to Solar panels. "ADANI SOLAR PANELS 620 DCR" has 600 W saved in its specs while its name says 620: fix the watt in the item if 620 is right. "WAREE PANEL" has no watt anywhere.
- Vercel Hobby is non-commercial by Vercel's terms: move to Pro when the team depends on it.
- Secret key and DB password were shared in chat during setup: rotate both (RUNBOOK → Keys).
- Item 2 ("end clamp") has GST 0 % and no cost price; item "Waree panel" (code 1) is switched off. Fix in Inventory → Items if they are wrong.
- The draft quote `GSS/26/1021` was made with the old page set; its Components and Warranty pages are now part of "Your system" and "Process and warranty". Open it once to check, or delete it.
- Local `next dev` on this Windows machine can fail with `0xc0000142`. Use `npm run build && npx next start -p 3001` to preview locally.

## Next steps
1. Owner: one signed-in check of the new screens on laptop and phone: add an item (code fills itself, cost + GST), record the first purchase (fills the godown), record a sale for a project, edit and delete each once, open a project's material list; open Quotes → Templates, add a price list to the default template, make a quote from it, download the PDF.
2. Settings: check company, bank UPI ID. Team: add the callers (Takes calls on) and give them leads on Allot work.
3. Phase 4: lead CSV import and website lead API, audit log viewer ("who changed what"), AI side panel (Gemini), weekly owner digest, service / AMC, attendance.
