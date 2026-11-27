"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PackagePlus, Pencil, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { date, dateShort, inr, inrExact, num } from "@/lib/format";
import { useCosts, useStock, withGst } from "@/lib/queries/inventory";
import { useAllProducts } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AdjustDialog } from "./adjust-dialog";
import { MovementsTable } from "./movements-table";
import { ProductDialog } from "./product-dialog";

const FIELD_NAMES: Record<string, string> = { cost_price: "Cost price", purchase_price: "Bought at", sell_price: "Selling price", mrp: "MRP" };

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const access = useAccess();
  const products = useAllProducts();
  const stock = useStock();
  const costs = useCosts();
  const [edit, setEdit] = useState(false);
  const [adjust, setAdjust] = useState(false);
  const seeCost = access.can("inventory.view_costs");
  const p = products.data?.find((x) => x.id === id);
  const history = useQuery({
    queryKey: ["inventory", "price-history", id],
    enabled: seeCost,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("product_price_history")
        .select("*")
        .eq("product_id", id)
        .in("field", ["cost_price", "purchase_price"])
        .order("changed_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  if (products.isPending) return <Skeleton className="mx-auto h-96 max-w-5xl" />;
  if (!p) return <p className="py-20 text-center text-sm text-muted-foreground">Item not found.</p>;
  const s = stock.data?.get(p.id);
  const qty = Number(s?.qty ?? 0);
  const cost = costs.data?.get(p.id);
  const gst = Number(p.gst_rate);
  const c = cost?.cost_price != null ? Number(cost.cost_price) : null;
  const specs = Object.entries((p.specs ?? {}) as Record<string, unknown>);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/inventory" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Items
      </Link>
      <PageHeader
        title={p.name}
        description={[`Code ${p.sku}`, p.category?.name, p.brand, p.model, p.hsn_code ? `HSN ${p.hsn_code}` : null, !p.active ? "Switched off" : null].filter(Boolean).join(" · ")}
        actions={
          <>
            {access.can("inventory.purchase") ? (
              <Button variant="outline" asChild>
                <Link href={`/inventory/purchases/new?item=${p.id}`}>
                  <PackagePlus /> Buy more
                </Link>
              </Button>
            ) : null}
            {access.can("inventory.adjust") && p.track_stock ? (
              <Button variant="outline" onClick={() => setAdjust(true)}>
                <SlidersHorizontal /> Correct stock
              </Button>
            ) : null}
            {access.can("inventory.manage_products") ? (
              <Button onClick={() => setEdit(true)}>
                <Pencil /> Edit
              </Button>
            ) : null}
          </>
        }
      />
      <div className={cn("grid gap-3", seeCost ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2")}>
        <Tile
          label="In stock"
          value={p.track_stock ? `${num(qty)} ${p.unit}` : "Not counted"}
          sub={p.track_stock && Number(p.reorder_level) > 0 ? `Warn at ${num(Number(p.reorder_level))} ${p.unit}` : undefined}
          warn={Boolean(s?.low) || qty < 0}
        />
        {seeCost ? (
          <>
            <Tile
              label="Cost price"
              value={c != null ? inrExact(withGst(c, gst)) : "Not set"}
              sub={c != null ? `${inrExact(c)} + ${num(gst)}% GST` : `GST ${num(gst)}%`}
            />
            <Tile
              label="Last bought at"
              value={cost?.last_purchase_price != null ? inrExact(cost.last_purchase_price) : "—"}
              sub={cost?.last_purchase_at ? `before GST · ${date(cost.last_purchase_at)}` : "No purchase yet"}
            />
            <Tile label="Stock value" value={c != null && qty > 0 ? inr(qty * withGst(c, gst)) : "—"} sub={c != null && qty > 0 ? `${inr(qty * c)} before GST` : undefined} />
          </>
        ) : (
          <Tile label="GST" value={`${num(gst)}%`} />
        )}
      </div>
      {p.description ? <p className="mt-3 text-sm text-muted-foreground">{p.description}</p> : null}
      {specs.length ? (
        <section className="mt-4 rounded-xl border bg-card p-4 shadow-card">
          <h2 className="mb-2 text-sm font-semibold">Specs (used by the quote maker)</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
            {specs.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-medium">{String(v)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      <section className="mt-4">
        <h2 className="mb-2 text-sm font-semibold">Purchases, sales and corrections</h2>
        <MovementsTable productId={p.id} />
      </section>
      {seeCost ? (
        <section className="mt-4 rounded-xl border bg-card p-4 shadow-card">
          <h2 className="mb-2 text-sm font-semibold">Price history</h2>
          {history.data?.length ? (
            <ul className="divide-y text-sm">
              {history.data.map((h) => (
                <li key={h.id} className="flex justify-between gap-3 py-1.5">
                  <span>
                    {FIELD_NAMES[h.field] ?? h.field}: {h.old_value != null ? `${inrExact(h.old_value)} → ` : ""}
                    <b>{h.new_value != null ? inrExact(h.new_value) : "cleared"}</b>
                  </span>
                  <span className="text-xs text-muted-foreground">{dateShort(h.changed_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No price changes yet.</p>
          )}
        </section>
      ) : null}
      {edit ? <ProductDialog product={p} onClose={() => setEdit(false)} /> : null}
      {adjust ? <AdjustDialog product={p} onClose={() => setAdjust(false)} /> : null}
    </div>
  );
}

function Tile({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-3.5 shadow-card">
      <p className="eyebrow">{label}</p>
      <p className={cn("tabular mt-1 text-xl font-semibold", warn && "text-destructive")}>{value}</p>
      {sub ? <p className="tabular mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
