import "server-only";

import type { DocContext } from "@/components/quote-doc/parts";
import type { BankInfo, CompanyInfo, SubsidyRules } from "@/lib/quote/compute";
import { resolveQuote, type QuoteData } from "@/lib/quote/defaults";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";

export type LoadedQuote = { row: Tables<"quotes">; data: QuoteData; ctx: DocContext; rules?: SubsidyRules };

/** Everything needed to render one quote document on the server (secret key: caller must have authorised access). */
export async function loadQuoteForRender(where: { id: string } | { token: string }): Promise<LoadedQuote | null> {
  const admin = supabaseAdmin();
  let query = admin.from("quotes").select("*");
  query = "id" in where ? query.eq("id", where.id) : query.eq("share_token", where.token).eq("share_enabled", true);
  const { data: row } = await query.maybeSingle();
  if (!row) return null;

  const { data: settings } = await admin.from("app_settings").select("key, value").in("key", ["company", "bank", "subsidy"]);
  const get = (k: string) => (settings?.find((s) => s.key === k)?.value ?? {}) as Record<string, unknown>;

  const renders = (row.renders ?? {}) as { roof?: { path: string; pins?: Record<string, { x: number; y: number }> } };
  let roof: DocContext["renders"] = undefined;
  if (renders.roof?.path) {
    const { data: signed } = await admin.storage.from("files").createSignedUrl(renders.roof.path, 60 * 30);
    if (signed?.signedUrl) roof = { roof: { src: signed.signedUrl, pins: renders.roof.pins } };
  }

  const data = resolveQuote({}, row.data);
  return {
    row,
    data,
    rules: get("subsidy") as SubsidyRules,
    ctx: {
      company: get("company") as unknown as CompanyInfo,
      bank: get("bank") as unknown as BankInfo,
      number: row.number ?? data.meta.number,
      issueDate: row.issue_date,
      validUntil: row.valid_until ?? row.issue_date,
      draft: data.meta.status !== "final",
      renders: roof,
    },
  };
}
