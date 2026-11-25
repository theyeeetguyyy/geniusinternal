# Vision: what Genius OS is for

Genius Solar Services installs rooftop solar in Indore and nearby towns (homes under PM Surya Ghar, societies, shops, factories). Work today is spread across phones, WhatsApp, a local quote tool and memory. Genius OS puts the whole journey, **first call → booked project → installed plant → 5 years of service**, in one place. The owner can see who did what today in plain language.

## Who uses it

| Person | Device | What they need |
|---|---|---|
| Owner / CEO | phone + laptop | "How is the team doing today, this week? Where is money stuck? Who needs help?" in plain words, no spreadsheets |
| Manager / sales head | laptop | assign leads, watch the pipeline, review daily reports, approve quotes |
| Caller / sales executive (2 today, growing) | phone | a queue of who to call next, one-tap calling, a 5-second way to log the result and the next follow-up, quick WhatsApp, quick quote |
| Field engineer / surveyor | phone | site visits, roof details and photos, make the quote on the spot |
| Operations | laptop + phone | projects after booking: documents, DISCOM, material, installation, net meter, subsidy |
| Accounts | laptop | payments received per milestone, expenses, purchase costs, margins |

## Principles
1. **Fast like a native app.** No full page reloads, instant search (Ctrl K), keyboard shortcuts on desktop, bottom tabs on phones, optimistic updates.
2. **Log once, use everywhere.** A call logged on a lead updates the pipeline, the follow-up list, the daily report and the CEO dashboard automatically.
3. **Plain language.** Reports read like a manager talking: "Ravi made 46 calls, 18 picked up, 3 interested, 2 follow-ups overdue."
4. **Safe by default.** Every row is protected in the database by role permissions. People see only what their role allows. Everything important is audit-logged.
5. **Quotes that win.** A premium, honest proposal in minutes, with live numbers, the customer's own 3D system, and a link that tells us when the customer opened it.

## Modules

### 1. Home (role-aware)
- **Caller:** today's targets (calls, connected, interested) with progress, next follow-ups, overdue list, "Start calling" button, new leads assigned.
- **Owner/manager:** today at a glance per person in sentences, team leaderboard, funnel, money booked/received, alerts: leads not called within 15 minutes, overdue follow-ups, quotes opened but not followed up, stuck projects, low stock.

### 2. Leads and pipeline (CRM)
- Quick add with phone-first duplicate check ("already exists, owned by Ravi").
- Fields that matter for solar: monthly bill / units, sanctioned load, phase, DISCOM, consumer number, roof type and area, floors, required kW, segment, source.
- Pipeline stages (editable): New → Contacted → Interested → Site visit → Quotation sent → Negotiation → Won / Lost (with reason).
- List with filters and saved views, kanban board, bulk assign, CSV import/export.
- Lead page: timeline of everything (calls, notes, WhatsApp, stage changes, quotes, payments), next follow-up, quotes, files.
- Website and campaign leads can come in through an API (later).

### 3. Calling and follow-ups
- **Call queue:** the next best lead to call (overdue follow-ups, then due now, then new uncalled leads, then hot leads), one at a time, like a dialer.
- Tap to call on the phone. On return to the app the **call sheet** pops up: outcome (picked up, interested, call back, not interested, no answer…), notes, next follow-up in one tap (in 2 h, tomorrow 11 am, in 3 days, pick a date), stage and temperature. One database call (`log_call`) saves everything.
- WhatsApp templates filled with the lead's details (wa.me links, free).
- Follow-ups list: overdue / today / upcoming, snooze, complete.

### 4. Daily reports and attendance
- End-of-day report pre-filled from what the system already knows (calls, connected, interested, quotes, follow-ups done/missed) + the person's own notes: wins, blockers, plan for tomorrow.
- Manager reviews with a rating and a comment. Missing reports are flagged.
- Optional check-in/check-out with location for field staff.

### 5. Quotations
- Quick fill: client, monthly bill → suggested kW, roof/structure, panel and inverter picked from inventory (specs and prices flow in), price, subsidy auto (PM Surya Ghar rules).
- Full editor with live A4 preview of the 8–10 page proposal (navy + sun gold): cover, about us, your system (3D render of their plant), components, price and payment, savings and payback, scope and timeline, warranty and service, acceptance with bank details and UPI QR.
- Templates (residential elevated, residential standard, commercial), per-quote wording edits, page on/off.
- Versions frozen when sent; status draft → sent → accepted/rejected/expired.
- PDF download, and a customer link that tracks opens (owner gets "Mr. Verma opened the quote 2 min ago: call now").
- Accepted quote → project in one click; lead marked won.

### 6. Inventory and purchasing
- Products with brand, model, HSN, GST, selling price, specs (watt, dimensions, kW, MPPT…) used by quotes.
- Cost prices hidden from roles without permission. Price history for every change.
- Stock ledger: opening, purchase, issue to project, returns, adjustments, transfers. Stock by location. Low-stock alerts.
- Suppliers and purchase orders, goods receipt updates stock and last purchase price.
- Serial numbers for panels and inverters (warranty registry per project).

### 7. Projects (after the sale)
- Stages that mirror real work: booking & survey → documents & registration → DISCOM approval → material dispatch → installation → inspection & net meter → commissioning → subsidy claim → completed.
- PM Surya Ghar application number, DISCOM application, net meter number, subsidy status.
- Tasks, documents, photos, material issued from stock, payments against milestones.

### 8. Accounts (light)
- Payments received (who collected, mode, reference), verified by accounts.
- Expenses with receipts, approval flow.
- Receivables per project (contract value − received), project margin (price − material cost − expenses).
- Export for the CA.

### 9. Service (phase 2)
- Free 5-year service visits scheduled automatically after commissioning; complaints with response time; warranty claims.

### 10. Team, roles and settings
- Add employees with an employee ID (GS-002), reset passwords, deactivate (access stops instantly).
- Roles fully editable: tick permissions per role.
- Targets per person (calls/day etc.).
- Company details, bank, numbering, pipeline stages, sources, call outcomes, lost reasons, WhatsApp templates.
- Audit log: who changed what, field by field.

### 11. Reports (CEO view)
- Per person and team, for today / this week / this month: calls, connect rate, talk time, interested, follow-ups done vs missed, quotes sent and value, deals won and value, payments collected, daily reports submitted.
- Plain-language insights and coaching hints ("connect rate 28%, team 45%: try calling 11 am–1 pm and 5–7 pm").
- Funnel conversion, lead source performance, lost reasons.

### 12. AI side panel (Gemini, phase 2)
- Knows the business (company facts, prices, subsidy rules, products, process) and, through safe read-only tools, the data the user is allowed to see.
- Summarise a lead's history, draft WhatsApp follow-ups in Hindi or English, explain a quote, write the weekly summary for the owner, answer "who has the most overdue follow-ups?".

## Success measures
- Every lead gets a first call within 15 minutes in working hours.
- Zero forgotten follow-ups (overdue count trends to 0).
- A quote takes under 5 minutes.
- The owner reads the day in under 2 minutes.
