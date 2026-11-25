"use client";

import { useQuery } from "@tanstack/react-query";
import { AlarmClock, CalendarCheck, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { OwnerChip } from "@/components/badges";
import { CallButton, WhatsAppButton } from "@/components/calls/contact-actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { addDays, istToday, phoneDisplay, time, weekday, dateShort, ymd } from "@/lib/format";
import { useUpdateTask } from "@/lib/queries/leads";
import { usePeople } from "@/lib/queries/lookups";
import { QUICK_TIMES } from "@/lib/schedule";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type TaskRow = {
  id: string;
  title: string;
  type: string;
  due_at: string;
  status: string;
  done_at: string | null;
  assigned_to: string;
  lead_id: string | null;
  lead: { id: string; name: string; phone: string; area: string | null; required_kw: number | null; next_follow_up_at: string | null } | null;
};

export function TasksView() {
  const access = useAccess();
  const people = usePeople();
  const [who, setWho] = useState<string>("me");
  const update = useUpdateTask();
  const now = useNow();

  const tasks = useQuery({
    queryKey: ["tasks", "list", who, access.userId],
    queryFn: async () => {
      let q = supabaseBrowser()
        .from("tasks")
        .select("id, title, type, due_at, status, done_at, assigned_to, lead_id, lead:leads(id, name, phone, area, required_kw, next_follow_up_at)")
        .or(`status.eq.open,done_at.gte.${new Date(`${istToday()}T00:00:00+05:30`).toISOString()}`)
        .order("due_at")
        .limit(400);
      if (who === "me") q = q.eq("assigned_to", access.userId);
      else if (who !== "all") q = q.eq("assigned_to", who);
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as TaskRow[];
    },
  });

  const groups = useMemo(() => {
    const today = istToday();
    const tomorrow = addDays(today, 1);
    const g = { overdue: [] as TaskRow[], today: [] as TaskRow[], tomorrow: [] as TaskRow[], later: [] as TaskRow[], done: [] as TaskRow[] };
    for (const t of tasks.data ?? []) {
      if (t.status !== "open") g.done.push(t);
      else if (new Date(t.due_at).getTime() < now) g.overdue.push(t);
      else if (ymd(t.due_at) === today) g.today.push(t);
      else if (ymd(t.due_at) === tomorrow) g.tomorrow.push(t);
      else g.later.push(t);
    }
    return g;
  }, [tasks.data, now]);

  const snooze = (t: TaskRow, at: Date) => {
    update.mutate({ id: t.id, patch: { due_at: at.toISOString() }, leadId: t.lead_id });
    toast.success("Moved");
  };
  const done = (t: TaskRow) => {
    update.mutate({ id: t.id, patch: { status: "done" }, leadId: t.lead_id });
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Follow-ups"
        description={`${groups.overdue.length} overdue · ${groups.today.length} today · ${groups.done.length} done today`}
        actions={
          access.can("tasks.view_all") ? (
            <Select value={who} onValueChange={setWho}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="me">Mine</SelectItem>
                <SelectItem value="all">Everyone</SelectItem>
                {people.data
                  ?.filter((p) => p.active && p.id !== access.userId)
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          ) : null
        }
      />

      {tasks.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : (tasks.data?.length ?? 0) === 0 ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarCheck />
            </EmptyMedia>
            <EmptyTitle>No follow-ups</EmptyTitle>
            <EmptyDescription>Every call should end with a next step. They will show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-6">
          <Group title="Overdue" tone="danger" items={groups.overdue} showOwner={who !== "me"} onDone={done} onSnooze={snooze} />
          <Group title="Today" items={groups.today} showOwner={who !== "me"} onDone={done} onSnooze={snooze} />
          <Group title="Tomorrow" items={groups.tomorrow} showOwner={who !== "me"} onDone={done} onSnooze={snooze} />
          <Group title="Later" items={groups.later} showOwner={who !== "me"} onDone={done} onSnooze={snooze} dated />
          <Group title="Done today" items={groups.done} showOwner={who !== "me"} muted />
        </div>
      )}
    </div>
  );
}

function Group({
  title,
  items,
  tone,
  muted,
  dated,
  showOwner,
  onDone,
  onSnooze,
}: {
  title: string;
  items: TaskRow[];
  tone?: "danger";
  muted?: boolean;
  dated?: boolean;
  showOwner?: boolean;
  onDone?: (t: TaskRow) => void;
  onSnooze?: (t: TaskRow, at: Date) => void;
}) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className={cn("mb-2 flex items-center gap-2 text-sm font-semibold", tone === "danger" && "text-destructive")}>
        {title} <span className="tabular rounded-full bg-muted px-1.5 text-xs text-muted-foreground">{items.length}</span>
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
        {items.map((t) => (
          <li key={t.id} className={cn("flex flex-col gap-2 p-3 sm:flex-row sm:items-center", muted && "opacity-60")}>
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {onDone ? (
                <button
                  type="button"
                  aria-label="Mark done"
                  onClick={() => onDone(t)}
                  className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 transition-colors hover:border-leaf hover:bg-leaf-soft"
                />
              ) : (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-leaf" />
              )}
              <div className="min-w-0">
                <p className={cn("text-[15px] leading-snug", muted && "line-through")}>{t.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className={cn("tabular", tone === "danger" && "font-medium text-destructive")}>
                    {dated ? `${weekday(t.due_at)} ${dateShort(t.due_at)}, ` : ""}
                    {time(t.due_at)}
                  </span>
                  {t.lead ? (
                    <Link href={`/leads/${t.lead.id}`} className="font-medium text-foreground hover:underline">
                      {t.lead.name}
                    </Link>
                  ) : null}
                  {t.lead ? <span className="tabular">{phoneDisplay(t.lead.phone)}</span> : null}
                  {showOwner ? <OwnerChip userId={t.assigned_to} /> : null}
                </p>
              </div>
            </div>
            {onDone && t.lead ? (
              <div className="flex shrink-0 items-center gap-1.5 pl-8 sm:pl-0">
                <CallButton lead={t.lead} source="tasks" size="sm" className="h-8" />
                <WhatsAppButton lead={t.lead} size="sm" label={null} className="size-8 p-0" />
                {onSnooze ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="Snooze">
                        <AlarmClock />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {QUICK_TIMES.map((q) => (
                        <DropdownMenuItem key={q.id} onSelect={() => onSnooze(t, q.at())}>
                          {q.label}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
