"use client";

import { ArrowUpFromLine } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access";
import { date, inr, num } from "@/lib/format";
import { useCosts, useDocLines, useMovements, useStockDocs, withGst } from "@/lib/queries/inventory";

/** What went to this project from the godown: its sales, item by item, with value at cost. */
export function ProjectMaterial({ projectId }: { projectId: string }) {
  const access = useAccess();
  const docs = useStockDocs("sale", { projectId });
  const ids = useMemo(() => (docs.data ?? []).map((d) => d.id), [docs.data]);
  const lines = useDocLines(ids);
  const moves = useMovements({ projectId });
  const costs = useCosts();
  const seeCost = access.can("inventory.view_costs");

  // Sum each item across the project's sales, plus older hand entries
  // (stock out / returns linked to the project before sales existed).
  const items = useMemo(() => {
    const m = new Map<string, { name: string; unit: string; qty: number; gst: number }>();
    for (const l of lines.data ?? []) {
      const cur = m.get(l.product_id) ?? { name: l.product?.name ?? "", unit: l.product?.unit ?? "", qty: 0, gst: Number(l.product?.gst_rate ?? 0) };
      cur.qty += Number(l.qty);
      m.set(l.product_id, cur);
    }
    for (const mv of moves.data ?? []) {
      if (mv.doc_id) continue;
      const cur = m.get(mv.product_id) ?? { name: mv.product?.name ?? "", unit: mv.product?.unit ?? "", qty: 0, gst: Number(mv.product?.gst_rate ?? 0) };
      cur.qty -= Number(mv.qty); // out is negative in the ledger
      m.set(mv.product_id, cur);
    }
    for (const [k, v] of m) if (Math.abs(v.qty) < 1e-9) m.delete(k);
    return [...m.entries()].map(([id, v]) => {
      const c = costs.data?.get(id)?.cost_price;
      return { id, ...v, value: c != null ? v.qty * withGst(Number(c), v.gst) : null };
    });
  }, [lines.data, moves.data, costs.data]);
  const total = items.reduce((a, x) => a + (x.value ?? 0), 0);

  if (!access.can("inventory.view")) return <p className="text-sm text-muted-foreground">You need stock access to see material.</p>;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {docs.data?.length
            ? `${docs.data.length} sale${docs.data.length === 1 ? "" : "s"}: ${docs.data.map((d) => d.number).join(", ")}`
            : "Nothing sent from the godown yet."}
        </p>
        {access.can("inventory.adjust") ? (
          <Button size="sm" variant="outline" asChild>
            <Link href={`/inventory/sales/new?project=${projectId}`}>
              <ArrowUpFromLine /> Send material
            </Link>
          </Button>
        ) : null}
      </div>
      {items.length ? (
        <div className="overflow-hidden rounded-xl border bg-card shadow-card">
          <ul className="divide-y text-sm">
            {items.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <Link href={`/inventory/${x.id}`} className="min-w-0 truncate hover:underline">
                  {x.name}
                </Link>
                <span className="tabular flex shrink-0 items-baseline gap-4">
                  <span className="font-medium">
                    {num(x.qty)} <span className="text-xs font-normal text-muted-foreground">{x.unit}</span>
                  </span>
                  {seeCost ? <span className="w-24 text-right text-muted-foreground">{x.value != null ? inr(x.value) : "—"}</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {seeCost && total ? (
            <p className="tabular flex justify-between border-t bg-muted/30 px-3 py-2 text-sm font-medium">
              <span>Material at today&apos;s cost (with GST)</span>
              <span>{inr(total)}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      {docs.data?.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {docs.data.map((d) => (
            <li key={d.id}>
              <Link href={`/inventory/sales/${d.id}`} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                <span className="font-mono">{d.number}</span>
                <span className="text-muted-foreground">{date(d.doc_date)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
