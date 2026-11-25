"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Columns3, Filter, List, Plus, Search, UserCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { DueLabel, OwnerChip, StageBadge, TempBadge } from "@/components/badges";
import { CallButton, WhatsAppButton } from "@/components/calls/contact-actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAccess } from "@/lib/access";
import { inr, phoneDisplay, relative } from "@/lib/format";
import { useLeads, type LeadFilters, type LeadRow } from "@/lib/queries/leads";
import { usePeople, useSources, useStages } from "@/lib/queries/lookups";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { LeadsBoard } from "./leads-board";
import { QuickAddLead } from "./quick-add-lead";

const FILTER_KEY = "genius:lead-filters";

function readSaved(userId: string): { filters?: LeadFilters; view?: "list" | "board" } | null {
  try {
    return JSON.parse(localStorage.getItem(`${FILTER_KEY}:${userId}`) ?? "null");
  } catch {
    return null;
  }
}

export function LeadsView() {
  const access = useAccess();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const stages = useStages();
  const sources = useSources();
  const people = usePeople();

  // Last filters and view are remembered per person.
  const [saved] = useState(() => readSaved(access.userId));
  const [view, setView] = useState<"list" | "board">(saved?.view ?? "list");
  const [filters, setFilters] = useState<LeadFilters>({
    status: "open",
    owner: access.can("leads.view_all") ? "all" : "me",
    sort: "recent",
    ...(saved?.filters ?? {}),
  });
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(`${FILTER_KEY}:${access.userId}`, JSON.stringify({ filters, view }));
  }, [filters, view, access.userId]);

  // ?new=1 opens the quick add form (from shortcuts and the + menu).
  const wantsNew = params.get("new") === "1";
  const showAdd = addOpen || wantsNew;
  const setShowAdd = (o: boolean) => {
    setAddOpen(o);
    if (!o && wantsNew) router.replace(pathname);
  };

  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 200);
    return () => clearTimeout(t);
  }, [q]);

  const query = useMemo(() => ({ ...filters, q: debounced }), [filters, debounced]);
  const leads = useLeads(view === "board" ? { ...query, status: filters.status === "all" ? "all" : "open" } : query);
  const rows = leads.data?.rows ?? [];

  const set = <K extends keyof LeadFilters>(k: K, v: LeadFilters[K] | undefined) =>
    setFilters((f) => {
      const n = { ...f };
      if (v === undefined || v === "") delete n[k];
      else n[k] = v;
      return n;
    });

  const activeFilterCount = ["stage", "temperature", "source", "due"].filter((k) => filters[k as keyof LeadFilters]).length;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Leads"
        description={leads.data ? `${leads.data.count.toLocaleString("en-IN")} ${filters.status === "all" ? "" : filters.status ?? ""} leads` : " "}
        actions={
          <>
            <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as "list" | "board")} variant="outline" size="sm">
              <ToggleGroupItem value="list" aria-label="List">
                <List />
              </ToggleGroupItem>
              <ToggleGroupItem value="board" aria-label="Board">
                <Columns3 />
              </ToggleGroupItem>
            </ToggleGroup>
            {access.can("leads.create") ? (
              <Button onClick={() => setAddOpen(true)} size="lg">
                <Plus /> New lead
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, area, consumer no." className="h-8 pl-8" />
        </div>
        <Select value={filters.status ?? "open"} onValueChange={(v) => set("status", v as LeadFilters["status"])}>
          <SelectTrigger className="w-[108px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="won">Won</SelectItem>
            <SelectItem value="lost">Lost</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
        {access.can("leads.view_all") ? (
          <Select value={filters.owner ?? "all"} onValueChange={(v) => set("owner", v)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              <SelectItem value="me">Mine</SelectItem>
              {people.data
                ?.filter((p) => p.active && p.id !== access.userId)
                .map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        ) : null}
        <Select value={filters.due ?? "any"} onValueChange={(v) => set("due", v === "any" ? undefined : (v as LeadFilters["due"]))}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any follow-up</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="today">Due by today</SelectItem>
            <SelectItem value="uncalled">Never called</SelectItem>
          </SelectContent>
        </Select>
        {view === "list" ? (
          <Select value={filters.stage ?? "any"} onValueChange={(v) => set("stage", v === "any" ? undefined : v)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Stage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any stage</SelectItem>
              {stages.data?.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Select value={filters.temperature ?? "any"} onValueChange={(v) => set("temperature", v === "any" ? undefined : (v as LeadFilters["temperature"]))}>
          <SelectTrigger className="w-[120px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any interest</SelectItem>
            <SelectItem value="hot">Hot</SelectItem>
            <SelectItem value="warm">Warm</SelectItem>
            <SelectItem value="cold">Cold</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filters.source ?? "any"} onValueChange={(v) => set("source", v === "any" ? undefined : v)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any source</SelectItem>
            {sources.data?.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {view === "list" ? (
          <Select value={filters.sort ?? "recent"} onValueChange={(v) => set("sort", v as LeadFilters["sort"])}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Recently updated</SelectItem>
              <SelectItem value="followup">Follow-up soonest</SelectItem>
              <SelectItem value="created">Newest first</SelectItem>
              <SelectItem value="name">Name A–Z</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
        {activeFilterCount ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={() => setFilters((f) => ({ status: f.status, owner: f.owner, sort: f.sort }))}
          >
            <X /> Clear {activeFilterCount}
          </Button>
        ) : (
          <Filter className="hidden size-4 text-muted-foreground/50 sm:block" />
        )}
      </div>

      {selected.size && access.can("leads.assign") ? (
        <BulkBar ids={[...selected]} onDone={() => setSelected(new Set())} />
      ) : null}

      {leads.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : leads.error ? (
        <p className="rounded-lg bg-danger-soft p-4 text-sm text-destructive">{(leads.error as Error).message}</p>
      ) : view === "board" ? (
        <LeadsBoard rows={rows} />
      ) : rows.length === 0 ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search />
            </EmptyMedia>
            <EmptyTitle>No leads here</EmptyTitle>
            <EmptyDescription>
              {debounced || activeFilterCount ? "Try clearing the search or filters." : "Add your first lead with the New lead button."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <LeadsList rows={rows} selected={selected} setSelected={setSelected} selectable={access.can("leads.assign")} />
      )}

      <QuickAddLead open={showAdd} onOpenChange={setShowAdd} />
    </div>
  );
}

function LeadsList({
  rows,
  selected,
  setSelected,
  selectable,
}: {
  rows: LeadRow[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  selectable: boolean;
}) {
  const router = useRouter();
  const toggle = (id: string) => {
    const n = new Set(selected);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setSelected(n);
  };
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <>
      {/* Phones: cards */}
      <div className="space-y-2 md:hidden">
        {rows.map((l) => (
          <div key={l.id} className="rounded-xl border bg-card p-3 shadow-card">
            <Link href={`/leads/${l.id}`} className="block">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{l.name}</p>
                  <p className="tabular text-[13px] text-muted-foreground">
                    {phoneDisplay(l.phone)}
                    {l.area ? ` · ${l.area}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <TempBadge value={l.temperature} compact />
                  <StageBadge stageId={l.stage_id} />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <DueLabel at={l.next_follow_up_at} className="text-xs" />
                <span>{l.monthly_bill ? `Bill ${inr(l.monthly_bill)}` : l.last_activity_at ? relative(l.last_activity_at) : "New"}</span>
              </div>
            </Link>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <CallButton lead={l} source="list" className="h-9" />
              <WhatsAppButton lead={l} className="h-9" />
            </div>
          </div>
        ))}
      </div>

      {/* Laptops: table */}
      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              {selectable ? (
                <TableHead className="w-10">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(c) => setSelected(c ? new Set(rows.map((r) => r.id)) : new Set())}
                    aria-label="Select all"
                  />
                </TableHead>
              ) : null}
              <TableHead>Lead</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="text-right">Bill / kW</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Follow-up</TableHead>
              <TableHead>Last touch</TableHead>
              <TableHead className="w-[150px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((l) => (
              <TableRow
                key={l.id}
                className={cn("group cursor-pointer", selected.has(l.id) && "bg-sun-soft/40")}
                onClick={() => router.push(`/leads/${l.id}`)}
              >
                {selectable ? (
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={selected.has(l.id)} onCheckedChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} />
                  </TableCell>
                ) : null}
                <TableCell className="max-w-[260px]">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{l.name}</span>
                    <TempBadge value={l.temperature} compact />
                  </div>
                  <div className="tabular truncate text-xs text-muted-foreground">
                    {phoneDisplay(l.phone)}
                    {l.area ? ` · ${l.area}` : ""}
                  </div>
                </TableCell>
                <TableCell>
                  <StageBadge stageId={l.stage_id} />
                </TableCell>
                <TableCell className="tabular text-right text-[13px]">
                  <div>{l.monthly_bill ? inr(l.monthly_bill) : "—"}</div>
                  <div className="text-xs text-muted-foreground">{l.required_kw ? `${l.required_kw} kW` : ""}</div>
                </TableCell>
                <TableCell>
                  <OwnerChip userId={l.assigned_to} />
                </TableCell>
                <TableCell>
                  <DueLabel at={l.next_follow_up_at} />
                </TableCell>
                <TableCell className="text-[13px] text-muted-foreground">
                  {l.last_activity_at ? relative(l.last_activity_at) : <span className="text-[oklch(0.55_0.13_65)]">Not called</span>}
                  {l.call_count ? <span className="ml-1 text-xs">· {l.call_count} calls</span> : null}
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1.5 opacity-70 transition-opacity group-hover:opacity-100">
                    <CallButton lead={l} source="list" size="sm" label={null} className="size-8 p-0" />
                    <WhatsAppButton lead={l} size="sm" label={null} className="size-8 p-0" />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {rows.length >= 500 ? (
          <p className="border-t p-3 text-center text-xs text-muted-foreground">Showing the first 500. Use search or filters to narrow down.</p>
        ) : null}
      </div>
    </>
  );
}

function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const people = usePeople();
  const qc = useQueryClient();
  const [to, setTo] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function assign() {
    if (!to) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("leads").update({ assigned_to: to }).in("id", ids);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${ids.length} leads assigned`);
    qc.invalidateQueries({ queryKey: ["leads"] });
    onDone();
  }

  return (
    <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border bg-primary px-3 py-2 text-primary-foreground shadow-pop">
      <UserCheck className="size-4" />
      <span className="text-sm font-medium">{ids.length} selected</span>
      <Select value={to} onValueChange={setTo}>
        <SelectTrigger size="sm" className="h-8 w-48 bg-background text-foreground">
          <SelectValue placeholder="Assign to…" />
        </SelectTrigger>
        <SelectContent>
          {people.data
            ?.filter((p) => p.active)
            .map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.full_name}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <Button size="sm" variant="secondary" disabled={!to || busy} onClick={assign}>
        Assign
      </Button>
      <Button size="sm" variant="ghost" className="ml-auto text-primary-foreground hover:bg-white/10 hover:text-primary-foreground" onClick={onDone}>
        <X /> Clear
      </Button>
    </div>
  );
}
