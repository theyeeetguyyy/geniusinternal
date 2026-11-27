"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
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
import { useAccess } from "@/lib/access";
import { date, inr, inrExact, istToday } from "@/lib/format";
import { DOC_LABEL, deleteStockDoc, useStockDocs, type DocKind, type StockDocRow } from "@/lib/queries/inventory";
import { InventoryTabs } from "./inventory-tabs";

const PERIODS = [
  { v: "all", l: "All dates" },
  { v: "month", l: "This month" },
  { v: "last", l: "Last month" },
  { v: "fy", l: "This financial year" },
];

function inPeriod(d: string, period: string) {
  if (period === "all") return true;
  const today = istToday();
  const [y, m] = today.split("-").map(Number) as [number, number];
  if (period === "month") return d.slice(0, 7) === today.slice(0, 7);
  if (period === "last") {
    const ly = m === 1 ? y - 1 : y;
    const lm = m === 1 ? 12 : m - 1;
    return d.slice(0, 7) === `${ly}-${String(lm).padStart(2, "0")}`;
  }
  const fyStart = m >= 4 ? `${y}-04-01` : `${y - 1}-04-01`;
  return d >= fyStart;
}

/** Purchases (stock in) or Sales (stock out) list. */
export function StockDocsView({ kind }: { kind: DocKind }) {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const docs = useStockDocs(kind);
  const [period, setPeriod] = useState("all");
  const label = DOC_LABEL[kind];
  const isPurchase = kind === "purchase";
  const canEdit = isPurchase ? access.can("inventory.purchase") : access.can("inventory.adjust");
  const rows = useMemo(() => (docs.data ?? []).filter((d) => inPeriod(d.doc_date, period)), [docs.data, period]);
  const sum = rows.reduce((a, d) => a + Number(d.total), 0);

  async function remove(d: StockDocRow) {
    const ok = await confirm({
      title: `Delete ${d.number}?`,
      description: isPurchase ? "Its items are taken back out of stock. The stock ledger keeps a record." : "Its items go back into stock. The stock ledger keeps a record.",
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteStockDoc(d.id);
      toast.success(`${d.number} deleted`);
      qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const columns: Column<StockDocRow>[] = [
    { key: "number", header: "No.", sort: (d) => d.number, cell: (d) => <span className="font-mono text-xs">{d.number}</span> },
    { key: "date", header: "Date", sort: (d) => d.doc_date, cell: (d) => date(d.doc_date) },
    isPurchase
      ? {
          key: "party",
          header: "Supplier",
          sort: (d) => d.supplier?.name ?? "",
          cell: (d) => (
            <div className="min-w-0">
              <p className="truncate font-medium">{d.supplier?.name ?? <span className="text-muted-foreground">No supplier</span>}</p>
              {d.bill_no ? <p className="truncate text-xs text-muted-foreground">Bill {d.bill_no}</p> : null}
            </div>
          ),
          csv: (d) => d.supplier?.name ?? "",
        }
      : {
          key: "party",
          header: "Customer / project",
          sort: (d) => d.customer_name ?? d.project?.name ?? "",
          cell: (d) => (
            <div className="min-w-0">
              <p className="truncate font-medium">{d.customer_name ?? d.project?.name}</p>
              {d.project ? <p className="truncate font-mono text-[11px] text-muted-foreground">{d.project.code}</p> : null}
            </div>
          ),
          csv: (d) => d.customer_name ?? d.project?.name ?? "",
        },
    ...(isPurchase ? ([{ key: "bill", header: "Bill no.", sort: (d) => d.bill_no, cell: () => null, className: "hidden", csv: (d) => d.bill_no }] as Column<StockDocRow>[]) : []),
    { key: "items", header: "Items", align: "right", hide: "sm", sort: (d) => d.item_count, cell: (d) => d.item_count },
    ...(isPurchase
      ? ([
          { key: "sub", header: "Before GST", align: "right", hide: "lg", sort: (d) => Number(d.subtotal), cell: (d) => <span className="text-muted-foreground">{inrExact(d.subtotal)}</span> },
          { key: "total", header: "Total with GST", align: "right", sort: (d) => Number(d.total), cell: (d) => <span className="font-medium">{inrExact(d.total)}</span> },
        ] as Column<StockDocRow>[])
      : []),
    { key: "notes", header: "Notes", hide: "lg", cell: (d) => <span className="block max-w-64 truncate text-xs text-muted-foreground">{d.notes}</span>, csv: (d) => d.notes },
  ];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description={
          isPurchase
            ? `Bills from suppliers. Saving a purchase adds its items to stock.${rows.length ? ` ${rows.length} shown · ${inr(sum)} with GST.` : ""}`
            : "Material sent to customers and projects. Saving a sale takes its items out of stock."
        }
        actions={
          canEdit ? (
            <Button asChild>
              <Link href={`${label.path}/new`}>
                <Plus /> New {label.one.toLowerCase()}
              </Link>
            </Button>
          ) : null
        }
      />
      <InventoryTabs />
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(d) => d.id}
        loading={docs.isPending}
        search={(d) => `${d.number} ${d.supplier?.name ?? ""} ${d.bill_no ?? ""} ${d.customer_name ?? ""} ${d.project?.code ?? ""} ${d.project?.name ?? ""} ${d.notes ?? ""}`}
        searchPlaceholder={isPurchase ? "Number, supplier, bill no." : "Number, customer, project"}
        onRowClick={(d) => router.push(`${label.path}/${d.id}`)}
        exportName={label.many.toLowerCase()}
        toolbar={
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p.v} value={p.v}>
                  {p.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        rowMenu={(d) => (
          <>
            <DropdownMenuItem onSelect={() => router.push(`${label.path}/${d.id}`)}>
              <ExternalLink /> Open
            </DropdownMenuItem>
            {canEdit ? (
              <>
                <DropdownMenuItem onSelect={() => router.push(`${label.path}/new?from=${d.id}`)}>
                  <Copy /> Copy as new
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => void remove(d)}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </>
            ) : null}
          </>
        )}
        empty={
          isPurchase
            ? "No purchases yet. Record your first purchase to fill the godown: pick the items, enter quantity and rate."
            : "No sales yet. When material leaves the godown for a customer or project, record it here."
        }
      />
    </div>
  );
}
