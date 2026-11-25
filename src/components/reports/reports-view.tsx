"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, NotebookText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { PageHeader } from "@/components/page-header";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAccess } from "@/lib/access";
import { addDays, dateShort, duration, inrShort, istToday } from "@/lib/format";
import { summarise, workingDays } from "@/lib/insights";
import { usePeopleMap, useSetting, type Targets } from "@/lib/queries/lookups";
import { usePerformance, type PerfRow } from "@/lib/queries/my-day";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Preset = "today" | "yesterday" | "week" | "month" | "last_month" | "custom";

function range(p: Preset, custom: { from: string; to: string }) {
  const today = istToday();
  const d = new Date(`${today}T12:00:00+05:30`);
  switch (p) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case "week": {
      const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
      return { from: addDays(today, -dow), to: today };
    }
    case "month":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "last_month": {
      const first = `${today.slice(0, 7)}-01`;
      const lastPrev = addDays(first, -1);
      return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
    }
    default:
      return custom;
  }
}

const COLS: { key: keyof PerfRow; label: string; money?: boolean; time?: boolean; bad?: boolean }[] = [
  { key: "calls", label: "Calls" },
  { key: "connected", label: "Picked up" },
  { key: "positive", label: "Interested" },
  { key: "talk_sec", label: "Talk time", time: true },
  { key: "leads_created", label: "Leads added" },
  { key: "tasks_done", label: "Follow-ups done" },
  { key: "tasks_overdue", label: "Overdue now", bad: true },
  { key: "quotes_sent", label: "Quotes sent" },
  { key: "quotes_sent_value", label: "Quote value", money: true },
  { key: "leads_won", label: "Won" },
  { key: "won_value", label: "Won value", money: true },
  { key: "payments_value", label: "Collected", money: true },
  { key: "reports_submitted", label: "Reports" },
];

export function ReportsView() {
  const access = useAccess();
  const [preset, setPreset] = useState<Preset>("week");
  const [custom, setCustom] = useState({ from: addDays(istToday(), -6), to: istToday() });
  const { from, to } = range(preset, custom);
  const perf = usePerformance(from, to);
  const targets = useSetting<Targets>("targets");
  const { map: people } = usePeopleMap();
  const days = workingDays(from, to);
  const [sort, setSort] = useState<{ key: keyof PerfRow; dir: 1 | -1 }>({ key: "calls", dir: -1 });

  const rows = useMemo(() => {
    const r = [...(perf.data ?? [])];
    r.sort((a, b) => (Number(a[sort.key] ?? 0) - Number(b[sort.key] ?? 0)) * sort.dir);
    return r;
  }, [perf.data, sort]);

  const totals = useMemo(() => {
    const t: Record<string, number> = {};
    for (const c of COLS) t[c.key] = rows.reduce((a, r) => a + Number(r[c.key] ?? 0), 0);
    return t;
  }, [rows]);

  const team = access.can("reports.view_team");

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title={team ? "Team performance" : "My performance"}
        description={`${dateShort(from)}${from !== to ? ` to ${dateShort(to)}` : ""} · ${days} working day${days === 1 ? "" : "s"}`}
        actions={
          <Button asChild variant="outline" size="lg">
            <Link href="/reports/daily">
              <NotebookText /> Daily reports
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ToggleGroup type="single" variant="outline" value={preset} onValueChange={(v) => v && setPreset(v as Preset)} className="flex-wrap">
          <ToggleGroupItem value="today" className="px-3">Today</ToggleGroupItem>
          <ToggleGroupItem value="yesterday" className="px-3">Yesterday</ToggleGroupItem>
          <ToggleGroupItem value="week" className="px-3">This week</ToggleGroupItem>
          <ToggleGroupItem value="month" className="px-3">This month</ToggleGroupItem>
          <ToggleGroupItem value="last_month" className="px-3">Last month</ToggleGroupItem>
          <ToggleGroupItem value="custom" className="px-3">Custom</ToggleGroupItem>
        </ToggleGroup>
        {preset === "custom" ? (
          <div className="flex items-center gap-2">
            <Input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="w-40" />
            <span className="text-sm text-muted-foreground">to</span>
            <Input type="date" value={custom.to} min={custom.from} max={istToday()} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="w-40" />
          </div>
        ) : null}
      </div>

      {perf.isPending ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <CallsChart from={from} to={to} />
            <section className="rounded-xl border bg-card p-4 shadow-card">
              <h2 className="text-sm font-semibold">Team totals</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <Total label="Calls" value={String(totals.calls)} sub={totals.calls ? `${Math.round((totals.connected / totals.calls) * 100)}% picked up` : undefined} />
                <Total label="Interested" value={String(totals.positive)} sub={totals.connected ? `${Math.round((totals.positive / totals.connected) * 100)}% of picked up` : undefined} />
                <Total label="Quotes sent" value={String(totals.quotes_sent)} sub={inrShort(totals.quotes_sent_value)} />
                <Total label="Deals won" value={String(totals.leads_won)} sub={inrShort(totals.won_value)} />
                <Total label="Money collected" value={inrShort(totals.payments_value)} />
                <Total label="Overdue follow-ups" value={String(totals.tasks_overdue)} bad={totals.tasks_overdue > 0} />
              </dl>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border bg-card shadow-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="sticky left-0 z-10 bg-muted/90 backdrop-blur">Person</TableHead>
                    {COLS.map((c) => (
                      <TableHead key={c.key} className="text-right whitespace-nowrap">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (s.dir === 1 ? -1 : 1) : -1 }))}
                        >
                          {c.label}
                          {sort.key === c.key ? sort.dir === -1 ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" /> : null}
                        </button>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const t = { ...targets.data, ...((r.targets as Targets | null) ?? {}) };
                    const callTarget = people.get(r.user_id)?.takes_calls === false ? 0 : (t.callsPerDay ?? 0) * days;
                    return (
                      <TableRow key={r.user_id}>
                        <TableCell className="sticky left-0 z-10 bg-card">
                          <div className="flex items-center gap-2">
                            <PersonAvatar name={r.full_name} src={r.avatar_url} className="size-7" />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{r.full_name}</p>
                              <p className="text-xs text-muted-foreground">{r.role_name}</p>
                            </div>
                          </div>
                        </TableCell>
                        {COLS.map((c) => {
                          const v = Number(r[c.key] ?? 0);
                          const missed = c.key === "calls" && callTarget > 0 && v < callTarget;
                          return (
                            <TableCell
                              key={c.key}
                              className={cn(
                                "tabular text-right",
                                c.bad && v > 0 && "font-medium text-destructive",
                                missed && "text-[oklch(0.5_0.13_60)] dark:text-warn",
                              )}
                            >
                              {c.money ? inrShort(v) : c.time ? duration(v) : v}
                              {c.key === "calls" && callTarget ? <span className="text-xs text-muted-foreground"> /{callTarget}</span> : null}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </section>

          <section className="grid gap-3 md:grid-cols-2">
            {rows
              .map((r) => ({ r, s: summarise(r, targets.data ?? {}, days, people.get(r.user_id)?.takes_calls !== false) }))
              .sort((a, b) => b.s.score - a.s.score)
              .map(({ r, s }) => (
                <article key={r.user_id} className="rounded-xl border bg-card p-4 shadow-card">
                  <div className="flex items-center gap-2">
                    <PersonAvatar name={r.full_name} src={r.avatar_url} className="size-8" />
                    <p className="font-medium">{r.full_name}</p>
                    {s.score >= 40 ? <span className="ml-auto rounded-full bg-danger-soft px-2 py-0.5 text-xs text-destructive">Needs attention</span> : null}
                  </div>
                  <p className="mt-2 text-[14.5px] leading-relaxed">{s.sentence}</p>
                  {s.notes.length ? (
                    <ul className="mt-2 space-y-1 text-sm">
                      {s.notes.map((n, i) => (
                        <li key={i} className="flex gap-2">
                          <span
                            className={cn(
                              "mt-1.5 size-1.5 shrink-0 rounded-full",
                              n.tone === "good" ? "bg-leaf" : n.tone === "warn" ? "bg-warn" : n.tone === "bad" ? "bg-destructive" : "bg-muted-foreground",
                            )}
                          />
                          {n.text}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              ))}
          </section>
        </div>
      )}
    </div>
  );
}

function Total({ label, value, sub, bad }: { label: string; value: string; sub?: string; bad?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("tabular text-xl font-semibold", bad && "text-destructive")}>{value}</dd>
      {sub ? <dd className="text-xs text-muted-foreground">{sub}</dd> : null}
    </div>
  );
}

const chartConfig = {
  connected: { label: "Picked up", color: "var(--chart-1)" },
  missed: { label: "Did not pick up", color: "var(--chart-muted)" },
} satisfies ChartConfig;

function CallsChart({ from, to }: { from: string; to: string }) {
  const series = useQuery({
    queryKey: ["reports", "series", from, to],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().rpc("activity_series", { p_from: from, p_to: to });
      if (error) throw error;
      return data;
    },
  });
  const data = useMemo(() => {
    const byDay = new Map<string, { day: string; connected: number; missed: number }>();
    for (let d = from; d <= to; d = addDays(d, 1)) byDay.set(d, { day: d, connected: 0, missed: 0 });
    for (const r of series.data ?? []) {
      const k = byDay.get(r.day);
      if (!k) continue;
      k.connected += Number(r.connected);
      k.missed += Number(r.calls) - Number(r.connected);
    }
    return [...byDay.values()].map((d) => ({ ...d, label: dateShort(d.day) }));
  }, [series.data, from, to]);

  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <h2 className="text-sm font-semibold">Calls per day</h2>
      <p className="text-xs text-muted-foreground">Whole bar = calls made. Dark part = picked up.</p>
      <ChartContainer config={chartConfig} className="mt-3 aspect-auto h-56 w-full">
        <BarChart data={data} margin={{ left: -18, right: 4, top: 4 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="connected" stackId="a" fill="var(--color-connected)" radius={[0, 0, 0, 0]} stroke="var(--card)" strokeWidth={1} maxBarSize={36} />
          <Bar dataKey="missed" stackId="a" fill="var(--color-missed)" radius={[4, 4, 0, 0]} stroke="var(--card)" strokeWidth={1} maxBarSize={36} />
        </BarChart>
      </ChartContainer>
    </section>
  );
}
