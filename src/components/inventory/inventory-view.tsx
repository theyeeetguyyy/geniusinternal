"use client";

import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Package, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ToneBadge } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/lib/access";
import { dateTime, inr, num } from "@/lib/format";
import { kindLabel, useCategories, useCosts, useMovements, useStock } from "@/lib/queries/inventory";
import { useCatalogue, type Product } from "@/lib/queries/products";
import { cn } from "@/lib/utils";
import { ProductDialog } from "./product-dialog";
import { StockDialog } from "./stock-dialog";

export function InventoryView() {
  const access = useAccess();
  const catalogue = useCatalogue();
  const categories = useCategories();
  const stock = useStock();
  const costs = useCosts();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [moving, setMoving] = useState<{ product?: Product; dir: "in" | "out" } | null>(null);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (catalogue.data ?? []).filter((p) => (cat === "all" || p.category_id === cat) && (!t || (p.search ?? "").includes(t)));
  }, [catalogue.data, q, cat]);

  const stockValue = useMemo(() => {
    if (!costs.data || !stock.data) return null;
    let v = 0;
    for (const p of catalogue.data ?? []) {
      const s = Number(stock.data.get(p.id)?.qty ?? 0);
      const c = Number(costs.data.get(p.id)?.cost_price ?? 0);
      if (s > 0) v += s * c;
    }
    return v;
  }, [costs.data, stock.data, catalogue.data]);
  const lowCount = [...(stock.data?.values() ?? [])].filter((s) => s.low).length;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Inventory"
        description={`${catalogue.data?.length ?? 0} products${lowCount ? ` · ${lowCount} running low` : ""}${stockValue != null ? ` · stock worth ${inr(stockValue)} at cost` : ""}`}
        actions={
          <>
            {access.can("inventory.adjust") ? (
              <>
                <Button variant="outline" size="lg" onClick={() => setMoving({ dir: "out" })}>
                  <ArrowUpFromLine /> Stock out
                </Button>
                <Button variant="outline" size="lg" onClick={() => setMoving({ dir: "in" })}>
                  <ArrowDownToLine /> Stock in
                </Button>
              </>
            ) : null}
            {access.can("inventory.manage_products") ? (
              <Button size="lg" onClick={() => setEditing("new")}>
                <Plus /> Product
              </Button>
            ) : null}
          </>
        }
      />
      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products">Products</TabsTrigger>
          {access.can("inventory.view") ? <TabsTrigger value="moves">Stock movements</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="products" className="mt-4">
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, SKU, brand" className="h-8 pl-8" />
            </div>
            <Select value={cat} onValueChange={setCat}>
              <SelectTrigger className="w-52">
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
          </div>
          {catalogue.isPending ? (
            <Skeleton className="h-80" />
          ) : rows.length === 0 ? (
            <Empty className="rounded-xl border border-dashed py-14">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Package />
                </EmptyMedia>
                <EmptyTitle>No products found</EmptyTitle>
                <EmptyDescription>Add products with prices and specs. Panels and inverters appear in the quote maker.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card shadow-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Product</TableHead>
                    <TableHead className="hidden md:table-cell">Category</TableHead>
                    <TableHead className="text-right">In stock</TableHead>
                    <TableHead className="text-right">Selling price</TableHead>
                    {access.can("inventory.view_costs") ? <TableHead className="hidden text-right md:table-cell">Cost</TableHead> : null}
                    {access.can("inventory.view_costs") ? <TableHead className="hidden text-right lg:table-cell">Margin</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => {
                    const s = stock.data?.get(p.id);
                    const cost = costs.data?.get(p.id)?.cost_price;
                    const margin = p.sell_price && cost ? ((p.sell_price - cost) / p.sell_price) * 100 : null;
                    return (
                      <TableRow key={p.id}>
                        <TableCell>
                          <Link href={`/inventory/${p.id}`} className="font-medium hover:underline">
                            {p.name}
                          </Link>
                          <div className="font-mono text-xs text-muted-foreground">
                            {p.sku}
                            {p.brand ? ` · ${p.brand}` : ""}
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-sm text-muted-foreground md:table-cell">{p.category?.name}</TableCell>
                        <TableCell className="tabular text-right">
                          {!p.track_stock ? (
                            <span className="text-xs text-muted-foreground">Not tracked</span>
                          ) : s ? (
                            <span className={cn("inline-flex items-center gap-1", s.low && "font-medium text-destructive")}>
                              {s.low ? <AlertTriangle className="size-3.5" /> : null}
                              {num(Number(s.qty))} {p.unit}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="tabular text-right">{p.sell_price != null ? inr(p.sell_price) : <ToneBadge color="amber">Set price</ToneBadge>}</TableCell>
                        {access.can("inventory.view_costs") ? <TableCell className="tabular hidden text-right md:table-cell">{cost != null ? inr(cost) : "—"}</TableCell> : null}
                        {access.can("inventory.view_costs") ? (
                          <TableCell className={cn("tabular hidden text-right lg:table-cell", margin != null && margin < 10 && "text-destructive")}>
                            {margin != null ? `${margin.toFixed(0)}%` : "—"}
                          </TableCell>
                        ) : null}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
        <TabsContent value="moves" className="mt-4">
          <MovementsTable />
        </TabsContent>
      </Tabs>
      {editing ? <ProductDialog product={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {moving ? <StockDialog dir={moving.dir} product={moving.product} onClose={() => setMoving(null)} /> : null}
    </div>
  );
}

export function MovementsTable({ productId }: { productId?: string }) {
  const moves = useMovements(productId);
  if (moves.isPending) return <Skeleton className="h-60" />;
  if (!moves.data?.length) return <p className="py-10 text-center text-sm text-muted-foreground">No stock movements yet.</p>;
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>When</TableHead>
            {productId ? null : <TableHead>Product</TableHead>}
            <TableHead>What</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="hidden md:table-cell">Where</TableHead>
            <TableHead className="hidden lg:table-cell">Note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {moves.data.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{dateTime(m.occurred_at)}</TableCell>
              {productId ? null : <TableCell className="text-sm">{m.product?.name}</TableCell>}
              <TableCell className="text-sm">
                {kindLabel(m.kind)}
                {m.project ? <span className="block text-xs text-muted-foreground">{m.project.code}</span> : null}
              </TableCell>
              <TableCell className={cn("tabular text-right font-medium", Number(m.qty) < 0 ? "text-destructive" : "text-leaf")}>
                {Number(m.qty) > 0 ? "+" : ""}
                {num(Number(m.qty))} {m.product?.unit}
              </TableCell>
              <TableCell className="hidden text-sm md:table-cell">{m.warehouse?.name}</TableCell>
              <TableCell className="hidden max-w-60 truncate text-xs text-muted-foreground lg:table-cell">{[m.reference, m.note].filter(Boolean).join(" · ")}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
