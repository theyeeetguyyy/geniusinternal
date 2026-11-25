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
import { useWarehouses } from "@/lib/queries/inventory";
import { useCatalogue } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";

export function TransferDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const catalogue = useCatalogue();
  const warehouses = useWarehouses();
  const [product, setProduct] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!product || !from || !to || !Number(qty)) return toast.error("Fill product, both locations and quantity.");
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("transfer_stock", { p_product: product, p_from: from, p_to: to, p_qty: Number(qty), p_note: note || undefined });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Stock moved");
    qc.invalidateQueries({ queryKey: ["inventory"] });
    onClose();
  }

  const whSelect = (value: string, set: (v: string) => void, label: string) => (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={set}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Location" />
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
  );

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Move stock between locations" description="E.g. from the store to a site, or between stores.">
      <div className="space-y-3 pt-1">
        <div className="space-y-1">
          <Label className="text-xs">Product</Label>
          <Select value={product} onValueChange={setProduct}>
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
          {whSelect(from, setFrom, "From")}
          {whSelect(to, setTo, "To")}
          <div className="space-y-1">
            <Label className="text-xs">Quantity</Label>
            <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Note</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        {(warehouses.data?.length ?? 0) < 2 ? <p className="text-xs text-muted-foreground">Add another location in Categories and locations first.</p> : null}
        <Button className="w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Move stock
        </Button>
      </div>
    </ResponsiveModal>
  );
}
