"use client";

import { useQuery } from "@tanstack/react-query";

import { kwFromText, specNumber, wattFromText } from "@/lib/quote/product-specs";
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

/** Watt of one panel: the item's "Watt" spec, else read from its name or model ("ADANI 630 DCR"). Null when unknown. */
export function panelWatt(p: Product): number | null {
  return specNumber(((p.specs ?? {}) as Specs).watt) ?? wattFromText(p.name, p.model);
}

/** Inverter size: the item's "Size kW" spec, else read from its name or model ("HAVELLS INVERTER 3.3 KW"). Null when unknown. */
export function inverterKw(p: Product): number | null {
  return specNumber(((p.specs ?? {}) as Specs).kw) ?? kwFromText(p.name, p.model);
}

/** Panel product -> fields of quote.system.module. Watt is left out when the item does not say it, so the quote keeps its own. */
export function moduleFromProduct(p: Product) {
  const s = (p.specs ?? {}) as Specs;
  const watt = panelWatt(p);
  return {
    productId: p.id,
    brand: p.brand ?? "",
    model: p.model ?? p.name,
    ...(watt ? { watt } : {}),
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

/** Inverter product -> fields of quote.system.inverter. Size is left out when the item does not say it. */
export function inverterFromProduct(p: Product) {
  const s = (p.specs ?? {}) as Specs;
  const kw = inverterKw(p);
  return {
    productId: p.id,
    brand: p.brand ?? "",
    model: p.model ?? p.name,
    ...(kw ? { kw } : {}),
    phase: String(s.phase ?? "Single phase"),
    mppt: num(s.mppt, 2),
    maxEfficiency: num(s.maxEfficiency, 97.5),
    maxDcVoltage: num(s.maxDcVoltage, 600),
    protection: String(s.protection ?? "IP65, anti-islanding, surge protection"),
    monitoring: String(s.monitoring ?? "Wi-Fi monitoring with mobile app"),
    warranty: num(s.warranty, 10),
  };
}
