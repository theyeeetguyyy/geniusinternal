"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, FileText, IndianRupee, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PaymentDialog, type Payment } from "@/components/accounts/payment-dialog";
import { confirm } from "@/components/confirm";
import { ProjectDialog, STATUS_LABEL, STATUS_TONE } from "@/components/projects/project-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ToneBadge } from "@/components/badges";
import { ProjectMaterial } from "@/components/projects/project-material";
import { ProjectServiceButton } from "@/components/service/project-service-button";
import { Timeline } from "@/components/leads/timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { date, inr, phoneDisplay } from "@/lib/format";
import { PAYMENT_MODES, useProject, useProjectStages, type Project } from "@/lib/queries/projects";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const project = useProject(id);
  if (project.isPending) return <Skeleton className="mx-auto h-96 max-w-6xl" />;
  if (!project.data) return <p className="py-20 text-center text-sm text-muted-foreground">Project not found.</p>;
  return <Detail key={project.data.updated_at} p={project.data} />;
}

function Detail({ p }: { p: Project }) {
  const access = useAccess();
  const qc = useQueryClient();
  const stages = useProjectStages();
  const [payOpen, setPayOpen] = useState(false);
  const [editPay, setEditPay] = useState<Payment | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const router = useRouter();
  const [note, setNote] = useState("");
  const [f, setF] = useState({
    pmsg_application_no: p.pmsg_application_no ?? "",
    discom_application_no: p.discom_application_no ?? "",
    net_meter_no: p.net_meter_no ?? "",
    subsidy_amount: p.subsidy_amount != null ? String(p.subsidy_amount) : "",
    subsidy_status: p.subsidy_status,
    subsidy_received_on: p.subsidy_received_on ?? "",
    target_date: p.target_date ?? "",
    notes: p.notes ?? "",
  });
  const canEdit = access.can("projects.manage") || p.manager_id === access.userId;

  const payments = useQuery({
    queryKey: ["projects", "payments", p.id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("payments").select("*").eq("project_id", p.id).order("received_on", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const timeline = useQuery({
    queryKey: ["projects", "timeline", p.id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("activities").select("*").eq("project_id", p.id).order("occurred_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });

  const received = (payments.data ?? []).reduce((a, x) => a + Number(x.amount), 0);
  const due = Number(p.contract_value) - received;

  async function update(patch: TablesUpdate<"projects">) {
    const { error } = await supabaseBrowser().from("projects").update(patch).eq("id", p.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  async function moveStage(to: string) {
    const from = p.stage_id;
    const fromName = stages.data?.find((x) => x.id === from)?.name ?? "current stage";
    const toName = stages.data?.find((x) => x.id === to)?.name ?? "new stage";
    const ok = await confirm({ title: `Move to "${toName}"?`, description: `From "${fromName}". Everyone sees the new stage on the projects board.`, confirmText: "Move" });
    if (!ok) return;
    await update({ stage_id: to });
    toast.success(`Moved to ${toName}`, { action: from ? { label: "Undo", onClick: () => void update({ stage_id: from }) } : undefined });
  }

  async function setStatus(status: string) {
    const label = { active: "active", on_hold: "on hold", completed: "completed", cancelled: "cancelled" }[status] ?? status;
    if (!(await confirm({ title: `Mark project ${label}?`, confirmText: "Yes" }))) return;
    await update({ status });
    toast.success(`Project ${label}`);
  }

  async function removeProject() {
    if (!(await confirm({ title: `Delete project ${p.code}?`, description: "Its timeline goes too. Payments stay in Accounts. This cannot be undone.", confirmText: "Delete", destructive: true }))) return;
    const { error } = await supabaseBrowser().from("projects").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Project deleted");
    qc.invalidateQueries({ queryKey: ["projects"] });
    router.push("/projects");
  }

  async function saveDetails() {
    await update({
      pmsg_application_no: f.pmsg_application_no.trim() || null,
      discom_application_no: f.discom_application_no.trim() || null,
      net_meter_no: f.net_meter_no.trim() || null,
      subsidy_amount: f.subsidy_amount === "" ? null : Number(f.subsidy_amount),
      subsidy_status: f.subsidy_status,
      subsidy_received_on: f.subsidy_received_on || null,
      target_date: f.target_date || null,
      notes: f.notes.trim() || null,
    });
    toast.success("Saved");
  }

  async function addNote() {
    if (!note.trim()) return;
    const { error } = await supabaseBrowser().from("activities").insert({ project_id: p.id, lead_id: p.lead_id, type: "note", body: note.trim() });
    if (error) return toast.error(error.message);
    setNote("");
    qc.invalidateQueries({ queryKey: ["projects", "timeline", p.id] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Projects
      </Link>
      <div className="rounded-xl border bg-card p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground">{p.code}</p>
            <h1 className="text-2xl font-semibold tracking-[-0.03em]">{p.client_name}</h1>
            <p className="text-sm text-muted-foreground">
              {[p.kwp ? `${Number(p.kwp)} kWp` : null, p.address, p.city].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {p.client_phone ? (
              <Button asChild variant="outline">
                <a href={`tel:${p.client_phone}`}>
                  <Phone /> {phoneDisplay(p.client_phone)}
                </a>
              </Button>
            ) : null}
            {p.quote_id ? (
              <Button asChild variant="outline">
                <Link href={`/quotes/${p.quote_id}`}>
                  <FileText /> Quote
                </Link>
              </Button>
            ) : null}
            <ProjectServiceButton p={p} />
            {canEdit ? (
              <>
                <Button variant="outline" onClick={() => setEditOpen(true)}>
                  <Pencil /> Edit
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      <ToneBadge color={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</ToneBadge>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {Object.entries(STATUS_LABEL).map(([k, v]) => (
                      <DropdownMenuItem key={k} disabled={k === p.status} onSelect={() => void setStatus(k)}>
                        {v}
                      </DropdownMenuItem>
                    ))}
                    {access.isOwner ? (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => void removeProject()}>
                          <Trash2 /> Delete project
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : null}
            {access.canAny("payments.record", "accounts.manage") ? (
              <Button onClick={() => setPayOpen(true)}>
                <IndianRupee /> Record payment
              </Button>
            ) : null}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat k="Contract value" v={inr(p.contract_value)} />
          <Stat k="Received" v={inr(received)} />
          <Stat k="Still due" v={inr(due)} bad={due > 0} />
          <Stat k="Subsidy" v={p.subsidy_amount ? `${inr(p.subsidy_amount)} · ${p.subsidy_status.replace("_", " ")}` : "—"} />
        </div>
      </div>

      <div className="mt-4 flex overflow-x-auto rounded-xl border bg-card p-1 shadow-card">
        {stages.data?.map((s) => {
          const active = s.id === p.stage_id;
          const done = (stages.data.find((x) => x.id === p.stage_id)?.sort ?? 0) > s.sort;
          return (
            <button
              key={s.id}
              type="button"
              disabled={!canEdit || active}
              onClick={() => void moveStage(s.id)}
              className={cn(
                "flex min-w-fit flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] whitespace-nowrap",
                active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {done ? <Check className="size-3.5 text-leaf" /> : <span className={cn("size-1.5 rounded-full", active ? "bg-sun" : tone(s.color).dot)} />}
              {s.name}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <section className="rounded-xl border bg-card p-4 shadow-card">
            <div className="mb-3 flex gap-2">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an update: DISCOM visit, material sent, inspection date…" className="min-h-14" />
              <Button onClick={() => void addNote()} disabled={!note.trim()} className="self-end">
                <Plus /> Add
              </Button>
            </div>
            <Timeline items={timeline.data} loading={timeline.isPending} />
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold">Material from the godown</h2>
            <ProjectMaterial projectId={p.id} />
          </section>
        </div>
        <aside className="space-y-4">
          <section className="rounded-xl border bg-card p-4 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Paperwork</h2>
            <fieldset disabled={!canEdit} className="grid grid-cols-2 gap-2.5">
              <F label="PM Surya Ghar app. no." value={f.pmsg_application_no} onChange={(v) => setF({ ...f, pmsg_application_no: v })} span />
              <F label="DISCOM app. no." value={f.discom_application_no} onChange={(v) => setF({ ...f, discom_application_no: v })} />
              <F label="Net meter no." value={f.net_meter_no} onChange={(v) => setF({ ...f, net_meter_no: v })} />
              <F label="Subsidy ₹" value={f.subsidy_amount} onChange={(v) => setF({ ...f, subsidy_amount: v.replace(/[^\d.]/g, "") })} />
              <div className="space-y-1">
                <Label className="text-xs">Subsidy status</Label>
                <Select value={f.subsidy_status} onValueChange={(v) => setF({ ...f, subsidy_status: v })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_applicable">Not applicable</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="applied">Applied</SelectItem>
                    <SelectItem value="received">Received</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <F label="Subsidy received on" type="date" value={f.subsidy_received_on} onChange={(v) => setF({ ...f, subsidy_received_on: v })} />
              <F label="Target finish" type="date" value={f.target_date} onChange={(v) => setF({ ...f, target_date: v })} />
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Notes</Label>
                <Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className="min-h-16" />
              </div>
              <Button className="col-span-2" onClick={() => void saveDetails()}>
                Save
              </Button>
            </fieldset>
          </section>
          <section className="rounded-xl border bg-card p-4 shadow-card">
            <h2 className="mb-2 text-sm font-semibold">Payments</h2>
            {payments.data?.length ? (
              <ul className="divide-y text-sm">
                {payments.data.map((x) => {
                  const canEdit = access.can("accounts.manage") || (x.received_by === access.userId && !x.verified_at);
                  return (
                    <li key={x.id} className="flex items-center justify-between gap-2 py-2">
                      <span className="min-w-0">
                        <b className="tabular">{inr(x.amount)}</b> <span className="text-muted-foreground">{PAYMENT_MODES.find((m) => m.v === x.mode)?.l}</span>
                        <span className="block text-xs text-muted-foreground">
                          {date(x.received_on)}
                          {x.milestone ? ` · ${x.milestone}` : ""}
                          {x.reference ? ` · ${x.reference}` : ""}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        {x.verified_at ? <ToneBadge color="green">Verified</ToneBadge> : <ToneBadge color="amber">To verify</ToneBadge>}
                        {canEdit ? (
                          <Button variant="ghost" size="icon-xs" onClick={() => setEditPay(x)} aria-label="Edit payment" title="Edit payment">
                            <Pencil />
                          </Button>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
            )}
          </section>
        </aside>
      </div>
      {payOpen ? <PaymentDialog projectId={p.id} onClose={() => setPayOpen(false)} /> : null}
      {editPay ? <PaymentDialog projectId={p.id} payment={editPay} onClose={() => setEditPay(null)} /> : null}
      {editOpen ? <ProjectDialog project={p} onClose={() => setEditOpen(false)} /> : null}
    </div>
  );
}

function Stat({ k, v, bad }: { k: string; v: string; bad?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <p className="text-xs text-muted-foreground">{k}</p>
      <p className={cn("tabular font-semibold", bad && "text-destructive")}>{v}</p>
    </div>
  );
}

function F({ label, value, onChange, type, span }: { label: string; value: string; onChange: (v: string) => void; type?: string; span?: boolean }) {
  return (
    <div className={cn("space-y-1", span && "col-span-2")}>
      <Label className="text-xs">{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="h-8" />
    </div>
  );
}
