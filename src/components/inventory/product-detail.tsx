"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, Pencil } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { dateShort, inr, num } from "@/lib/format";
import { useCosts, useStock } from "@/lib/queries/inventory";
import { useCatalogue } from "@/lib/queries/products";
import { supabaseBrowser } from "@/lib/supabase/client";
import { MovementsTable } from "./inventory-view";
import { ProductDialog } from "./product-dialog";
import { StockDialog } from "./stock-dialog";

const FIELD_NAMES: Record<string, string> = { sell_price: "Selling price", mrp: "MRP", cost_price: "Cost price", purchase_price: "Purchase price" };

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const access = useAccess();
  const catalogue = useCatalogue();
  const stock = useStock();
  const costs = useCosts();
  const [edit, setEdit] = useState(false);
  const [move, setMove] = useState<"in" | "out" | null>(null);
  const p = catalogue.data?.find((x) => x.id === id);
  const history = useQuery({
    queryKey: ["inventory", "price-history", id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("product_price_history").select("*").eq("product_id", id).order("changed_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });

  if (catalogue.isPending) return <Skeleton className="mx-auto h-96 max-w-5xl" />;
  if (!p) return <p className="py-20 text-center text-sm text-muted-foreground">Product not found.</p>;
  const s = stock.data?.get(p.id);
  const cost = costs.data?.get(p.id);
  const specs = Object.entries((p.specs ?? {}) as Record<string, unknown>);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/inventory" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Inventory
      </Link>
      <PageHeader
        title={p.name}
        description={[p.sku, p.brand, p.category?.name].filter(Boolean).join(" · ")}
        actions={
          <>
            {access.can("inventory.adjust") && p.track_stock ? (
              <>
                <Button variant="outline" onClick={() => setMove("out")}>
                  <ArrowUpFromLine /> Out
                </Button>
                <Button variant="outline" onClick={() => setMove("in")}>
                  <ArrowDownToLine /> In
                </Button>
              </>
            ) : null}
            {access.can("inventory.manage_products") ? (
              <Button onClick={() => setEdit(true)}>
                <Pencil /> Edit
              </Button>
            ) : null}
          </>
        }
      />
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile label="In stock" value={p.track_stock ? `${num(Number(s?.qty ?? 0))} ${p.unit}` : "Not tracked"} warn={Boolean(s?.low)} />
        <Tile label="Selling price" value={p.sell_price != null ? inr(p.sell_price) : "Not set"} />
        {access.can("inventory.view_costs") ? <Tile label="Cost price" value={cost?.cost_price != null ? inr(cost.cost_price) : "—"} /> : null}
        {access.can("inventory.view_costs") ? <Tile label="Last bought at" value={cost?.last_purchase_price != null ? inr(cost.last_purchase_price) : "—"} /> : null}
      </div>
      {specs.length ? (
        <section className="mt-4 rounded-xl border bg-card p-4 shadow-card">
          <h2 className="mb-2 text-sm font-semibold">Specifications</h2>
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
        <h2 className="mb-2 text-sm font-semibold">Stock movements</h2>
        <MovementsTable productId={p.id} />
      </section>
      <section className="mt-4 rounded-xl border bg-card p-4 shadow-card">
        <h2 className="mb-2 text-sm font-semibold">Price history</h2>
        {history.data?.length ? (
          <ul className="divide-y text-sm">
            {history.data.map((h) => (
              <li key={h.id} className="flex justify-between gap-3 py-1.5">
                <span>
                  {FIELD_NAMES[h.field] ?? h.field}: {h.old_value != null ? `${inr(h.old_value)} → ` : ""}
                  <b>{h.new_value != null ? inr(h.new_value) : "cleared"}</b>
                </span>
                <span className="text-xs text-muted-foreground">{dateShort(h.changed_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No price changes yet.</p>
        )}
      </section>
      {edit ? <ProductDialog product={p} onClose={() => setEdit(false)} /> : null}
      {move ? <StockDialog dir={move} product={p} onClose={() => setMove(null)} /> : null}
    </div>
  );
}

function Tile({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <p className="eyebrow">{label}</p>
      <p className={`tabular mt-1 text-xl font-semibold ${warn ? "text-destructive" : ""}`}>{value}</p>
    </div>
  );
}
