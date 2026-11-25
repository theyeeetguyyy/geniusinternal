"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/lib/access";
import { date, inr, istToday } from "@/lib/format";
import { useWarehouses } from "@/lib/queries/inventory";
import { useCatalogue } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { InventoryTabs } from "./inventory-tabs";
import { useSuppliers } from "./suppliers-view";

export const PO_STATUS: Record<string, { l: string; c: string }> = {
  draft: { l: "Draft", c: "slate" },
  ordered: { l: "Ordered", c: "blue" },
  partial: { l: "Partly received", c: "amber" },
  received: { l: "Received", c: "green" },
  cancelled: { l: "Cancelled", c: "red" },
};

type PoRow = { id: string; number: string | null; status: string; order_date: string; expected_date: string | null; total: number; supplier: { name: string } | null };

export function PurchasesView() {
  const access = useAccess();
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [newOpen, setNewOpen] = useState(false);
  const wantsNew = params.get("new") === "1";
  const showNew = newOpen || wantsNew;
  const setShowNew = (o: boolean) => {
    setNewOpen(o);
    if (!o && wantsNew) router.replace(pathname);
  };

  const pos = useQuery({
    queryKey: ["inventory", "pos"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("purchase_orders")
        .select("id, number, status, order_date, expected_date, total, supplier:suppliers(name)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as unknown as PoRow[];
    },
  });

  const columns: Column<PoRow>[] = [
    { key: "number", header: "PO", sort: (p) => p.number, cell: (p) => <span className="font-mono text-xs">{p.number}</span> },
    { key: "supplier", header: "Supplier", sort: (p) => p.supplier?.name ?? "", cell: (p) => <span className="font-medium">{p.supplier?.name}</span> },
    { key: "date", header: "Ordered", sort: (p) => p.order_date, cell: (p) => date(p.order_date) },
    { key: "expected", header: "Expected", hide: "md", sort: (p) => p.expected_date, cell: (p) => (p.expected_date ? date(p.expected_date) : "—") },
    { key: "total", header: "Total", align: "right", sort: (p) => Number(p.total), cell: (p) => inr(p.total) },
    { key: "status", header: "Status", sort: (p) => p.status, cell: (p) => <ToneBadge color={PO_STATUS[p.status]?.c}>{PO_STATUS[p.status]?.l ?? p.status}</ToneBadge> },
  ];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description="Orders to suppliers. Receiving goods adds them to stock and updates the cost price."
        actions={
          access.can("inventory.purchase") ? (
            <Button onClick={() => setShowNew(true)}>
              <Plus /> New purchase order
            </Button>
          ) : null
        }
      />
      <InventoryTabs />
      <DataTable
        rows={pos.data}
        columns={columns}
        rowId={(p) => p.id}
        loading={pos.isPending}
        search={(p) => `${p.number ?? ""} ${p.supplier?.name ?? ""}`}
        searchPlaceholder="PO number or supplier"
        onRowClick={(p) => router.push(`/inventory/purchases/${p.id}`)}
        exportName="purchase-orders"
        empty="No purchase orders yet."
      />
      {showNew ? <NewPoDialog supplierId={params.get("supplier") ?? ""} onClose={() => setShowNew(false)} /> : null}
    </div>
  );
}

type Line = { product_id: string; qty: string; unit_cost: string; gst_rate: string };

function NewPoDialog({ supplierId, onClose }: { supplierId: string; onClose: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const suppliers = useSuppliers();
  const warehouses = useWarehouses();
  const catalogue = useCatalogue();
  const [supplier, setSupplier] = useState(supplierId);
  const [warehouse, setWarehouse] = useState("");
  const [expected, setExpected] = useState("");
  const [ref, setRef] = useState("");
  const [lines, setLines] = useState<Line[]>([{ product_id: "", qty: "", unit_cost: "", gst_rate: "5" }]);
  const [busy, setBusy] = useState(false);
  const wh = warehouse || warehouses.data?.find((w) => w.is_default)?.id || "";
  const total = lines.reduce((a, l) => a + Number(l.qty || 0) * Number(l.unit_cost || 0) * (1 + Number(l.gst_rate || 0) / 100), 0);

  async function save() {
    const valid = lines.filter((l) => l.product_id && Number(l.qty) > 0);
    if (!supplier || !valid.length) return toast.error("Choose a supplier and add at least one line.");
    setBusy(true);
    const sb = supabaseBrowser();
    const { data: po, error } = await sb
      .from("purchase_orders")
      .insert({ supplier_id: supplier, warehouse_id: wh || null, expected_date: expected || null, supplier_ref: ref.trim() || null, order_date: istToday() })
      .select("id, number")
      .single();
    if (error) {
      setBusy(false);
      return toast.error(error.message);
    }
    const { error: e2 } = await sb.from("purchase_order_items").insert(
      valid.map((l, i) => ({ po_id: po.id, product_id: l.product_id, qty: Number(l.qty), unit_cost: Number(l.unit_cost || 0), gst_rate: Number(l.gst_rate || 0), sort: i })),
    );
    setBusy(false);
    if (e2) return toast.error(e2.message);
    toast.success(`Purchase order ${po.number} created`);
    qc.invalidateQueries({ queryKey: ["inventory"] });
    onClose();
    router.push(`/inventory/purchases/${po.id}`);
  }

  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="New purchase order" className="sm:max-w-2xl">
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Supplier</Label>
            <Select value={supplier} onValueChange={setSupplier}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose supplier" />
              </SelectTrigger>
              <SelectContent>
                {suppliers.data
                  ?.filter((s) => s.active)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Deliver to</Label>
            <Select value={wh} onValueChange={setWarehouse}>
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
            <Label className="text-xs">Expected</Label>
            <Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} className="h-8" />
          </div>
          <div className="col-span-2 space-y-1 sm:col-span-4">
            <Label className="text-xs">Supplier quote / reference</Label>
            <Input value={ref} onChange={(e) => setRef(e.target.value)} className="h-8" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Items</Label>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-12 gap-1.5">
              <div className="col-span-12 sm:col-span-6">
                <Select
                  value={l.product_id}
                  onValueChange={(v) => {
                    const p = catalogue.data?.find((x) => x.id === v);
                    setLine(i, { product_id: v, gst_rate: String(p?.gst_rate ?? 5) });
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Product" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalogue.data?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Input className="col-span-3 h-8 sm:col-span-2" inputMode="decimal" placeholder="Qty" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value.replace(/[^\d.]/g, "") })} />
              <Input className="col-span-4 h-8 sm:col-span-2" inputMode="decimal" placeholder="Rate ₹" value={l.unit_cost} onChange={(e) => setLine(i, { unit_cost: e.target.value.replace(/[^\d.]/g, "") })} />
              <Input className="col-span-3 h-8 sm:col-span-1" inputMode="decimal" placeholder="GST" value={l.gst_rate} onChange={(e) => setLine(i, { gst_rate: e.target.value.replace(/[^\d.]/g, "") })} />
              <Button variant="ghost" size="icon" className="col-span-2 sm:col-span-1" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label="Remove line" disabled={lines.length === 1}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" onClick={() => setLines((ls) => [...ls, { product_id: "", qty: "", unit_cost: "", gst_rate: "5" }])}>
            <Plus /> Add item
          </Button>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
          <span className="text-muted-foreground">Total with GST</span>
          <span className="tabular font-semibold">{inr(total)}</span>
        </div>
        <Button className="w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Create purchase order
        </Button>
      </div>
    </ResponsiveModal>
  );
}
