"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Copy, PackagePlus, Pencil, Plus, Power, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAccess } from "@/lib/access";
import { inr, inrExact, num } from "@/lib/format";
import { useCategories, useCosts, useStock, withGst } from "@/lib/queries/inventory";
import { useAllProducts, type Product } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AdjustDialog } from "./adjust-dialog";
import { InventoryTabs } from "./inventory-tabs";
import { ProductDialog } from "./product-dialog";

export function InventoryView() {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const products = useAllProducts();
  const categories = useCategories();
  const stock = useStock();
  const costs = useCosts();
  const [cat, setCat] = useState("all");
  const [lowOnly, setLowOnly] = useState(false);
  const [showOff, setShowOff] = useState(false);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const manage = access.can("inventory.manage_products");
  const seeCost = access.can("inventory.view_costs");

  const qtyOf = (p: Product) => Number(stock.data?.get(p.id)?.qty ?? 0);
  const costOf = (p: Product) => costs.data?.get(p.id)?.cost_price;

  const rows = useMemo(
    () =>
      (products.data ?? []).filter(
        (p) => (showOff || p.active) && (cat === "all" || p.category_id === cat) && (!lowOnly || stock.data?.get(p.id)?.low),
      ),
    [products.data, showOff, cat, lowOnly, stock.data],
  );

  const totals = useMemo(() => {
    let value = 0;
    let valueGst = 0;
    for (const p of products.data ?? []) {
      if (!p.active || !p.track_stock) continue;
      const q = Number(stock.data?.get(p.id)?.qty ?? 0);
      const c = Number(costs.data?.get(p.id)?.cost_price ?? 0);
      if (q > 0 && c > 0) {
        value += q * c;
        valueGst += q * withGst(c, Number(p.gst_rate));
      }
    }
    return { value, valueGst };
  }, [products.data, stock.data, costs.data]);
  const activeCount = products.data?.filter((p) => p.active).length ?? 0;
  const lowCount = (products.data ?? []).filter((p) => p.active && stock.data?.get(p.id)?.low).length;
  const noCost = seeCost && costs.data ? (products.data ?? []).filter((p) => p.active && p.track_stock && costs.data.get(p.id)?.cost_price == null).length : 0;

  const refresh = () => qc.invalidateQueries({ queryKey: ["inventory"] });

  async function setActive(list: Product[], active: boolean) {
    const { error } = await supabaseBrowser().from("products").update({ active }).in("id", list.map((p) => p.id));
    if (error) return toast.error(error.message);
    toast.success(`${list.length} item${list.length === 1 ? "" : "s"} ${active ? "switched on" : "switched off"}`);
    refresh();
  }

  async function remove(list: Product[]) {
    const ok = await confirm({
      title: list.length === 1 ? `Delete ${list[0]!.name}?` : `Delete ${list.length} items?`,
      description: "Items that were ever bought, sold or counted cannot be deleted; switch them off instead. This cannot be undone.",
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabaseBrowser().from("products").delete().in("id", list.map((p) => p.id));
    if (error) {
      if (error.code === "23503") return toast.error("Some of these have stock history. Switch them off instead.");
      return toast.error(error.message);
    }
    toast.success("Deleted");
    refresh();
  }

  async function duplicate(p: Product) {
    const sb = supabaseBrowser();
    const { data, error } = await sb
      .from("products")
      .insert({
        sku: "", // next number
        name: `${p.name} (copy)`,
        brand: p.brand,
        model: p.model,
        category_id: p.category_id,
        unit: p.unit,
        hsn_code: p.hsn_code,
        gst_rate: p.gst_rate,
        specs: p.specs,
        description: p.description,
        track_stock: p.track_stock,
        reorder_level: p.reorder_level,
      })
      .select("*, category:product_categories(name, kind)")
      .single();
    if (error) return toast.error(error.message);
    const c = costOf(p);
    if (seeCost && c != null) await sb.from("product_costs").upsert({ product_id: data.id, cost_price: c });
    refresh();
    setEditing(data as unknown as Product);
  }

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Item",
      sort: (p) => p.name,
      cell: (p) => (
        <div className={cn("min-w-0", !p.active && "opacity-50")}>
          <p className="truncate font-medium">{p.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            <span className="font-mono">{p.sku}</span>
            {p.brand ? ` · ${p.brand}` : ""}
            {!p.active ? " · switched off" : ""}
          </p>
        </div>
      ),
      className: "max-w-[340px]",
      csv: (p) => p.name,
    },
    { key: "sku", header: "Code", sort: (p) => p.sku, cell: () => null, className: "hidden", csv: (p) => p.sku },
    { key: "cat", header: "Category", hide: "md", sort: (p) => p.category?.name ?? "", cell: (p) => <span className="text-muted-foreground">{p.category?.name ?? "—"}</span> },
    {
      key: "stock",
      header: "In stock",
      align: "right",
      sort: (p) => (p.track_stock ? qtyOf(p) : null),
      cell: (p) => {
        if (!p.track_stock) return <span className="text-xs text-muted-foreground">Not counted</span>;
        const s = stock.data?.get(p.id);
        const q = qtyOf(p);
        return (
          <span className={cn("inline-flex items-center gap-1 font-medium", (s?.low || q < 0) && "text-destructive")}>
            {s?.low || q < 0 ? <AlertTriangle className="size-3.5" /> : null}
            {num(q)} <span className="text-xs font-normal text-muted-foreground">{p.unit}</span>
          </span>
        );
      },
      csv: (p) => (p.track_stock ? qtyOf(p) : ""),
    },
    ...(seeCost
      ? ([
          {
            key: "cost",
            header: "Cost",
            align: "right",
            sort: (p) => costOf(p) ?? null,
            cell: (p) => (costOf(p) != null ? inrExact(costOf(p)) : <span className="text-xs text-muted-foreground">Not set</span>),
          },
        ] as Column<Product>[])
      : []),
    { key: "gst", header: "GST", align: "right", hide: "sm", sort: (p) => Number(p.gst_rate), cell: (p) => <span className="text-muted-foreground">{num(Number(p.gst_rate))}%</span> },
    ...(seeCost
      ? ([
          {
            key: "costgst",
            header: "Cost + GST",
            align: "right",
            sort: (p) => (costOf(p) != null ? withGst(Number(costOf(p)), Number(p.gst_rate)) : null),
            cell: (p) => (costOf(p) != null ? <span className="font-medium">{inrExact(withGst(Number(costOf(p)), Number(p.gst_rate)))}</span> : "—"),
          },
          {
            key: "value",
            header: "Stock value",
            align: "right",
            hide: "lg",
            sort: (p) => (p.track_stock && costOf(p) != null ? qtyOf(p) * withGst(Number(costOf(p)), Number(p.gst_rate)) : null),
            cell: (p) =>
              p.track_stock && costOf(p) != null && qtyOf(p) > 0 ? <span className="text-muted-foreground">{inr(qtyOf(p) * withGst(Number(costOf(p)), Number(p.gst_rate)))}</span> : "—",
          },
        ] as Column<Product>[])
      : []),
  ];

  const summary = [
    `${activeCount} item${activeCount === 1 ? "" : "s"}`,
    lowCount ? `${lowCount} running low` : "",
    seeCost && totals.value ? `stock worth ${inr(totals.valueGst)} with GST (${inr(totals.value)} before GST)` : "",
    noCost ? `${noCost} without a cost price` : "",
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description={summary.join(" · ")}
        actions={
          <>
            {access.can("inventory.adjust") ? (
              <Button variant="outline" asChild>
                <Link href="/inventory/sales/new">
                  <ArrowUpFromLine /> New sale
                </Link>
              </Button>
            ) : null}
            {access.can("inventory.purchase") ? (
              <Button variant="outline" asChild>
                <Link href="/inventory/purchases/new">
                  <ArrowDownToLine /> New purchase
                </Link>
              </Button>
            ) : null}
            {manage ? (
              <Button onClick={() => setEditing("new")}>
                <Plus /> New item
              </Button>
            ) : null}
          </>
        }
      />
      <InventoryTabs />
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(p) => p.id}
        loading={products.isPending}
        search={(p) => `${p.name} ${p.sku} ${p.brand ?? ""} ${p.model ?? ""} ${p.category?.name ?? ""}`}
        searchPlaceholder="Name, code, brand"
        onRowClick={(p) => router.push(`/inventory/${p.id}`)}
        exportName="items"
        initialSort={{ key: "name", dir: 1 }}
        toolbar={
          <>
            <Select value={cat} onValueChange={setCat}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.data?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={lowOnly} onCheckedChange={setLowOnly} /> Running low
            </label>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={showOff} onCheckedChange={setShowOff} /> Switched off
            </label>
          </>
        }
        rowMenu={(p) => (
          <>
            {manage ? (
              <DropdownMenuItem onSelect={() => setEditing(p)}>
                <Pencil /> Edit
              </DropdownMenuItem>
            ) : null}
            {access.can("inventory.adjust") && p.track_stock ? (
              <DropdownMenuItem onSelect={() => setAdjusting(p)}>
                <SlidersHorizontal /> Correct stock
              </DropdownMenuItem>
            ) : null}
            {access.can("inventory.purchase") ? (
              <DropdownMenuItem onSelect={() => router.push(`/inventory/purchases/new?item=${p.id}`)}>
                <PackagePlus /> Buy more
              </DropdownMenuItem>
            ) : null}
            {manage ? (
              <>
                <DropdownMenuItem onSelect={() => void duplicate(p)}>
                  <Copy /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void setActive([p], !p.active)}>
                  <Power /> {p.active ? "Switch off" : "Switch on"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => void remove([p])}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </>
            ) : null}
          </>
        )}
        bulk={
          manage
            ? (sel, clear) => (
                <>
                  <Button size="sm" variant="secondary" onClick={() => void setActive(sel, true).then(clear)}>
                    Switch on
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void setActive(sel, false).then(clear)}>
                    Switch off
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void remove(sel).then(clear)}>
                    <Trash2 /> Delete
                  </Button>
                </>
              )
            : undefined
        }
        empty={
          manage ? (
            <span>
              No items yet. Add what you keep in the godown (panels, inverters, clamps, cable), then record your first purchase to fill the stock.
            </span>
          ) : (
            "No items yet."
          )
        }
      />
      {editing ? <ProductDialog product={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {adjusting ? <AdjustDialog product={adjusting} onClose={() => setAdjusting(null)} /> : null}
    </div>
  );
}
