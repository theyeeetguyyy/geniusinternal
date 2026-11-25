"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useAccess } from "@/lib/access";
import { useCategories, useCosts } from "@/lib/queries/inventory";
import type { Product } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";

const SPEC_FIELDS: Record<string, { key: string; label: string; num?: boolean }[]> = {
  panel: [
    { key: "watt", label: "Watt (Wp)", num: true },
    { key: "efficiency", label: "Efficiency %", num: true },
    { key: "lengthMm", label: "Length mm", num: true },
    { key: "widthMm", label: "Width mm", num: true },
    { key: "thicknessMm", label: "Thickness mm", num: true },
    { key: "weightKg", label: "Weight kg", num: true },
    { key: "tempCoeff", label: "Temp. coeff %/°C", num: true },
    { key: "bifaciality", label: "Bifaciality %", num: true },
    { key: "degradationAnnual", label: "Yearly loss %", num: true },
    { key: "warrantyProduct", label: "Product warranty yrs", num: true },
    { key: "warrantyPerformance", label: "Power warranty yrs", num: true },
    { key: "technology", label: "Technology" },
    { key: "cells", label: "Cells" },
    { key: "certifications", label: "Certifications" },
  ],
  inverter: [
    { key: "kw", label: "Size kW", num: true },
    { key: "phase", label: "Phase" },
    { key: "mppt", label: "MPPT count", num: true },
    { key: "maxEfficiency", label: "Max efficiency %", num: true },
    { key: "maxDcVoltage", label: "Max DC volts", num: true },
    { key: "warranty", label: "Warranty yrs", num: true },
    { key: "protection", label: "Protection" },
    { key: "monitoring", label: "Monitoring" },
  ],
};

const UNITS = ["nos", "m", "set", "kg", "kwp", "lot", "job", "pair", "roll", "box"];

export function ProductDialog({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const access = useAccess();
  const categories = useCategories();
  const costs = useCosts();
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    brand: product?.brand ?? "",
    model: product?.model ?? "",
    category_id: product?.category_id ?? "",
    unit: product?.unit ?? "nos",
    hsn_code: product?.hsn_code ?? "",
    gst_rate: String(product?.gst_rate ?? 5),
    sell_price: product?.sell_price != null ? String(product.sell_price) : "",
    mrp: product?.mrp != null ? String(product.mrp) : "",
    reorder_level: String(product?.reorder_level ?? 0),
    track_stock: product?.track_stock ?? true,
    track_serials: product?.track_serials ?? false,
    active: product?.active ?? true,
    description: product?.description ?? "",
  });
  const [specs, setSpecs] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries((product?.specs ?? {}) as Record<string, unknown>).map(([k, v]) => [k, v == null ? "" : String(v)])),
  );
  const [extraKey, setExtraKey] = useState("");
  const [cost, setCost] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const kind = categories.data?.find((c) => c.id === f.category_id)?.kind ?? "";
  const known = SPEC_FIELDS[kind] ?? [];
  const extra = Object.keys(specs).filter((k) => !known.some((x) => x.key === k));
  const canCost = access.can("inventory.view_costs") && access.canAny("inventory.manage_products", "inventory.purchase");
  const costValue = cost ?? (product ? String(costs.data?.get(product.id)?.cost_price ?? "") : "");

  async function save() {
    if (!f.name.trim() || !f.sku.trim()) return toast.error("Name and SKU are needed.");
    setBusy(true);
    const specOut: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(specs)) {
      if (v === "") continue;
      const isNum = known.find((x) => x.key === k)?.num;
      specOut[k] = isNum ? Number(v) : v;
    }
    const row = {
      name: f.name.trim(),
      sku: f.sku.trim().toUpperCase(),
      brand: f.brand.trim() || null,
      model: f.model.trim() || null,
      category_id: f.category_id || null,
      unit: f.unit,
      hsn_code: f.hsn_code.trim() || null,
      gst_rate: Number(f.gst_rate) || 0,
      sell_price: f.sell_price === "" ? null : Number(f.sell_price),
      mrp: f.mrp === "" ? null : Number(f.mrp),
      reorder_level: Number(f.reorder_level) || 0,
      track_stock: f.track_stock,
      track_serials: f.track_serials,
      active: f.active,
      description: f.description.trim() || null,
      specs: specOut as never,
    };
    const sb = supabaseBrowser();
    const res = product ? await sb.from("products").update(row).eq("id", product.id).select("id").single() : await sb.from("products").insert(row).select("id").single();
    if (res.error) {
      setBusy(false);
      return toast.error(res.error.code === "23505" ? "Another product already uses this SKU." : res.error.message);
    }
    if (canCost && cost !== null) {
      const { error } = await sb.from("product_costs").upsert({ product_id: res.data.id, cost_price: cost === "" ? null : Number(cost) });
      if (error) toast.error(`Cost not saved: ${error.message}`);
    }
    setBusy(false);
    toast.success(product ? "Product saved" : "Product added");
    qc.invalidateQueries({ queryKey: ["inventory"] });
    onClose();
  }

  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={product ? `Edit ${product.name}` : "New product"} className="sm:max-w-2xl">
      <div className="space-y-4 pt-1">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <F label="Name" span={4} value={f.name} onChange={(v) => set("name", v)} />
          <F label="SKU / code" value={f.sku} onChange={(v) => set("sku", v)} />
          <F label="Brand" value={f.brand} onChange={(v) => set("brand", v)} />
          <F label="Model" span={2} value={f.model} onChange={(v) => set("model", v)} />
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Category</Label>
            <Select value={f.category_id} onValueChange={(v) => set("category_id", v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                {categories.data?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Unit</Label>
            <Select value={f.unit} onValueChange={(v) => set("unit", v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {UNITS.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <F label="HSN" value={f.hsn_code} onChange={(v) => set("hsn_code", v)} />
          <F label="Selling price ₹" value={f.sell_price} num onChange={(v) => set("sell_price", v)} />
          <F label="MRP ₹" value={f.mrp} num onChange={(v) => set("mrp", v)} />
          <F label="GST %" value={f.gst_rate} num onChange={(v) => set("gst_rate", v)} />
          <F label="Alert below qty" value={f.reorder_level} num onChange={(v) => set("reorder_level", v)} />
          {canCost ? <F label="Cost price ₹ (private)" span={2} value={costValue} num onChange={(v) => setCost(v)} /> : null}
        </div>
        <div className="flex flex-wrap gap-4">
          <Toggle label="Track stock" value={f.track_stock} onChange={(v) => set("track_stock", v)} />
          <Toggle label="Track serial numbers" value={f.track_serials} onChange={(v) => set("track_serials", v)} />
          <Toggle label="Active" value={f.active} onChange={(v) => set("active", v)} />
        </div>
        {known.length || extra.length || kind ? (
          <div className="rounded-xl border bg-muted/30 p-3">
            <p className="eyebrow mb-2">Specifications {known.length ? "(used by the quote maker)" : ""}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {known.map((s) => (
                <F key={s.key} label={s.label} value={specs[s.key] ?? ""} num={s.num} onChange={(v) => setSpecs((x) => ({ ...x, [s.key]: v }))} />
              ))}
              {extra.map((k) => (
                <div key={k} className="space-y-1">
                  <Label className="flex items-center justify-between text-xs">
                    {k}
                    <button type="button" aria-label={`Remove ${k}`} onClick={() => setSpecs((x) => Object.fromEntries(Object.entries(x).filter(([kk]) => kk !== k)))}>
                      <Trash2 className="size-3" />
                    </button>
                  </Label>
                  <Input value={specs[k] ?? ""} onChange={(e) => setSpecs((x) => ({ ...x, [k]: e.target.value }))} className="h-8" />
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <Input value={extraKey} onChange={(e) => setExtraKey(e.target.value)} placeholder="Add another spec (e.g. size)" className="h-8 w-56" />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!extraKey.trim()}
                onClick={() => {
                  setSpecs((x) => ({ ...x, [extraKey.trim()]: "" }));
                  setExtraKey("");
                }}
              >
                <Plus /> Add
              </Button>
            </div>
          </div>
        ) : null}
        <F label="Description" span={4} value={f.description} onChange={(v) => set("description", v)} />
        <Button className="h-11 w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} {product ? "Save product" : "Add product"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}

function F({ label, value, onChange, num, span }: { label: string; value: string; onChange: (v: string) => void; num?: boolean; span?: number }) {
  return (
    <div className="space-y-1" style={span ? { gridColumn: `span ${span} / span ${span}` } : undefined}>
      <Label className="text-xs">{label}</Label>
      <Input value={value} inputMode={num ? "decimal" : undefined} onChange={(e) => onChange(num ? e.target.value.replace(/[^\d.-]/g, "") : e.target.value)} className="h-8" />
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <Switch checked={value} onCheckedChange={onChange} /> {label}
    </label>
  );
}
