"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, MessageCircle, MoreHorizontal, Phone, Plus, SkipForward, Wrench } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { ModuleTabs } from "@/components/module-tabs";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { date, istToday, phoneDisplay, waHref } from "@/lib/format";
import { daysFromToday, dueText, useDoneCount, useDueVisits, useServiceOverview, visitTitle, type DueVisit } from "@/lib/queries/service";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { SiteDialog } from "./site-dialog";
import { VisitDialog } from "./visit-dialog";

export function ServiceTabs() {
  return (
    <ModuleTabs
      tabs={[
        { href: "/service", label: "Due visits", exact: true },
        { href: "/service/plants", label: "Plants" },
        { href: "/service/setup", label: "Setup", any: ["service.manage"] },
      ]}
    />
  );
}

/** Group pending visits by plant: the earliest one leads, the rest are counted. */
type Row = { lead: DueVisit; lateCount: number; more: number };

export function ServiceDue() {
  const access = useAccess();
  const canEdit = access.can("service.manage");
  const [days, setDays] = useState("30");
  const due = useDueVisits(Number(days));
  const overview = useServiceOverview();
  const monthStart = `${istToday().slice(0, 7)}-01`;
  const doneThisMonth = useDoneCount(monthStart);
  const [adding, setAdding] = useState(false);

  const { late, coming } = useMemo(() => {
    const bySite = new Map<string, DueVisit[]>();
    for (const v of due.data ?? []) {
      const list = bySite.get(v.site_id) ?? [];
      list.push(v);
      bySite.set(v.site_id, list);
    }
    const rows: Row[] = [...bySite.values()].map((list) => ({
      lead: list[0]!,
      lateCount: list.filter((v) => daysFromToday(v.due_date) < 0).length,
      more: list.length - 1,
    }));
    rows.sort((a, b) => a.lead.due_date.localeCompare(b.lead.due_date));
    return { late: rows.filter((r) => r.lateCount > 0), coming: rows.filter((r) => r.lateCount === 0) };
  }, [due.data]);

  const plants = (overview.data ?? []).filter((s) => s.active);
  const lateVisits = plants.reduce((a, s) => a + Number(s.overdue_count ?? 0), 0);
  const amc = plants.filter((s) => s.amc_enabled).length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Service"
        description="Free service visits and AMC for every plant we installed."
        actions={
          canEdit ? (
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add plant
            </Button>
          ) : null
        }
      />
      <ServiceTabs />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Plants we look after" value={overview.isPending ? "…" : String(plants.length)} />
        <Stat label="Late visits" value={overview.isPending ? "…" : String(lateVisits)} warn={lateVisits > 0} />
        <Stat label="Done this month" value={doneThisMonth.isPending ? "…" : String(doneThisMonth.data ?? 0)} />
        <Stat label="AMC contracts" value={overview.isPending ? "…" : String(amc)} />
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Visits to do</h2>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger size="sm" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Late + next 7 days</SelectItem>
            <SelectItem value="30">Late + next 30 days</SelectItem>
            <SelectItem value="60">Late + next 60 days</SelectItem>
            <SelectItem value="90">Late + next 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {due.isPending ? (
        <Skeleton className="h-72" />
      ) : due.isError ? (
        <p className="rounded-xl border border-dashed py-10 text-center text-sm text-destructive">Could not load visits: {due.error.message}</p>
      ) : !late.length && !coming.length ? (
        <Empty className="rounded-xl border border-dashed py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Wrench />
            </EmptyMedia>
            <EmptyTitle>Nothing due</EmptyTitle>
            <EmptyDescription>No visits are late or due in the next {days} days.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-5">
          {late.length ? <Group title="Late" count={late.length} rows={late} canEdit={canEdit} tone="red" /> : null}
          {coming.length ? <Group title="Coming up" count={coming.length} rows={coming} canEdit={canEdit} tone="amber" /> : null}
        </div>
      )}
      {adding ? <SiteDialog site={null} onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2.5 shadow-card">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn("tabular mt-0.5 text-xl font-semibold", warn && "text-destructive")}>{value}</p>
    </div>
  );
}

function Group({ title, count, rows, canEdit, tone }: { title: string; count: number; rows: Row[]; canEdit: boolean; tone: string }) {
  return (
    <section>
      <div className="mb-1.5 flex items-center gap-2">
        <ToneBadge color={tone}>{title}</ToneBadge>
        <span className="tabular text-xs text-muted-foreground">
          {count} plant{count === 1 ? "" : "s"}
        </span>
      </div>
      <div className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
        {rows.map((r) => (
          <DueRow key={r.lead.id} row={r} canEdit={canEdit} />
        ))}
      </div>
    </section>
  );
}

function DueRow({ row, canEdit }: { row: Row; canEdit: boolean }) {
  const qc = useQueryClient();
  const [doneOpen, setDoneOpen] = useState(false);
  const v = row.lead;
  const site = v.site;
  const d = daysFromToday(v.due_date);

  async function skip() {
    const { error } = await supabaseBrowser().from("service_visits").update({ status: "skipped" }).eq("id", v.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["service"] });
    toast.success(`${visitTitle(v)} skipped`, {
      action: {
        label: "Undo",
        onClick: () =>
          void supabaseBrowser()
            .from("service_visits")
            .update({ status: "pending" })
            .eq("id", v.id)
            .then(({ error: e }) => {
              if (e) toast.error(e.message);
              else void qc.invalidateQueries({ queryKey: ["service"] });
            }),
      },
    });
  }

  return (
    <div className="flex items-start gap-3 px-3 py-2.5">
      <Link href={`/service/${v.site_id}`} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {site?.customer_name ?? "—"}
          {site?.kwp ? <span className="font-normal text-muted-foreground"> · {Number(site.kwp)} kW</span> : null}
        </p>
        {site?.address ? <p className="truncate text-xs text-muted-foreground">{site.address}</p> : null}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="font-medium">{visitTitle(v)}</span>
          <span className="text-muted-foreground">due {date(v.due_date)}</span>
          <span className={cn("font-medium", d < 0 ? "text-destructive" : d <= 7 ? "text-[oklch(0.55_0.14_65)] dark:text-sun" : "text-muted-foreground")}>{dueText(v.due_date)}</span>
          {row.more ? (
            <span className="text-muted-foreground">
              · {row.lateCount > 1 ? `${row.lateCount - 1} more late` : `${row.more} more due`}
            </span>
          ) : null}
        </p>
        {v.notes ? <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{v.notes}</p> : null}
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        {site?.phone ? (
          <>
            <Button asChild size="icon" variant="ghost" className="size-8" title={phoneDisplay(site.phone)}>
              <a href={`tel:${site.phone}`}>
                <Phone />
              </a>
            </Button>
            <Button asChild size="icon" variant="ghost" className="hidden size-8 sm:inline-flex" title="WhatsApp">
              <a href={waHref(site.phone, `Namaste ${site.customer_name} ji, this is Genius Solar Services. Your solar plant's free service visit is due. When can our technician come?`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle />
              </a>
            </Button>
          </>
        ) : null}
        {canEdit ? (
          <>
            <Button size="sm" variant="outline" className="h-8" onClick={() => setDoneOpen(true)}>
              <Check /> Done
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" className="size-8" aria-label="More">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => void skip()}>
                  <SkipForward /> Skip this visit
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/service/${v.site_id}`}>
                    <ChevronRight /> Open plant
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : null}
      </div>
      {doneOpen ? <VisitDialog mode="done" siteId={v.site_id} siteName={site?.customer_name ?? ""} visit={v} onClose={() => setDoneOpen(false)} /> : null}
    </div>
  );
}
