"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Columns3, FilePlus2, Filter, Flame, List, MoreHorizontal, Plus, Search, Trash2, Trophy, UserCheck, X, XCircle } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { DueLabel, OwnerChip, StageBadge, TempBadge } from "@/components/badges";
import { CallButton, WhatsAppButton } from "@/components/calls/contact-actions";
import { confirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAccess } from "@/lib/access";
import { inr, phoneDisplay, relative } from "@/lib/format";
import { useLeads, type LeadFilters, type LeadRow } from "@/lib/queries/leads";
import { useLostReasons, usePeople, useSources, useStages } from "@/lib/queries/lookups";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { tone } from "@/lib/tones";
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

      {selected.size ? <BulkBar ids={[...selected]} onDone={() => setSelected(new Set())} /> : null}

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
        <LeadsList rows={rows} selected={selected} setSelected={setSelected} selectable canDelete={access.can("leads.delete")} />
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
  canDelete,
}: {
  rows: LeadRow[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  selectable: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  async function removeOne(l: LeadRow) {
    const ok = await confirm({
      title: `Delete ${l.name}?`,
      description: "Their calls, notes and follow-ups are deleted too. Quotes and projects stay. This cannot be undone.",
      confirmText: "Delete lead",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabaseBrowser().from("leads").delete().eq("id", l.id);
    if (error) return toast.error(error.message);
    toast.success("Lead deleted");
    qc.invalidateQueries({ queryKey: ["leads"] });
    qc.invalidateQueries({ queryKey: ["counts"] });
  }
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
              <TableHead className="w-[120px]" />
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
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="More actions">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/quotes?new=1&lead=${l.id}`}>
                            <FilePlus2 /> Make quote
                          </Link>
                        </DropdownMenuItem>
                        {canDelete ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => void removeOne(l)}>
                              <Trash2 /> Delete lead
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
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
  const access = useAccess();
  const people = usePeople();
  const stages = useStages();
  const reasons = useLostReasons();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const open = stages.data?.filter((s) => s.kind === "open") ?? [];
  const won = stages.data?.find((s) => s.kind === "won");
  const lost = stages.data?.find((s) => s.kind === "lost");

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["leads"] });
    qc.invalidateQueries({ queryKey: ["counts"] });
    qc.invalidateQueries({ queryKey: ["queue"] });
    qc.invalidateQueries({ queryKey: ["home"] });
  };

  async function apply(patch: TablesUpdate<"leads">, done: string) {
    setBusy(true);
    const { data, error } = await supabaseBrowser().from("leads").update(patch).in("id", ids).select("id");
    setBusy(false);
    if (error) return toast.error(error.message);
    if (data.length < ids.length) toast.warning(`${data.length} of ${ids.length} leads changed. The rest belong to other people.`);
    else toast.success(`${data.length} lead${data.length === 1 ? "" : "s"} ${done}`);
    refresh();
    onDone();
  }

  async function remove() {
    const ok = await confirm({
      title: `Delete ${ids.length} lead${ids.length === 1 ? "" : "s"}?`,
      description: "Their calls, notes and follow-ups are deleted too. Quotes and projects stay. This cannot be undone.",
      confirmText: "Delete leads",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const { data, error } = await supabaseBrowser().from("leads").delete().in("id", ids).select("id");
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${data.length} lead${data.length === 1 ? "" : "s"} deleted`);
    refresh();
    onDone();
  }

  const btn = "h-7 bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-primary-foreground";
  return (
    <div className="sticky top-14 z-20 mb-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-primary-foreground shadow-pop">
      <span className="mr-1 text-sm font-medium">{ids.length} selected</span>
      {access.can("leads.assign") ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" className={btn} disabled={busy}>
              <UserCheck /> Give to
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
            {people.data
              ?.filter((p) => p.active)
              .map((p) => (
                <DropdownMenuItem key={p.id} onSelect={() => void apply({ assigned_to: p.id }, `given to ${p.full_name}`)}>
                  {p.full_name}
                  {!p.takes_calls ? <span className="ml-auto text-xs text-muted-foreground">no calls</span> : null}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" className={btn} disabled={busy}>
            <ArrowRightLeft /> Stage
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {open.map((s) => (
            <DropdownMenuItem key={s.id} onSelect={() => void apply({ stage_id: s.id }, `moved to ${s.name}`)}>
              <span className={cn("size-2 rounded-full", tone(s.color).dot)} /> {s.name}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {won ? (
            <DropdownMenuItem onSelect={() => void apply({ stage_id: won.id }, "marked won")}>
              <Trophy /> Won
            </DropdownMenuItem>
          ) : null}
          {lost ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <XCircle /> Lost
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {(reasons.data ?? []).map((r) => (
                  <DropdownMenuItem key={r.id} onSelect={() => void apply({ stage_id: lost.id, lost_reason: r.label }, "marked lost")}>
                    {r.label}
                  </DropdownMenuItem>
                ))}
                {!reasons.data?.length ? (
                  <DropdownMenuItem onSelect={() => void apply({ stage_id: lost.id }, "marked lost")}>No reason</DropdownMenuItem>
                ) : null}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" className={btn} disabled={busy}>
            <Flame /> Hot / cold
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => void apply({ temperature: "hot" }, "marked hot")}>Hot</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void apply({ temperature: "warm" }, "marked warm")}>Warm</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void apply({ temperature: "cold" }, "marked cold")}>Cold</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {access.can("leads.delete") ? (
        <Button size="sm" variant="ghost" className={btn} disabled={busy} onClick={() => void remove()}>
          <Trash2 /> Delete
        </Button>
      ) : null}
      <Button size="sm" variant="ghost" className="ml-auto h-7 text-primary-foreground hover:bg-white/10 hover:text-primary-foreground" onClick={onDone}>
        <X /> Clear
      </Button>
    </div>
  );
}
