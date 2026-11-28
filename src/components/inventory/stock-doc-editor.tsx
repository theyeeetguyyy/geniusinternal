"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Copy, Plus, Save, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { OwnerChip } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { dateTime, inr, inrExact, istToday, num } from "@/lib/format";
import {
  DOC_LABEL,
  deleteStockDoc,
  saveStockDoc,
  useActiveProjects,
  useCosts,
  useStock,
  useStockDoc,
  useWarehouses,
  withGst,
  type DocKind,
  type StockDocLine,
  type StockDocRow,
} from "@/lib/queries/inventory";
import { useCatalogue, type Product } from "@/lib/queries/products";
import { cn } from "@/lib/utils";
import { ProductDialog } from "./product-dialog";
import { ProductPicker } from "./product-picker";
import { SupplierDialog, useSuppliers } from "./suppliers-view";

type Line = { key: string; product_id: string; qty: string; rate: string; gst: string; note: string };
type Head = { doc_date: string; warehouse_id: string; supplier_id: string; bill_no: string; project_id: string; customer_name: string; notes: string };

let seq = 0;
const newKey = () => `l${++seq}`;
const decimal = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

/** Route entry: /inventory/purchases/new, /inventory/purchases/<id>, same for sales. */
export function StockDocRoute({ kind }: { kind: DocKind }) {
  const { id } = useParams<{ id?: string }>();
  return <StockDocEditor kind={kind} id={id} />;
}

/** Purchase (stock in from a supplier) or sale (stock out to a customer / project): new or existing. */
export function StockDocEditor({ kind, id }: { kind: DocKind; id?: string }) {
  const params = useSearchParams();
  const from = id ? null : params.get("from");
  const doc = useStockDoc(id ?? from);
  const label = DOC_LABEL[kind];

  if ((id || from) && doc.isPending) return <Skeleton className="mx-auto h-96 max-w-5xl" />;
  if (id && !doc.data) {
    return (
      <div className="py-20 text-center">
        <p className="font-medium">{label.one} not found</p>
        <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or you do not have access.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={label.path}>Back to {label.many.toLowerCase()}</Link>
        </Button>
      </div>
    );
  }
  return (
    <Form
      key={id ?? `new-${from ?? ""}`}
      kind={kind}
      existing={id ? doc.data!.doc : null}
      lines={doc.data?.lines ?? []}
      copyOf={from ? (doc.data?.doc ?? null) : null}
      preset={{ supplier: params.get("supplier"), project: params.get("project"), item: params.get("item") }}
    />
  );
}

function Form({
  kind,
  existing,
  lines: initialLines,
  copyOf,
  preset,
}: {
  kind: DocKind;
  existing: StockDocRow | null;
  lines: StockDocLine[];
  copyOf: StockDocRow | null;
  preset: { supplier: string | null; project: string | null; item: string | null };
}) {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const catalogue = useCatalogue();
  const stock = useStock();
  const costs = useCosts();
  const warehouses = useWarehouses();
  const suppliers = useSuppliers();
  const projects = useActiveProjects();
  const label = DOC_LABEL[kind];
  const isPurchase = kind === "purchase";
  const canEdit = isPurchase ? access.can("inventory.purchase") : access.can("inventory.adjust");
  const seeCost = access.can("inventory.view_costs");
  const src = existing ?? copyOf;

  const [head, setHead] = useState<Head>(() => ({
    doc_date: existing?.doc_date ?? istToday(),
    warehouse_id: src?.warehouse_id ?? "",
    supplier_id: src?.supplier_id ?? preset.supplier ?? "",
    bill_no: existing?.bill_no ?? "",
    project_id: existing?.project_id ?? preset.project ?? "",
    customer_name: existing?.customer_name ?? "",
    notes: existing?.notes ?? "",
  }));
  const [lines, setLines] = useState<Line[]>(() =>
    initialLines.map((l) => ({
      key: newKey(),
      product_id: l.product_id,
      qty: String(Number(l.qty)),
      rate: l.rate != null ? String(Number(l.rate)) : "",
      gst: l.gst_rate != null ? String(Number(l.gst_rate)) : String(Number(l.product?.gst_rate ?? 18)),
      note: l.note ?? "",
    })),
  );
  const [updateCosts, setUpdateCosts] = useState(true);
  const [dirty, setDirty] = useState(Boolean(copyOf));
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const [addingSupplier, setAddingSupplier] = useState<string | null>(null);
  const qtyRefs = useRef(new Map<string, HTMLInputElement>());
  const [focusKey, setFocusKey] = useState<string | null>(null);

  const products = catalogue.data;
  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);
  const wh = head.warehouse_id || warehouses.data?.find((w) => w.is_default)?.id || "";

  // Quantities this document already took out of (sale) or put into (purchase) the
  // godown, so stock checks while editing count them back.
  const posted = useMemo(() => {
    const m = new Map<string, number>();
    if (existing) for (const l of initialLines) m.set(l.product_id, (m.get(l.product_id) ?? 0) + Number(l.qty));
    return m;
  }, [existing, initialLines]);

  // Prefill from the link (?item=… "Buy more").
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || existing || copyOf || !preset.item || !products) return;
    const p = products.find((x) => x.id === preset.item);
    prefilled.current = true;
    if (p) addLine(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  useEffect(() => {
    if (!focusKey) return;
    const el = qtyRefs.current.get(focusKey);
    if (el) {
      el.focus();
      el.select();
      setFocusKey(null);
    }
  }, [focusKey, lines]);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const touch = () => setDirty(true);
  const setH = <K extends keyof Head>(k: K, v: Head[K]) => {
    setHead((h) => ({ ...h, [k]: v }));
    touch();
  };
  const setLine = (key: string, patch: Partial<Line>) => {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    touch();
  };

  function defaultRate(p: Product, fallback?: number | null) {
    const c = costs.data?.get(p.id);
    const r = c?.last_purchase_price ?? c?.cost_price ?? fallback;
    return r != null ? String(Number(r)) : "";
  }

  function addLine(p: Product, cost?: number | null) {
    const already = lines.find((l) => l.product_id === p.id);
    if (already) {
      toast.info(`${p.name} is already in the list: change its quantity.`);
      setFocusKey(already.key);
      return;
    }
    const key = newKey();
    setLines((ls) => [...ls, { key, product_id: p.id, qty: "", rate: isPurchase ? defaultRate(p, cost) : "", gst: String(Number(p.gst_rate)), note: "" }]);
    setFocusKey(key);
    touch();
  }

  /* ---------------- totals and checks ---------------- */
  const calc = lines.map((l) => {
    const q = Number(l.qty) || 0;
    const r = Number(l.rate) || 0;
    const g = Number(l.gst) || 0;
    return { sub: q * r, tax: (q * r * g) / 100 };
  });
  const subtotal = calc.reduce((a, x) => a + x.sub, 0);
  const tax = calc.reduce((a, x) => a + x.tax, 0);

  const saleValue = (l: Line) => {
    const p = byId.get(l.product_id);
    const c = costs.data?.get(l.product_id)?.cost_price;
    if (!p || c == null) return null;
    return (Number(l.qty) || 0) * withGst(Number(c), Number(p.gst_rate));
  };
  const saleTotal = lines.reduce((a, l) => a + (saleValue(l) ?? 0), 0);

  /** Stock left after this sale, per line (null when not counted). */
  const leftAfter = (l: Line) => {
    const p = byId.get(l.product_id);
    if (!p || !p.track_stock || !stock.data) return null;
    const now = Number(stock.data.get(p.id)?.qty ?? 0);
    const mine = posted.get(p.id) ?? 0;
    return isPurchase ? now - mine + (Number(l.qty) || 0) : now + mine - (Number(l.qty) || 0);
  };

  /* ---------------- actions ---------------- */
  async function save() {
    const filled = lines.filter((l) => l.product_id);
    if (!filled.length) return toast.error("Add at least one item.");
    const bad = filled.find((l) => !(Number(l.qty) > 0));
    if (bad) {
      setFocusKey(bad.key);
      return toast.error(`Enter the quantity for ${byId.get(bad.product_id)?.name ?? "each item"}.`);
    }
    if (!isPurchase && !head.project_id && !head.customer_name.trim()) return toast.error("Choose a project or type the customer name.");
    if (!wh) return toast.error("Add a godown first (Inventory → Setup).");
    if (!isPurchase) {
      const short = filled.filter((l) => (leftAfter(l) ?? 0) < 0);
      if (short.length) {
        const ok = await confirm({
          title: "Not enough stock",
          description: `${short.map((l) => `${byId.get(l.product_id)?.name}: ${num(leftAfter(l)!)} left`).join(", ")}. Save anyway? Stock will show below zero until you record the purchase.`,
          confirmText: "Save anyway",
        });
        if (!ok) return;
      }
    }
    setBusy(true);
    try {
      const newId = await saveStockDoc(
        existing?.id ?? null,
        {
          kind,
          doc_date: head.doc_date || istToday(),
          warehouse_id: wh,
          supplier_id: head.supplier_id || null,
          bill_no: head.bill_no,
          project_id: head.project_id || null,
          customer_name: head.customer_name,
          notes: head.notes,
        },
        filled.map((l) => ({
          product_id: l.product_id,
          qty: Number(l.qty),
          rate: isPurchase ? Number(l.rate) || 0 : null,
          gst_rate: isPurchase ? Number(l.gst) || 0 : null,
          note: l.note,
        })),
        updateCosts,
      );
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast.success(existing ? `${existing.number} saved` : `${label.one} saved`, { description: "Stock is updated." });
      if (!existing) router.replace(`${label.path}/${newId}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    const ok = await confirm({
      title: `Delete ${existing.number}?`,
      description: isPurchase
        ? "Its items are taken back out of stock. The stock ledger keeps a record of the change."
        : "Its items go back into stock. The stock ledger keeps a record of the change.",
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteStockDoc(existing.id);
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["inventory"] });
      toast.success(`${existing.number} deleted`);
      router.push(label.path);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function back() {
    if (dirty && !(await confirm({ title: "Leave without saving?", description: "Your changes on this page will be lost.", confirmText: "Leave" }))) return;
    setDirty(false);
    router.push(label.path);
  }

  const project = projects.data?.find((p) => p.id === head.project_id);
  const title = existing ? existing.number : copyOf ? `New ${label.one.toLowerCase()} (copy of ${copyOf.number})` : `New ${label.one.toLowerCase()}`;
  const filledCount = lines.filter((l) => l.product_id).length;

  // Line layout. Phone: item + remove on top, numbers below. Laptop: one row.
  const cols = isPurchase ? "sm:grid-cols-[1fr_88px_104px_72px_112px_28px]" : seeCost ? "sm:grid-cols-[1fr_96px_88px_112px_28px]" : "sm:grid-cols-[1fr_96px_88px_28px]";
  const L = isPurchase
    ? {
        row: `grid-cols-4 ${cols}`,
        item: "col-span-3 col-start-1 row-start-1 sm:col-span-1",
        remove: "col-start-4 row-start-1 sm:col-start-6",
      }
    : {
        row: `grid-cols-3 ${cols}`,
        item: "col-span-2 col-start-1 row-start-1 sm:col-span-1",
        remove: `col-start-3 row-start-1 ${seeCost ? "sm:col-start-5" : "sm:col-start-4"}`,
      };

  return (
    <div className="mx-auto max-w-5xl pb-6">
      <button type="button" onClick={() => void back()} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {label.many}
      </button>
      <PageHeader
        title={title}
        description={
          isPurchase
            ? "Stock coming into the godown. Rates are before GST; totals include GST."
            : "Material going out to a customer or project. Stock goes down when you save."
        }
        actions={
          canEdit ? (
            <>
              {existing ? (
                <>
                  <Button variant="ghost" onClick={() => router.push(`${label.path}/new?from=${existing.id}`)}>
                    <Copy /> Copy as new
                  </Button>
                  <Button variant="ghost" onClick={() => void remove()}>
                    <Trash2 /> Delete
                  </Button>
                </>
              ) : null}
              <Button onClick={() => void save()} disabled={busy || (!dirty && Boolean(existing))}>
                {busy ? <Spinner /> : <Save />} Save
              </Button>
            </>
          ) : null
        }
      />

      <fieldset disabled={!canEdit || busy} className="space-y-4">
        {/* Details */}
        <section className="grid gap-3 rounded-xl border bg-card p-3 shadow-card sm:grid-cols-4">
          <div className="space-y-1">
            <Label className="text-xs">Date</Label>
            <Input type="date" value={head.doc_date} onChange={(e) => setH("doc_date", e.target.value)} max="2099-12-31" />
          </div>
          {isPurchase ? (
            <>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Supplier</Label>
                <div className="flex gap-1.5">
                  <Select value={head.supplier_id || "none"} onValueChange={(v) => setH("supplier_id", v === "none" ? "" : v)}>
                    <SelectTrigger className="w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not set</SelectItem>
                      {suppliers.data
                        ?.filter((s) => s.active || s.id === head.supplier_id)
                        .map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="icon" aria-label="Add supplier" title="Add a new supplier" onClick={() => setAddingSupplier("")}>
                    <Plus />
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bill / invoice no.</Label>
                <Input value={head.bill_no} onChange={(e) => setH("bill_no", e.target.value)} placeholder="Optional" />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Project</Label>
                <Select
                  value={head.project_id || "none"}
                  onValueChange={(v) => {
                    const p = projects.data?.find((x) => x.id === v);
                    setHead((h) => ({
                      ...h,
                      project_id: v === "none" ? "" : v,
                      // Fill the name from the project unless one was typed for something else.
                      customer_name: p && (!h.customer_name || h.customer_name === project?.client_name) ? p.client_name : h.customer_name,
                    }));
                    touch();
                  }}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No project</SelectItem>
                    {projects.data?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Customer / site</Label>
                <Input value={head.customer_name} onChange={(e) => setH("customer_name", e.target.value)} placeholder={head.project_id ? "From the project" : "Needed"} />
              </div>
            </>
          )}
          {(warehouses.data?.length ?? 0) > 1 ? (
            <div className="space-y-1">
              <Label className="text-xs">{isPurchase ? "Into godown" : "From godown"}</Label>
              <Select value={wh} onValueChange={(v) => setH("warehouse_id", v)}>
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
          <div className={cn("space-y-1", (warehouses.data?.length ?? 0) > 1 ? "sm:col-span-3" : "sm:col-span-4")}>
            <Label className="text-xs">Notes</Label>
            <Textarea value={head.notes} onChange={(e) => setH("notes", e.target.value)} className="min-h-9" rows={1} placeholder="Optional" />
          </div>
        </section>

        {/* Items */}
        <section className="overflow-hidden rounded-xl border bg-card shadow-card">
          <div className={cn("hidden gap-2 border-b bg-muted/40 px-3 py-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase sm:grid", cols)}>
            <span>Item</span>
            {isPurchase ? (
              <>
                <span className="text-right">Qty</span>
                <span className="text-right">Rate ₹</span>
                <span className="text-right">GST %</span>
                <span className="text-right">Total</span>
              </>
            ) : (
              <>
                <span className="text-right">Left after</span>
                <span className="text-right">Qty</span>
                {seeCost ? <span className="text-right">Value at cost</span> : null}
              </>
            )}
            <span />
          </div>
          <ul className="divide-y">
            {lines.map((l, i) => {
              const p = byId.get(l.product_id);
              const left = leftAfter(l);
              const total = calc[i]!.sub + calc[i]!.tax;
              return (
                <li key={l.key} className={cn("grid items-center gap-2 px-3 py-2", L.row)}>
                  <div className={cn("min-w-0", L.item)}>
                    <ProductPicker
                      products={products}
                      stock={stock.data}
                      value={l.product_id}
                      onPick={(np) => {
                        if (np.id !== l.product_id && lines.some((x) => x.product_id === np.id)) return toast.info(`${np.name} is already in the list.`);
                        setLine(l.key, { product_id: np.id, gst: String(Number(np.gst_rate)), rate: isPurchase ? defaultRate(np) : "" });
                      }}
                      trackedOnly={!isPurchase}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={cn("justify-self-end", L.remove)}
                    aria-label="Remove line"
                    onClick={() => {
                      setLines((ls) => ls.filter((x) => x.key !== l.key));
                      touch();
                    }}
                  >
                    <X />
                  </Button>
                  {isPurchase ? (
                    <>
                      <Field label="Qty" unit={p?.unit} className="sm:col-start-2 sm:row-start-1">
                        <Input
                          ref={(el) => {
                            if (el) qtyRefs.current.set(l.key, el);
                            else qtyRefs.current.delete(l.key);
                          }}
                          inputMode="decimal"
                          value={l.qty}
                          onChange={(e) => setLine(l.key, { qty: decimal(e.target.value) })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              (e.currentTarget.closest("li")?.querySelector("[data-rate]") as HTMLInputElement | null)?.focus();
                            }
                          }}
                          className="tabular h-8 text-right"
                          placeholder="0"
                        />
                      </Field>
                      <Field label="Rate ₹" className="sm:col-start-3 sm:row-start-1">
                        <Input
                          data-rate
                          inputMode="decimal"
                          value={l.rate}
                          onChange={(e) => setLine(l.key, { rate: decimal(e.target.value) })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              setPickerOpen(true);
                            }
                          }}
                          className="tabular h-8 text-right"
                          placeholder="0"
                        />
                      </Field>
                      <Field label="GST %" className="sm:col-start-4 sm:row-start-1">
                        <Input inputMode="decimal" value={l.gst} onChange={(e) => setLine(l.key, { gst: decimal(e.target.value) })} className="tabular h-8 text-right" />
                      </Field>
                      <div className="text-right sm:col-start-5 sm:row-start-1">
                        <p className="tabular text-sm font-medium">{inrExact(total)}</p>
                        {Number(l.rate) > 0 ? (
                          <p className="tabular text-[11px] text-muted-foreground">{inrExact(withGst(Number(l.rate), Number(l.gst) || 0))} each</p>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-right sm:col-start-2 sm:row-start-1">
                        {left != null ? (
                          <span className={cn("tabular inline-flex items-center gap-1 text-sm", left < 0 ? "font-medium text-destructive" : "text-muted-foreground")}>
                            {left < 0 ? <AlertTriangle className="size-3.5" /> : null}
                            {num(left)} {p?.unit}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </div>
                      <Field label="Qty" unit={p?.unit} className="sm:col-start-3 sm:row-start-1">
                        <Input
                          ref={(el) => {
                            if (el) qtyRefs.current.set(l.key, el);
                            else qtyRefs.current.delete(l.key);
                          }}
                          inputMode="decimal"
                          value={l.qty}
                          onChange={(e) => setLine(l.key, { qty: decimal(e.target.value) })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              setPickerOpen(true);
                            }
                          }}
                          className="tabular h-8 text-right"
                          placeholder="0"
                        />
                      </Field>
                      {seeCost ? (
                        <p className="tabular text-right text-sm sm:col-start-4 sm:row-start-1">{saleValue(l) != null ? inr(saleValue(l)) : <span className="text-xs text-muted-foreground">No cost</span>}</p>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2 border-t bg-muted/20 px-3 py-2.5">
              <div className="w-full max-w-md">
                <ProductPicker
                  products={products}
                  stock={stock.data}
                  value={null}
                  open={pickerOpen}
                  onOpenChange={setPickerOpen}
                  onPick={(p) => addLine(p)}
                  onCreate={access.can("inventory.manage_products") ? (name) => setCreating(name) : undefined}
                  placeholder={lines.length ? "Add another item…" : "Add an item: type its name"}
                  trackedOnly={!isPurchase}
                  className="border-dashed"
                />
              </div>
              <span className="text-[11px] text-muted-foreground">Enter after the {isPurchase ? "rate" : "quantity"} adds the next item.</span>
            </div>
          ) : null}
          {!lines.length && !canEdit ? <p className="px-3 py-6 text-center text-sm text-muted-foreground">No items.</p> : null}
        </section>

        {/* Totals */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 text-xs text-muted-foreground">
            {isPurchase && canEdit ? (
              <label className="flex items-center gap-2 text-sm text-foreground">
                <Switch checked={updateCosts} onCheckedChange={setUpdateCosts} /> Use these rates as the items&apos; cost price
              </label>
            ) : null}
            {isPurchase && canEdit ? (
              <p className="max-w-sm">Only the newest bill of an item changes its cost price, so fixing an old bill never brings back an old rate.</p>
            ) : null}
            {existing ? (
              <p className="flex flex-wrap items-center gap-1">
                Entered by <OwnerChip userId={existing.created_by} /> on {dateTime(existing.created_at)}
                {existing.updated_at !== existing.created_at ? (
                  <>
                    · changed by <OwnerChip userId={existing.updated_by} /> {dateTime(existing.updated_at)}
                  </>
                ) : null}
              </p>
            ) : null}
            {!isPurchase && project ? (
              <p>
                For project{" "}
                <Link href={`/projects/${project.id}`} className="font-medium text-foreground hover:underline">
                  {project.code} · {project.name}
                </Link>
              </p>
            ) : null}
          </div>
          <div className="tabular min-w-64 space-y-1 rounded-xl border bg-card p-3 text-sm shadow-card">
            {isPurchase ? (
              <>
                <Row k="Before GST" v={inrExact(subtotal)} />
                <Row k="GST" v={inrExact(tax)} />
                <Row k={`Total (${filledCount} item${filledCount === 1 ? "" : "s"})`} v={inrExact(subtotal + tax)} strong />
              </>
            ) : (
              <>
                <Row k="Items" v={String(filledCount)} />
                {seeCost ? <Row k="Value at today's cost (with GST)" v={inr(saleTotal)} strong /> : null}
              </>
            )}
          </div>
        </section>
        {canEdit ? (
          <div className="flex justify-end">
            <Button size="lg" onClick={() => void save()} disabled={busy || (!dirty && Boolean(existing))}>
              {busy ? <Spinner /> : <Save />} {existing ? "Save changes" : `Save ${label.one.toLowerCase()}`}
            </Button>
          </div>
        ) : null}
      </fieldset>

      {creating !== null ? (
        <ProductDialog
          product={null}
          initialName={creating}
          onClose={() => setCreating(null)}
          onSaved={(p, cost) => {
            setCreating(null);
            addLine(p, cost);
          }}
        />
      ) : null}
      {addingSupplier !== null ? (
        <SupplierDialog supplier={null} initialName={addingSupplier} onClose={() => setAddingSupplier(null)} onSaved={(s) => setH("supplier_id", s.id)} />
      ) : null}
    </div>
  );
}

function Field({ label, unit, className, children }: { label: string; unit?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-0.5", className)}>
      <span className="block text-[10px] text-muted-foreground sm:hidden">
        {label}
        {unit ? ` (${unit})` : ""}
      </span>
      {children}
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-6", strong && "border-t pt-1.5 text-base font-semibold")}>
      <span className={strong ? "" : "text-muted-foreground"}>{k}</span>
      <span>{v}</span>
    </div>
  );
}
