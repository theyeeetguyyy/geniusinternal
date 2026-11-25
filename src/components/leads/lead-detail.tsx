"use client";

import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Copy,
  FilePlus2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { DueLabel, OwnerChip, StageBadge, TempBadge } from "@/components/badges";
import { Chip } from "@/components/calls/call-sheet";
import { CallButton, LogCallButton, WhatsAppButton } from "@/components/calls/contact-actions";
import { ResponsiveModal } from "@/components/responsive-modal";
import { TaskDialog, type TaskDraft } from "@/components/tasks/task-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { date, dateTime, inr, phoneDisplay, relative } from "@/lib/format";
import {
  useAddActivity,
  useAddTask,
  useLead,
  useLeadTasks,
  useTimeline,
  useUpdateLead,
  useUpdateTask,
  type Lead,
} from "@/lib/queries/leads";
import { useLostReasons, usePeople, useSources, useStages } from "@/lib/queries/lookups";
import { QUICK_TIMES, fromLocalInput, toLocalInput } from "@/lib/schedule";
import { supabaseBrowser } from "@/lib/supabase/client";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { LeadQuotes } from "./lead-quotes";
import { Timeline } from "./timeline";

export function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const lead = useLead(id);
  const timeline = useTimeline(id);

  if (lead.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <Skeleton className="h-28" />
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }
  if (!lead.data) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="font-medium">Lead not found</p>
        <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or it belongs to someone else.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/leads">Back to leads</Link>
        </Button>
      </div>
    );
  }
  const l = lead.data;

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/leads" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Leads
      </Link>
      <Header lead={l} />
      <StageStepper lead={l} />
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Composer lead={l} />
          <section className="rounded-xl border bg-card p-4 shadow-card sm:p-5">
            <h2 className="mb-4 text-sm font-semibold">Timeline</h2>
            <Timeline items={timeline.data} loading={timeline.isPending} />
          </section>
        </div>
        <aside className="space-y-4">
          <FollowUps lead={l} />
          <Details lead={l} />
          <LeadQuotes lead={l} />
        </aside>
      </div>
    </div>
  );
}

function Header({ lead }: { lead: Lead }) {
  const access = useAccess();
  const router = useRouter();
  const people = usePeople();
  const update = useUpdateLead(lead.id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function remove() {
    const { error } = await supabaseBrowser().from("leads").delete().eq("id", lead.id);
    if (error) return toast.error(error.message);
    toast.success("Lead deleted");
    router.push("/leads");
  }

  return (
    <div className="rounded-xl border bg-card p-4 shadow-card sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-[-0.03em]">{lead.name}</h1>
            <span className="font-mono text-xs text-muted-foreground">#{lead.ref}</span>
            <TempBadge value={lead.temperature} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <button
              type="button"
              className="tabular inline-flex items-center gap-1 hover:text-foreground"
              onClick={() => {
                void navigator.clipboard.writeText(lead.phone);
                toast.success("Number copied");
              }}
            >
              {phoneDisplay(lead.phone)} <Copy className="size-3" />
            </button>
            {lead.area || lead.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" /> {[lead.area, lead.city].filter(Boolean).join(", ")}
              </span>
            ) : null}
            <span>Added {relative(lead.created_at)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CallButton lead={lead} source="lead" size="lg" className="flex-1 sm:flex-none" />
          <WhatsAppButton lead={lead} size="lg" className="flex-1 sm:flex-none" />
          <LogCallButton lead={lead} source="lead" className="hidden h-9 sm:inline-flex" />
          {access.can("quotes.create") ? (
            <Button asChild variant="outline" size="lg" className="hidden sm:inline-flex">
              <Link href={`/quotes?new=1&lead=${lead.id}`}>
                <FilePlus2 /> Make quote
              </Link>
            </Button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-lg" aria-label="More">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild className="sm:hidden">
                <Link href={`/quotes?new=1&lead=${lead.id}`}>
                  <FilePlus2 /> Make quote
                </Link>
              </DropdownMenuItem>
              {access.can("leads.delete") ? (
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                  <Trash2 /> Delete lead
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4 border-t pt-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Owner</span>
          {access.can("leads.assign") ? (
            <Select value={lead.assigned_to ?? ""} onValueChange={(v) => update.mutate({ assigned_to: v })}>
              <SelectTrigger size="sm" className="min-w-36">
                <SelectValue placeholder="Unassigned" />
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
          ) : (
            <OwnerChip userId={lead.assigned_to} />
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Interest</span>
          {(["hot", "warm", "cold"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => update.mutate({ temperature: lead.temperature === t ? null : t })}
              className={cn("rounded-full transition-opacity", lead.temperature === t ? "opacity-100" : "opacity-35 hover:opacity-80")}
            >
              <TempBadge value={t} />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Calls</span>
          <span className="tabular font-medium">{lead.call_count}</span>
          {lead.last_activity_at ? <span className="text-muted-foreground">· last {relative(lead.last_activity_at)}</span> : null}
        </div>
      </div>

      <ResponsiveModal open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this lead?" description="Its calls, notes and follow-ups are deleted too. This cannot be undone.">
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmDelete(false)}>
            Keep
          </Button>
          <Button variant="destructive" onClick={remove}>
            <Trash2 /> Delete
          </Button>
        </div>
      </ResponsiveModal>
    </div>
  );
}

function StageStepper({ lead }: { lead: Lead }) {
  const stages = useStages();
  const reasons = useLostReasons();
  const update = useUpdateLead(lead.id);
  const [lostOpen, setLostOpen] = useState(false);
  const open = stages.data?.filter((s) => s.kind === "open") ?? [];
  const current = stages.data?.find((s) => s.id === lead.stage_id);
  const won = stages.data?.find((s) => s.kind === "won");
  const lost = stages.data?.find((s) => s.kind === "lost");
  const currentIndex = open.findIndex((s) => s.id === lead.stage_id);

  return (
    <div className="mt-4 flex flex-col gap-2 lg:flex-row lg:items-center">
      <div className="flex flex-1 overflow-x-auto rounded-xl border bg-card p-1 shadow-card">
        {open.map((s, i) => {
          const done = lead.status !== "open" ? false : i < currentIndex;
          const active = s.id === lead.stage_id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (active) return;
                const from = lead.stage_id;
                update.mutate(
                  { stage_id: s.id },
                  { onSuccess: () => toast.success(`Moved to ${s.name}`, { action: { label: "Undo", onClick: () => update.mutate({ stage_id: from }) } }) },
                );
              }}
              className={cn(
                "flex min-w-fit flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] whitespace-nowrap transition-colors",
                active ? "bg-primary font-medium text-primary-foreground" : done ? "text-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {done ? <Check className="size-3.5 text-leaf" /> : <span className={cn("size-1.5 rounded-full", active ? "bg-sun" : tone(s.color).dot)} />}
              {s.name}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        {lead.status === "open" ? (
          <>
            <Button variant="outline" className="h-11 flex-1 border-leaf/40 text-leaf hover:bg-leaf-soft lg:h-10" onClick={() => won && update.mutate({ stage_id: won.id })}>
              <Trophy /> Won
            </Button>
            <Button variant="outline" className="h-11 flex-1 lg:h-10" onClick={() => setLostOpen(true)}>
              <X /> Lost
            </Button>
          </>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm shadow-card">
            <StageBadge stageId={current?.id} />
            {lead.lost_reason ? <span className="text-muted-foreground">{lead.lost_reason}</span> : null}
            <Button size="sm" variant="ghost" onClick={() => {
                const back = open.find((s) => s.key === "contacted") ?? open[0];
                if (back) update.mutate({ stage_id: back.id });
              }}>
              Reopen
            </Button>
          </div>
        )}
      </div>
      <ResponsiveModal open={lostOpen} onOpenChange={setLostOpen} title="Why was this lead lost?">
        <div className="flex flex-wrap gap-1.5 pt-1">
          {reasons.data?.map((r) => (
            <Chip
              key={r.id}
              onClick={() => {
                if (lost) update.mutate({ stage_id: lost.id, lost_reason: r.label });
                setLostOpen(false);
              }}
            >
              {r.label}
            </Chip>
          ))}
        </div>
      </ResponsiveModal>
    </div>
  );
}

function Composer({ lead }: { lead: Lead }) {
  const addActivity = useAddActivity();
  const addTask = useAddTask();
  const [tab, setTab] = useState("note");
  const [note, setNote] = useState("");
  const [visit, setVisit] = useState("");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<string>("tom");
  const [custom, setCustom] = useState(toLocalInput(QUICK_TIMES[2]!.at()));

  async function saveNote(type: "note" | "site_visit") {
    const body = (type === "note" ? note : visit).trim();
    if (!body) return;
    await addActivity.mutateAsync({ lead_id: lead.id, type, body });
    if (type === "note") setNote("");
    else setVisit("");
    toast.success(type === "note" ? "Note added" : "Visit logged");
  }

  async function saveTask() {
    const at = when === "custom" ? fromLocalInput(custom) : QUICK_TIMES.find((q) => q.id === when)?.at();
    if (!at) return toast.error("Pick a time");
    await addTask.mutateAsync({ lead_id: lead.id, title: title.trim() || `Follow up with ${lead.name}`, due_at: at.toISOString(), type: "call" });
    setTitle("");
    toast.success(`Follow-up set for ${dateTime(at)}`);
  }

  return (
    <section className="rounded-xl border bg-card shadow-card">
      <Tabs value={tab} onValueChange={setTab}>
        <div className="border-b px-3 pt-3">
          <TabsList variant="line">
            <TabsTrigger value="note">Note</TabsTrigger>
            <TabsTrigger value="followup">Follow-up</TabsTrigger>
            <TabsTrigger value="visit">Site visit</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="note" className="p-3">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Write a note… (Ctrl Enter to save)"
            className="min-h-20 border-0 bg-transparent p-1 text-[15px] shadow-none focus-visible:ring-0"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void saveNote("note");
            }}
          />
          <div className="flex justify-end">
            <Button size="sm" disabled={!note.trim() || addActivity.isPending} onClick={() => void saveNote("note")}>
              {addActivity.isPending ? <Spinner /> : null} Save note
            </Button>
          </div>
        </TabsContent>
        <TabsContent value="followup" className="space-y-3 p-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`Follow up with ${lead.name}`} />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TIMES.map((q) => (
              <Chip key={q.id} active={when === q.id} onClick={() => setWhen(q.id)}>
                {q.label}
              </Chip>
            ))}
            <Chip active={when === "custom"} onClick={() => setWhen("custom")}>
              Pick date
            </Chip>
          </div>
          {when === "custom" ? <Input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="w-64" /> : null}
          <div className="flex justify-end">
            <Button size="sm" onClick={() => void saveTask()} disabled={addTask.isPending}>
              <CalendarPlus /> Set follow-up
            </Button>
          </div>
        </TabsContent>
        <TabsContent value="visit" className="p-3">
          <Textarea
            value={visit}
            onChange={(e) => setVisit(e.target.value)}
            placeholder="Roof size, shadow, structure height, inverter location, meter, family's questions…"
            className="min-h-24"
          />
          <div className="mt-2 flex justify-end">
            <Button size="sm" disabled={!visit.trim()} onClick={() => void saveNote("site_visit")}>
              <MapPin /> Log visit
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}

function FollowUps({ lead }: { lead: Lead }) {
  const tasks = useLeadTasks(lead.id);
  const update = useUpdateTask();
  const open = tasks.data?.filter((t) => t.status === "open") ?? [];
  const [dialog, setDialog] = useState<TaskDraft | null>(null);
  const done = (id: string) =>
    update.mutate(
      { id, patch: { status: "done" }, leadId: lead.id },
      { onSuccess: () => toast.success("Marked done", { action: { label: "Undo", onClick: () => update.mutate({ id, patch: { status: "open" }, leadId: lead.id }) } }) },
    );

  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold">Follow-ups</h2>
        <DueLabel at={lead.next_follow_up_at} className="text-xs" />
        <Button
          size="xs"
          variant="ghost"
          className="ml-auto"
          onClick={() => setDialog({ lead_id: lead.id, lead_name: lead.name, assigned_to: lead.assigned_to ?? undefined, title: `Call ${lead.name}` })}
        >
          <Plus /> Add
        </Button>
      </div>
      {dialog ? <TaskDialog task={dialog} onClose={() => setDialog(null)} lockLead /> : null}
      {open.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing planned. Set the next step after every call.</p>
      ) : (
        <ul className="space-y-1">
          {open.map((t) => (
            <li key={t.id} className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-muted/60">
              <button
                type="button"
                aria-label="Mark done"
                onClick={() => done(t.id)}
                className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 hover:border-leaf hover:bg-leaf-soft"
              />
              <div className="min-w-0 text-sm">
                <button type="button" className="text-left leading-snug hover:underline" onClick={() => setDialog({ ...t, lead_name: lead.name })}>
                  {t.title}
                </button>
                <p className={cn("text-xs", new Date(t.due_at) < new Date() ? "font-medium text-destructive" : "text-muted-foreground")}>
                  {dateTime(t.due_at)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const FIELDS: { key: keyof Lead; label: string; type?: "number" | "text" | "select"; options?: { v: string; l: string }[]; suffix?: string; money?: boolean }[] = [
  { key: "monthly_bill", label: "Monthly bill", type: "number", money: true },
  { key: "monthly_units", label: "Units / month", type: "number", suffix: "units" },
  { key: "required_kw", label: "System size", type: "number", suffix: "kW" },
  { key: "expected_value", label: "Deal value", type: "number", money: true },
  { key: "sanctioned_load_kw", label: "Sanctioned load", type: "number", suffix: "kW" },
  { key: "phase", label: "Phase", type: "select", options: [{ v: "single", l: "Single phase" }, { v: "three", l: "Three phase" }] },
  { key: "roof_type", label: "Roof", type: "select", options: [
    { v: "RCC flat", l: "RCC flat" }, { v: "Tin / metal sheet", l: "Tin / metal sheet" }, { v: "Asbestos", l: "Asbestos" }, { v: "Ground", l: "Ground mount" }, { v: "Other", l: "Other" },
  ] },
  { key: "roof_area_sqft", label: "Roof area", type: "number", suffix: "sq ft" },
  { key: "floors", label: "Floors", type: "number" },
  { key: "discom", label: "DISCOM" },
  { key: "consumer_no", label: "Consumer no." },
  { key: "segment", label: "Type", type: "select", options: [
    { v: "residential", l: "Home" }, { v: "society", l: "Society" }, { v: "commercial", l: "Shop / office" }, { v: "industrial", l: "Factory" }, { v: "institutional", l: "School / hospital" },
  ] },
  { key: "email", label: "Email" },
  { key: "alt_phone", label: "Other phone" },
  { key: "area", label: "Area" },
  { key: "city", label: "City" },
  { key: "address", label: "Address" },
  { key: "expected_close", label: "Expected close" },
];

function Details({ lead }: { lead: Lead }) {
  const sources = useSources();
  const update = useUpdateLead(lead.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const startEdit = () => {
    const d: Record<string, string> = {};
    for (const f of FIELDS) d[f.key] = lead[f.key] == null ? "" : String(lead[f.key]);
    d.source_id = lead.source_id ?? "";
    d.name = lead.name;
    d.notes = lead.notes ?? "";
    setDraft(d);
    setEditing(true);
  };

  async function save() {
    const patch: Record<string, unknown> = { name: draft.name?.trim() || lead.name, notes: draft.notes?.trim() || null, source_id: draft.source_id || null };
    for (const f of FIELDS) {
      const v = draft[f.key] ?? "";
      patch[f.key] = f.type === "number" ? (v === "" ? null : Number(v)) : v.trim() === "" ? (f.key === "city" ? "Indore" : f.key === "segment" ? "residential" : null) : v.trim();
    }
    await update.mutateAsync(patch);
    setEditing(false);
    toast.success("Saved");
  }

  const source = sources.data?.find((s) => s.id === lead.source_id)?.name;

  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Details</h2>
        {editing ? (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={update.isPending}>
              {update.isPending ? <Spinner /> : <Check />} Save
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={startEdit}>
            <Pencil /> Edit
          </Button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Name</Label>
            <Input value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {FIELDS.map((f) => (
              <div key={f.key} className={cn("space-y-1", (f.key === "address" || f.key === "email") && "col-span-2")}>
                <Label className="text-xs">{f.label}</Label>
                {f.type === "select" ? (
                  <Select value={draft[f.key] ?? ""} onValueChange={(v) => setDraft({ ...draft, [f.key]: v })}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      {f.options?.map((o) => (
                        <SelectItem key={o.v} value={o.v}>
                          {o.l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    type={f.key === "expected_close" ? "date" : "text"}
                    inputMode={f.type === "number" ? "decimal" : undefined}
                    value={draft[f.key] ?? ""}
                    onChange={(e) => setDraft({ ...draft, [f.key]: f.type === "number" ? e.target.value.replace(/[^\d.]/g, "") : e.target.value })}
                  />
                )}
              </div>
            ))}
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Source</Label>
              <Select value={draft.source_id ?? ""} onValueChange={(v) => setDraft({ ...draft, source_id: v })}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {sources.data?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Notes</Label>
            <Textarea value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} className="min-h-20" />
          </div>
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm">
          {FIELDS.filter((f) => lead[f.key] != null && lead[f.key] !== "").map((f) => {
            const v = lead[f.key];
            const shown =
              f.money ? inr(Number(v)) : f.key === "expected_close" ? date(String(v)) : f.options ? f.options.find((o) => o.v === v)?.l ?? String(v) : `${v}${f.suffix ? ` ${f.suffix}` : ""}`;
            return (
              <div key={f.key} className={cn((f.key === "address" || f.key === "email") && "col-span-2")}>
                <dt className="text-xs text-muted-foreground">{f.label}</dt>
                <dd className="tabular font-medium break-words">{shown}</dd>
              </div>
            );
          })}
          {source ? (
            <div>
              <dt className="text-xs text-muted-foreground">Source</dt>
              <dd className="font-medium">{source}</dd>
            </div>
          ) : null}
          {lead.notes ? (
            <div className="col-span-2">
              <dt className="text-xs text-muted-foreground">Notes</dt>
              <dd className="whitespace-pre-wrap">{lead.notes}</dd>
            </div>
          ) : null}
          {FIELDS.every((f) => lead[f.key] == null || lead[f.key] === "") && !lead.notes ? (
            <p className="col-span-2 text-muted-foreground">Add the bill, roof and load after the first call. Tap Edit.</p>
          ) : null}
        </dl>
      )}
    </section>
  );
}
