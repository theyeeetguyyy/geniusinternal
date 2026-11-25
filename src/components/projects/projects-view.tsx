"use client";

import { HardHat, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ToneBadge } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { ProjectDialog } from "@/components/projects/project-dialog";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { inrShort, relative } from "@/lib/format";
import { useProjectStages, useProjects, useReceived } from "@/lib/queries/projects";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

const SUBSIDY: Record<string, { l: string; c: string }> = {
  not_applicable: { l: "No subsidy", c: "slate" },
  pending: { l: "Subsidy pending", c: "amber" },
  applied: { l: "Subsidy applied", c: "blue" },
  received: { l: "Subsidy received", c: "green" },
};

export function ProjectsView() {
  const [status, setStatus] = useState("active");
  const projects = useProjects(status);
  const stages = useProjectStages();
  const received = useReceived();
  const access = useAccess();
  const [newOpen, setNewOpen] = useState(false);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Projects"
        description="After the customer says yes: paperwork, DISCOM, installation, net meter and subsidy."
        actions={
          <>
          {access.canAny("projects.create", "projects.manage") ? (
            <Button onClick={() => setNewOpen(true)}>
              <Plus /> New project
            </Button>
          ) : null}
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="on_hold">On hold</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          </>
        }
      />
      {projects.isPending ? (
        <Skeleton className="h-80" />
      ) : !projects.data?.length ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HardHat />
            </EmptyMedia>
            <EmptyTitle>No projects here</EmptyTitle>
            <EmptyDescription>Open an accepted quote and choose &ldquo;Customer said yes: start project&rdquo;.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex gap-3">
            {(stages.data ?? []).map((s) => {
              const items = projects.data.filter((p) => p.stage_id === s.id);
              if (status !== "active" && !items.length) return null;
              return (
                <div key={s.id} className="flex w-[268px] shrink-0 flex-col rounded-xl border bg-muted/40">
                  <div className="flex items-center gap-2 px-3 pt-3 pb-2">
                    <span className={cn("size-2 rounded-full", tone(s.color).dot)} />
                    <span className="truncate text-sm font-semibold">{s.name}</span>
                    <span className="tabular ml-auto text-xs text-muted-foreground">{items.length}</span>
                  </div>
                  <div className="flex min-h-24 flex-col gap-2 px-2 pb-2">
                    {items.map((p) => {
                      const got = received.data?.get(p.id) ?? 0;
                      const due = Number(p.contract_value) - got;
                      const sub = SUBSIDY[p.subsidy_status] ?? SUBSIDY.pending!;
                      return (
                        <Link key={p.id} href={`/projects/${p.id}`} className="rounded-lg border bg-card p-2.5 shadow-card transition-shadow hover:shadow-pop">
                          <p className="font-mono text-[11px] text-muted-foreground">{p.code}</p>
                          <p className="truncate text-sm font-medium">{p.client_name}</p>
                          <p className="tabular text-xs text-muted-foreground">
                            {p.kwp ? `${Number(p.kwp)} kWp · ` : ""}
                            {inrShort(p.contract_value)}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <ToneBadge color={sub.c}>{sub.l}</ToneBadge>
                            {due > 0 ? <span className="tabular text-[11px] text-destructive">{inrShort(due)} due</span> : null}
                          </div>
                          <p className="mt-1 text-[11px] text-muted-foreground">Updated {relative(p.updated_at)}</p>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {newOpen ? <ProjectDialog project={null} onClose={() => setNewOpen(false)} /> : null}
    </div>
  );
}
