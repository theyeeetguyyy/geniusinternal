"use client";

import { useQuery } from "@tanstack/react-query";

import { useAccess } from "@/lib/access";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Category = Tables<"product_categories">;
export type Warehouse = Tables<"warehouses">;
export type Movement = Tables<"stock_movements">;
export type DocKind = "purchase" | "sale";

/** Ledger entry types in plain words. sign: +1 adds stock, −1 removes, 0 either. */
export const KINDS: { v: string; l: string; sign: 1 | -1 | 0 }[] = [
  { v: "purchase", l: "Purchase", sign: 1 },
  { v: "issue", l: "Sale", sign: -1 },
  { v: "opening", l: "Opening stock", sign: 1 },
  { v: "return", l: "Returned to godown", sign: 1 },
  { v: "damage", l: "Damaged / lost", sign: -1 },
  { v: "adjustment", l: "Correction", sign: 0 },
  { v: "transfer_in", l: "Moved in", sign: 1 },
  { v: "transfer_out", l: "Moved out", sign: -1 },
];
/** What can be entered by hand (purchases and sales have their own pages). */
export const ADJUST_KINDS = ["opening", "return", "damage", "adjustment"] as const;
export type AdjustKind = (typeof ADJUST_KINDS)[number];

export const kindLabel = (k: string) => KINDS.find((x) => x.v === k)?.l ?? k;

/** GST rates offered as one-tap choices; anything else is typed as custom. */
export const GST_PRESETS = [5, 12, 18] as const;

/** Price including GST, to the paisa. */
export const withGst = (rate: number, gst: number) => Math.round(rate * (1 + gst / 100) * 100) / 100;

export const DOC_LABEL: Record<DocKind, { one: string; many: string; path: string }> = {
  purchase: { one: "Purchase", many: "Purchases", path: "/inventory/purchases" },
  sale: { one: "Sale", many: "Sales", path: "/inventory/sales" },
};

export function useCategories() {
  return useQuery({
    queryKey: ["inventory", "categories"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("product_categories").select("*").order("sort");
      if (error) throw error;
      return data;
    },
  });
}

export function useWarehouses() {
  return useQuery({
    queryKey: ["inventory", "warehouses"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("warehouses").select("*").eq("active", true).order("is_default", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

/** Stock per product (all godowns). Needs inventory.view; empty otherwise. */
export function useStock() {
  const { can } = useAccess();
  return useQuery({
    queryKey: ["inventory", "stock"],
    enabled: can("inventory.view"),
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("product_stock").select("*");
      if (error) throw error;
      return new Map((data ?? []).map((r) => [r.product_id!, r]));
    },
  });
}

/** Cost price and last bought rate per product (needs inventory.view_costs). */
export function useCosts() {
  const { can } = useAccess();
  return useQuery({
    queryKey: ["inventory", "costs"],
    enabled: can("inventory.view_costs"),
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("product_costs").select("*");
      if (error) throw error;
      return new Map((data ?? []).map((r) => [r.product_id, r]));
    },
  });
}

export type MovementRow = Movement & {
  product: { name: string; sku: string; unit: string; gst_rate: number } | null;
  warehouse: { name: string } | null;
  project: { code: string; name: string } | null;
  doc: { id: string; kind: DocKind; number: string } | null;
};

export function useMovements(filter: { productId?: string; projectId?: string } = {}) {
  const { can } = useAccess();
  return useQuery({
    queryKey: ["inventory", "movements", filter.productId ?? "all", filter.projectId ?? "all"],
    enabled: can("inventory.view"),
    queryFn: async () => {
      let q = supabaseBrowser()
        .from("stock_movements")
        .select("*, product:products(name, sku, unit, gst_rate), warehouse:warehouses(name), project:projects(code, name), doc:stock_docs(id, kind, number)")
        .order("occurred_at", { ascending: false })
        .limit(500);
      if (filter.productId) q = q.eq("product_id", filter.productId);
      if (filter.projectId) q = q.eq("project_id", filter.projectId);
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as MovementRow[];
    },
  });
}

export type StockDocRow = Tables<"stock_docs"> & {
  supplier: { name: string } | null;
  project: { code: string; name: string } | null;
  warehouse: { name: string } | null;
};
export type StockDocLine = Tables<"stock_doc_lines"> & {
  product: { name: string; sku: string; unit: string; gst_rate: number; track_stock: boolean } | null;
};

const DOC_SELECT = "*, supplier:suppliers(name), project:projects(code, name), warehouse:warehouses(name)";

/** Purchases or sales, newest first. */
export function useStockDocs(kind: DocKind, filter: { projectId?: string } = {}) {
  const { can } = useAccess();
  const allowed = kind === "sale" ? can("inventory.view") : can("inventory.purchase") || can("inventory.view_costs");
  return useQuery({
    queryKey: ["inventory", "docs", kind, filter.projectId ?? "all"],
    enabled: allowed,
    queryFn: async () => {
      let q = supabaseBrowser().from("stock_docs").select(DOC_SELECT).eq("kind", kind).order("doc_date", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
      if (filter.projectId) q = q.eq("project_id", filter.projectId);
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as StockDocRow[];
    },
  });
}

/** One purchase / sale with its lines. */
export function useStockDoc(id: string | null | undefined) {
  return useQuery({
    queryKey: ["inventory", "doc", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const sb = supabaseBrowser();
      const [head, lines] = await Promise.all([
        sb.from("stock_docs").select(DOC_SELECT).eq("id", id!).maybeSingle(),
        sb.from("stock_doc_lines").select("*, product:products(name, sku, unit, gst_rate, track_stock)").eq("doc_id", id!).order("sort"),
      ]);
      if (head.error) throw head.error;
      if (lines.error) throw lines.error;
      return head.data ? { doc: head.data as unknown as StockDocRow, lines: lines.data as unknown as StockDocLine[] } : null;
    },
  });
}

/** Lines of many sales at once (project page: what went to this project). */
export function useDocLines(docIds: string[]) {
  return useQuery({
    queryKey: ["inventory", "doc-lines", docIds],
    enabled: docIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("stock_doc_lines")
        .select("*, product:products(name, sku, unit, gst_rate, track_stock)")
        .in("doc_id", docIds)
        .order("sort");
      if (error) throw error;
      return data as unknown as StockDocLine[];
    },
  });
}

export type DocInput = {
  kind: DocKind;
  doc_date: string;
  warehouse_id: string | null;
  supplier_id?: string | null;
  bill_no?: string;
  project_id?: string | null;
  customer_name?: string;
  notes?: string;
};
export type LineInput = { product_id: string; qty: number; rate?: number | null; gst_rate?: number | null; note?: string };

/** Create (id = null) or update a purchase / sale. The database posts the stock. */
export async function saveStockDoc(id: string | null, doc: DocInput, lines: LineInput[], updateCosts = true) {
  const { data, error } = await supabaseBrowser().rpc("save_stock_doc", {
    // The function takes null for "new"; generated types do not know that.
    p_id: id as string,
    p_doc: doc,
    p_lines: lines,
    p_update_costs: updateCosts,
  });
  if (error) throw error;
  return data;
}

export async function deleteStockDoc(id: string) {
  const { error } = await supabaseBrowser().rpc("delete_stock_doc", { p_id: id });
  if (error) throw error;
}

/** Active projects for pickers (sales, stock corrections). */
export function useActiveProjects() {
  return useQuery({
    queryKey: ["projects", "active-lite"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("projects")
        .select("id, code, name, client_name, status")
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
}
