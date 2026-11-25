"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { DueLabel, OwnerChip, TempBadge } from "@/components/badges";
import { Chip } from "@/components/calls/call-sheet";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { inr, inrShort, phoneDisplay } from "@/lib/format";
import type { LeadRow } from "@/lib/queries/leads";
import { useLostReasons, useStages } from "@/lib/queries/lookups";
import { supabaseBrowser } from "@/lib/supabase/client";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** Pipeline board. Drag a card to another column to move the stage. */
export function LeadsBoard({ rows }: { rows: LeadRow[] }) {
  const stages = useStages();
  const reasons = useLostReasons();
  const qc = useQueryClient();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [lostFor, setLostFor] = useState<{ leadId: string; stageId: string } | null>(null);

  async function move(leadId: string, stageId: string, lostReason?: string) {
    const prev = qc.getQueriesData({ queryKey: ["leads", "list"] });
    // Optimistic: update every cached list.
    qc.setQueriesData<{ rows: LeadRow[]; count: number }>({ queryKey: ["leads", "list"] }, (d) =>
      d ? { ...d, rows: d.rows.map((r) => (r.id === leadId ? { ...r, stage_id: stageId } : r)) } : d,
    );
    const patch: { stage_id: string; lost_reason?: string } = { stage_id: stageId };
    if (lostReason) patch.lost_reason = lostReason;
    const { error } = await supabaseBrowser().from("leads").update(patch).eq("id", leadId);
    if (error) {
      for (const [k, v] of prev) qc.setQueryData(k, v);
      toast.error(error.message);
    }
    qc.invalidateQueries({ queryKey: ["leads"] });
  }

  const columns = stages.data ?? [];

  return (
    <>
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-3" style={{ minWidth: columns.length * 272 }}>
          {columns.map((s) => {
            const items = rows.filter((r) => r.stage_id === s.id);
            const value = items.reduce((a, r) => a + (r.expected_value ?? 0), 0);
            return (
              <div
                key={s.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(s.id);
                }}
                onDragLeave={() => setOver((o) => (o === s.id ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(null);
                  const id = e.dataTransfer.getData("text/lead") || dragId;
                  setDragId(null);
                  if (!id) return;
                  const lead = rows.find((r) => r.id === id);
                  if (!lead || lead.stage_id === s.id) return;
                  if (s.kind === "lost") setLostFor({ leadId: id, stageId: s.id });
                  else void move(id, s.id);
                }}
                className={cn(
                  "flex w-[264px] shrink-0 flex-col rounded-xl border bg-muted/40 transition-colors",
                  over === s.id && "border-sun bg-sun-soft/50",
                )}
              >
                <div className="flex items-center gap-2 px-3 pt-3 pb-2">
                  <span className={cn("size-2 rounded-full", tone(s.color).dot)} />
                  <span className="text-sm font-semibold">{s.name}</span>
                  <span className="tabular ml-auto text-xs text-muted-foreground">
                    {items.length}
                    {value ? ` · ${inrShort(value)}` : ""}
                  </span>
                </div>
                <div className="flex max-h-[calc(100dvh-260px)] min-h-24 flex-col gap-2 overflow-y-auto px-2 pb-2">
                  {items.map((l) => (
                    <Link
                      key={l.id}
                      href={`/leads/${l.id}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/lead", l.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragId(l.id);
                      }}
                      onDragEnd={() => setDragId(null)}
                      className={cn(
                        "rounded-lg border bg-card p-2.5 shadow-card transition-shadow hover:shadow-pop",
                        dragId === l.id && "opacity-50",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-medium">{l.name}</p>
                        <TempBadge value={l.temperature} compact />
                      </div>
                      <p className="tabular truncate text-xs text-muted-foreground">
                        {phoneDisplay(l.phone)}
                        {l.area ? ` · ${l.area}` : ""}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <OwnerChip userId={l.assigned_to} showName={false} />
                        <span className="tabular text-xs text-muted-foreground">
                          {l.expected_value ? inrShort(l.expected_value) : l.monthly_bill ? `Bill ${inr(l.monthly_bill)}` : ""}
                        </span>
                      </div>
                      {l.next_follow_up_at ? <DueLabel at={l.next_follow_up_at} className="mt-1 block text-xs" /> : null}
                    </Link>
                  ))}
                  {items.length === 0 ? <p className="py-6 text-center text-xs text-muted-foreground">Drop leads here</p> : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ResponsiveModal open={!!lostFor} onOpenChange={(o) => !o && setLostFor(null)} title="Why was this lead lost?">
        <div className="flex flex-wrap gap-1.5 pt-1">
          {reasons.data?.map((r) => (
            <Chip
              key={r.id}
              onClick={() => {
                if (lostFor) void move(lostFor.leadId, lostFor.stageId, r.label);
                setLostFor(null);
              }}
            >
              {r.label}
            </Chip>
          ))}
        </div>
        <Button variant="ghost" className="mt-4 w-full" onClick={() => setLostFor(null)}>
          Cancel
        </Button>
      </ResponsiveModal>
    </>
  );
}
