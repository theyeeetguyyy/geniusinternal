# Data model

All tables live in `public`, all have RLS. Migrations: `supabase/migrations`. Generated types: `src/lib/supabase/database.types.ts` (`npm run db:types`).

## Foundation (`0100`)
| Table | Purpose |
|---|---|
| `permissions` | catalogue of permission keys (seeded, read-only) |
| `roles` | editable roles; one `is_owner` (all permissions, locked), one `is_default` (given to new employees) |
| `role_permissions` | which keys each role has |
| `profiles` | one per auth user: employee code, name, phone, role, manager, targets, active |
| `app_settings` | JSON settings by key: `company`, `bank`, `targets`, `crm`, `subsidy` |
| `doc_sequences` | numbering: quote `GSS/{yy}/1016…`, project `GSP/{yy}/001`, employee `GS-001`, purchase `PUR/{fy}/001`, sale `SAL/{fy}/001` |
| `audit_log` | field-level change history (trigger `tg_audit`) |
| `notifications` | in-app notifications (realtime) |

Helpers: `has_perm(key)`, `is_active()`, `is_owner()`, `my_access()` (profile + role + permissions in one call), `next_doc_number(key)`, `ist_date()`, `ist_today()`, `ist_day_start()`.

## CRM (`0200`)
| Table | Purpose |
|---|---|
| `pipeline_stages` | editable stages with `kind` open/won/lost |
| `lead_sources`, `call_outcomes`, `lost_reasons` | editable lists. Outcomes carry `connected` and `positive` flags used by reports |
| `leads` | the customer before (and after) the sale. Phone unique, normalised to +91. `status` follows the stage kind. Quick-look fields (`last_activity_at`, `call_count`, `last_call_outcome`, `next_follow_up_at`) are maintained by triggers |
| `activities` | the timeline: call, note, whatsapp, email, meeting, site_visit, stage_change, assignment, quote, payment, system |
| `tasks` | follow-ups with due time; earliest open task sets `leads.next_follow_up_at` |
| `daily_reports` | one per person per day: own notes + stats snapshot + manager review |
| `attendance` | check-in/out with optional location |

RPC: `log_call(lead, outcome, duration, notes, direction, stage, temperature, lost_reason, next_at, next_type, next_title)`.

## Inventory (`0300`, `1700`)
| Table | Purpose |
|---|---|
| `product_categories` | with `kind` (panel, inverter, structure …); panels and inverters appear in the quote maker |
| `products` | items: code `sku` (empty = next number, trigger `products_sku`), unit, HSN, `gst_rate` (default 18), `specs` JSON used by the quote engine. `sell_price` / `mrp` are no longer used by the app |
| `product_costs` | cost price before GST + last purchase rate and date (needs `inventory.view_costs`) |
| `product_price_history` | every cost / purchase-rate change |
| `warehouses` | godowns (one default) |
| `suppliers` | who you buy from |
| `stock_docs` | purchases (`kind = purchase`: supplier, bill no., totals before GST / GST / total) and sales (`kind = sale`: project and / or customer name). Numbers `PUR/{fy}/001`, `SAL/{fy}/001` |
| `stock_doc_lines` | item, qty, rate before GST and GST % (purchases only) |
| `stock_movements` | append-only ledger (+in / −out); `doc_id` links a row to its purchase or sale |
| `serial_numbers` | panel/inverter serials for warranty (no screen yet) |
Views: `stock_levels` (product × godown), `product_stock` (product total + low flag). RPCs: `save_stock_doc(id, doc, lines, update_costs)` (create / edit; posts only the difference to the ledger), `delete_stock_doc(id)` (posts the reversal), `next_product_sku()`, `transfer_stock`.

## Quotes (`0400`)
| Table | Purpose |
|---|---|
| `quote_templates` | partial quote JSON merged over engine defaults |
| `quotes` | JSON document + list columns (number, client, kWp, total, net, status, owner), share token + view count |
| `quote_versions` | frozen copies (on send or by hand) |
| `quote_views` | each customer open of the share link |
RPCs: `snapshot_quote`, `record_quote_view` (server only).

## Projects and money (`0500`)
| Table | Purpose |
|---|---|
| `project_stages` | booking → … → completed (editable) |
| `projects` | after the sale: PM Surya Ghar / DISCOM numbers, subsidy status, contract value |
| `payments` | money received, verified by accounts |
| `expenses` | claims with approval |
| `documents` | files in storage, linked to lead / project / quote / employee |
RPC: `convert_quote_to_project`.

## Service (`1900`, `2000`)
| Table / view | Purpose |
|---|---|
| `service_sites` | one row per installed plant we look after: customer, phone (not unique: one family can have two plants), install date, size, brands, warranties, free-visit plan (`visit_every_months`, `free_visits`), AMC contract, `active`, optional `project_id`, `legacy_id` (old tracker id) |
| `service_visits` | `scheduled` free visits (numbered, made by the database from the plan) plus `amc` / `complaint` / `other` visits; status `pending` / `done` / `skipped`, done date, technician (text), notes, charge |
| `service_sites_overview` | view (security invoker): each plant with its next visit and late / done / pending counts |
Triggers: a new plant gets its schedule; changing install date or plan moves pending free visits and keeps done and skipped ones (`service_rebuild_schedule`). Lists (technicians, brands, default plan) live in `app_settings` key `service`, editable with `service.manage`.

## Reporting (`0600`)
`team_performance(from, to)`, `activity_series(from, to)`, `pipeline_summary()`, `dashboard_kpis(from, to)`. Team-wide rows need `reports.view_team`.

## Permission keys
| Module | Keys |
|---|---|
| Dashboard | `dashboard.company` |
| Leads | `leads.create` `leads.view_all` `leads.edit_all` `leads.assign` `leads.delete` `leads.import` `leads.export` |
| Follow-ups | `tasks.view_all` `tasks.assign` |
| Reports | `reports.view_team` `attendance.view_team` |
| Quotes | `quotes.create` `quotes.view_all` `quotes.edit_all` `quotes.delete` `quotes.templates` |
| Inventory | `inventory.view` (stock, sales, ledger) `inventory.manage_products` (items, categories, godowns) `inventory.view_costs` (cost prices, purchase rates) `inventory.adjust` (sales, corrections, transfers) `inventory.purchase` (purchases, suppliers) |
| Projects | `projects.view` `projects.create` `projects.manage` |
| Service | `service.view` `service.manage` (Manager and Operations get both, Accounts gets view) |
| Accounts | `payments.record` `accounts.view` `accounts.manage` |
| Team | `team.manage` `roles.manage` |
| Admin | `settings.manage` `audit.view` |
| AI | `ai.use` |

## Starting roles
Owner (everything) · Manager · Sales Executive (default for new people: own leads, quotes, record payments) · Operations · Accounts. All editable except Owner.
