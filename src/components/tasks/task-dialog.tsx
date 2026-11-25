"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { phoneDisplay } from "@/lib/format";
import { likeSafe, useInvalidateLead } from "@/lib/queries/leads";
import { usePeople } from "@/lib/queries/lookups";
import { QUICK_TIMES, fromLocalInput, toLocalInput } from "@/lib/schedule";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export const TASK_TYPES: { v: string; l: string }[] = [
  { v: "call", l: "Call" },
  { v: "whatsapp", l: "WhatsApp" },
  { v: "visit", l: "Site visit" },
  { v: "meeting", l: "Meeting" },
  { v: "document", l: "Paperwork" },
  { v: "payment", l: "Collect payment" },
  { v: "other", l: "Other" },
];

/** What the dialog needs. Leave `id` out to create a new follow-up. */
export type TaskDraft = {
  id?: string;
  title?: string;
  type?: string;
  priority?: string;
  due_at?: string;
  assigned_to?: string;
  created_by?: string | null;
  lead_id?: string | null;
  lead_name?: string | null;
  project_id?: string | null;
  notes?: string | null;
};

/** Create, edit or delete one follow-up. Used on Follow-ups, the lead page and Allot work. */
export function TaskDialog({
  task,
  onClose,
  title,
  description,
  lockLead,
}: {
  task: TaskDraft;
  onClose: () => void;
  title?: string;
  description?: string;
  /** Hide the lead picker (the dialog was opened from that lead's page). */
  lockLead?: boolean;
}) {
  const access = useAccess();
  const people = usePeople();
  const invalidate = useInvalidateLead();
  const editing = Boolean(task.id);
  const [f, setF] = useState(() => ({
    title: task.title ?? "",
    type: task.type ?? "call",
    priority: task.priority ?? "normal",
    when: toLocalInput(task.due_at ? new Date(task.due_at) : QUICK_TIMES[0]!.at()),
    assigned_to: task.assigned_to ?? access.userId,
    lead_id: task.lead_id ?? null,
    lead_name: task.lead_name ?? null,
    notes: task.notes ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const canAssign = access.can("tasks.assign");
  const canDelete = editing && (task.created_by === access.userId || access.can("tasks.view_all"));

  async function save() {
    const at = fromLocalInput(f.when);
    if (!f.title.trim()) return toast.error("Write what needs to be done.");
    if (!at) return toast.error("Pick a date and time.");
    setBusy(true);
    const row = {
      title: f.title.trim(),
      type: f.type,
      priority: f.priority,
      due_at: at.toISOString(),
      assigned_to: f.assigned_to,
      lead_id: f.lead_id,
      notes: f.notes.trim() || null,
    };
    const sb = supabaseBrowser();
    const res = editing
      ? await sb.from("tasks").update(row).eq("id", task.id!).select("id")
      : await sb.from("tasks").insert({ ...row, project_id: task.project_id ?? null }).select("id");
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    if (!res.data.length) return toast.error("You can't change this follow-up.");
    const who = f.assigned_to === access.userId ? null : people.data?.find((p) => p.id === f.assigned_to)?.full_name;
    toast.success(editing ? "Follow-up saved" : who ? `Given to ${who}` : "Follow-up added");
    invalidate(f.lead_id ?? task.lead_id ?? undefined);
    onClose();
  }

  async function remove() {
    const ok = await confirm({ title: "Delete this follow-up?", description: f.title, confirmText: "Delete", destructive: true });
    if (!ok) return;
    const { data, error } = await supabaseBrowser().from("tasks").delete().eq("id", task.id!).select("id");
    if (error) return toast.error(error.message);
    if (!data.length) return toast.error("Only the person who created it, or a manager, can delete it.");
    toast.success("Follow-up deleted");
    invalidate(task.lead_id ?? undefined);
    onClose();
  }

  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={title ?? (editing ? "Edit follow-up" : "New follow-up")}
      description={description}
    >
      <div className="space-y-3 pt-1">
        <div className="space-y-1">
          <Label className="text-xs">What needs to be done</Label>
          <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Call back about the 5 kW quote" autoFocus={!editing} />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">When</Label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TIMES.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setF({ ...f, when: toLocalInput(q.at()) })}
                className="rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-muted"
              >
                {q.label}
              </button>
            ))}
          </div>
          <Input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select value={f.type} onValueChange={(v) => setF({ ...f, type: v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_TYPES.map((t) => (
                  <SelectItem key={t.v} value={t.v}>
                    {t.l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Priority</Label>
            <div className="grid h-9 grid-cols-3 rounded-lg border p-0.5">
              {(["low", "normal", "high"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setF({ ...f, priority: p })}
                  className={cn(
                    "rounded-md text-xs capitalize transition-colors",
                    f.priority === p ? (p === "high" ? "bg-destructive text-white" : "bg-primary text-primary-foreground") : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {canAssign ? (
          <div className="space-y-1">
            <Label className="text-xs">Who does it</Label>
            <Select value={f.assigned_to} onValueChange={(v) => setF({ ...f, assigned_to: v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {people.data
                  ?.filter((p) => p.active || p.id === f.assigned_to)
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.id === access.userId ? `${p.full_name} (me)` : p.full_name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {lockLead ? null : (
          <div className="space-y-1">
            <Label className="text-xs">Customer (optional)</Label>
            <LeadPicker
              id={f.lead_id}
              name={f.lead_name}
              onChange={(lead_id, lead_name) => setF({ ...f, lead_id, lead_name })}
            />
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs">Notes (optional)</Label>
          <Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className="min-h-14" placeholder="Anything the person should know" />
        </div>

        <div className="flex gap-2">
          {canDelete ? (
            <Button variant="outline" className="text-destructive" onClick={() => void remove()} aria-label="Delete follow-up">
              <Trash2 />
            </Button>
          ) : null}
          <Button className="flex-1" onClick={() => void save()} disabled={busy}>
            {busy ? <Spinner /> : <CalendarPlus />} {editing ? "Save" : "Add follow-up"}
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}

/** Search a lead by name, area or phone. */
function LeadPicker({ id, name, onChange }: { id: string | null; name: string | null; onChange: (id: string | null, name: string | null) => void }) {
  const [q, setQ] = useState("");
  const text = q.trim();
  const results = useQuery({
    queryKey: ["leads", "pick", text],
    enabled: text.length >= 2,
    queryFn: async () => {
      const digits = text.replace(/\D/g, "");
      let s = supabaseBrowser().from("leads").select("id, name, phone, area").order("updated_at", { ascending: false }).limit(6);
      s = digits.length >= 4 && digits.length === text.replace(/[\s+-]/g, "").length ? s.ilike("phone", `%${digits.slice(-10)}%`) : s.ilike("search", `%${likeSafe(text)}%`);
      const { data, error } = await s;
      if (error) throw error;
      return data;
    },
  });

  if (id) {
    return (
      <div className="flex h-9 items-center gap-2 rounded-lg border bg-muted/40 px-3 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{name ?? "Linked lead"}</span>
        <button type="button" onClick={() => onChange(null, null)} className="text-muted-foreground hover:text-foreground" aria-label="Remove customer">
          <X className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="pl-8" />
      {text.length >= 2 ? (
        <ul className="mt-1 overflow-hidden rounded-lg border bg-popover text-sm shadow-pop">
          {results.isFetching && !results.data ? <li className="px-3 py-2 text-muted-foreground">Searching…</li> : null}
          {results.data?.length === 0 ? <li className="px-3 py-2 text-muted-foreground">No lead found</li> : null}
          {results.data?.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(l.id, l.name);
                  setQ("");
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-muted"
              >
                <span className="truncate font-medium">{l.name}</span>
                <span className="tabular ml-auto shrink-0 text-xs text-muted-foreground">
                  {l.area ? `${l.area} · ` : ""}
                  {phoneDisplay(l.phone)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
