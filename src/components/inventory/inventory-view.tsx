"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Copy, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAccess } from "@/lib/access";
import { inr, num } from "@/lib/format";
import { useCategories, useCosts, useStock } from "@/lib/queries/inventory";
import { useAllProducts, type Product } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { InventoryTabs } from "./inventory-tabs";
import { ProductDialog } from "./product-dialog";
import { StockDialog } from "./stock-dialog";

/** SKU for a duplicated product (outside render: uses randomness). */
function copySku(sku: string) {
  return `${sku}-COPY-${Math.floor(Math.random() * 900 + 100)}`;
}

export function InventoryView() {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const products = useAllProducts();
  const categories = useCategories();
  const stock = useStock();
  const costs = useCosts();
  const [cat, setCat] = useState("all");
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [moving, setMoving] = useState<{ product?: Product; dir: "in" | "out" } | null>(null);
  const manage = access.can("inventory.manage_products");
  const seeCost = access.can("inventory.view_costs");

  const rows = useMemo(
    () => (products.data ?? []).filter((p) => (showInactive || p.active) && (cat === "all" || p.category_id === cat)),
    [products.data, showInactive, cat],
  );

  const stockValue = useMemo(() => {
    if (!costs.data || !stock.data) return null;
    let v = 0;
    for (const p of products.data ?? []) {
      const s = Number(stock.data.get(p.id)?.qty ?? 0);
      const c = Number(costs.data.get(p.id)?.cost_price ?? 0);
      if (s > 0) v += s * c;
    }
    return v;
  }, [costs.data, stock.data, products.data]);
  const lowCount = [...(stock.data?.values() ?? [])].filter((s) => s.low).length;
  const unpriced = (products.data ?? []).filter((p) => p.active && p.sell_price == null).length;

  const refresh = () => qc.invalidateQueries({ queryKey: ["inventory"] });

  async function setActive(list: Product[], active: boolean) {
    const { error } = await supabaseBrowser().from("products").update({ active }).in("id", list.map((p) => p.id));
    if (error) return toast.error(error.message);
    toast.success(`${list.length} product${list.length === 1 ? "" : "s"} ${active ? "switched on" : "switched off"}`);
    refresh();
  }

  async function remove(list: Product[]) {
    const ok = await confirm({
      title: list.length === 1 ? `Delete ${list[0]!.name}?` : `Delete ${list.length} products?`,
      description: "Products with stock history cannot be deleted; switch them off instead. This cannot be undone.",
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabaseBrowser().from("products").delete().in("id", list.map((p) => p.id));
    if (error) {
      if (error.code === "23503") return toast.error("Some of these have stock or purchase history. Switch them off instead.");
      return toast.error(error.message);
    }
    toast.success("Deleted");
    refresh();
  }

  async function duplicate(p: Product) {
    const copy = {
      sku: copySku(p.sku),
      name: `${p.name} (copy)`,
      brand: p.brand,
      model: p.model,
      category_id: p.category_id,
      unit: p.unit,
      hsn_code: p.hsn_code,
      gst_rate: p.gst_rate,
      sell_price: p.sell_price,
      mrp: p.mrp,
      specs: p.specs,
      description: p.description,
      track_stock: p.track_stock,
      track_serials: p.track_serials,
      reorder_level: p.reorder_level,
    };
    const { data, error } = await supabaseBrowser()
      .from("products")
      .insert(copy)
      .select("*, category:product_categories(name, kind)")
      .single();
    if (error) return toast.error(error.message);
    refresh();
    setEditing(data as unknown as Product);
  }

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Product",
      sort: (p) => p.name,
      cell: (p) => (
        <div className={cn("min-w-0", !p.active && "opacity-50")}>
          <p className="truncate font-medium">{p.name}</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {p.sku}
            {p.brand ? ` · ${p.brand}` : ""}
          </p>
        </div>
      ),
      className: "max-w-[320px]",
      csv: (p) => p.name,
    },
    { key: "sku", header: "SKU", sort: (p) => p.sku, cell: () => null, className: "hidden", csv: (p) => p.sku },
    { key: "cat", header: "Category", sort: (p) => p.category?.name ?? "", cell: (p) => <span className="text-muted-foreground">{p.category?.name}</span>, hide: "md" },
    {
      key: "stock",
      header: "In stock",
      align: "right",
      sort: (p) => (p.track_stock ? Number(stock.data?.get(p.id)?.qty ?? 0) : null),
      cell: (p) => {
        if (!p.track_stock) return <span className="text-xs text-muted-foreground">Not tracked</span>;
        const s = stock.data?.get(p.id);
        return (
          <span className={cn("inline-flex items-center gap-1", s?.low && "font-medium text-destructive")}>
            {s?.low ? <AlertTriangle className="size-3.5" /> : null}
            {num(Number(s?.qty ?? 0))} <span className="text-xs text-muted-foreground">{p.unit}</span>
          </span>
        );
      },
    },
    {
      key: "price",
      header: "Selling",
      align: "right",
      sort: (p) => p.sell_price,
      cell: (p) => (p.sell_price != null ? inr(p.sell_price) : <ToneBadge color="amber">Set price</ToneBadge>),
    },
    ...(seeCost
      ? ([
          { key: "cost", header: "Cost", align: "right", hide: "md", sort: (p) => costs.data?.get(p.id)?.cost_price ?? null, cell: (p) => inr(costs.data?.get(p.id)?.cost_price) },
          {
            key: "margin",
            header: "Margin",
            align: "right",
            hide: "lg",
            sort: (p) => {
              const c = costs.data?.get(p.id)?.cost_price;
              return p.sell_price && c ? ((p.sell_price - c) / p.sell_price) * 100 : null;
            },
            cell: (p) => {
              const c = costs.data?.get(p.id)?.cost_price;
              if (!p.sell_price || c == null) return "—";
              const m = ((p.sell_price - c) / p.sell_price) * 100;
              return <span className={cn(m < 10 && "text-destructive")}>{m.toFixed(0)}%</span>;
            },
          },
        ] as Column<Product>[])
      : []),
    { key: "gst", header: "GST", align: "right", hide: "lg", sort: (p) => p.gst_rate, cell: (p) => `${p.gst_rate}%` },
  ];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description={`${products.data?.filter((p) => p.active).length ?? 0} products${lowCount ? ` · ${lowCount} running low` : ""}${unpriced ? ` · ${unpriced} without a selling price` : ""}${stockValue != null ? ` · stock worth ${inr(stockValue)} at cost` : ""}`}
        actions={
          <>
            {access.can("inventory.adjust") ? (
              <>
                <Button variant="outline" onClick={() => setMoving({ dir: "out" })}>
                  <ArrowUpFromLine /> Stock out
                </Button>
                <Button variant="outline" onClick={() => setMoving({ dir: "in" })}>
                  <ArrowDownToLine /> Stock in
                </Button>
              </>
            ) : null}
            {manage ? (
              <Button onClick={() => setEditing("new")}>
                <Plus /> New product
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
        search={(p) => `${p.name} ${p.sku} ${p.brand ?? ""} ${p.model ?? ""}`}
        searchPlaceholder="Name, SKU, brand, model"
        onRowClick={(p) => router.push(`/inventory/${p.id}`)}
        exportName="products"
        initialSort={{ key: "name", dir: 1 }}
        toolbar={
          <>
            <Select value={cat} onValueChange={setCat}>
              <SelectTrigger className="w-48">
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
              <Switch checked={showInactive} onCheckedChange={setShowInactive} /> Show switched off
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
              <>
                <DropdownMenuItem onSelect={() => setMoving({ product: p, dir: "in" })}>
                  <ArrowDownToLine /> Stock in
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setMoving({ product: p, dir: "out" })}>
                  <ArrowUpFromLine /> Stock out
                </DropdownMenuItem>
              </>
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
        empty="No products. Add panels, inverters and materials with prices: they appear in the quote maker."
      />
      {editing ? <ProductDialog product={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {moving ? <StockDialog dir={moving.dir} product={moving.product} onClose={() => setMoving(null)} /> : null}
    </div>
  );
}

export { MovementsTable } from "./movements-table";
