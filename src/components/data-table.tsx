"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, MoreHorizontal, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Enables sorting on this column. */
  sort?: (row: T) => string | number | null | undefined;
  /** Plain value for CSV export (defaults to sort value). */
  csv?: (row: T) => string | number | null | undefined;
  align?: "right" | "center";
  /** Hide on small screens. */
  hide?: "sm" | "md" | "lg";
  className?: string;
};

const HIDE = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell" } as const;

/**
 * The one table used across the app: search, sort, pages, selection with bulk
 * actions, a row menu for edit/delete, CSV export. Dense by design.
 */
export function DataTable<T>({
  rows,
  columns,
  rowId,
  loading,
  search,
  searchPlaceholder = "Search",
  onRowClick,
  rowMenu,
  bulk,
  toolbar,
  empty,
  pageSize = 50,
  exportName,
  initialSort,
}: {
  rows: T[] | undefined;
  columns: Column<T>[];
  rowId: (row: T) => string;
  loading?: boolean;
  /** Text to search in for each row. Omit to hide the search box. */
  search?: (row: T) => string;
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  /** Items for the row "⋯" menu (DropdownMenuItem elements). */
  rowMenu?: (row: T) => React.ReactNode;
  /** Bar shown when rows are selected. */
  bulk?: (selected: T[], clear: () => void) => React.ReactNode;
  toolbar?: React.ReactNode;
  empty?: React.ReactNode;
  pageSize?: number;
  exportName?: string;
  initialSort?: { key: string; dir: 1 | -1 };
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(initialSort ?? null);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let list = rows ?? [];
    const t = q.trim().toLowerCase();
    if (t && search) list = list.filter((r) => search(r).toLowerCase().includes(t));
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sort) {
        const get = col.sort;
        list = [...list].sort((a, b) => {
          const x = get(a);
          const y = get(b);
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en-IN", { numeric: true })) * sort.dir;
        });
      }
    }
    return list;
  }, [rows, q, search, sort, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * pageSize, current * pageSize + pageSize);
  const selectedRows = (rows ?? []).filter((r) => selected.has(rowId(r)));
  const allOnPage = visible.length > 0 && visible.every((r) => selected.has(rowId(r)));
  const clear = () => setSelected(new Set());

  function exportCsv() {
    const cols = columns.filter((c) => c.csv || c.sort);
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [cols.map((c) => esc(c.header)).join(","), ...filtered.map((r) => cols.map((c) => esc((c.csv ?? c.sort)!(r))).join(","))];
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exportName ?? "export"}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  return (
    <div className="space-y-2">
      {search || toolbar || exportName ? (
        <div className="flex flex-wrap items-center gap-2">
          {search ? (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                placeholder={searchPlaceholder}
                className="h-8 pl-8"
              />
              {q ? (
                <button type="button" onClick={() => setQ("")} className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground" aria-label="Clear search">
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>
          ) : null}
          {toolbar}
          <span className="tabular ml-auto text-xs text-muted-foreground">{filtered.length} rows</span>
          {exportName ? (
            <Button variant="ghost" size="sm" onClick={exportCsv} disabled={!filtered.length}>
              <Download /> CSV
            </Button>
          ) : null}
        </div>
      ) : null}

      {bulk && selected.size ? (
        <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground shadow-pop">
          <span className="font-medium">{selected.size} selected</span>
          {bulk(selectedRows, clear)}
          <Button size="sm" variant="ghost" className="ml-auto text-primary-foreground hover:bg-white/10 hover:text-primary-foreground" onClick={clear}>
            <X /> Clear
          </Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border bg-card shadow-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              {bulk ? (
                <TableHead className="w-8">
                  <Checkbox
                    checked={allOnPage}
                    onCheckedChange={(c) =>
                      setSelected((s) => {
                        const n = new Set(s);
                        for (const r of visible) {
                          if (c) n.add(rowId(r));
                          else n.delete(rowId(r));
                        }
                        return n;
                      })
                    }
                    aria-label="Select all on this page"
                  />
                </TableHead>
              ) : null}
              {columns.map((c) => (
                <TableHead key={c.key} className={cn(c.align === "right" && "text-right", c.align === "center" && "text-center", c.hide && HIDE[c.hide], c.className)}>
                  {c.sort ? (
                    <button
                      type="button"
                      className={cn("inline-flex items-center gap-1 uppercase hover:text-foreground", sort?.key === c.key && "text-foreground")}
                      onClick={() => setSort((s) => (s?.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))}
                    >
                      {c.header}
                      {sort?.key === c.key ? sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : null}
                    </button>
                  ) : (
                    c.header
                  )}
                </TableHead>
              ))}
              {rowMenu ? <TableHead className="w-8" /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={columns.length + (bulk ? 1 : 0) + (rowMenu ? 1 : 0)}>
                    <Skeleton className="h-5" />
                  </TableCell>
                </TableRow>
              ))
            ) : visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + (bulk ? 1 : 0) + (rowMenu ? 1 : 0)} className="py-10 text-center text-sm whitespace-normal text-muted-foreground">
                  {q ? "Nothing matches the search." : empty ?? "Nothing here yet."}
                </TableCell>
              </TableRow>
            ) : (
              visible.map((r) => {
                const id = rowId(r);
                const menu = rowMenu?.(r);
                return (
                  <TableRow
                    key={id}
                    className={cn(onRowClick && "cursor-pointer", selected.has(id) && "bg-sun-soft/40")}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                  >
                    {bulk ? (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selected.has(id)}
                          onCheckedChange={() =>
                            setSelected((s) => {
                              const n = new Set(s);
                              if (n.has(id)) n.delete(id);
                              else n.add(id);
                              return n;
                            })
                          }
                          aria-label="Select row"
                        />
                      </TableCell>
                    ) : null}
                    {columns.map((c) => (
                      <TableCell key={c.key} className={cn(c.align === "right" && "tabular text-right", c.align === "center" && "text-center", c.hide && HIDE[c.hide], c.className)}>
                        {c.cell(r)}
                      </TableCell>
                    ))}
                    {rowMenu ? (
                      <TableCell onClick={(e) => e.stopPropagation()} className="pr-1.5">
                        {menu ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label="Row actions">
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              {menu}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
          Page {current + 1} of {pages}
          <Button variant="outline" size="icon-sm" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page">
            <ChevronRight />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
