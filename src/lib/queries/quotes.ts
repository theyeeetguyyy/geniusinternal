"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAccess } from "@/lib/access";
import { istToday } from "@/lib/format";
import { computeQuote, type BankInfo, type CompanyInfo, type SubsidyRules } from "@/lib/quote/compute";
import { resolveQuote, type QuoteData } from "@/lib/quote/defaults";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables, TablesUpdate } from "@/lib/supabase/database.types";

export type QuoteRow = Tables<"quotes">;
export type Template = Tables<"quote_templates">;

export type QuoteFilters = { q?: string; status?: string; owner?: "me" | "all" | string };

const likeSafe = (s: string) => s.toLowerCase().replace(/[%_\\]/g, (m) => `\\${m}`);

export function useQuotes(f: QuoteFilters) {
  const { userId } = useAccess();
  return useQuery({
    queryKey: ["quotes", "list", f, userId],
    placeholderData: (p) => p,
    queryFn: async () => {
      let q = supabaseBrowser()
        .from("quotes")
        .select("id, number, status, client_name, client_phone, city, kwp, total, net, owner_id, lead_id, view_count, last_viewed_at, sent_at, valid_until, updated_at, theme", { count: "exact" });
      if (f.status && f.status !== "all") q = q.eq("status", f.status);
      if (f.owner === "me") q = q.eq("owner_id", userId);
      else if (f.owner && f.owner !== "all") q = q.eq("owner_id", f.owner);
      if (f.q?.trim()) q = q.ilike("search", `%${likeSafe(f.q.trim())}%`);
      const { data, error, count } = await q.order("updated_at", { ascending: false }).limit(300);
      if (error) throw error;
      return { rows: data, count: count ?? 0 };
    },
  });
}

export function useQuote(id: string) {
  return useQuery({
    queryKey: ["quotes", "one", id],
    staleTime: Infinity, // the editor owns the document while open
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("quotes").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useTemplates() {
  return useQuery({
    queryKey: ["quotes", "templates"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("quote_templates").select("*").eq("active", true).order("sort");
      if (error) throw error;
      return data;
    },
  });
}

/** Company, bank and subsidy rules for rendering documents. */
export function useDocSettings() {
  return useQuery({
    queryKey: ["setting", "doc"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("app_settings").select("key, value").in("key", ["company", "bank", "subsidy"]);
      if (error) throw error;
      const get = (k: string) => (data.find((r) => r.key === k)?.value ?? {}) as Record<string, unknown>;
      return {
        company: get("company") as unknown as CompanyInfo,
        bank: get("bank") as unknown as BankInfo,
        subsidy: get("subsidy") as unknown as SubsidyRules,
      };
    },
  });
}

/** Columns kept in step with the document so lists and reports stay fast. */
export function listColumns(data: QuoteData, rules?: SubsidyRules) {
  const { c } = computeQuote(data, rules);
  return {
    client_name: [data.client.salutation, data.client.name].filter(Boolean).join(" ").trim(),
    client_phone: data.client.phone || null,
    city: data.client.city || null,
    segment: (data.client.category || "residential").toLowerCase().includes("commercial") ? "commercial" : "residential",
    kwp: Number(c.kwp.toFixed(3)),
    total: Math.round(c.price.total * 100) / 100,
    net: Math.round(c.price.net * 100) / 100,
    theme: data.meta.design,
  };
}

export function useCreateQuote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      template: Template | null;
      /** Template to record on the quote (defaults to `template`). */
      templateId?: string | null;
      /** A whole quote to start from instead of a template (copying an old quote). */
      base?: QuoteData;
      leadId?: string | null;
      seed: Partial<QuoteData>;
      rules?: SubsidyRules;
    }) => {
      const data = resolveQuote(input.base ?? input.template?.data ?? {}, input.seed);
      const today = istToday();
      data.meta.date = today;
      const { data: row, error } = await supabaseBrowser()
        .from("quotes")
        .insert({
          lead_id: input.leadId ?? null,
          template_id: input.templateId !== undefined ? input.templateId : (input.template?.id ?? null),
          data: data as never,
          issue_date: today,
          ...listColumns(data, input.rules),
        })
        .select("id, number")
        .single();
      if (error) throw error;
      // The number is assigned by the database; store it inside the document too.
      const withNumber = { ...data, meta: { ...data.meta, number: row.number ?? "" } };
      await supabaseBrowser().from("quotes").update({ data: withNumber as never }).eq("id", row.id);
      return row;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] });
      qc.invalidateQueries({ queryKey: ["leads"] });
    },
  });
}

export async function saveQuote(id: string, data: QuoteData, rules: SubsidyRules | undefined, extra: TablesUpdate<"quotes"> = {}) {
  const { error } = await supabaseBrowser()
    .from("quotes")
    .update({ data: data as never, ...listColumns(data, rules), ...extra })
    .eq("id", id);
  if (error) throw error;
}

/** Copy a quote as a new draft with its own number. Returns the copy's id and number. */
export async function duplicateQuote(id: string) {
  const sb = supabaseBrowser();
  const { data: src, error: readError } = await sb
    .from("quotes")
    .select("data, renders, lead_id, template_id, client_name, client_phone, city, segment, kwp, total, net, theme")
    .eq("id", id)
    .single();
  if (readError) throw readError;
  const doc = (src.data ?? {}) as QuoteData;
  const withNumber = (n: string) => ({ ...doc, meta: { ...doc.meta, number: n } }) as never;
  const { data: copy, error } = await sb
    .from("quotes")
    .insert({ ...src, data: withNumber("") })
    .select("id, number")
    .single();
  if (error) throw error;
  await sb.from("quotes").update({ data: withNumber(copy.number ?? "") }).eq("id", copy.id);
  return copy;
}

/** Download the PDF of a saved quote (rendered on the server). */
export async function downloadQuotePdf(id: string, number: string | null, clientName: string | null) {
  const res = await fetch(`/api/quotes/${id}/pdf`);
  if (!res.ok) throw new Error((await res.text()) || `PDF failed (${res.status})`);
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const client = (clientName || "client").replace(/[^\w]+/g, "-");
  a.download = `Genius-Solar-Proposal-${(number ?? "").replace(/[^\w]+/g, "-")}-${client}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Every template, including switched-off ones (for Settings and "Save as template"). */
export function useAllTemplates(enabled = true) {
  return useQuery({
    queryKey: ["quotes", "templates", "all"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("quote_templates").select("*").order("sort").order("name");
      if (error) throw error;
      return data;
    },
  });
}
