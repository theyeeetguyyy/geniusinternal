import type { QuoteData } from "./defaults";

/**
 * The reusable part of a quote: everything except the customer (only their
 * type is kept: home, society or business), this quote's number / date /
 * status, who prepared it and the exact map location. New quotes made from
 * the template fill those in themselves.
 */
export function templateFromQuote(d: QuoteData): Record<string, unknown> {
  const t = structuredClone(d) as Partial<QuoteData>;
  t.client = { category: d.client.category } as QuoteData["client"];
  delete t.version;
  t.meta = { validDays: d.meta.validDays, design: d.meta.design, installDays: d.meta.installDays } as QuoteData["meta"];
  const site: Partial<QuoteData["site"]> = { ...d.site };
  delete site.latitude;
  delete site.longitude;
  t.site = site as QuoteData["site"];
  return t as Record<string, unknown>;
}

/** Map the quote's customer category to a template segment. */
export function segmentOf(category: string | undefined): "residential" | "society" | "commercial" | "industrial" | "institutional" {
  const c = (category ?? "").toLowerCase();
  if (c.includes("society") || c.includes("rwa")) return "society";
  if (c.includes("industr") || c.includes("factory")) return "industrial";
  if (c.includes("school") || c.includes("hospital") || c.includes("institut")) return "institutional";
  if (c.includes("commercial") || c.includes("shop") || c.includes("office")) return "commercial";
  return "residential";
}

export const SEGMENT_LABEL: Record<string, string> = {
  residential: "Home",
  society: "Society",
  commercial: "Shop / office",
  industrial: "Factory",
  institutional: "School / hospital",
};
