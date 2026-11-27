"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccess } from "@/lib/access";
import { dateTime, inrExact, num } from "@/lib/format";
import { DOC_LABEL, KINDS, kindLabel, useMovements, type MovementRow } from "@/lib/queries/inventory";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * The stock ledger: every change, newest first. Entries are never edited.
 * Purchases and sales are changed from their own page; hand entries are
 * undone with an opposite entry.
 */
export function MovementsTable({ productId }: { productId?: string }) {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const moves = useMovements({ productId });
  const [kind, setKind] = useState("all");
  const rows = useMemo(() => (moves.data ?? []).filter((m) => kind === "all" || m.kind === kind), [moves.data, kind]);
  const seeCost = access.can("inventory.view_costs");

  async function reverse(m: MovementRow) {
    const ok = await confirm({
      title: "Undo this entry?",
      description: `Adds an opposite correction of ${num(-Number(m.qty))} ${m.product?.unit ?? ""} so the stock goes back. The original entry stays in the ledger.`,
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

  const docHref = (m: MovementRow) => (m.doc ? `${DOC_LABEL[m.doc.kind].path}/${m.doc.id}` : null);

  const columns: Column<MovementRow>[] = [
    { key: "when", header: "When", sort: (m) => m.occurred_at, cell: (m) => <span className="text-xs whitespace-nowrap text-muted-foreground">{dateTime(m.occurred_at)}</span>, csv: (m) => m.occurred_at },
    ...(productId
      ? []
      : ([
          {
            key: "product",
            header: "Item",
            sort: (m) => m.product?.name ?? "",
            cell: (m) => (
              <Link href={`/inventory/${m.product_id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                {m.product?.name}
              </Link>
            ),
            csv: (m) => m.product?.name,
          },
        ] as Column<MovementRow>[])),
    {
      key: "kind",
      header: "What",
      sort: (m) => m.kind,
      cell: (m) => {
        const href = docHref(m);
        return (
          <span className="block min-w-0">
            {kindLabel(m.kind)}
            {href ? (
              <Link href={href} className="ml-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground hover:underline" onClick={(e) => e.stopPropagation()}>
                {m.doc!.number}
              </Link>
            ) : m.reference ? (
              <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{m.reference}</span>
            ) : null}
            {m.project ? <span className="block text-xs text-muted-foreground">{m.project.code} · {m.project.name}</span> : null}
          </span>
        );
      },
      csv: (m) => `${kindLabel(m.kind)} ${m.doc?.number ?? m.reference ?? ""}`.trim(),
    },
    {
      key: "qty",
      header: "Qty",
      align: "right",
      sort: (m) => Number(m.qty),
      cell: (m) => (
        <span className={cn("font-medium whitespace-nowrap", Number(m.qty) < 0 ? "text-destructive" : "text-leaf")}>
          {Number(m.qty) > 0 ? "+" : ""}
          {num(Number(m.qty))} <span className="text-xs font-normal text-muted-foreground">{m.product?.unit}</span>
        </span>
      ),
    },
    ...(seeCost
      ? ([{ key: "cost", header: "Rate", align: "right", hide: "md", sort: (m) => m.unit_cost, cell: (m) => (m.unit_cost != null ? inrExact(m.unit_cost) : "—") }] as Column<MovementRow>[])
      : []),
    { key: "where", header: "Godown", hide: "lg", sort: (m) => m.warehouse?.name ?? "", cell: (m) => <span className="text-muted-foreground">{m.warehouse?.name}</span> },
    { key: "note", header: "Note", hide: "lg", cell: (m) => <span className="block max-w-72 truncate text-xs text-muted-foreground">{m.note}</span>, csv: (m) => m.note },
  ];

  if (!access.can("inventory.view")) return <p className="text-sm text-muted-foreground">You need stock access to see the ledger.</p>;

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowId={(m) => m.id}
      loading={moves.isPending}
      search={(m) => `${m.product?.name ?? ""} ${m.note ?? ""} ${m.reference ?? ""} ${m.doc?.number ?? ""} ${m.project?.code ?? ""} ${m.project?.name ?? ""}`}
      searchPlaceholder="Item, number, project, note"
      exportName="stock-ledger"
      onRowClick={(m) => {
        const href = docHref(m);
        if (href) router.push(href);
      }}
      toolbar={
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All entries</SelectItem>
            {KINDS.map((k) => (
              <SelectItem key={k.v} value={k.v}>
                {k.l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      rowMenu={(m) =>
        m.doc ? (
          <DropdownMenuItem onSelect={() => router.push(docHref(m)!)}>
            <ExternalLink /> Open {m.doc.number}
          </DropdownMenuItem>
        ) : access.can("inventory.adjust") ? (
          <DropdownMenuItem onSelect={() => void reverse(m)}>
            <Undo2 /> Undo this entry
          </DropdownMenuItem>
        ) : null
      }
      empty="No stock entries yet. Record a purchase to fill the godown, or use Correct stock for opening stock."
    />
  );
}
