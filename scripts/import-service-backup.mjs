// One-time import of the old "Genius Solar CMS" service tracker backup (Firebase JSON export)
// into service_sites + service_visits.
//
//   node scripts/import-service-backup.mjs "<path to genius-solar-backup-*.json>"          (dry run: rolls back)
//   node scripts/import-service-backup.mjs "<path to genius-solar-backup-*.json>" --apply  (keeps the data)
//
// Safe to run twice: rows carry the old tracker's id in legacy_id and existing ones are skipped.
// The backup holds customer data: keep it out of git.
import fs from "node:fs";
import pg from "pg";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const [file, flag] = process.argv.slice(2);
if (!file) throw new Error("Give the backup JSON path.");
const apply = flag === "--apply";
const backup = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(backup.customers)) throw new Error("Not a service tracker backup: no customers list.");

const clean = (s) => (s == null ? null : String(s).replace(/\s+/g, " ").trim() || null);
/** "SEEMA NARESH  CHARAWADE" / "akshay khandelwal" -> "Seema Naresh Charawade" / "Akshay Khandelwal" */
const nameCase = (s) => clean(s)?.toLowerCase().replace(/(^|[\s.(-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) ?? null;
const BRAND = { primier: "Premier Energies", premier: "Premier Energies", waree: "Waaree", "solax power[tata]": "Solax Power (Tata)" };
const brand = (s) => {
  const c = clean(s);
  return c ? (BRAND[c.toLowerCase()] ?? c) : null;
};
const isoDay = (s) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
const num = (v) => (v === "" || v == null || !Number.isFinite(+v) ? null : +v);
const STATUS = { pending: "pending", completed: "done", skipped: "skipped" };

const client = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
const stats = { sites: 0, skippedSites: 0, visits: 0, done: 0, skippedVisits: 0, extra: 0 };
try {
  await client.query("begin");
  for (const c of backup.customers) {
    const install = isoDay(c.installDate);
    if (!install) throw new Error(`No install date for ${c.name} (${c.id})`);
    const services = Array.isArray(c.services) ? c.services : [];
    const scheduled = services.filter((s) => Number.isInteger(s.serviceNumber) && s.serviceNumber >= 1);
    const ins = await client.query(
      `insert into public.service_sites
         (legacy_id, customer_name, phone, address, install_date, kwp, panel_count, panel_brand, inverter_brand,
          panel_warranty_years, inverter_warranty_years, visit_every_months, free_visits,
          amc_enabled, amc_start, amc_end, amc_frequency)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,6,$12,$13,$14,$15,$16)
       on conflict (legacy_id) do nothing
       returning id`,
      [
        c.id, nameCase(c.name), clean(c.mobile), clean(c.address), install, num(c.kw), num(c.numPanels),
        brand(c.panelCompany), brand(c.inverterBrand), num(c.panelWarranty), num(c.inverterWarranty),
        Math.max(scheduled.length, 0) || 10,
        Boolean(c.amcEnabled), isoDay(c.amcStartDate ?? c.amcStart), isoDay(c.amcEndDate ?? c.amcEnd), clean(c.amcFrequency),
      ],
    );
    if (!ins.rowCount) {
      stats.skippedSites++;
      continue;
    }
    const siteId = ins.rows[0].id;
    stats.sites++;
    // The database made the schedule; put the tracker's own dates, status and notes on it.
    for (const s of scheduled) {
      const status = STATUS[s.status] ?? "pending";
      const r = await client.query(
        `update public.service_visits
            set due_date = coalesce($3::date, due_date), status = $4, done_date = $5::date, technician = $6, notes = $7, legacy_id = $8
          where site_id = $1 and visit_no = $2`,
        [siteId, s.serviceNumber, isoDay(s.dueDate), status, status === "done" ? isoDay(s.doneDate) ?? isoDay(s.dueDate) : null, clean(s.technician), clean(s.notes), s.id],
      );
      if (r.rowCount !== 1) throw new Error(`Visit ${s.serviceNumber} of ${c.name} not found`);
      stats.visits++;
      if (status === "done") stats.done++;
      if (status === "skipped") stats.skippedVisits++;
    }
    // AMC cleaning log, if the tracker had one.
    for (const e of Array.isArray(c.cleaningLog) ? c.cleaningLog : []) {
      const due = isoDay(e.dueDate) ?? isoDay(e.doneDate);
      if (!due) continue;
      await client.query(
        `insert into public.service_visits (site_id, kind, due_date, status, done_date, technician, notes, legacy_id)
         values ($1, 'amc', $2, $3, $4, $5, $6, $7) on conflict (legacy_id) do nothing`,
        [siteId, due, isoDay(e.doneDate) ? "done" : "pending", isoDay(e.doneDate), clean(e.technician), clean(e.notes) ?? "Cleaning", e.id],
      );
      stats.extra++;
    }
  }
  // Technicians and brands from the tracker go into the service lists.
  const admin = backup.admin ?? {};
  await client.query(
    `update public.app_settings set value = value
        || jsonb_build_object('technicians', (select coalesce(jsonb_agg(distinct x), '[]') from jsonb_array_elements_text(coalesce(value->'technicians','[]') || $1::jsonb) x))
      where key = 'service'`,
    [JSON.stringify((admin.technicians ?? []).map(clean).filter(Boolean))],
  );
  const check = await client.query(
    `select count(*)::int sites, (select count(*)::int from public.service_visits v join public.service_sites s on s.id = v.site_id where s.legacy_id is not null) visits
       from public.service_sites where legacy_id is not null`,
  );
  console.log({ ...stats, inDatabase: check.rows[0] });
  await client.query(apply ? "commit" : "rollback");
  console.log(apply ? "Imported." : "Dry run: nothing kept. Add --apply to import.");
} catch (e) {
  await client.query("rollback");
  console.error("ERROR:", e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
