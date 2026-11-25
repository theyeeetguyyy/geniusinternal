"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { KINDS, useWarehouses } from "@/lib/queries/inventory";
import { useCatalogue, type Product } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Record stock coming in or going out. The ledger is never edited: mistakes get a correction entry. */
export function StockDialog({ dir, product, onClose }: { dir: "in" | "out"; product?: Product; onClose: () => void }) {
  const catalogue = useCatalogue();
  const warehouses = useWarehouses();
  const qc = useQueryClient();
  const kinds = KINDS.filter((k) => (dir === "in" ? k.sign >= 0 : k.sign <= 0));
  const [productId, setProductId] = useState(product?.id ?? "");
  const [warehouseId, setWarehouseId] = useState("");
  const [kind, setKind] = useState(kinds[0]!.v);
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [projectId, setProjectId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const wh = warehouseId || warehouses.data?.find((w) => w.is_default)?.id || warehouses.data?.[0]?.id || "";

  const projects = useQuery({
    queryKey: ["projects", "active-lite"],
    queryFn: async () => {
      const { data } = await supabaseBrowser().from("projects").select("id, code, name").eq("status", "active").order("created_at", { ascending: false }).limit(100);
      return data ?? [];
    },
  });

  async function save() {
    const n = Number(qty);
    if (!productId || !wh || !n) return toast.error("Choose a product and enter the quantity.");
    setBusy(true);
    const signed = kind === "adjustment" ? n : dir === "out" ? -Math.abs(n) : Math.abs(n);
    const { error } = await supabaseBrowser()
      .from("stock_movements")
      .insert({
        product_id: productId,
        warehouse_id: wh,
        kind,
        qty: signed,
        unit_cost: unitCost ? Number(unitCost) : null,
        project_id: projectId || null,
        note: note.trim() || null,
      });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Stock updated");
    qc.invalidateQueries({ queryKey: ["inventory"] });
    onClose();
  }

  const unit = catalogue.data?.find((p) => p.id === productId)?.unit ?? "";

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={dir === "in" ? "Stock in" : "Stock out"}>
      <div className="space-y-3 pt-1">
        <div className="space-y-1">
          <Label className="text-xs">Product</Label>
          <Select value={productId} onValueChange={setProductId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose product" />
            </SelectTrigger>
            <SelectContent>
              {catalogue.data
                ?.filter((p) => p.track_stock)
                .map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {kinds.map((k) => (
                  <SelectItem key={k.v} value={k.v}>
                    {k.l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Location</Label>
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
          <div className="space-y-1">
            <Label className="text-xs">Quantity {unit ? `(${unit})` : ""}</Label>
            <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.-]/g, ""))} className="tabular" autoFocus />
          </div>
          {dir === "in" ? (
            <div className="space-y-1">
              <Label className="text-xs">Cost per unit ₹</Label>
              <Input inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value.replace(/[^\d.]/g, ""))} className="tabular" />
            </div>
          ) : (
            <div className="space-y-1">
              <Label className="text-xs">For project</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Optional" />
                </SelectTrigger>
                <SelectContent>
                  {projects.data?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Note / bill number</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {kind === "adjustment" ? <p className="text-xs text-muted-foreground">Use a minus sign to reduce stock, e.g. -2.</p> : null}
        <Button className="h-11 w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Save
        </Button>
      </div>
    </ResponsiveModal>
  );
}
