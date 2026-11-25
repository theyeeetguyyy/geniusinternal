"use client";

import { Eye, FilePlus2, FileText, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { OwnerChip } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAccess } from "@/lib/access";
import { dateShort, inrShort, relative } from "@/lib/format";
import { useQuotes, type QuoteFilters } from "@/lib/queries/quotes";
import { NewQuoteDialog } from "./new-quote-dialog";
import { QuoteStatusBadge } from "./status-badge";

export function QuotesView() {
  const access = useAccess();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [filters, setFilters] = useState<QuoteFilters>({ status: "all", owner: access.can("quotes.view_all") ? "all" : "me" });
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [openNew, setOpenNew] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 200);
    return () => clearTimeout(t);
  }, [q]);

  const wantsNew = params.get("new") === "1";
  const leadId = params.get("lead");
  const showNew = openNew || wantsNew;
  const setShowNew = (o: boolean) => {
    setOpenNew(o);
    if (!o && wantsNew) router.replace(pathname);
  };

  const quotes = useQuotes({ ...filters, q: debounced });
  const rows = quotes.data?.rows ?? [];

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Quotes"
        description="Proposals with live numbers, a 3D view of the plant, PDF and a trackable customer link."
        actions={
          access.can("quotes.create") ? (
            <Button size="lg" onClick={() => setOpenNew(true)}>
              <FilePlus2 /> New quote
            </Button>
          ) : null
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Number, client, phone, city" className="h-8 pl-8" />
        </div>
        <Select value={filters.status ?? "all"} onValueChange={(v) => setFilters({ ...filters, status: v })}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="accepted">Accepted</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
          </SelectContent>
        </Select>
        {access.can("quotes.view_all") ? (
          <Select value={filters.owner ?? "all"} onValueChange={(v) => setFilters({ ...filters, owner: v })}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              <SelectItem value="me">Mine</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
      </div>

      {quotes.isPending ? (
        <Skeleton className="h-80" />
      ) : rows.length === 0 ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>No quotes yet</EmptyTitle>
            <EmptyDescription>Make one from a lead (Make quote) or with the New quote button.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Quote</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="text-right">Size</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="hidden text-right md:table-cell">After subsidy</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Opened</TableHead>
                <TableHead className="hidden lg:table-cell">Owner</TableHead>
                <TableHead className="hidden lg:table-cell">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`/quotes/${r.id}`)}>
                  <TableCell className="font-mono text-xs">{r.number}</TableCell>
                  <TableCell>
                    <Link href={`/quotes/${r.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {r.client_name || "Untitled"}
                    </Link>
                    <div className="text-xs text-muted-foreground">{r.city}</div>
                  </TableCell>
                  <TableCell className="tabular text-right">{r.kwp ? `${Number(r.kwp)} kWp` : "—"}</TableCell>
                  <TableCell className="tabular text-right font-medium">{inrShort(r.total)}</TableCell>
                  <TableCell className="tabular hidden text-right md:table-cell">{inrShort(r.net)}</TableCell>
                  <TableCell>
                    <QuoteStatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="hidden text-xs md:table-cell">
                    {r.view_count ? (
                      <span className="inline-flex items-center gap-1 text-leaf">
                        <Eye className="size-3.5" /> {r.view_count}× · {relative(r.last_viewed_at)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{r.sent_at ? "Not yet" : "—"}</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <OwnerChip userId={r.owner_id} />
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">{dateShort(r.updated_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <NewQuoteDialog open={showNew} onOpenChange={setShowNew} leadId={leadId} />
    </div>
  );
}
