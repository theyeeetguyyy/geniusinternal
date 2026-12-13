"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, HardHat, MessageCircle, MoreHorizontal, Pencil, Phone, Plus, Power, RotateCcw, SkipForward, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { date, inr, phoneDisplay, waHref } from "@/lib/format";
import { daysFromToday, dueText, useServiceSite, useSiteVisits, visitTitle, type ServiceSite, type ServiceVisit } from "@/lib/queries/service";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { addMonths, SiteDialog } from "./site-dialog";
import { VisitDialog, type VisitDialogMode } from "./visit-dialog";

export function ServiceSiteDetail() {
  const { id } = useParams<{ id: string }>();
  const site = useServiceSite(id);
  if (site.isPending) return <Skeleton className="mx-auto h-96 max-w-5xl" />;
  if (site.isError) return <p className="py-20 text-center text-sm text-destructive">Could not load: {site.error.message}</p>;
  if (!site.data) return <p className="py-20 text-center text-sm text-muted-foreground">Plant not found.</p>;
  return <Detail s={site.data} />;
}

function Detail({ s }: { s: ServiceSite }) {
  const access = useAccess();
  const canEdit = access.can("service.manage");
  const qc = useQueryClient();
  const router = useRouter();
  const visits = useSiteVisits(s.id);
  const [editOpen, setEditOpen] = useState(false);
  const [dlg, setDlg] = useState<{ mode: VisitDialogMode; visit: ServiceVisit | null } | null>(null);

  const list = visits.data ?? [];
  const free = list.filter((v) => v.kind === "scheduled");
  const freeDone = free.filter((v) => v.status === "done").length;
  const late = list.filter((v) => v.status === "pending" && daysFromToday(v.due_date) < 0).length;

  async function patchSite(patch: TablesUpdate<"service_sites">, msg: string) {
    const { error } = await supabaseBrowser().from("service_sites").update(patch).eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ["service"] });
  }
  async function removeSite() {
    if (!(await confirm({ title: `Delete ${s.customer_name}?`, description: "The plant and its whole visit history go. This cannot be undone. To stop reminders but keep history, switch it off instead.", confirmText: "Delete", destructive: true }))) return;
    const { error } = await supabaseBrowser().from("service_sites").delete().eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success("Plant deleted");
    qc.invalidateQueries({ queryKey: ["service"] });
    router.push("/service/plants");
  }
  async function setVisit(v: ServiceVisit, patch: Partial<ServiceVisit>, msg: string, undo?: Partial<ServiceVisit>) {
    const sb = supabaseBrowser();
    const { error } = await sb.from("service_visits").update(patch).eq("id", v.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["service"] });
    toast.success(msg, undo ? { action: { label: "Undo", onClick: () => void sb.from("service_visits").update(undo).eq("id", v.id).then(() => qc.invalidateQueries({ queryKey: ["service"] })) } } : undefined);
  }
  async function removeVisit(v: ServiceVisit) {
    if (!(await confirm({ title: `Delete ${visitTitle(v)} of ${date(v.due_date)}?`, confirmText: "Delete", destructive: true }))) return;
    const { error } = await supabaseBrowser().from("service_visits").delete().eq("id", v.id);
    if (error) return toast.error(error.message);
    toast.success("Visit deleted");
    qc.invalidateQueries({ queryKey: ["service"] });
  }

  const warrantyTill = (years: number | null) => (years ? `${years} years · till ${date(addMonths(s.install_date, years * 12))}` : "—");

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/service/plants" className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All plants
      </Link>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-[-0.025em]">{s.customer_name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {!s.active ? <ToneBadge color="slate">Switched off</ToneBadge> : late ? <ToneBadge color="red">{late} late</ToneBadge> : <ToneBadge color="green">On track</ToneBadge>}
            {s.amc_enabled ? <ToneBadge color="violet">AMC</ToneBadge> : null}
            <span className="text-xs text-muted-foreground">
              {s.kwp ? `${Number(s.kwp)} kW · ` : ""}installed {date(s.install_date)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {s.phone ? (
            <>
              <Button asChild variant="outline" size="sm">
                <a href={`tel:${s.phone}`}>
                  <Phone /> Call
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href={waHref(s.phone, `Namaste ${s.customer_name} ji, this is Genius Solar Services.`)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            </>
          ) : null}
          {canEdit ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil /> Edit
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="ghost" className="size-8" aria-label="More">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void patchSite({ active: !s.active }, s.active ? "Switched off: no more visit reminders" : "Switched on")}>
                    <Power /> {s.active ? "Switch off" : "Switch on"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void removeSite()}>
                    <Trash2 /> Delete plant
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="order-2 lg:order-1">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Visits</h2>
            {canEdit ? (
              <Button size="sm" variant="outline" onClick={() => setDlg({ mode: "new", visit: null })}>
                <Plus /> Add visit
              </Button>
            ) : null}
          </div>
          {free.length ? (
            <div className="mb-3 rounded-xl border bg-card px-3 py-2.5 shadow-card">
              <div className="flex items-center justify-between text-xs">
                <span>
                  Free service: <b>{freeDone}</b> of {free.length} done
                </span>
                <span className="text-muted-foreground">every {s.visit_every_months} months</span>
              </div>
              <Progress value={(freeDone / free.length) * 100} className="mt-2 h-1.5" />
            </div>
          ) : null}
          {visits.isPending ? (
            <Skeleton className="h-60" />
          ) : visits.isError ? (
            <p className="text-sm text-destructive">Could not load visits: {visits.error.message}</p>
          ) : !list.length ? (
            <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">No visits planned. Edit the plant to set free visits, or add a visit.</p>
          ) : (
            <ol className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
              {list.map((v) => {
                const d = daysFromToday(v.due_date);
                return (
                  <li key={v.id} className={cn("flex items-start gap-3 px-3 py-2.5", v.status === "skipped" && "opacity-55")}>
                    <span
                      className={cn(
                        "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                        v.status === "done" ? "bg-emerald-500 text-white" : v.status === "skipped" ? "bg-muted text-muted-foreground" : d < 0 ? "bg-rose-500 text-white" : "bg-muted text-foreground",
                      )}
                    >
                      {v.status === "done" ? <Check className="size-3.5" /> : (v.visit_no ?? "+")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {visitTitle(v)}
                        <span className="font-normal text-muted-foreground"> · due {date(v.due_date)}</span>
                      </p>
                      <p className="text-xs">
                        {v.status === "done" ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Done {date(v.done_date)}
                            {v.technician ? ` by ${v.technician}` : ""}
                          </span>
                        ) : v.status === "skipped" ? (
                          <span className="text-muted-foreground">Skipped</span>
                        ) : (
                          <span className={d < 0 ? "font-medium text-destructive" : "text-muted-foreground"}>{dueText(v.due_date)}</span>
                        )}
                        {Number(v.charge) ? <span className="text-muted-foreground"> · charged {inr(Number(v.charge))}</span> : null}
                      </p>
                      {v.notes ? <p className="mt-0.5 text-xs whitespace-pre-line text-muted-foreground">{v.notes}</p> : null}
                    </div>
                    {canEdit ? (
                      <div className="flex shrink-0 items-center gap-1">
                        {v.status === "pending" ? (
                          <Button size="sm" variant="outline" className="h-7" onClick={() => setDlg({ mode: "done", visit: v })}>
                            <Check /> Done
                          </Button>
                        ) : null}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" className="size-7" aria-label="Visit actions">
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setDlg({ mode: "edit", visit: v })}>
                              <Pencil /> Edit
                            </DropdownMenuItem>
                            {v.status === "pending" ? (
                              <DropdownMenuItem onSelect={() => void setVisit(v, { status: "skipped" }, `${visitTitle(v)} skipped`, { status: "pending" })}>
                                <SkipForward /> Skip
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onSelect={() =>
                                  void setVisit(v, { status: "pending" }, `${visitTitle(v)} is to do again`, { status: v.status, done_date: v.done_date, technician: v.technician })
                                }
                              >
                                <RotateCcw /> Mark as to do
                              </DropdownMenuItem>
                            )}
                            {v.kind !== "scheduled" ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onSelect={() => void removeVisit(v)}>
                                  <Trash2 /> Delete
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <aside className="order-1 space-y-3 lg:order-2">
          <div className="rounded-xl border bg-card p-3 shadow-card">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
              <Info k="Mobile" v={s.phone ? phoneDisplay(s.phone) : "—"} />
              <Info k="Address" v={[s.address, s.city].filter(Boolean).join(", ") || "—"} />
              <Info k="Installed" v={date(s.install_date)} />
              <Info k="Size" v={s.kwp ? `${Number(s.kwp)} kW` : "—"} />
              <Info k="Panels" v={[s.panel_count ? `${s.panel_count} nos` : "", s.panel_brand].filter(Boolean).join(" · ") || "—"} />
              <Info k="Inverter" v={s.inverter_brand ?? "—"} />
              <Info k="Panel warranty" v={warrantyTill(s.panel_warranty_years)} />
              <Info k="Inverter warranty" v={warrantyTill(s.inverter_warranty_years)} />
              <Info k="Free service" v={s.free_visits ? `${s.free_visits} visits, every ${s.visit_every_months} months` : "None"} />
            </dl>
          </div>
          {s.amc_enabled ? (
            <div className="rounded-xl border bg-card p-3 shadow-card">
              <p className="mb-1.5 text-sm font-semibold">AMC contract</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                <Info k="Period" v={`${date(s.amc_start)} to ${date(s.amc_end)}`} />
                <Info k="Cleaning" v={s.amc_frequency ?? "—"} />
                <Info k="Amount" v={s.amc_amount != null ? inr(Number(s.amc_amount)) : "—"} />
              </dl>
              {s.amc_end && daysFromToday(s.amc_end) < 0 ? <p className="mt-2 text-xs font-medium text-destructive">Ended {date(s.amc_end)}: time to renew.</p> : null}
            </div>
          ) : null}
          {s.project_id ? (
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href={`/projects/${s.project_id}`}>
                <HardHat /> Open the installation project
              </Link>
            </Button>
          ) : null}
          {s.notes ? <p className="rounded-xl border bg-card p-3 text-sm whitespace-pre-line shadow-card">{s.notes}</p> : null}
        </aside>
      </div>

      {editOpen ? <SiteDialog site={s} onClose={() => setEditOpen(false)} /> : null}
      {dlg ? <VisitDialog mode={dlg.mode} siteId={s.id} siteName={s.customer_name} visit={dlg.visit} onClose={() => setDlg(null)} /> : null}
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="min-w-0 text-right text-[13px] font-medium break-words">{v}</dd>
    </>
  );
}
