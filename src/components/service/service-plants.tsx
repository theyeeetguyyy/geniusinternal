"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Phone, Plus, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccess } from "@/lib/access";
import { date, phoneDisplay } from "@/lib/format";
import { daysFromToday, dueText, useServiceOverview, visitTitle, type ServiceOverview, type ServiceSite } from "@/lib/queries/service";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ServiceTabs } from "./service-due";
import { SiteDialog } from "./site-dialog";

const FILTERS = [
  { v: "active", l: "Active plants" },
  { v: "late", l: "With late visits" },
  { v: "amc", l: "AMC contracts" },
  { v: "off", l: "Switched off" },
  { v: "all", l: "All plants" },
];

export function ServicePlants() {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const canEdit = access.can("service.manage");
  const overview = useServiceOverview();
  const [filter, setFilter] = useState("active");
  const [editing, setEditing] = useState<ServiceOverview | "new" | null>(null);

  const rows = useMemo(() => {
    const all = overview.data ?? [];
    switch (filter) {
      case "active":
        return all.filter((s) => s.active);
      case "late":
        return all.filter((s) => s.active && Number(s.overdue_count) > 0);
      case "amc":
        return all.filter((s) => s.amc_enabled);
      case "off":
        return all.filter((s) => !s.active);
      default:
        return all;
    }
  }, [overview.data, filter]);

  async function toggle(s: ServiceOverview) {
    const { error } = await supabaseBrowser().from("service_sites").update({ active: !s.active }).eq("id", s.id!);
    if (error) return toast.error(error.message);
    toast.success(s.active ? "Switched off: no more visit reminders" : "Switched on");
    qc.invalidateQueries({ queryKey: ["service"] });
  }
  async function remove(s: ServiceOverview) {
    if (!(await confirm({ title: `Delete ${s.customer_name}?`, description: "The plant and its whole visit history go. To stop reminders but keep history, switch it off instead.", confirmText: "Delete", destructive: true }))) return;
    const { error } = await supabaseBrowser().from("service_sites").delete().eq("id", s.id!);
    if (error) return toast.error(error.message);
    toast.success("Plant deleted");
    qc.invalidateQueries({ queryKey: ["service"] });
  }

  const columns: Column<ServiceOverview>[] = [
    {
      key: "name",
      header: "Customer",
      sort: (s) => s.customer_name?.toLowerCase(),
      csv: (s) => s.customer_name,
      cell: (s) => (
        <div className={cn("min-w-0", !s.active && "opacity-50")}>
          <p className="truncate font-medium">{s.customer_name}</p>
          <p className="max-w-[280px] truncate text-xs text-muted-foreground">{s.address ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Mobile",
      sort: (s) => s.phone,
      cell: (s) =>
        s.phone ? (
          <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 whitespace-nowrap hover:underline" onClick={(e) => e.stopPropagation()}>
            <Phone className="size-3" /> {phoneDisplay(s.phone)}
          </a>
        ) : (
          "—"
        ),
    },
    { key: "kw", header: "Size", hide: "sm", align: "right", sort: (s) => Number(s.kwp ?? 0), csv: (s) => s.kwp, cell: (s) => (s.kwp ? `${Number(s.kwp)} kW` : "—") },
    { key: "installed", header: "Installed", hide: "md", sort: (s) => s.install_date, csv: (s) => s.install_date, cell: (s) => <span className="whitespace-nowrap">{date(s.install_date)}</span> },
    {
      key: "next",
      header: "Next visit",
      sort: (s) => s.next_due ?? "9999",
      csv: (s) => s.next_due,
      cell: (s) =>
        s.next_due ? (
          <div className="whitespace-nowrap">
            <p className="text-xs font-medium">
              {visitTitle({ kind: s.next_kind, visit_no: s.next_visit_no })} · {date(s.next_due)}
            </p>
            <p className={cn("text-xs", daysFromToday(s.next_due) < 0 ? "text-destructive" : "text-muted-foreground")}>{dueText(s.next_due)}</p>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">All visits done</span>
        ),
    },
    {
      key: "done",
      header: "Done",
      hide: "lg",
      align: "right",
      sort: (s) => Number(s.done_count ?? 0),
      csv: (s) => s.done_count,
      cell: (s) => (
        <span className="tabular text-xs">
          {Number(s.done_count ?? 0)} / {Number(s.done_count ?? 0) + Number(s.pending_count ?? 0)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      hide: "sm",
      sort: (s) => Number(s.overdue_count ?? 0),
      csv: (s) => (Number(s.overdue_count) ? `${s.overdue_count} late` : "ok"),
      cell: (s) => (
        <div className="flex flex-wrap gap-1">
          {!s.active ? <ToneBadge color="slate">Switched off</ToneBadge> : Number(s.overdue_count) ? <ToneBadge color="red">{s.overdue_count} late</ToneBadge> : <ToneBadge color="green">On track</ToneBadge>}
          {s.amc_enabled ? <ToneBadge color="violet">AMC</ToneBadge> : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Service"
        description="Every plant we look after, with its next visit."
        actions={
          canEdit ? (
            <Button onClick={() => setEditing("new")}>
              <Plus /> Add plant
            </Button>
          ) : null
        }
      />
      <ServiceTabs />
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(s) => s.id!}
        loading={overview.isPending}
        search={(s) => s.search ?? `${s.customer_name} ${s.phone ?? ""} ${s.address ?? ""}`}
        searchPlaceholder="Name, mobile, address, brand"
        exportName="service-plants"
        initialSort={{ key: "next", dir: 1 }}
        onRowClick={(s) => router.push(`/service/${s.id}`)}
        toolbar={
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((x) => (
                <SelectItem key={x.v} value={x.v}>
                  {x.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        rowMenu={
          canEdit
            ? (s) => (
                <>
                  <DropdownMenuItem onSelect={() => setEditing(s)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void toggle(s)}>
                    <Power /> {s.active ? "Switch off" : "Switch on"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void remove(s)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              )
            : undefined
        }
        empty={filter === "active" ? "No plants yet. Add the plants you installed, or add one from a completed project." : "No plants match this filter."}
      />
      {editing ? <SiteDialog site={editing === "new" ? null : (editing as unknown as ServiceSite)} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
