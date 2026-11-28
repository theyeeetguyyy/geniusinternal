"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/lib/access";
import { num } from "@/lib/format";
import { useActiveProjects, useStock, useWarehouses, type AdjustKind } from "@/lib/queries/inventory";
import { useCatalogue, type Product } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ProductPicker } from "./product-picker";

const CHOICES: { v: AdjustKind; l: string; hint: string }[] = [
  { v: "opening", l: "Opening stock", hint: "Stock you already had before using this app." },
  { v: "return", l: "Came back", hint: "Unused material returned from a site." },
  { v: "damage", l: "Damaged / lost", hint: "Broken, stolen or written off." },
  { v: "adjustment", l: "Count correction", hint: "The physical count differs from the app." },
];

/**
 * Stock changes that are not a purchase or a sale. Saved as a new ledger
 * entry; a mistake is undone from the Stock ledger, never edited.
 */
export function AdjustDialog({ product, onClose }: { product?: Product | null; onClose: () => void }) {
  const access = useAccess();
  const catalogue = useCatalogue();
  const stock = useStock();
  const warehouses = useWarehouses();
  const projects = useActiveProjects();
  const qc = useQueryClient();
  const [productId, setProductId] = useState(product?.id ?? "");
  const [kind, setKind] = useState<AdjustKind>("adjustment");
  const [dir, setDir] = useState<1 | -1>(1);
  const [qty, setQty] = useState("");
  const [rate, setRate] = useState("");
  const [projectId, setProjectId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const wh = warehouseId || warehouses.data?.find((w) => w.is_default)?.id || warehouses.data?.[0]?.id || "";
  const item = catalogue.data?.find((p) => p.id === productId) ?? product ?? null;
  const sign = kind === "adjustment" ? dir : kind === "damage" ? -1 : 1;
  const n = Number(qty) || 0;
  const now = Number(stock.data?.get(productId)?.qty ?? 0);

  async function save() {
    if (!item || !wh || n <= 0) return toast.error("Choose the item and enter a quantity above zero.");
    if (kind === "adjustment" && !note.trim()) return toast.error("Write why the count changed (e.g. physical count on 27 Nov).");
    setBusy(true);
    const { error } = await supabaseBrowser()
      .from("stock_movements")
      .insert({
        product_id: item.id,
        warehouse_id: wh,
        kind,
        qty: sign * n,
        unit_cost: kind === "opening" && rate ? Number(rate) : null,
        project_id: kind === "return" && projectId ? projectId : null,
        note: note.trim() || null,
      });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${item.name}: ${sign > 0 ? "+" : "−"}${num(n)} ${item.unit}`);
    qc.invalidateQueries({ queryKey: ["inventory"] });
    onClose();
  }

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Correct stock" description="For anything that is not a purchase or a sale.">
      <div className="space-y-3 pt-1">
        {!product ? (
          <div className="space-y-1">
            <Label className="text-xs">Item</Label>
            <ProductPicker products={catalogue.data} stock={stock.data} value={productId} onPick={(p) => setProductId(p.id)} trackedOnly />
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-1.5">
          {CHOICES.map((c) => (
            <button
              key={c.v}
              type="button"
              onClick={() => setKind(c.v)}
              className={cn("rounded-lg border px-2.5 py-2 text-left transition-colors", kind === c.v ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted")}
            >
              <span className="block text-sm font-medium">{c.l}</span>
              <span className="block text-[11px] leading-tight text-muted-foreground">{c.hint}</span>
            </button>
          ))}
        </div>
        {kind === "adjustment" ? (
          <div className="grid grid-cols-2 gap-1.5">
            <Button type="button" variant={dir === 1 ? "default" : "outline"} onClick={() => setDir(1)}>
              Add to stock
            </Button>
            <Button type="button" variant={dir === -1 ? "default" : "outline"} onClick={() => setDir(-1)}>
              Remove from stock
            </Button>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Quantity {item ? `(${item.unit})` : ""}</Label>
            <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))} className="tabular" autoFocus={Boolean(product)} />
          </div>
          {kind === "opening" && access.can("inventory.view_costs") ? (
            <div className="space-y-1">
              <Label className="text-xs">Rate per unit ₹ (optional)</Label>
              <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} className="tabular" />
            </div>
          ) : kind === "return" ? (
            <div className="space-y-1">
              <Label className="text-xs">From project</Label>
              <Select value={projectId || "none"} onValueChange={(v) => setProjectId(v === "none" ? "" : v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not linked</SelectItem>
                  {projects.data?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.client_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>
        {/* Every kind of entry needs the right godown when there is more than one. */}
        {(warehouses.data?.length ?? 0) > 1 ? (
          <div className="space-y-1">
            <Label className="text-xs">Godown</Label>
            <Select value={wh} onValueChange={setWarehouseId}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses.data?.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label className="text-xs">Note {kind === "adjustment" ? "(needed)" : "(optional)"}</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === "adjustment" ? "Why the count changed" : "Anything to remember"} />
        </div>
        {item && item.track_stock ? (
          <p className="tabular rounded-lg bg-muted/50 px-3 py-2 text-sm">
            In stock <b>{num(now)}</b> {item.unit}
            {n > 0 ? (
              <>
                {" "}
                → <b className={cn(now + sign * n < 0 && "text-destructive")}>{num(now + sign * n)}</b> {item.unit}
              </>
            ) : null}
          </p>
        ) : null}
        <Button className="h-10 w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Save
        </Button>
      </div>
    </ResponsiveModal>
  );
}
