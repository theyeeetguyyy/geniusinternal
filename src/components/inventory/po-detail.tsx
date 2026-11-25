"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, PackageCheck, Plus, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAccess } from "@/lib/access";
import { date, inr, num } from "@/lib/format";
import { useCatalogue } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PO_STATUS } from "./purchases-view";

type Item = { id: string; product_id: string; qty: number; unit_cost: number; gst_rate: number; received_qty: number; product: { name: string; unit: string } | null };

export function PoDetail() {
  const { id } = useParams<{ id: string }>();
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const catalogue = useCatalogue();
  const [receiving, setReceiving] = useState(false);
  const [adding, setAdding] = useState({ product_id: "", qty: "", unit_cost: "" });
  const canEdit = access.can("inventory.purchase");

  const po = useQuery({
    queryKey: ["inventory", "po", id],
    queryFn: async () => {
      const sb = supabaseBrowser();
      const [head, items] = await Promise.all([
        sb.from("purchase_orders").select("*, supplier:suppliers(name, phone), warehouse:warehouses(name)").eq("id", id).maybeSingle(),
        sb.from("purchase_order_items").select("*, product:products(name, unit)").eq("po_id", id).order("sort"),
      ]);
      if (head.error) throw head.error;
      return { head: head.data as (typeof head.data & { supplier: { name: string; phone: string | null } | null; warehouse: { name: string } | null }) | null, items: (items.data ?? []) as unknown as Item[] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["inventory"] });

  if (po.isPending) return <Skeleton className="mx-auto h-80 max-w-5xl" />;
  const h = po.data?.head;
  if (!h) return <p className="py-20 text-center text-sm text-muted-foreground">Purchase order not found.</p>;
  const items = po.data!.items;
  const draft = h.status === "draft";
  const open = ["ordered", "partial"].includes(h.status);

  async function setStatus(status: string, msg: string) {
    const { error } = await supabaseBrowser().from("purchase_orders").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(msg);
    refresh();
  }
  async function removePo() {
    if (!(await confirm({ title: `Delete ${h!.number}?`, description: "Only drafts can be deleted.", confirmText: "Delete", destructive: true }))) return;
    const { error } = await supabaseBrowser().from("purchase_orders").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Purchase order deleted");
    refresh();
    router.push("/inventory/purchases");
  }
  async function updateItem(it: Item, patch: { qty?: number; unit_cost?: number }) {
    const { error } = await supabaseBrowser().from("purchase_order_items").update(patch).eq("id", it.id);
    if (error) return toast.error(error.message);
    refresh();
  }
  async function removeItem(it: Item) {
    const { error } = await supabaseBrowser().from("purchase_order_items").delete().eq("id", it.id);
    if (error) return toast.error(error.message);
    refresh();
  }
  async function addItem() {
    if (!adding.product_id || !Number(adding.qty)) return;
    const p = catalogue.data?.find((x) => x.id === adding.product_id);
    const { error } = await supabaseBrowser()
      .from("purchase_order_items")
      .insert({ po_id: id, product_id: adding.product_id, qty: Number(adding.qty), unit_cost: Number(adding.unit_cost || 0), gst_rate: Number(p?.gst_rate ?? 5), sort: items.length });
    if (error) return toast.error(error.message);
    setAdding({ product_id: "", qty: "", unit_cost: "" });
    refresh();
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/inventory/purchases" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Purchase orders
      </Link>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            {h.number} <ToneBadge color={PO_STATUS[h.status]?.c}>{PO_STATUS[h.status]?.l}</ToneBadge>
          </span>
        }
        description={`${h.supplier?.name ?? ""} · ordered ${date(h.order_date)}${h.expected_date ? ` · expected ${date(h.expected_date)}` : ""} · deliver to ${h.warehouse?.name ?? "default store"}`}
        actions={
          canEdit ? (
            <>
              {draft ? (
                <>
                  <Button variant="ghost" onClick={() => void removePo()}>
                    <Trash2 /> Delete
                  </Button>
                  <Button onClick={() => void setStatus("ordered", "Marked as ordered")} disabled={!items.length}>
                    <Send /> Mark as ordered
                  </Button>
                </>
              ) : null}
              {open ? (
                <>
                  <Button variant="ghost" onClick={() => void setStatus("cancelled", "Order cancelled")}>
                    <Ban /> Cancel order
                  </Button>
                  <Button onClick={() => setReceiving(true)}>
                    <PackageCheck /> Receive goods
                  </Button>
                </>
              ) : null}
            </>
          ) : null
        }
      />

      <div className="overflow-hidden rounded-lg border bg-card shadow-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Item</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead className="text-right">GST</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Received</TableHead>
              {draft && canEdit ? <TableHead className="w-8" /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((it) => (
              <TableRow key={it.id}>
                <TableCell className="font-medium">{it.product?.name}</TableCell>
                <TableCell className="tabular text-right">
                  {draft && canEdit ? (
                    <Input className="ml-auto h-7 w-20 text-right" defaultValue={String(it.qty)} onBlur={(e) => Number(e.target.value) > 0 && Number(e.target.value) !== Number(it.qty) && void updateItem(it, { qty: Number(e.target.value) })} />
                  ) : (
                    `${num(it.qty)} ${it.product?.unit ?? ""}`
                  )}
                </TableCell>
                <TableCell className="tabular text-right">
                  {draft && canEdit ? (
                    <Input className="ml-auto h-7 w-24 text-right" defaultValue={String(it.unit_cost)} onBlur={(e) => Number(e.target.value) !== Number(it.unit_cost) && void updateItem(it, { unit_cost: Number(e.target.value) || 0 })} />
                  ) : (
                    inr(it.unit_cost)
                  )}
                </TableCell>
                <TableCell className="tabular text-right">{it.gst_rate}%</TableCell>
                <TableCell className="tabular text-right">{inr(Number(it.qty) * Number(it.unit_cost) * (1 + Number(it.gst_rate) / 100))}</TableCell>
                <TableCell className="tabular text-right">
                  {num(it.received_qty)} / {num(it.qty)}
                </TableCell>
                {draft && canEdit ? (
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" onClick={() => void removeItem(it)} aria-label="Remove item">
                      <Trash2 />
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
            {draft && canEdit ? (
              <TableRow>
                <TableCell>
                  <Select value={adding.product_id} onValueChange={(v) => setAdding({ ...adding, product_id: v })}>
                    <SelectTrigger className="w-full min-w-48">
                      <SelectValue placeholder="Add a product…" />
                    </SelectTrigger>
                    <SelectContent>
                      {catalogue.data?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input className="ml-auto h-7 w-20 text-right" placeholder="Qty" value={adding.qty} onChange={(e) => setAdding({ ...adding, qty: e.target.value.replace(/[^\d.]/g, "") })} />
                </TableCell>
                <TableCell>
                  <Input className="ml-auto h-7 w-24 text-right" placeholder="Rate" value={adding.unit_cost} onChange={(e) => setAdding({ ...adding, unit_cost: e.target.value.replace(/[^\d.]/g, "") })} />
                </TableCell>
                <TableCell colSpan={4}>
                  <Button size="sm" variant="outline" onClick={() => void addItem()} disabled={!adding.product_id || !Number(adding.qty)}>
                    <Plus /> Add
                  </Button>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        <div className="flex justify-end gap-6 border-t px-4 py-2.5 text-sm">
          <span className="text-muted-foreground">Before GST {inr(h.subtotal)}</span>
          <span className="text-muted-foreground">GST {inr(h.tax)}</span>
          <span className="font-semibold">Total {inr(h.total)}</span>
        </div>
      </div>
      {receiving ? <ReceiveDialog poId={id} items={items} onClose={() => setReceiving(false)} onDone={refresh} /> : null}
    </div>
  );
}

function ReceiveDialog({ poId, items, onClose, onDone }: { poId: string; items: Item[]; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(items.map((it) => [it.id, String(Math.max(0, Number(it.qty) - Number(it.received_qty)))])));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const payload = items.map((it) => ({ item_id: it.id, qty: Number(qty[it.id] || 0) })).filter((x) => x.qty > 0);
    const { error } = await supabaseBrowser().rpc("receive_purchase", { p_po_id: poId, p_items: payload, p_note: note || undefined });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Goods received and added to stock");
    onDone();
    onClose();
  }
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Receive goods" description="Enter what actually arrived. Stock and cost prices update.">
      <div className="space-y-2 pt-1">
        {items.map((it) => (
          <div key={it.id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-sm">{it.product?.name}</span>
            <span className="text-xs text-muted-foreground">
              {num(it.received_qty)}/{num(it.qty)} done
            </span>
            <Input className="h-8 w-24 text-right" inputMode="decimal" value={qty[it.id] ?? ""} onChange={(e) => setQty({ ...qty, [it.id]: e.target.value.replace(/[^\d.]/g, "") })} />
          </div>
        ))}
        <Input placeholder="Delivery note / bill number" value={note} onChange={(e) => setNote(e.target.value)} className="h-8" />
        <Button className="w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : <PackageCheck />} Add to stock
        </Button>
      </div>
    </ResponsiveModal>
  );
}
