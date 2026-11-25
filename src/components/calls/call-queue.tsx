"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Flame, PartyPopper, PhoneCall, SkipForward, Target } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { StageBadge, TempBadge } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { dateTime, inr, istToday, phoneDisplay, relative } from "@/lib/format";
import { LIST_COLUMNS, type LeadRow } from "@/lib/queries/leads";
import { useOutcomes, useSetting, type Targets } from "@/lib/queries/lookups";
import { useMyToday } from "@/lib/queries/my-day";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { onCallLogged } from "./call-store";
import { CallButton, LogCallButton, WhatsAppButton } from "./contact-actions";

type Item = { lead: LeadRow; reason: string; urgency: "high" | "mid" | "low" };

const RETRY = new Set(["no_answer", "busy", "switched_off"]);
const SKIP_KEY = "genius:queue-skipped";

/** Builds today's calling order from the person's own open leads. */
function buildQueue(leads: LeadRow[], skipped: Set<string>): Item[] {
  const now = Date.now();
  const hour = 3600_000;
  const out: Item[] = [];
  const seen = new Set<string>();
  const push = (l: LeadRow, reason: string, urgency: Item["urgency"]) => {
    if (seen.has(l.id) || skipped.has(l.id)) return;
    seen.add(l.id);
    out.push({ lead: l, reason, urgency });
  };
  const due = (l: LeadRow) => (l.next_follow_up_at ? new Date(l.next_follow_up_at).getTime() : null);

  // 1. Overdue follow-ups, oldest first.
  leads.filter((l) => (due(l) ?? Infinity) < now).sort((a, b) => due(a)! - due(b)!)
    .forEach((l) => push(l, `Follow-up ${relative(l.next_follow_up_at).replace(" ago", "")} overdue`, "high"));
  // 2. New leads never called: newest first (speed to lead).
  leads.filter((l) => l.call_count === 0).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .forEach((l) => push(l, `New lead, added ${relative(l.created_at)}`, "high"));
  // 3. Due in the next hour.
  leads.filter((l) => { const d = due(l); return d !== null && d >= now && d < now + hour; }).sort((a, b) => due(a)! - due(b)!)
    .forEach((l) => push(l, `Follow-up due ${dateTime(l.next_follow_up_at)}`, "mid"));
  // 4. Did not pick up last time, no follow-up set, tried more than 3 h ago.
  leads.filter((l) => !l.next_follow_up_at && l.last_call_outcome && RETRY.has(l.last_call_outcome) && l.last_activity_at && now - +new Date(l.last_activity_at) > 3 * hour)
    .forEach((l) => push(l, "Did not pick up last time: try again", "mid"));
  // 5. Hot or warm leads gone quiet for 3+ days with nothing planned.
  leads.filter((l) => !l.next_follow_up_at && (l.temperature === "hot" || l.temperature === "warm") && (!l.last_activity_at || now - +new Date(l.last_activity_at) > 72 * hour))
    .forEach((l) => push(l, `${l.temperature === "hot" ? "Hot" : "Warm"} lead, quiet since ${relative(l.last_activity_at)}`, "low"));
  // 6. Open leads with no next step at all.
  leads.filter((l) => !l.next_follow_up_at).sort((a, b) => +new Date(a.last_activity_at ?? 0) - +new Date(b.last_activity_at ?? 0))
    .forEach((l) => push(l, "No next step planned", "low"));
  return out;
}

export function CallQueue() {
  const { userId } = useAccess();
  const outcomes = useOutcomes();
  const targets = useSetting<Targets>("targets");
  const today = useMyToday();
  const [skipped, setSkipped] = useState<Set<string>>(() => {
    try {
      const raw = JSON.parse(sessionStorage.getItem(SKIP_KEY) ?? "null");
      return raw?.day === istToday() ? new Set<string>(raw.ids) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    sessionStorage.setItem(SKIP_KEY, JSON.stringify({ day: istToday(), ids: [...skipped] }));
  }, [skipped]);

  const leads = useQuery({
    queryKey: ["queue", userId],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("leads")
        .select(LIST_COLUMNS)
        .eq("assigned_to", userId)
        .eq("status", "open")
        .order("updated_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as LeadRow[];
    },
  });

  useEffect(() => onCallLogged((id) => setDoneIds((s) => new Set(s).add(id))), []);

  const queue = useMemo(() => buildQueue(leads.data ?? [], new Set([...skipped, ...doneIds])), [leads.data, skipped, doneIds]);
  const current = queue[0];
  const callsTarget = (today.me?.targets as Targets | null)?.callsPerDay ?? targets.data?.callsPerDay ?? 60;
  const calls = Number(today.me?.calls ?? 0);
  const connected = Number(today.me?.connected ?? 0);
  const positive = Number(today.me?.positive ?? 0);
  const lastOutcome = current?.lead.last_call_outcome ? outcomes.data?.find((o) => o.key === current.lead.last_call_outcome) : null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Call queue" description="The next best person to call, one at a time. Log the call and the next one comes up." />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        <Stat label="Calls today" value={calls} target={callsTarget} icon={PhoneCall} />
        <Stat label="Picked up" value={connected} sub={calls ? `${Math.round((connected / calls) * 100)}%` : "—"} />
        <Stat label="Interested" value={positive} icon={Flame} />
      </div>

      {leads.isPending ? (
        <Skeleton className="h-72" />
      ) : !current ? (
        <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
          <PartyPopper className="mx-auto size-10 text-sun" />
          <p className="mt-3 text-lg font-semibold">Queue is clear</p>
          <p className="mt-1 text-sm text-muted-foreground">No overdue or pending calls. Add new leads or check follow-ups for later.</p>
          {skipped.size ? (
            <Button variant="outline" className="mt-4" onClick={() => setSkipped(new Set())}>
              Bring back {skipped.size} skipped
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-pop">
          <div
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 text-sm font-medium",
              current.urgency === "high" ? "bg-danger-soft text-destructive" : current.urgency === "mid" ? "bg-sun-soft text-[oklch(0.45_0.11_65)] dark:text-sun" : "bg-muted text-muted-foreground",
            )}
          >
            <Target className="size-4" /> {current.reason}
            <span className="tabular ml-auto text-xs font-normal opacity-80">{queue.length} in queue</span>
          </div>
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/leads/${current.lead.id}`} className="group inline-flex items-center gap-2">
                  <h2 className="truncate text-2xl font-semibold tracking-[-0.03em] group-hover:underline">{current.lead.name}</h2>
                  <ExternalLink className="size-4 text-muted-foreground" />
                </Link>
                <p className="tabular mt-1 text-lg">{phoneDisplay(current.lead.phone)}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{[current.lead.area, current.lead.city].filter(Boolean).join(", ")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <TempBadge value={current.lead.temperature} />
                <StageBadge stageId={current.lead.stage_id} />
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <Info label="Bill" value={current.lead.monthly_bill ? inr(current.lead.monthly_bill) : "—"} />
              <Info label="System" value={current.lead.required_kw ? `${current.lead.required_kw} kW` : "—"} />
              <Info label="Calls so far" value={String(current.lead.call_count)} />
              <Info label="Last result" value={lastOutcome?.label ?? (current.lead.last_activity_at ? relative(current.lead.last_activity_at) : "Never called")} />
            </dl>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
              <CallButton lead={current.lead} source="queue" className="col-span-2 h-14 text-lg sm:col-span-1" label="Call now" />
              <WhatsAppButton lead={current.lead} className="h-12 sm:h-14" />
              <Button
                variant="outline"
                className="h-12 sm:h-14"
                onClick={() => setSkipped((s) => new Set(s).add(current.lead.id))}
              >
                <SkipForward /> Skip
              </Button>
            </div>
            <div className="mt-3 flex justify-center">
              <LogCallButton lead={current.lead} source="queue" className="text-muted-foreground" />
            </div>
          </div>
        </div>
      )}

      {queue.length > 1 ? (
        <section className="mt-6">
          <h3 className="eyebrow mb-2">Up next</h3>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {queue.slice(1, 8).map((it) => (
              <li key={it.lead.id}>
                <Link href={`/leads/${it.lead.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted/50">
                  <span className={cn("size-2 shrink-0 rounded-full", it.urgency === "high" ? "bg-destructive" : it.urgency === "mid" ? "bg-sun" : "bg-muted-foreground/40")} />
                  <span className="truncate font-medium">{it.lead.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{it.reason}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value, target, sub, icon: Icon }: { label: string; value: number; target?: number; sub?: string; icon?: typeof PhoneCall }) {
  return (
    <div className="rounded-xl border bg-card p-3 shadow-card sm:p-4">
      <p className="eyebrow flex items-center gap-1">
        {Icon ? <Icon className="size-3" /> : null}
        {label}
      </p>
      <p className="tabular mt-1 text-2xl font-semibold tracking-tight">
        {value}
        {target ? <span className="text-sm font-normal text-muted-foreground"> / {target}</span> : null}
      </p>
      {target ? <Progress value={Math.min(100, (value / target) * 100)} className="mt-2 h-1.5" /> : sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular truncate font-medium">{value}</dd>
    </div>
  );
}
