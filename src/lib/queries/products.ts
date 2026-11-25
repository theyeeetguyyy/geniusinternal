"use client";

import { useQuery } from "@tanstack/react-query";

import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Product = Tables<"products"> & { category: { name: string; kind: string } | null };

/** Active catalogue with category kind, for pickers (panels, inverters…). */
export function useCatalogue() {
  return useQuery({
    queryKey: ["inventory", "catalogue"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("products")
        .select("*, category:product_categories(name, kind)")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return data as unknown as Product[];
    },
  });
}

/** Every product including switched-off ones (inventory management). */
export function useAllProducts() {
  return useQuery({
    queryKey: ["inventory", "products-all"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("products").select("*, category:product_categories(name, kind)").order("name");
      if (error) throw error;
      return data as unknown as Product[];
    },
  });
}

export const byKind = (list: Product[] | undefined, kind: string) => (list ?? []).filter((p) => p.category?.kind === kind);

type Specs = Record<string, unknown>;
const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : d);

/** Panel product -> fields of quote.system.module. */
export function moduleFromProduct(p: Product) {
  const s = (p.specs ?? {}) as Specs;
  return {
    productId: p.id,
    brand: p.brand ?? "",
    model: p.model ?? p.name,
    watt: num(s.watt, 600),
    technology: String(s.technology ?? ""),
    cells: String(s.cells ?? ""),
    efficiency: num(s.efficiency, 21),
    lengthMm: num(s.lengthMm, 2278),
    widthMm: num(s.widthMm, 1134),
    thicknessMm: num(s.thicknessMm, 30),
    weightKg: num(s.weightKg, 30),
    tempCoeff: num(s.tempCoeff, -0.3),
    bifaciality: num(s.bifaciality, 0),
    degradationFirst: num(s.degradationFirst, 1),
    degradationAnnual: num(s.degradationAnnual, 0.4),
    warrantyProduct: num(s.warrantyProduct, 12),
    warrantyPerformance: num(s.warrantyPerformance, 30),
    certifications: String(s.certifications ?? ""),
  };
}

/** Inverter product -> fields of quote.system.inverter. */
export function inverterFromProduct(p: Product) {
  const s = (p.specs ?? {}) as Specs;
  return {
    productId: p.id,
    brand: p.brand ?? "",
    model: p.model ?? p.name,
    kw: num(s.kw, 3),
    phase: String(s.phase ?? "Single phase"),
    mppt: num(s.mppt, 2),
    maxEfficiency: num(s.maxEfficiency, 97.5),
    maxDcVoltage: num(s.maxDcVoltage, 600),
    protection: String(s.protection ?? "IP65, anti-islanding, surge protection"),
    monitoring: String(s.monitoring ?? "Wi-Fi monitoring with mobile app"),
    warranty: num(s.warranty, 10),
  };
}
