"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { inrExact } from "@/lib/format";
import { GST_PRESETS, useCategories, useCosts, withGst } from "@/lib/queries/inventory";
import type { Product } from "@/lib/queries/products";
import { kwFromText, wattFromText } from "@/lib/quote/product-specs";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Specs the quote maker reads, per category kind. */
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

/** The one spec that sets the quote's size, shown up front and read from the name when left empty. */
const SIZE_SPEC: Record<string, { key: string; label: string; unit: string; fromText: (...t: string[]) => number | null }> = {
  panel: { key: "watt", label: "Watt per panel", unit: "Wp", fromText: wattFromText },
  inverter: { key: "kw", label: "Inverter size", unit: "kW", fromText: kwFromText },
};

export const UNITS = ["nos", "m", "set", "kg", "kwp", "lot", "job", "pair", "roll", "box"];

const decimal = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

/**
 * Add or edit an item. The code (SKU) is numbered automatically when left
 * empty; cost price is entered before GST and the total with GST is shown.
 */
export function ProductDialog({
  product,
  initialName,
  onClose,
  onSaved,
}: {
  product: Product | null;
  initialName?: string;
  onClose: () => void;
  /** Called with the saved item and its cost price (e.g. to add it to a purchase straight away). */
  onSaved?: (p: Product, cost: number | null) => void;
}) {
  const access = useAccess();
  const categories = useCategories();
  const costs = useCosts();
  const qc = useQueryClient();
  const canCost = access.can("inventory.view_costs") && access.canAny("inventory.manage_products", "inventory.purchase");
  const nextSku = useQuery({
    queryKey: ["inventory", "next-sku"],
    enabled: !product,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().rpc("next_product_sku");
      if (error) throw error;
      return data;
    },
  });

  const blank = {
    name: initialName ?? "",
    sku: "",
    category_id: "",
    unit: "nos",
    hsn_code: "",
    brand: "",
    model: "",
    description: "",
    reorder_level: "",
    track_stock: true,
    active: true,
  };
  const [f, setF] = useState(() =>
    product
      ? {
          name: product.name,
          sku: product.sku,
          category_id: product.category_id ?? "",
          unit: product.unit,
          hsn_code: product.hsn_code ?? "",
          brand: product.brand ?? "",
          model: product.model ?? "",
          description: product.description ?? "",
          reorder_level: product.reorder_level ? String(product.reorder_level) : "",
          track_stock: product.track_stock,
          active: product.active,
        }
      : blank,
  );
  const startGst = Number(product?.gst_rate ?? 18);
  const [gst, setGst] = useState(String(startGst));
  const [customGst, setCustomGst] = useState(!GST_PRESETS.includes(startGst as (typeof GST_PRESETS)[number]));
  const [cost, setCost] = useState<string | null>(null);
  const [specs, setSpecs] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries((product?.specs ?? {}) as Record<string, unknown>).map(([k, v]) => [k, v == null ? "" : String(v)])),
  );
  const [extraKey, setExtraKey] = useState("");
  const [more, setMore] = useState(Boolean(product && (product.brand || product.model || product.description || !product.track_stock)));
  const [busy, setBusy] = useState(false);

  const kind = categories.data?.find((c) => c.id === f.category_id)?.kind ?? "";
  const sizeSpec = SIZE_SPEC[kind] ?? null;
  const sizeFromName = sizeSpec ? sizeSpec.fromText(f.name, f.model) : null;
  const known = (SPEC_FIELDS[kind] ?? []).filter((x) => x.key !== sizeSpec?.key);
  const extra = Object.keys(specs).filter((k) => k !== sizeSpec?.key && !known.some((x) => x.key === k));
  const costValue = cost ?? (product ? String(costs.data?.get(product.id)?.cost_price ?? "") : "");
  const costNum = Number(costValue || 0);
  const gstNum = Number(gst || 0);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save(addAnother: boolean) {
    if (!f.name.trim()) return toast.error("Enter the item name.");
    if (gst === "" || gstNum < 0 || gstNum > 100) return toast.error("GST must be between 0 and 100%.");
    setBusy(true);
    const specOut: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(specs)) {
      if (v === "") continue;
      const isNum = k === sizeSpec?.key || known.find((x) => x.key === k)?.num;
      specOut[k] = isNum ? Number(v) : v;
    }
    // Watt / kW left empty: keep the one in the name ("ADANI 630 DCR"), so quotes size the plant right.
    if (sizeSpec && !(Number(specOut[sizeSpec.key]) > 0) && sizeFromName) specOut[sizeSpec.key] = sizeFromName;
    const row = {
      name: f.name.trim(),
      sku: f.sku.trim().toUpperCase(), // empty = next number (set by the database)
      category_id: f.category_id || null,
      unit: f.unit,
      hsn_code: f.hsn_code.trim() || null,
      gst_rate: gstNum,
      brand: f.brand.trim() || null,
      model: f.model.trim() || null,
      description: f.description.trim() || null,
      reorder_level: Number(f.reorder_level) || 0,
      track_stock: f.track_stock,
      active: f.active,
      specs: specOut as never,
    };
    const sb = supabaseBrowser();
    const sel = "*, category:product_categories(name, kind)";
    const res = product ? await sb.from("products").update(row).eq("id", product.id).select(sel).single() : await sb.from("products").insert(row).select(sel).single();
    if (res.error) {
      setBusy(false);
      return toast.error(res.error.code === "23505" ? "Another item already uses this code." : res.error.message);
    }
    const saved = res.data as unknown as Product;
    if (canCost && cost !== null) {
      const { error } = await sb.from("product_costs").upsert({ product_id: saved.id, cost_price: cost === "" ? null : Number(cost) });
      if (error) toast.error(`Cost price not saved: ${error.message}`);
    }
    setBusy(false);
    toast.success(product ? "Item saved" : `Item ${saved.sku} added`, { description: product ? undefined : saved.name });
    qc.invalidateQueries({ queryKey: ["inventory"] });
    onSaved?.(saved, costValue === "" ? null : Number(costValue));
    if (addAnother && !product) {
      setF({ ...blank, name: "", category_id: f.category_id, unit: f.unit });
      setCost(null);
      setSpecs({});
      void nextSku.refetch();
      return;
    }
    onClose();
  }

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={product ? `Edit ${product.name}` : "New item"} className="sm:max-w-xl">
      <form
        className="space-y-3.5 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          void save(false);
        }}
      >
        <div className="space-y-1">
          <Label className="text-xs">Item name</Label>
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Mid clamp GI 35 mm" autoFocus={!product} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1.4fr_0.8fr]">
          <div className="space-y-1">
            <Label className="text-xs">Item code</Label>
            <Input
              value={f.sku}
              onChange={(e) => set("sku", e.target.value)}
              placeholder={product ? "" : nextSku.data ? `${nextSku.data} (automatic)` : "Automatic"}
              className="font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Category</Label>
            <Select value={f.category_id || "none"} onValueChange={(v) => set("category_id", v === "none" ? "" : v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No category</SelectItem>
                {categories.data
                  ?.filter((c) => c.active || c.id === f.category_id)
                  .map((c) => (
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
        </div>

        {sizeSpec ? (
          <div className="grid grid-cols-2 items-end gap-3">
            <div className="space-y-1">
              <Label className="text-xs">{sizeSpec.label}</Label>
              <div className="relative">
                <Input
                  inputMode="decimal"
                  value={specs[sizeSpec.key] ?? ""}
                  onChange={(e) => setSpecs((x) => ({ ...x, [sizeSpec.key]: decimal(e.target.value) }))}
                  placeholder={sizeFromName ? String(sizeFromName) : ""}
                  className="tabular pr-10"
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{sizeSpec.unit}</span>
              </div>
            </div>
            <p className="pb-2 text-[11px] text-muted-foreground">
              {specs[sizeSpec.key]
                ? sizeFromName && Number(specs[sizeSpec.key]) !== sizeFromName
                  ? `The name says ${sizeFromName} ${sizeSpec.unit}. Quotes use ${specs[sizeSpec.key]} ${sizeSpec.unit}.`
                  : "Quotes use this to work out the plant size."
                : sizeFromName
                  ? `Empty: ${sizeFromName} ${sizeSpec.unit} from the name is used.`
                  : "Quotes use this to work out the plant size."}
            </p>
          </div>
        ) : null}

        <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
          <div className={cn("grid gap-3", canCost ? "sm:grid-cols-[1fr_1.3fr]" : "")}>
            {canCost ? (
              <div className="space-y-1">
                <Label className="text-xs">Cost price (before GST)</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                  <Input inputMode="decimal" value={costValue} onChange={(e) => setCost(decimal(e.target.value))} placeholder="0" className="tabular pl-6" />
                </div>
              </div>
            ) : null}
            <div className="space-y-1">
              <Label className="text-xs">GST</Label>
              <div className="flex gap-1">
                {GST_PRESETS.map((r) => (
                  <Button
                    key={r}
                    type="button"
                    size="sm"
                    variant={!customGst && gstNum === r ? "default" : "outline"}
                    className="h-8 flex-1"
                    onClick={() => {
                      setCustomGst(false);
                      setGst(String(r));
                    }}
                  >
                    {r}%
                  </Button>
                ))}
                {customGst ? (
                  <div className="relative w-20">
                    <Input inputMode="decimal" value={gst} onChange={(e) => setGst(decimal(e.target.value))} className="tabular h-8 pr-5" autoFocus />
                    <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                  </div>
                ) : (
                  <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setCustomGst(true)}>
                    Other
                  </Button>
                )}
              </div>
            </div>
          </div>
          {canCost ? (
            <p className="tabular flex flex-wrap items-baseline gap-x-1.5 text-sm">
              <span className="text-muted-foreground">Cost with GST</span>
              <span className="text-muted-foreground">
                {inrExact(costNum)} + {gstNum}% ({inrExact(withGst(costNum, gstNum) - costNum)}) =
              </span>
              <b className="text-base">{inrExact(withGst(costNum, gstNum))}</b>
              <span className="text-muted-foreground">per {f.unit}</span>
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Warn when stock falls to</Label>
            <Input inputMode="decimal" value={f.reorder_level} onChange={(e) => set("reorder_level", decimal(e.target.value))} placeholder="Off" className="tabular" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">HSN code</Label>
            <Input value={f.hsn_code} onChange={(e) => set("hsn_code", e.target.value)} placeholder="Optional" className="font-mono" />
          </div>
        </div>

        <button type="button" onClick={() => setMore((m) => !m)} className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ChevronDown className={cn("size-3.5 transition-transform", more && "rotate-180")} /> More details (brand, model, notes{known.length ? ", specs for quotes" : ""})
        </button>
        {more ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Brand</Label>
                <Input value={f.brand} onChange={(e) => set("brand", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Model</Label>
                <Input value={f.model} onChange={(e) => set("model", e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} className="min-h-14" />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={f.track_stock} onCheckedChange={(v) => set("track_stock", v)} /> Count stock
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={f.active} onCheckedChange={(v) => set("active", v)} /> In use
              </label>
            </div>
            {known.length || extra.length ? (
              <div className="rounded-xl border p-3">
                <p className="eyebrow mb-2">Specs used by the quote maker</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {known.map((s) => (
                    <div key={s.key} className="space-y-1">
                      <Label className="text-[11px]">{s.label}</Label>
                      <Input
                        value={specs[s.key] ?? ""}
                        inputMode={s.num ? "decimal" : undefined}
                        onChange={(e) => setSpecs((x) => ({ ...x, [s.key]: s.num ? e.target.value.replace(/[^\d.-]/g, "") : e.target.value }))}
                        className="h-8"
                      />
                    </div>
                  ))}
                  {extra.map((k) => (
                    <div key={k} className="space-y-1">
                      <Label className="flex items-center justify-between text-[11px]">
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
                  <Input value={extraKey} onChange={(e) => setExtraKey(e.target.value)} placeholder="Another spec (e.g. size)" className="h-8 w-56" />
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
          </div>
        ) : null}

        <div className="flex gap-2 pt-1">
          {!product && !onSaved ? (
            <Button type="button" variant="outline" className="h-10 flex-1" onClick={() => void save(true)} disabled={busy}>
              Save and add another
            </Button>
          ) : null}
          <Button type="submit" className="h-10 flex-1" disabled={busy}>
            {busy ? <Spinner /> : null} {product ? "Save item" : "Add item"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  );
}
