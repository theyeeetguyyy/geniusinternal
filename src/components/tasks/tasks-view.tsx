"use client";

import { useQuery } from "@tanstack/react-query";
import { AlarmClock, CalendarCheck, CheckCircle2, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { OwnerChip, ToneBadge } from "@/components/badges";
import { CallButton, WhatsAppButton } from "@/components/calls/contact-actions";
import { confirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { TASK_TYPES, TaskDialog, type TaskDraft } from "@/components/tasks/task-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { addDays, dateShort, istToday, phoneDisplay, time, weekday, ymd } from "@/lib/format";
import { useInvalidateLead, useUpdateTask } from "@/lib/queries/leads";
import { usePeople } from "@/lib/queries/lookups";
import { QUICK_TIMES } from "@/lib/schedule";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type TaskRow = {
  id: string;
  title: string;
  type: string;
  priority: string;
  notes: string | null;
  due_at: string;
  status: string;
  done_at: string | null;
  assigned_to: string;
  created_by: string | null;
  lead_id: string | null;
  project_id: string | null;
  lead: { id: string; name: string; phone: string; area: string | null; required_kw: number | null; next_follow_up_at: string | null } | null;
  project: { id: string; code: string; client_name: string } | null;
};

const TYPE_LABEL = Object.fromEntries(TASK_TYPES.map((t) => [t.v, t.l]));

const toDraft = (t: TaskRow): TaskDraft => ({
  id: t.id,
  title: t.title,
  type: t.type,
  priority: t.priority,
  due_at: t.due_at,
  assigned_to: t.assigned_to,
  created_by: t.created_by,
  lead_id: t.lead_id,
  lead_name: t.lead?.name ?? null,
  project_id: t.project_id,
  notes: t.notes,
});

export function TasksView() {
  const access = useAccess();
  const people = usePeople();
  const [who, setWho] = useState<string>("me");
  const [dialog, setDialog] = useState<TaskDraft | null>(null);
  const update = useUpdateTask();
  const invalidate = useInvalidateLead();
  const now = useNow();

  const tasks = useQuery({
    queryKey: ["tasks", "list", who, access.userId],
    queryFn: async () => {
      let q = supabaseBrowser()
        .from("tasks")
        .select(
          "id, title, type, priority, notes, due_at, status, done_at, assigned_to, created_by, lead_id, project_id, lead:leads(id, name, phone, area, required_kw, next_follow_up_at), project:projects(id, code, client_name)",
        )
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

  const actions: RowActions = {
    showOwner: who !== "me",
    canDelete: (t) => t.created_by === access.userId || access.can("tasks.view_all"),
    edit: (t) => setDialog(toDraft(t)),
    snooze: (t, at) => {
      const from = t.due_at;
      update.mutate(
        { id: t.id, patch: { due_at: at.toISOString() }, leadId: t.lead_id },
        { onSuccess: () => toast.success(`Moved to ${weekday(at)} ${time(at)}`, { action: { label: "Undo", onClick: () => update.mutate({ id: t.id, patch: { due_at: from }, leadId: t.lead_id }) } }) },
      );
    },
    done: (t) => {
      update.mutate(
        { id: t.id, patch: { status: "done" }, leadId: t.lead_id },
        { onSuccess: () => toast.success("Marked done", { action: { label: "Undo", onClick: () => update.mutate({ id: t.id, patch: { status: "open" }, leadId: t.lead_id }) } }) },
      );
    },
    reopen: (t) => update.mutate({ id: t.id, patch: { status: "open" }, leadId: t.lead_id }, { onSuccess: () => toast.success("Back on the list") }),
    remove: async (t) => {
      if (!(await confirm({ title: "Delete this follow-up?", description: t.title, confirmText: "Delete", destructive: true }))) return;
      const { data, error } = await supabaseBrowser().from("tasks").delete().eq("id", t.id).select("id");
      if (error) return toast.error(error.message);
      if (!data.length) return toast.error("Only the person who created it, or a manager, can delete it.");
      toast.success("Follow-up deleted");
      invalidate(t.lead_id ?? undefined);
    },
  };

  const newButton = (
    <Button onClick={() => setDialog({ assigned_to: who !== "me" && who !== "all" ? who : access.userId })}>
      <Plus /> New follow-up
    </Button>
  );

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Follow-ups"
        description={`${groups.overdue.length} overdue · ${groups.today.length} today · ${groups.done.length} done today`}
        actions={
          <>
            {access.can("tasks.view_all") ? (
              <Select value={who} onValueChange={setWho}>
                <SelectTrigger className="w-40">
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
            ) : null}
            {newButton}
          </>
        }
      />

      {tasks.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : tasks.isError ? (
        <p className="rounded-xl border border-dashed py-10 text-center text-sm text-destructive">Could not load follow-ups: {tasks.error.message}</p>
      ) : (tasks.data?.length ?? 0) === 0 ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarCheck />
            </EmptyMedia>
            <EmptyTitle>No follow-ups</EmptyTitle>
            <EmptyDescription>Every call should end with a next step. They show up here, or add one yourself.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{newButton}</EmptyContent>
        </Empty>
      ) : (
        <div className="space-y-5">
          <Group title="Overdue" tone="danger" items={groups.overdue} a={actions} />
          <Group title="Today" items={groups.today} a={actions} />
          <Group title="Tomorrow" items={groups.tomorrow} a={actions} />
          <Group title="Later" items={groups.later} a={actions} dated />
          <Group title="Done today" items={groups.done} a={actions} muted />
        </div>
      )}

      {dialog ? <TaskDialog task={dialog} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

type RowActions = {
  showOwner: boolean;
  canDelete: (t: TaskRow) => boolean;
  edit: (t: TaskRow) => void;
  snooze: (t: TaskRow, at: Date) => void;
  done: (t: TaskRow) => void;
  reopen: (t: TaskRow) => void;
  remove: (t: TaskRow) => Promise<unknown>;
};

function Group({ title, items, tone, muted, dated, a }: { title: string; items: TaskRow[]; tone?: "danger"; muted?: boolean; dated?: boolean; a: RowActions }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className={cn("mb-1.5 flex items-center gap-2 text-sm font-semibold", tone === "danger" && "text-destructive")}>
        {title} <span className="tabular rounded-full bg-muted px-1.5 text-xs text-muted-foreground">{items.length}</span>
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
        {items.map((t) => {
          const open = t.status === "open";
          return (
            <li key={t.id} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
              <div className={cn("flex min-w-0 flex-1 items-start gap-3", muted && "opacity-60")}>
                {open ? (
                  <button
                    type="button"
                    aria-label="Mark done"
                    title="Mark done"
                    onClick={() => a.done(t)}
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 transition-colors hover:border-leaf hover:bg-leaf-soft"
                  />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-leaf" />
                )}
                <div className="min-w-0">
                  <button type="button" onClick={() => a.edit(t)} className={cn("text-left text-[15px] leading-snug hover:underline", !open && "line-through")}>
                    {t.title}
                  </button>
                  {t.notes ? <p className="line-clamp-1 text-xs text-muted-foreground">{t.notes}</p> : null}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                    <span className={cn("tabular", tone === "danger" && "font-medium text-destructive")}>
                      {dated ? `${weekday(t.due_at)} ${dateShort(t.due_at)}, ` : ""}
                      {time(t.due_at)}
                    </span>
                    {t.type !== "call" ? <span>{TYPE_LABEL[t.type] ?? t.type}</span> : null}
                    {t.priority === "high" && open ? <ToneBadge color="red">High</ToneBadge> : null}
                    {t.lead ? (
                      <Link href={`/leads/${t.lead.id}`} className="font-medium text-foreground hover:underline">
                        {t.lead.name}
                      </Link>
                    ) : null}
                    {t.lead ? <span className="tabular">{phoneDisplay(t.lead.phone)}</span> : null}
                    {t.project ? (
                      <Link href={`/projects/${t.project.id}`} className="font-medium text-foreground hover:underline">
                        {t.project.code} · {t.project.client_name}
                      </Link>
                    ) : null}
                    {a.showOwner ? <OwnerChip userId={t.assigned_to} /> : null}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 pl-8 sm:pl-0">
                {open && t.lead ? (
                  <>
                    <CallButton lead={t.lead} source="tasks" size="sm" className="h-8" />
                    <WhatsAppButton lead={t.lead} size="sm" label={null} className="size-8 p-0" />
                  </>
                ) : null}
                {open ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="Snooze" title="Snooze">
                        <AlarmClock />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {QUICK_TIMES.map((q) => (
                        <DropdownMenuItem key={q.id} onSelect={() => a.snooze(t, q.at())}>
                          {q.label}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label="More actions">
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => a.edit(t)}>
                      <Pencil /> Edit
                    </DropdownMenuItem>
                    {open ? (
                      <DropdownMenuItem onSelect={() => a.done(t)}>
                        <CheckCircle2 /> Mark done
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onSelect={() => a.reopen(t)}>
                        <RotateCcw /> Not done yet
                      </DropdownMenuItem>
                    )}
                    {a.canDelete(t) ? (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => void a.remove(t)}>
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
