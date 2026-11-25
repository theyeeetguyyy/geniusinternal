// Supabase CLI wrappers that read .env.local:  node scripts/db.mjs push | types
import { execSync } from "node:child_process";
import fs from "node:fs";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", env: { ...process.env, ...env }, ...opts });

const cmd = process.argv[2];
if (cmd === "push") {
  run(`npx supabase db push --db-url "${env.SUPABASE_DB_URL}" --yes`);
} else if (cmd === "types") {
  const out = execSync(`npx supabase gen types --lang typescript --project-id ${env.SUPABASE_PROJECT_REF} --schema public`, {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "inherit"],
  });
  fs.writeFileSync(new URL("../src/lib/supabase/database.types.ts", import.meta.url), out);
  console.log("Wrote src/lib/supabase/database.types.ts");
} else {
  console.log("Usage: node scripts/db.mjs push | types");
  process.exitCode = 1;
}
