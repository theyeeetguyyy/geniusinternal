"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarPlus, Inbox, Shuffle, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { StageBadge } from "@/components/badges";
import { QuickAddLead } from "@/components/leads/quick-add-lead";
import { PageHeader } from "@/components/page-header";
import { PersonAvatar } from "@/components/person-avatar";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/lib/access";
import { istToday, phoneDisplay, relative } from "@/lib/format";
import { usePeople, type PersonLite } from "@/lib/queries/lookups";
import { usePerformance } from "@/lib/queries/my-day";
import { QUICK_TIMES, fromLocalInput, toLocalInput } from "@/lib/schedule";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Load = { open: number; dueToday: number; overdue: number; uncalled: number };

/** Supervisors give out leads and tasks, and see everyone's workload at a glance. */
export function WorkView() {
  const access = useAccess();
  const qc = useQueryClient();
  const people = usePeople();
  const today = istToday();
  const perf = usePerformance(today, today);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [taskFor, setTaskFor] = useState<PersonLite | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const callers = (people.data ?? []).filter((p) => p.active && p.takes_calls);

  const loads = useQuery({
    queryKey: ["work", "loads"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("leads").select("assigned_to, next_follow_up_at, call_count").eq("status", "open").not("assigned_to", "is", null).limit(5000);
      if (error) throw error;
      const now = Date.now();
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      const m = new Map<string, Load>();
      for (const l of data ?? []) {
        const k = l.assigned_to!;
        const x = m.get(k) ?? { open: 0, dueToday: 0, overdue: 0, uncalled: 0 };
        x.open++;
        if (l.call_count === 0) x.uncalled++;
        if (l.next_follow_up_at) {
          const t = new Date(l.next_follow_up_at).getTime();
          if (t < now) x.overdue++;
          else if (t <= end.getTime()) x.dueToday++;
        }
        m.set(k, x);
      }
      return m;
    },
  });

  const pool = useQuery({
    queryKey: ["work", "pool"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("leads")
        .select("id, name, phone, area, city, stage_id, created_at, monthly_bill")
        .eq("status", "open")
        .is("assigned_to", null)
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["work"] });
    qc.invalidateQueries({ queryKey: ["leads"] });
    setSelected(new Set());
  };

  async function assignTo(userId: string) {
    if (!selected.size) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("leads").update({ assigned_to: userId }).in("id", [...selected]);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${selected.size} lead${selected.size === 1 ? "" : "s"} given to ${callers.find((c) => c.id === userId)?.full_name ?? "caller"}`);
    refresh();
  }

  async function shareOut() {
    setBusy(true);
    const ids = selected.size ? [...selected] : null;
    const { data, error } = await supabaseBrowser().rpc("distribute_leads", { p_lead_ids: ids ?? undefined });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${data ?? 0} lead${data === 1 ? "" : "s"} shared out evenly`);
    refresh();
  }

  const perfBy = useMemo(() => new Map((perf.data ?? []).map((r) => [r.user_id, r])), [perf.data]);
  const poolRows = pool.data ?? [];
  const allChecked = poolRows.length > 0 && poolRows.every((r) => selected.has(r.id));

  if (!access.can("leads.assign")) return <p className="py-20 text-center text-sm text-muted-foreground">Only supervisors can allot work.</p>;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Allot work"
        description="Give leads and tasks to your callers. See who is busy and who is free."
        actions={
          <>
            <Button variant="outline" size="lg" onClick={() => setMoveOpen(true)}>
              <ArrowRight /> Move leads between people
            </Button>
            <Button size="lg" onClick={() => setAddOpen(true)}>
              <UserPlus /> Add lead
            </Button>
          </>
        }
      />

      {/* Callers */}
      <section className="mb-5">
        <h2 className="eyebrow mb-2">Callers today</h2>
        {people.isPending ? (
          <Skeleton className="h-32" />
        ) : callers.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            No one is set to take calls. In <Link href="/team" className="font-medium underline">Team</Link>, add your callers (their role is Sales Executive by default).
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {callers.map((p) => {
              const l = loads.data?.get(p.id) ?? { open: 0, dueToday: 0, overdue: 0, uncalled: 0 };
              const r = perfBy.get(p.id);
              const calls = Number(r?.calls ?? 0);
              const target = (p.targets as { callsPerDay?: number } | null)?.callsPerDay ?? 60;
              return (
                <div key={p.id} className="rounded-xl border bg-card p-3 shadow-card">
                  <div className="flex items-center gap-2">
                    <PersonAvatar name={p.full_name} src={p.avatar_url} className="size-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {calls}/{target} calls today{r?.last_activity_at ? ` · last ${relative(r.last_activity_at)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-1 text-center">
                    <Mini k="Open" v={l.open} />
                    <Mini k="Not called" v={l.uncalled} warn={l.uncalled > 0} />
                    <Mini k="Due today" v={l.dueToday} />
                    <Mini k="Overdue" v={l.overdue} bad={l.overdue > 0} />
                  </div>
                  <div className="mt-2.5 flex gap-1.5">
                    <Button size="sm" variant="outline" className="flex-1" disabled={!selected.size || busy} onClick={() => void assignTo(p.id)}>
                      Give {selected.size || ""} selected
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setTaskFor(p)} aria-label={`Give a task to ${p.full_name}`}>
                      <CalendarPlus /> Task
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pool */}
      <section className="rounded-xl border bg-card shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5">
          <Inbox className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Unassigned leads</h2>
          <span className="tabular rounded-full bg-muted px-2 text-xs">{poolRows.length}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {selected.size ? (
              <>
                <Select value={to} onValueChange={setTo}>
                  <SelectTrigger className="w-44">
                    <SelectValue placeholder="Give to…" />
                  </SelectTrigger>
                  <SelectContent>
                    {callers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button size="sm" disabled={!to || busy} onClick={() => void assignTo(to)}>
                  Give {selected.size}
                </Button>
              </>
            ) : null}
            <Button size="sm" variant="outline" disabled={busy || !callers.length || (!selected.size && !poolRows.length)} onClick={() => void shareOut()}>
              {busy ? <Spinner /> : <Shuffle />} Share out {selected.size ? `${selected.size} selected` : "all"} evenly
            </Button>
          </div>
        </div>
        {pool.isPending ? (
          <Skeleton className="m-3 h-24" />
        ) : poolRows.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Nothing waiting. New leads you add without an owner appear here.</p>
        ) : (
          <ul className="divide-y">
            <li className="flex items-center gap-3 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
              <Checkbox checked={allChecked} onCheckedChange={(c) => setSelected(c ? new Set(poolRows.map((r) => r.id)) : new Set())} aria-label="Select all" />
              Select all
            </li>
            {poolRows.map((l) => (
              <li key={l.id} className={cn("flex items-center gap-3 px-3 py-2", selected.has(l.id) && "bg-sun-soft/40")}>
                <Checkbox
                  checked={selected.has(l.id)}
                  onCheckedChange={() =>
                    setSelected((s) => {
                      const n = new Set(s);
                      if (n.has(l.id)) n.delete(l.id);
                      else n.add(l.id);
                      return n;
                    })
                  }
                  aria-label={`Select ${l.name}`}
                />
                <Link href={`/leads/${l.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{l.name}</span>
                  <span className="tabular block truncate text-xs text-muted-foreground">
                    {phoneDisplay(l.phone)}
                    {l.area ? ` · ${l.area}` : ""}
                  </span>
                </Link>
                <StageBadge stageId={l.stage_id} />
                <span className="hidden w-24 text-right text-xs text-muted-foreground sm:block">{relative(l.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {taskFor ? <GiveTask person={taskFor} onClose={() => setTaskFor(null)} /> : null}
      {moveOpen ? <MoveLeads callers={callers} people={people.data ?? []} onClose={() => setMoveOpen(false)} onDone={refresh} /> : null}
      <QuickAddLead open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function Mini({ k, v, warn, bad }: { k: string; v: number; warn?: boolean; bad?: boolean }) {
  return (
    <div className={cn("rounded-md bg-muted/50 px-1 py-1", warn && "bg-warn-soft", bad && "bg-danger-soft")}>
      <p className={cn("tabular text-sm font-semibold", bad && "text-destructive")}>{v}</p>
      <p className="text-[10px] leading-tight text-muted-foreground">{k}</p>
    </div>
  );
}

function GiveTask({ person, onClose }: { person: PersonLite; onClose: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(toLocalInput(QUICK_TIMES[0]!.at()));
  const [busy, setBusy] = useState(false);
  async function save() {
    const at = fromLocalInput(when);
    if (!title.trim() || !at) return toast.error("Write the task and pick a time.");
    setBusy(true);
    const { error } = await supabaseBrowser().from("tasks").insert({ title: title.trim(), due_at: at.toISOString(), assigned_to: person.id, type: "other" });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Task given to ${person.full_name}`);
    qc.invalidateQueries({ queryKey: ["tasks"] });
    onClose();
  }
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={`Give a task to ${person.full_name}`} description="It appears in their follow-ups and they get a notification.">
      <div className="space-y-3 pt-1">
        <div className="space-y-1">
          <Label className="text-xs">Task</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Call all Vijay Nagar leads from the exhibition" autoFocus />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Due</Label>
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </div>
        <Button className="w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : <CalendarPlus />} Give task
        </Button>
      </div>
    </ResponsiveModal>
  );
}

function MoveLeads({ callers, people, onClose, onDone }: { callers: PersonLite[]; people: PersonLite[]; onClose: () => void; onDone: () => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [which, setWhich] = useState<"all" | "uncalled" | "overdue">("all");
  const [busy, setBusy] = useState(false);
  async function move() {
    if (!from || !to || from === to) return toast.error("Choose two different people.");
    setBusy(true);
    let q = supabaseBrowser().from("leads").update({ assigned_to: to }).eq("assigned_to", from).eq("status", "open");
    if (which === "uncalled") q = q.eq("call_count", 0);
    if (which === "overdue") q = q.lt("next_follow_up_at", new Date().toISOString());
    const { data, error } = await q.select("id");
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${data?.length ?? 0} leads moved`);
    onDone();
    onClose();
  }
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Move leads between people" description="For leave, a person leaving, or to balance work.">
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">From</Label>
            <Select value={from} onValueChange={setFrom}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Person" />
              </SelectTrigger>
              <SelectContent>
                {people.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name}
                    {!p.active ? " (switched off)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To</Label>
            <Select value={to} onValueChange={setTo}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Caller" />
              </SelectTrigger>
              <SelectContent>
                {callers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Which leads</Label>
          <Select value={which} onValueChange={(v) => setWhich(v as typeof which)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All their open leads</SelectItem>
              <SelectItem value="uncalled">Only leads never called</SelectItem>
              <SelectItem value="overdue">Only leads with overdue follow-ups</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button className="w-full" onClick={() => void move()} disabled={busy}>
          {busy ? <Spinner /> : <ArrowRight />} Move leads
        </Button>
      </div>
    </ResponsiveModal>
  );
}
