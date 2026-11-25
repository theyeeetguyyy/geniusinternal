// Run SQL against the project database: node scripts/sql.mjs "select 1"  |  node scripts/sql.mjs -f file.sql
import fs from "node:fs";
import pg from "pg";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const args = process.argv.slice(2);
const sql = args[0] === "-f" ? fs.readFileSync(args[1], "utf8") : args.join(" ");
const client = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
client.on("notice", (n) => console.log("NOTICE:", n.message));
await client.connect();
try {
  const res = await client.query(sql);
  const list = Array.isArray(res) ? res : [res];
  for (const r of list) if (r.rows?.length) console.table(r.rows);
  else console.log(r.command ?? "ok", r.rowCount ?? "");
} catch (e) {
  console.error("ERROR:", e.message, e.position ? `(position ${e.position})` : "");
  process.exitCode = 1;
} finally {
  await client.end();
}
