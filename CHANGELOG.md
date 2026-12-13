# Changelog

All notable changes. Format: [Keep a Changelog](https://keepachangelog.com), versions follow semver.

## [Unreleased]

### Added (session 6, 2026-12-13)
- Service (new module, menu Operations → Service, G V): Due visits (late and coming up, grouped per plant, call / WhatsApp, mark done, skip with Undo), Plants (search, filters, CSV), plant page (details, warranties with end dates, free-service progress, every visit with done / skip / edit / undo, extra visits for AMC or complaints with a charge), Setup (technicians, panel and inverter brands, default plan). A project page has "Add to service" (filled from the project) or "Service" once added.
- The old service tracker's data (75 plants, 750 visits, 17 done) imported into Genius OS.
- Quotes: EMI options worked out like the finance company's calculator: 10% of the project cost down, the rest over 2, 3 and 5 years at flat 8.76%, 8.86% and 9.19% a year, with one-time loan charges and the documents list. A switch in the Price card decides whether the quote shows EMI at all (off for new quotes). The price page shows cash stages (20 / 70 / 10) and, when on, the three EMIs; the customer link shows the same.
- Quote editor: warns when the price table's total gets squeezed off the price page.

### Changed (session 6)
- Saved quotes with the old loan block (20% down, 9.5% reducing, 3/5/7 years) now show the new EMI numbers; their on/off choice is kept.
- DB tests no longer depend on a seeded item that was deleted in the app.

### Fixed (session 5)
- Quotes: plant size (kWp) used 600 W per panel when the picked panel item had no "Watt" spec, even when its name said 630 W. Size is now panels × watt per panel, where the watt comes from the item's spec, else the number in its name or model ("ADANI 630 DCR"). Same for inverter kW ("HAVELLS INVERTER 3.3 KW").
- Quote editor and new-quote form: "Watt per panel" sits next to "Number of panels" and can be typed; the line under it shows "8 × 630 W = 5.04 kWp". A warning shows when the picked item does not say its watt.
- Items: panels show "Watt per panel" and inverters "Inverter size" up front (not under More details). Left empty, the number in the name is saved; a mismatch with the name is pointed out.

### Added (session 4)
- Quote editor: click (or tap) anything on the preview to edit it. The matching card or section opens, the form scrolls to the field, flashes it in gold and puts the cursor in it; rows (price lines, payment stages, components, steps, terms, documents, warranty bars, photos) open on the exact row. Blocks show a dashed gold outline on hover. Company and bank details point to Settings (opens the right tab). On a phone the tap switches to Edit, and going back to Preview returns to the tapped block.
- Settings opens a tab from the link (`/settings?tab=bank`).

### Fixed (session 4)
- Purchases: editing an old bill (even just its bill number) set the items' cost price back to that bill's rate. Only the newest bill of an item now sets its cost price.
- Purchases: "Last bought at" (it fills the rate on a new purchase) kept the rate of a bill that was later changed or deleted; it is now worked out from the bills that remain. Deleting the newest bill also puts a cost price that came from it back to the previous bill's rate.
- Purchases and sales: changing the date left the stock ledger entries on the old date; they now move to the new date.
- Correct stock: the godown can be chosen for opening stock and returns too (when there is more than one godown).
- db: migration 1800 (`sync_stock_doc(uuid, boolean)`, `refresh_last_purchase()`, `doc_moment()`, new `save_stock_doc` / `delete_stock_doc` bodies) and tests for the three fixes.

### Added (session 3)
- Inventory as purchases and sales: **Purchases** (supplier bill: items, qty, rate before GST, GST per line, totals with GST; saving fills the godown) and **Sales** (material sent to a project or customer; saving empties the godown). Both editable and deletable at any time: the database posts only the difference to the append-only ledger, and a delete posts the reversal. Copy as new, "Buy more" from an item, "Send material" from a project.
- Items: code (SKU) numbered automatically (next number after the highest all-digit code); GST 5 / 12 / 18 % one tap, any other rate typed; cost price before GST with the cost including GST shown in the form, list, item page and stock value. No selling price or MRP fields.
- Fast entry: searchable item picker (name, code, brand) with stock shown; Enter after the rate/qty adds the next item; a typed name that does not exist can be added as a new item on the spot; new suppliers from the purchase form.
- "Correct stock" for opening stock, returns from site, damage and count corrections (with a before → after preview). Stock ledger links every entry to its purchase or sale.
- Project page: material sent from the godown, summed per item, with value at today's cost.
- Quote templates on Quotes → Templates: open a template in the same editor as a quote (sample customer), price list by plant size (sizes in between worked out), make default, duplicate, hide, reorder, delete, new quote from a template.
- New quote form: start from a template or copy an old quote, type the customer, panels (suggested from the bill), inverter, price (from the template's price list).
- Quote editor: one page with the three things every quote needs (Customer, System, Price) and everything else in optional sections that open one at a time; the preview jumps to the matching page. Design switch above the preview. Warnings when the price is missing or the inverter does not suit the panels.
- Proposal document: bold title band on every page, 8 pages by default (system and components, process and warranty, order and contact merged), balanced layouts, brand names follow the chosen panel and inverter, nothing printed that does not apply (no ₹0, no "elevated" claims on low structures, no TOPCon claims for other panels). `/print/sample` takes `&price=0` and `&structure=low` for checks.
- Command menu: New purchase, New sale.

### Changed (session 3)
- Quote editor opens full screen: no app top bar or phone tab bar over its toolbar, and the page itself no longer scrolls (fixes the top bar covering the quote toolbar).
- Settings no longer has a quote templates tab (moved to Quotes → Templates).
- db: migration 1700: `stock_docs`, `stock_doc_lines`, `save_stock_doc()`, `delete_stock_doc()`, `next_product_sku()`, automatic SKU trigger, GST default 18 and 0–100; purchase orders, `receive_purchase` and `stock_movements.po_id` removed (they were never used); direct ledger entries need "Move stock"; plain wording for inventory permissions.

### Fixed (session 3)
- RLS test no longer fails when a lead shared out on a tie lands with the same caller.
- Quote dates use the India date (not UTC) when a quote is created.

### Added (session 2)
- Supervisors vs callers (`profiles.takes_calls`): Allot work page (callers' load, unassigned pool, share out evenly, move leads, give tasks); role-aware navigation, home and reports.
- Edit and delete across the app with confirm dialogs and Undo: follow-ups, timeline entries, leads (bulk actions), projects, payments, expenses, quotes (row menu, bulk delete), quote templates (save from a quote, manage in Settings).
- Inventory sub-pages: products CRUD, stock, transfers, ledger undo entries, suppliers, purchase orders with goods receipt, setup lists.
- Quote editor as a 7-step flow; preview follows the step.
- Proposal pages from the reference quotes: Structure (photo with zoom-in callouts, spec table, trust badges), Our work (photos, award, certificate, empanelment), Thank you (CO₂ impact, next steps, contact, office-location and WhatsApp QR codes).
- Phone-first customer page with live 3D model and the structure walk-through.
- Shared `DataTable`, `confirm()`, `ModuleTabs`; denser tables; new SVG app icon.
- First unit tests (vitest): page order merge, templates.
- db: `takes_calls`, `distribute_leads()`, `least_busy_caller()`; `receive_purchase` as security definer; timeline edits/deletes audited; payment edits keep the timeline in step; un-verify / back-to-pending clear the approver; `set_default_template()`.

### Fixed (session 2)
- Edge-to-edge margins that no longer matched the page padding (sideways scroll on the quote editor and boards).
- Row menus no longer open empty when a row has no actions.

### Added
- Project foundation: Next.js 16, Tailwind 4, shadcn/ui, TanStack Query, Supabase.
- Database schema with RLS: roles and permissions, profiles, settings, audit log, notifications, numbering, CRM (leads, activities, follow-ups, daily reports, attendance), inventory (products, costs, price history, stock ledger, suppliers, purchase orders, serials), quotes (templates, versions, share views), projects, payments, expenses, documents, reporting functions; lead phone duplicate check; default lead stage.
- Seed data from the business: roles, pipeline, call outcomes, lead sources, product catalogue, company and bank details, targets, WhatsApp templates, subsidy rules.
- Auth: sign in with email or employee ID, first-run owner setup, session refresh proxy.
- App shell: sidebar, topbar, Ctrl K search, keyboard shortcuts, mobile bottom tabs, realtime notifications, light/dark theme.
- CRM: leads list/cards/kanban, quick add with duplicate check, lead page, tap-to-call with call sheet, WhatsApp templates, call queue, follow-ups.
- Team admin and roles editor; home dashboards; reports with insights; daily reports with review.
- Quotes: three proposal designs (Bold, Clean, Royal) mixable per page, live editor, 3D model, PDF (serverless Chromium), customer link with open tracking.
- Inventory, projects, accounts, settings modules.
- Docs: vision, architecture, data model, decisions, roadmap, runbook, state, quote design.

### Removed
- Old local quote studio (`quotation maker software`, .bat launcher). Archived as a zip outside the repo.
