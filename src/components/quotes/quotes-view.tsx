"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Copy, Download, ExternalLink, Eye, FilePlus2, FileText, Link2, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { OwnerChip } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { dateShort, inrShort, relative } from "@/lib/format";
import { usePeopleMap } from "@/lib/queries/lookups";
import { downloadQuotePdf, duplicateQuote, useQuotes, type QuoteFilters } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ShareDialog } from "./editor/share-dialog";
import { NewQuoteDialog } from "./new-quote-dialog";
import { QUOTE_STATUS, QuoteStatusBadge } from "./status-badge";
import { TemplatesPanel } from "./templates-panel";

type Row = NonNullable<ReturnType<typeof useQuotes>["data"]>["rows"][number];

export function QuotesView() {
  const access = useAccess();
  const qc = useQueryClient();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { map: people } = usePeopleMap();
  const [filters, setFilters] = useState<QuoteFilters>({ status: "all", owner: access.can("quotes.view_all") ? "all" : "me" });
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [share, setShare] = useState<Row | null>(null);
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 200);
    return () => clearTimeout(t);
  }, [q]);

  const tab = params.get("tab") === "templates" ? "templates" : "quotes";
  const setTab = (t: "quotes" | "templates") => router.replace(t === "templates" ? `${pathname}?tab=templates` : pathname);
  const wantsNew = params.get("new") === "1";
  const leadId = params.get("lead");
  const showNew = openNew || wantsNew;
  const setShowNew = (o: boolean) => {
    setOpenNew(o);
    if (!o && wantsNew) router.replace(pathname);
  };

  const quotes = useQuotes({ ...filters, q: debounced });
  const rows = quotes.data?.rows;
  const canDelete = (r: Row) => access.can("quotes.delete") || (r.owner_id === access.userId && r.status === "draft");
  const filtered = Boolean(debounced.trim()) || filters.status !== "all";

  async function copyQuote(r: Row) {
    try {
      const copy = await duplicateQuote(r.id);
      qc.invalidateQueries({ queryKey: ["quotes"] });
      toast.success(`Copied as ${copy.number}`, { action: { label: "Open", onClick: () => router.push(`/quotes/${copy.id}`) } });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  async function pdf(r: Row) {
    setPdfBusy(r.id);
    const t = toast.loading("Making the PDF…");
    try {
      await downloadQuotePdf(r.id, r.number, r.client_name);
      toast.success("PDF downloaded", { id: t });
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setPdfBusy(null);
    }
  }
  async function remove(list: Row[], clear?: () => void) {
    const allowed = list.filter(canDelete);
    if (!allowed.length) return toast.error("You can only delete your own draft quotes.");
    const one = allowed.length === 1 ? allowed[0]! : null;
    const ok = await confirm({
      title: one ? `Delete quote ${one.number}?` : `Delete ${allowed.length} quotes?`,
      description: `${one ? one.client_name || "Untitled" : allowed.map((r) => r.number).join(", ")}. The customer link stops working. This cannot be undone.${allowed.length < list.length ? ` ${list.length - allowed.length} you are not allowed to delete will be kept.` : ""}`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const { data, error } = await supabaseBrowser()
      .from("quotes")
      .delete()
      .in(
        "id",
        allowed.map((r) => r.id),
      )
      .select("id");
    if (error) return toast.error(error.message);
    toast.success(`${data.length} quote${data.length === 1 ? "" : "s"} deleted`);
    clear?.();
    qc.invalidateQueries({ queryKey: ["quotes"] });
    qc.invalidateQueries({ queryKey: ["leads"] });
  }

  const columns: Column<Row>[] = [
    { key: "number", header: "Quote", cell: (r) => <span className="font-mono text-xs">{r.number}</span>, sort: (r) => r.number },
    {
      key: "client",
      header: "Client",
      cell: (r) => (
        <span className="block max-w-60 truncate">
          <span className="font-medium">{r.client_name || "Untitled"}</span>
          {r.city ? <span className="ml-1.5 text-xs text-muted-foreground">{r.city}</span> : null}
        </span>
      ),
      sort: (r) => r.client_name,
      csv: (r) => `${r.client_name}${r.city ? `, ${r.city}` : ""}`,
    },
    { key: "kwp", header: "Size", align: "right", cell: (r) => (r.kwp ? `${Number(r.kwp)} kWp` : "—"), sort: (r) => Number(r.kwp ?? 0) },
    { key: "total", header: "Total", align: "right", cell: (r) => <span className="font-medium">{inrShort(r.total)}</span>, sort: (r) => Number(r.total ?? 0) },
    { key: "net", header: "After subsidy", align: "right", hide: "md", cell: (r) => inrShort(r.net), sort: (r) => Number(r.net ?? 0) },
    { key: "status", header: "Status", cell: (r) => <QuoteStatusBadge status={r.status} />, sort: (r) => r.status, csv: (r) => QUOTE_STATUS[r.status]?.label ?? r.status },
    {
      key: "opened",
      header: "Opened",
      hide: "md",
      cell: (r) =>
        r.view_count ? (
          <span className="inline-flex items-center gap-1 text-xs text-leaf">
            <Eye className="size-3.5" /> {r.view_count}× · {relative(r.last_viewed_at)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">{r.sent_at ? "Not yet" : "—"}</span>
        ),
      sort: (r) => r.view_count,
    },
    { key: "owner", header: "Owner", hide: "lg", cell: (r) => <OwnerChip userId={r.owner_id} />, sort: (r) => (r.owner_id ? people.get(r.owner_id)?.full_name : "") },
    { key: "updated", header: "Updated", hide: "lg", cell: (r) => <span className="text-xs text-muted-foreground">{dateShort(r.updated_at)}</span>, sort: (r) => r.updated_at },
  ];

  const toolbar = (
    <>
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Number, client, phone, city" className="h-8 pl-8" />
      </div>
      <Select value={filters.status ?? "all"} onValueChange={(v) => setFilters({ ...filters, status: v })}>
        <SelectTrigger size="sm" className="w-32">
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
          <SelectTrigger size="sm" className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            <SelectItem value="me">Mine</SelectItem>
          </SelectContent>
        </Select>
      ) : null}
    </>
  );

  const newButton = access.can("quotes.create") ? (
    <Button onClick={() => setOpenNew(true)}>
      <FilePlus2 /> New quote
    </Button>
  ) : null;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Quotes" description="Proposals with live numbers, a 3D view of the plant, PDF and a trackable customer link." actions={newButton} />
      <nav className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b px-4 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6">
        {(
          [
            ["quotes", "Quotes"],
            ["templates", "Templates"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`relative px-3 py-2 text-sm whitespace-nowrap transition-colors ${tab === k ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {l}
            {tab === k ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-sun" /> : null}
          </button>
        ))}
      </nav>

      {tab === "templates" ? (
        <TemplatesPanel />
      ) : quotes.isPending ? (
        <Skeleton className="h-80" />
      ) : quotes.isError ? (
        <p className="rounded-xl border border-dashed py-10 text-center text-sm text-destructive">Could not load quotes: {quotes.error.message}</p>
      ) : !rows?.length && !filtered ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>No quotes yet</EmptyTitle>
            <EmptyDescription>Make one from a lead (Make quote) or with the New quote button.</EmptyDescription>
          </EmptyHeader>
          {newButton ? <EmptyContent>{newButton}</EmptyContent> : null}
        </Empty>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowId={(r) => r.id}
          toolbar={toolbar}
          exportName="quotes"
          empty="No quote matches these filters."
          onRowClick={(r) => router.push(`/quotes/${r.id}`)}
          rowMenu={(r) => (
            <>
              <DropdownMenuItem asChild>
                <Link href={`/quotes/${r.id}`}>
                  <ExternalLink /> Open
                </Link>
              </DropdownMenuItem>
              {access.can("quotes.create") ? (
                <DropdownMenuItem onSelect={() => void copyQuote(r)}>
                  <Copy /> Duplicate
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onSelect={() => setShare(r)}>
                <Link2 /> Customer link
              </DropdownMenuItem>
              <DropdownMenuItem disabled={pdfBusy === r.id} onSelect={() => void pdf(r)}>
                <Download /> Download PDF
              </DropdownMenuItem>
              {r.lead_id ? (
                <DropdownMenuItem asChild>
                  <Link href={`/leads/${r.lead_id}`}>
                    <ExternalLink /> Open lead
                  </Link>
                </DropdownMenuItem>
              ) : null}
              {canDelete(r) ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void remove([r])}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </>
          )}
          bulk={
            access.can("quotes.delete")
              ? (selected, clear) => (
                  <Button size="sm" variant="secondary" onClick={() => void remove(selected, clear)}>
                    <Trash2 /> Delete
                  </Button>
                )
              : undefined
          }
        />
      )}
      <NewQuoteDialog open={showNew} onOpenChange={setShowNew} leadId={leadId} />
      {share ? (
        <ShareDialog
          open
          onOpenChange={(o) => !o && setShare(null)}
          row={share}
          clientPhone={share.client_phone ?? ""}
          clientName={share.client_name ?? ""}
        />
      ) : null}
    </div>
  );
}
