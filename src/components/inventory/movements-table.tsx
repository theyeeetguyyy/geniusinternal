"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccess } from "@/lib/access";
import { dateTime, inr, num } from "@/lib/format";
import { KINDS, kindLabel, useMovements } from "@/lib/queries/inventory";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Move = NonNullable<ReturnType<typeof useMovements>["data"]>[number];

/** Stock ledger. Entries are never edited; a mistake is undone with an opposite entry. */
export function MovementsTable({ productId }: { productId?: string }) {
  const access = useAccess();
  const qc = useQueryClient();
  const moves = useMovements(productId);
  const [kind, setKind] = useState("all");
  const rows = useMemo(() => (moves.data ?? []).filter((m) => kind === "all" || m.kind === kind), [moves.data, kind]);

  async function reverse(m: Move) {
    const ok = await confirm({
      title: "Undo this entry?",
      description: `Adds an opposite correction of ${num(-Number(m.qty))} ${m.product?.unit ?? ""} so the stock goes back. The original entry stays in the history.`,
      confirmText: "Undo entry",
    });
    if (!ok) return;
    const { error } = await supabaseBrowser()
      .from("stock_movements")
      .insert({
        product_id: m.product_id,
        warehouse_id: m.warehouse_id,
        kind: "adjustment",
        qty: -Number(m.qty),
        project_id: m.project_id,
        reference: m.reference,
        note: `Undo of ${kindLabel(m.kind).toLowerCase()} on ${dateTime(m.occurred_at)}`,
      });
    if (error) return toast.error(error.message);
    toast.success("Entry undone");
    qc.invalidateQueries({ queryKey: ["inventory"] });
  }

  const columns: Column<Move>[] = [
    { key: "when", header: "When", sort: (m) => m.occurred_at, cell: (m) => <span className="text-xs text-muted-foreground">{dateTime(m.occurred_at)}</span>, csv: (m) => m.occurred_at },
    ...(productId
      ? []
      : ([
          {
            key: "product",
            header: "Product",
            sort: (m) => m.product?.name ?? "",
            cell: (m) => (
              <Link href={`/inventory/${m.product_id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                {m.product?.name}
              </Link>
            ),
          },
        ] as Column<Move>[])),
    {
      key: "kind",
      header: "What",
      sort: (m) => m.kind,
      cell: (m) => (
        <span>
          {kindLabel(m.kind)}
          {m.project ? <span className="block text-xs text-muted-foreground">{m.project.code}</span> : null}
        </span>
      ),
    },
    {
      key: "qty",
      header: "Qty",
      align: "right",
      sort: (m) => Number(m.qty),
      cell: (m) => (
        <span className={cn("font-medium", Number(m.qty) < 0 ? "text-destructive" : "text-leaf")}>
          {Number(m.qty) > 0 ? "+" : ""}
          {num(Number(m.qty))} <span className="text-xs text-muted-foreground">{m.product?.unit}</span>
        </span>
      ),
    },
    { key: "cost", header: "Unit cost", align: "right", hide: "md", sort: (m) => m.unit_cost, cell: (m) => (m.unit_cost != null ? inr(m.unit_cost) : "—") },
    { key: "where", header: "Location", hide: "md", sort: (m) => m.warehouse?.name ?? "", cell: (m) => m.warehouse?.name },
    { key: "note", header: "Note", hide: "lg", cell: (m) => <span className="block max-w-72 truncate text-xs text-muted-foreground">{[m.reference, m.note].filter(Boolean).join(" · ")}</span>, csv: (m) => m.note },
  ];

  if (!access.can("inventory.view")) return <p className="text-sm text-muted-foreground">You need stock access to see movements.</p>;

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowId={(m) => m.id}
      loading={moves.isPending}
      search={(m) => `${m.product?.name ?? ""} ${m.note ?? ""} ${m.reference ?? ""} ${m.project?.code ?? ""}`}
      searchPlaceholder="Product, note, project"
      exportName="stock-movements"
      toolbar={
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All entries</SelectItem>
            {KINDS.map((k) => (
              <SelectItem key={k.v} value={k.v}>
                {k.l}
              </SelectItem>
            ))}
            <SelectItem value="transfer_in">Transfer in</SelectItem>
            <SelectItem value="transfer_out">Transfer out</SelectItem>
          </SelectContent>
        </Select>
      }
      rowMenu={
        access.can("inventory.adjust")
          ? (m) => (
              <DropdownMenuItem onSelect={() => void reverse(m)}>
                <Undo2 /> Undo this entry
              </DropdownMenuItem>
            )
          : undefined
      }
      empty="No stock entries yet. Use Stock in to record opening stock or purchases."
    />
  );
}
