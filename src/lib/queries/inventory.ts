"use client";

import { useQuery } from "@tanstack/react-query";

import { useAccess } from "@/lib/access";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Category = Tables<"product_categories">;
export type Warehouse = Tables<"warehouses">;
export type Movement = Tables<"stock_movements">;

export const KINDS: { v: string; l: string; sign: 1 | -1 | 0 }[] = [
  { v: "purchase", l: "Stock in (purchase)", sign: 1 },
  { v: "opening", l: "Opening stock", sign: 1 },
  { v: "return", l: "Returned from site", sign: 1 },
  { v: "issue", l: "Issued to a project / site", sign: -1 },
  { v: "damage", l: "Damaged / scrapped", sign: -1 },
  { v: "adjustment", l: "Correction (+ or −)", sign: 0 },
];

export const kindLabel = (k: string) => KINDS.find((x) => x.v === k)?.l ?? k;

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

/** Stock per product (all locations). Needs inventory.view; empty otherwise. */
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

export function useMovements(productId?: string) {
  const { can } = useAccess();
  return useQuery({
    queryKey: ["inventory", "movements", productId ?? "all"],
    enabled: can("inventory.view"),
    queryFn: async () => {
      let q = supabaseBrowser()
        .from("stock_movements")
        .select("*, product:products(name, sku, unit), warehouse:warehouses(name), project:projects(code, name)")
        .order("occurred_at", { ascending: false })
        .limit(300);
      if (productId) q = q.eq("product_id", productId);
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as (Movement & {
        product: { name: string; sku: string; unit: string } | null;
        warehouse: { name: string } | null;
        project: { code: string; name: string } | null;
      })[];
    },
  });
}
