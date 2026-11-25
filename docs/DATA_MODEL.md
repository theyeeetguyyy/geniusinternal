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
| `doc_sequences` | numbering: quote `GSS/{yy}/1016…`, project `GSP/{yy}/001`, employee `GS-001`, PO `PO/{fy}/001` |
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

## Inventory (`0300`)
| Table | Purpose |
|---|---|
| `product_categories` | with `kind` (panel, inverter, structure …) |
| `products` | catalogue with `specs` JSON used by the quote engine, selling price, GST, HSN |
| `product_costs` | cost + last purchase price (needs `inventory.view_costs`) |
| `product_price_history` | every price change |
| `warehouses` | stock locations (one default) |
| `suppliers`, `purchase_orders`, `purchase_order_items` | purchasing; PO totals kept by trigger |
| `stock_movements` | append-only ledger (+in / −out) |
| `serial_numbers` | panel/inverter serials for warranty |
Views: `stock_levels` (product × location), `product_stock` (product total + low flag). RPCs: `receive_purchase`, `transfer_stock`.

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
| Inventory | `inventory.view` `inventory.manage_products` `inventory.view_costs` `inventory.adjust` `inventory.purchase` |
| Projects | `projects.view` `projects.create` `projects.manage` |
| Accounts | `payments.record` `accounts.view` `accounts.manage` |
| Team | `team.manage` `roles.manage` |
| Admin | `settings.manage` `audit.view` |
| AI | `ai.use` |

## Starting roles
Owner (everything) · Manager · Sales Executive (default for new people: own leads, quotes, record payments) · Operations · Accounts. All editable except Owner.
