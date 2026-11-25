"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarCheck,
  Eye,
  FileText,
  Flame,
  IndianRupee,
  NotebookText,
  Package,
  PhoneCall,
  PhoneIncoming,
  Trophy,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DueLabel } from "@/components/badges";
import { CallButton } from "@/components/calls/contact-actions";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAccess } from "@/lib/access";
import { date, duration, inrShort, istToday, phoneDisplay, relative } from "@/lib/format";
import { summarise } from "@/lib/insights";
import { LIST_COLUMNS, type LeadRow } from "@/lib/queries/leads";
import { usePeopleMap, useSetting, type Targets } from "@/lib/queries/lookups";
import { useMyToday, usePerformance } from "@/lib/queries/my-day";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

function greeting(h: number) {
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeView() {
  const access = useAccess();
  const now = useNow();
  const isLead = access.canAny("reports.view_team", "dashboard.company");
  // Supervisors who do not take calls only need the team view.
  const showToggle = isLead && access.profile.takes_calls;
  const [mode, setMode] = useState<"team" | "me">(isLead ? "team" : "me");

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{date(now)}</p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.035em]">
            {greeting(new Date(now).getHours())}, {access.profile.full_name.split(" ")[0]}
          </h1>
        </div>
        {showToggle ? (
          <ToggleGroup type="single" variant="outline" value={mode} onValueChange={(v) => v && setMode(v as "team" | "me")}>
            <ToggleGroupItem value="team" className="px-3">
              Company
            </ToggleGroupItem>
            <ToggleGroupItem value="me" className="px-3">
              My work
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}
      </div>
      {mode === "team" ? <TeamHome /> : <MyHome />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Caller's home                                                       */
/* ------------------------------------------------------------------ */
function MyHome() {
  const { userId } = useAccess();
  const targets = useSetting<Targets>("targets");
  const today = useMyToday();
  const me = today.me;
  const t = { ...targets.data, ...((me?.targets as Targets | null) ?? {}) };

  const work = useQuery({
    queryKey: ["home", "my-work", userId],
    refetchInterval: 60_000,
    queryFn: async () => {
      const sb = supabaseBrowser();
      const nowIso = new Date().toISOString();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      const [due, fresh, report] = await Promise.all([
        sb.from("leads").select(LIST_COLUMNS).eq("assigned_to", userId).eq("status", "open").lte("next_follow_up_at", endOfDay.toISOString()).order("next_follow_up_at").limit(8),
        sb.from("leads").select(LIST_COLUMNS).eq("assigned_to", userId).eq("status", "open").eq("call_count", 0).order("created_at", { ascending: false }).limit(6),
        sb.from("daily_reports").select("id, submitted_at").eq("employee_id", userId).eq("report_date", istToday()).maybeSingle(),
      ]);
      return {
        due: (due.data ?? []) as LeadRow[],
        overdueCount: ((due.data ?? []) as LeadRow[]).filter((l) => l.next_follow_up_at! < nowIso).length,
        fresh: (fresh.data ?? []) as LeadRow[],
        reportSubmitted: Boolean(report.data?.submitted_at),
      };
    },
  });

  const calls = Number(me?.calls ?? 0);
  const target = t.callsPerDay ?? 60;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Calls today" value={calls} target={target} icon={PhoneCall} />
        <Kpi label="Picked up" value={Number(me?.connected ?? 0)} target={t.connectedPerDay} icon={PhoneIncoming} />
        <Kpi label="Interested" value={Number(me?.positive ?? 0)} target={t.positivePerDay} icon={Flame} />
        <Kpi label="Talk time" text={duration(Number(me?.talk_sec ?? 0))} icon={BellRing} />
      </div>

      <Link
        href="/queue"
        className="group flex items-center gap-4 overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground shadow-pop transition-transform active:scale-[0.99]"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sun text-sun-foreground">
          <PhoneCall className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">Start calling</span>
          <span className="block text-sm text-primary-foreground/70">
            {work.data ? `${work.data.overdueCount} overdue · ${work.data.fresh.length} new leads waiting` : "Your queue is ready"}
          </span>
        </span>
        <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
      </Link>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Follow-ups due today" href="/tasks" icon={CalendarCheck}>
          {work.isPending ? (
            <Skeleton className="h-40" />
          ) : work.data?.due.length ? (
            <LeadMiniList rows={work.data.due} mode="due" />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No follow-ups due today.</p>
          )}
        </Panel>
        <Panel title="New leads, not called yet" href="/leads" icon={UserPlus}>
          {work.isPending ? (
            <Skeleton className="h-40" />
          ) : work.data?.fresh.length ? (
            <LeadMiniList rows={work.data.fresh} mode="new" />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Every new lead has been called. Great.</p>
          )}
        </Panel>
      </div>

      <Link
        href="/reports/daily"
        className={cn(
          "flex items-center gap-3 rounded-xl border p-4 text-sm shadow-card",
          work.data?.reportSubmitted ? "bg-leaf-soft/60" : "bg-card",
        )}
      >
        <NotebookText className="size-5 text-muted-foreground" />
        <span className="flex-1">
          {work.data?.reportSubmitted ? "Today's report is submitted. Thank you." : "Before you leave: submit today's report (2 minutes, numbers are filled in for you)."}
        </span>
        <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function LeadMiniList({ rows, mode }: { rows: LeadRow[]; mode: "due" | "new" }) {
  return (
    <ul className="divide-y">
      {rows.map((l) => (
        <li key={l.id} className="flex items-center gap-3 py-2">
          <Link href={`/leads/${l.id}`} className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{l.name}</p>
            <p className="tabular truncate text-xs text-muted-foreground">
              {phoneDisplay(l.phone)}
              {l.area ? ` · ${l.area}` : ""}
            </p>
          </Link>
          {mode === "due" ? <DueLabel at={l.next_follow_up_at} className="text-xs" /> : <span className="text-xs text-muted-foreground">{relative(l.created_at)}</span>}
          <CallButton lead={l} source="list" size="icon" label={null} className="size-8" />
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Owner / manager home                                                */
/* ------------------------------------------------------------------ */
function TeamHome() {
  const today = istToday();
  const perf = usePerformance(today, today);
  const targets = useSetting<Targets>("targets");
  const kpis = useQuery({
    queryKey: ["home", "kpis", today],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().rpc("dashboard_kpis", { p_from: today, p_to: today });
      if (error) throw error;
      return data as Record<string, number>;
    },
  });
  const alerts = useAlerts();

  const { map: people } = usePeopleMap();
  // Callers always; supervisors only if they did sales work themselves.
  const rows = (perf.data ?? []).filter((r) => people.get(r.user_id)?.takes_calls !== false || Number(r.calls) > 0 || Number(r.quotes_sent) > 0);
  const summaries = rows.map((r) => ({ row: r, s: summarise(r, targets.data ?? {}, 1, people.get(r.user_id)?.takes_calls !== false) }));
  const k = kpis.data ?? {};
  const callRate = k.calls ? Math.round((Number(k.calls_connected) / Number(k.calls)) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Team calls today" value={Number(k.calls ?? 0)} sub={k.calls ? `${callRate}% picked up` : "No calls yet"} icon={PhoneCall} />
        <Kpi label="New leads today" value={Number(k.leads_new ?? 0)} sub={`${Number(k.leads_untouched ?? 0)} open leads never called`} icon={UserPlus} />
        <Kpi label="Quotes sent today" value={Number(k.quotes_sent ?? 0)} sub={k.quotes_sent ? inrShort(Number(k.quotes_sent_value)) : "—"} icon={FileText} />
        <Kpi label="Booked today" text={inrShort(Number(k.booked_value ?? 0))} sub={`${inrShort(Number(k.payments ?? 0))} received`} icon={IndianRupee} />
      </div>

      {alerts.data?.length ? (
        <div className="space-y-2">
          {alerts.data.map((a) => (
            <Link
              key={a.key}
              href={a.href}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors hover:brightness-[0.98]",
                a.tone === "bad" ? "border-destructive/25 bg-danger-soft" : a.tone === "warn" ? "border-warn/30 bg-warn-soft" : "bg-sky-soft",
              )}
            >
              <a.icon className={cn("size-4 shrink-0", a.tone === "bad" ? "text-destructive" : a.tone === "warn" ? "text-warn" : "text-sky")} />
              <span className="flex-1">{a.text}</span>
              <ArrowRight className="size-4 opacity-60" />
            </Link>
          ))}
        </div>
      ) : null}

      <section className="rounded-xl border bg-card shadow-card">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Today, in plain words</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/reports">
              Full report <ArrowRight />
            </Link>
          </Button>
        </div>
        {perf.isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : summaries.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No callers yet. Add your sales team in Team, then allot them leads.</p>
        ) : (
          <ul className="divide-y">
            {summaries
              .sort((a, b) => Number(b.row.calls) - Number(a.row.calls))
              .map(({ row, s }) => (
                <li key={row.user_id} className="flex gap-3 p-4">
                  <PersonAvatar name={row.full_name} src={row.avatar_url} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] leading-snug">{s.sentence}</p>
                    {s.notes.length ? (
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {s.notes.map((n, i) => (
                          <li
                            key={i}
                            className={cn(
                              "rounded-full px-2 py-0.5 text-xs",
                              n.tone === "good" && "bg-leaf-soft text-leaf",
                              n.tone === "warn" && "bg-warn-soft text-[oklch(0.45_0.12_60)] dark:text-warn",
                              n.tone === "bad" && "bg-danger-soft text-destructive",
                              n.tone === "info" && "bg-muted text-muted-foreground",
                            )}
                          >
                            {n.text}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <div className="hidden w-28 shrink-0 text-right sm:block">
                    <p className="tabular text-lg font-semibold">{Number(row.calls)}</p>
                    <p className="text-xs text-muted-foreground">calls</p>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>
      <PipelineStrip />
    </div>
  );
}

type Alert = { key: string; tone: "bad" | "warn" | "info"; text: string; href: string; icon: typeof AlertTriangle };

/** Things the owner should act on now. */
function useAlerts() {
  return useQuery({
    queryKey: ["home", "alerts"],
    refetchInterval: 120_000,
    queryFn: async (): Promise<Alert[]> => {
      const sb = supabaseBrowser();
      const nowIso = new Date().toISOString();
      const fifteenMinAgo = new Date(Date.now() - 15 * 60_000).toISOString();
      const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
      const [uncalled, overdue, viewed, stock] = await Promise.all([
        sb.from("leads").select("id", { count: "exact", head: true }).eq("status", "open").eq("call_count", 0).lt("created_at", fifteenMinAgo),
        sb.from("tasks").select("id", { count: "exact", head: true }).eq("status", "open").lt("due_at", nowIso),
        sb.from("quotes").select("id, number, client_name, last_viewed_at, lead_id").gte("last_viewed_at", dayAgo).in("status", ["sent", "draft"]).limit(5),
        sb.from("product_stock").select("product_id", { count: "exact", head: true }).eq("low", true),
      ]);
      const out: Alert[] = [];
      if (uncalled.count)
        out.push({ key: "uncalled", tone: "bad", icon: PhoneCall, href: "/leads", text: `${uncalled.count} lead${uncalled.count === 1 ? " has" : "s have"} not been called within 15 minutes of coming in.` });
      if (overdue.count) out.push({ key: "overdue", tone: "warn", icon: CalendarCheck, href: "/tasks", text: `${overdue.count} follow-up${overdue.count === 1 ? " is" : "s are"} overdue across the team.` });
      for (const q of viewed.data ?? [])
        out.push({ key: `view-${q.id}`, tone: "info", icon: Eye, href: `/quotes/${q.id}`, text: `${q.client_name} opened quote ${q.number} ${relative(q.last_viewed_at)}. Good moment to call.` });
      if (stock.count) out.push({ key: "stock", tone: "warn", icon: Package, href: "/inventory", text: `${stock.count} product${stock.count === 1 ? " is" : "s are"} running low in stock.` });
      return out;
    },
  });
}

function PipelineStrip() {
  const pipe = useQuery({
    queryKey: ["home", "pipeline"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().rpc("pipeline_summary");
      if (error) throw error;
      return data;
    },
  });
  const open = pipe.data?.filter((s) => s.kind === "open") ?? [];
  const total = open.reduce((a, s) => a + Number(s.leads), 0);
  const value = open.reduce((a, s) => a + Number(s.value), 0);
  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Pipeline now</h2>
        <span className="tabular text-sm text-muted-foreground">
          {total} open leads{value ? ` · ${inrShort(value)} expected` : ""}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {open.map((s) => (
          <Link key={s.stage_id} href="/leads" className="rounded-lg bg-muted/50 px-3 py-2 hover:bg-muted">
            <p className="truncate text-xs text-muted-foreground">{s.name}</p>
            <p className="tabular text-xl font-semibold">{Number(s.leads)}</p>
          </Link>
        ))}
      </div>
      <div className="mt-3 flex gap-2 text-sm">
        {pipe.data
          ?.filter((s) => s.kind !== "open")
          .map((s) => (
            <span key={s.stage_id} className="inline-flex items-center gap-1.5 text-muted-foreground">
              {s.kind === "won" ? <Trophy className="size-4 text-leaf" /> : null}
              {s.name}: <span className="tabular font-medium text-foreground">{Number(s.leads)}</span>
            </span>
          ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
function Kpi({ label, value, text, target, sub, icon: Icon }: { label: string; value?: number; text?: string; target?: number; sub?: string; icon: typeof PhoneCall }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <p className="eyebrow flex items-center gap-1.5">
        <Icon className="size-3.5" /> {label}
      </p>
      <p className="tabular mt-1.5 text-[28px] leading-none font-semibold tracking-tight">
        {text ?? value ?? 0}
        {target ? <span className="text-base font-normal text-muted-foreground"> / {target}</span> : null}
      </p>
      {target ? <Progress value={Math.min(100, ((value ?? 0) / target) * 100)} className="mt-3 h-1.5" /> : null}
      {sub ? <p className="mt-2 text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function Panel({ title, href, icon: Icon, children }: { title: string; href: string; icon: typeof PhoneCall; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-muted-foreground" /> {title}
        </h2>
        <Link href={href} className="text-xs font-medium text-muted-foreground hover:text-foreground">
          See all
        </Link>
      </div>
      {children}
    </section>
  );
}

