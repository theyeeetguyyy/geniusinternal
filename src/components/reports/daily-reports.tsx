"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Send, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { addDays, date, duration, inrShort, istToday, time } from "@/lib/format";
import { usePeople } from "@/lib/queries/lookups";
import { usePerformance, type PerfRow } from "@/lib/queries/my-day";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Report = Tables<"daily_reports">;
const MOODS = ["😞", "😕", "🙂", "😊", "🤩"];

function statsOf(r: PerfRow | undefined) {
  return {
    calls: Number(r?.calls ?? 0),
    connected: Number(r?.connected ?? 0),
    positive: Number(r?.positive ?? 0),
    talk_sec: Number(r?.talk_sec ?? 0),
    whatsapp: Number(r?.whatsapp ?? 0),
    leads_created: Number(r?.leads_created ?? 0),
    tasks_done: Number(r?.tasks_done ?? 0),
    tasks_overdue: Number(r?.tasks_overdue ?? 0),
    quotes_sent: Number(r?.quotes_sent ?? 0),
    quotes_sent_value: Number(r?.quotes_sent_value ?? 0),
    leads_won: Number(r?.leads_won ?? 0),
  };
}
type Stats = ReturnType<typeof statsOf>;

export function DailyReports() {
  const access = useAccess();
  const [day, setDay] = useState(istToday());
  const team = access.can("reports.view_team");

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/reports" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Reports
      </Link>
      <PageHeader
        title="Daily reports"
        description={date(`${day}T12:00:00+05:30`)}
        actions={
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-lg" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">
              ‹
            </Button>
            <Input type="date" value={day} max={istToday()} onChange={(e) => e.target.value && setDay(e.target.value)} className="h-9 w-40" />
            <Button variant="outline" size="icon-lg" disabled={day >= istToday()} onClick={() => setDay(addDays(day, 1))} aria-label="Next day">
              ›
            </Button>
          </div>
        }
      />
      <div className="space-y-6">
        <MyReport day={day} />
        {team ? <TeamReports day={day} /> : null}
      </div>
    </div>
  );
}

function useReports(day: string) {
  return useQuery({
    queryKey: ["daily_reports", day],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("daily_reports").select("*").eq("report_date", day);
      if (error) throw error;
      return data;
    },
  });
}

function MyReport({ day }: { day: string }) {
  const { userId } = useAccess();
  const reports = useReports(day);
  const perf = usePerformance(day, day);
  const mine = reports.data?.find((r) => r.employee_id === userId);
  if (reports.isPending) return <Skeleton className="h-80" />;
  return <MyReportForm key={`${day}-${mine?.id ?? "new"}`} day={day} report={mine} stats={statsOf(perf.data?.find((r) => r.user_id === userId))} />;
}

function MyReportForm({ day, report, stats }: { day: string; report: Report | undefined; stats: Stats }) {
  const { userId } = useAccess();
  const qc = useQueryClient();
  const [summary, setSummary] = useState(report?.summary ?? "");
  const [wins, setWins] = useState(report?.wins ?? "");
  const [blockers, setBlockers] = useState(report?.blockers ?? "");
  const [plan, setPlan] = useState(report?.plan_tomorrow ?? "");
  const [mood, setMood] = useState<number | null>(report?.mood ?? null);
  const [busy, setBusy] = useState(false);
  const submitted = Boolean(report?.submitted_at);

  async function save(submit: boolean) {
    setBusy(true);
    const { error } = await supabaseBrowser()
      .from("daily_reports")
      .upsert(
        {
          employee_id: userId,
          report_date: day,
          summary: summary.trim() || null,
          wins: wins.trim() || null,
          blockers: blockers.trim() || null,
          plan_tomorrow: plan.trim() || null,
          mood,
          stats,
          submitted_at: submit ? new Date().toISOString() : report?.submitted_at ?? null,
        },
        { onConflict: "employee_id,report_date" },
      );
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(submit ? "Report submitted. Have a good evening." : "Saved");
    qc.invalidateQueries({ queryKey: ["daily_reports"] });
    qc.invalidateQueries({ queryKey: ["home"] });
  }

  return (
    <section className="rounded-xl border bg-card shadow-card">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">My report</h2>
        {submitted ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft px-2 py-0.5 text-xs font-medium text-leaf">
            <Check className="size-3" /> Submitted {time(report!.submitted_at)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Not submitted</span>
        )}
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-[260px_1fr]">
        <StatsBlock stats={stats} />
        <div className="space-y-3">
          <Area label="What I did today" value={summary} onChange={setSummary} placeholder="Calls, visits, quotes, paperwork…" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Area label="Wins" value={wins} onChange={setWins} placeholder="Booked a visit, customer agreed…" />
            <Area label="Problems / help needed" value={blockers} onChange={setBlockers} placeholder="Price objections, wrong numbers…" />
          </div>
          <Area label="Plan for tomorrow" value={plan} onChange={setPlan} placeholder="Who to call first, visits…" />
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">How was the day?</span>
            <div className="flex gap-1">
              {MOODS.map((m, i) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(i + 1)}
                  className={cn("rounded-full p-1 text-xl transition-transform", mood === i + 1 ? "scale-110 bg-sun-soft" : "opacity-50 hover:opacity-100")}
                  aria-label={`Mood ${i + 1}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" disabled={busy} onClick={() => void save(false)}>
                Save draft
              </Button>
              <Button disabled={busy} onClick={() => void save(true)}>
                {busy ? <Spinner /> : <Send />} {submitted ? "Update" : "Submit"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatsBlock({ stats }: { stats: Partial<Stats> }) {
  const s = (k: keyof Stats) => Number(stats[k] ?? 0);
  const items = [
    ["Calls", s("calls")],
    ["Picked up", s("connected")],
    ["Interested", s("positive")],
    ["Talk time", duration(s("talk_sec"))],
    ["WhatsApps", s("whatsapp")],
    ["Leads added", s("leads_created")],
    ["Follow-ups done", s("tasks_done")],
    ["Overdue now", s("tasks_overdue")],
    ["Quotes sent", s("quotes_sent") ? `${s("quotes_sent")} · ${inrShort(s("quotes_sent_value"))}` : 0],
    ["Deals won", s("leads_won")],
  ] as const;
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <p className="eyebrow mb-2">Filled in automatically</p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        {items.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="tabular font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Area({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="min-h-16" />
    </div>
  );
}

function TeamReports({ day }: { day: string }) {
  const { userId } = useAccess();
  const people = usePeople();
  const reports = useReports(day);
  const qc = useQueryClient();

  const others = (people.data ?? []).filter((p) => p.active && p.id !== userId);

  async function review(r: Report, rating: number, note: string) {
    const { error } = await supabaseBrowser().from("daily_reports").update({ rating, review_note: note || null }).eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Review saved");
    qc.invalidateQueries({ queryKey: ["daily_reports"] });
  }

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold">Team</h2>
      <div className="space-y-3">
        {others.map((p) => {
          const r = reports.data?.find((x) => x.employee_id === p.id);
          return (
            <article key={p.id} className="rounded-xl border bg-card p-4 shadow-card">
              <div className="flex items-center gap-2">
                <PersonAvatar name={p.full_name} src={p.avatar_url} className="size-8" />
                <p className="font-medium">{p.full_name}</p>
                {r?.mood ? <span className="text-lg">{MOODS[r.mood - 1]}</span> : null}
                <span className={cn("ml-auto rounded-full px-2 py-0.5 text-xs", r?.submitted_at ? "bg-leaf-soft text-leaf" : "bg-danger-soft text-destructive")}>
                  {r?.submitted_at ? `Submitted ${time(r.submitted_at)}` : "Not submitted"}
                </span>
              </div>
              {r ? (
                <div className="mt-3 grid gap-3 lg:grid-cols-[240px_1fr]">
                  <StatsBlock stats={(r.stats ?? {}) as Partial<Stats>} />
                  <div className="space-y-2 text-sm">
                    {r.summary ? <Para label="Did today" text={r.summary} /> : null}
                    {r.wins ? <Para label="Wins" text={r.wins} /> : null}
                    {r.blockers ? <Para label="Problems" text={r.blockers} /> : null}
                    {r.plan_tomorrow ? <Para label="Tomorrow" text={r.plan_tomorrow} /> : null}
                    <ReviewBox report={r} onSave={review} />
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
        {others.length === 0 ? <p className="text-sm text-muted-foreground">No other team members yet.</p> : null}
      </div>
    </section>
  );
}

function Para({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function ReviewBox({ report, onSave }: { report: Report; onSave: (r: Report, rating: number, note: string) => void }) {
  const [rating, setRating] = useState(report.rating ?? 0);
  const [note, setNote] = useState(report.review_note ?? "");
  return (
    <div className="mt-2 rounded-lg border bg-muted/30 p-3">
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} stars`}>
            <Star className={cn("size-5", i <= rating ? "fill-sun text-sun" : "text-muted-foreground/40")} />
          </button>
        ))}
        <span className="ml-2 text-xs text-muted-foreground">{report.reviewed_at ? `Reviewed ${date(report.reviewed_at)}` : "Your review"}</span>
      </div>
      <div className="mt-2 flex gap-2">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Short feedback (they will see it)" />
        <Button size="sm" className="h-8" disabled={!rating} onClick={() => onSave(report, rating, note)}>
          Save
        </Button>
      </div>
    </div>
  );
}
