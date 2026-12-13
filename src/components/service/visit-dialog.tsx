"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { istToday } from "@/lib/format";
import { usePeople } from "@/lib/queries/lookups";
import { VISIT_KINDS, useServiceLists, visitTitle, type ServiceVisit } from "@/lib/queries/service";
import { supabaseBrowser } from "@/lib/supabase/client";

export type VisitDialogMode = "done" | "edit" | "new";

/**
 * One dialog for every visit change:
 *  done: record a visit as done (date, technician, what was done)
 *  edit: change anything on a visit
 *  new : add an extra visit (complaint, AMC, other) to a plant
 */
export function VisitDialog({
  mode,
  siteId,
  siteName,
  visit,
  onClose,
}: {
  mode: VisitDialogMode;
  siteId: string;
  siteName: string;
  visit: ServiceVisit | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const lists = useServiceLists();
  const people = usePeople();
  const listId = useId();
  const [f, setF] = useState({
    kind: visit?.kind ?? "complaint",
    due_date: visit?.due_date ?? istToday(),
    status: mode === "done" ? "done" : (visit?.status ?? "pending"),
    done_date: visit?.done_date ?? istToday(),
    technician: visit?.technician ?? "",
    notes: visit?.notes ?? "",
    charge: visit && Number(visit.charge) ? String(visit.charge) : "",
  });
  const [busy, setBusy] = useState(false);
  const scheduled = (visit?.kind ?? f.kind) === "scheduled";
  const techs = Array.from(new Set([...(lists.data?.technicians ?? []), ...(people.data ?? []).filter((p) => p.active).map((p) => p.full_name)])).filter(Boolean);

  async function save() {
    if (!f.due_date) return toast.error("Choose the due date.");
    if (f.status === "done" && !f.done_date) return toast.error("Choose the date it was done.");
    setBusy(true);
    const row = {
      due_date: f.due_date,
      status: f.status,
      done_date: f.status === "done" ? f.done_date : null,
      technician: f.technician.trim() || null,
      notes: f.notes.trim() || null,
      charge: Number(f.charge || 0),
      ...(scheduled ? {} : { kind: f.kind }),
    };
    const sb = supabaseBrowser();
    const res = visit
      ? await sb.from("service_visits").update(row).eq("id", visit.id)
      : await sb.from("service_visits").insert({ ...row, site_id: siteId, kind: f.kind });
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    toast.success(mode === "done" ? "Visit marked done" : visit ? "Visit saved" : "Visit added");
    qc.invalidateQueries({ queryKey: ["service"] });
    onClose();
  }

  const title = mode === "done" ? `Mark done: ${visit ? visitTitle(visit) : "visit"}` : visit ? `Edit ${visitTitle(visit)}` : "Add a visit";

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={title} description={siteName}>
      <div className="grid grid-cols-2 gap-3 pt-1">
        {!scheduled ? (
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Type of visit</Label>
            <Select value={f.kind} onValueChange={(v) => setF({ ...f, kind: v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VISIT_KINDS.filter((k) => k.v !== "scheduled").map((k) => (
                  <SelectItem key={k.v} value={k.v}>
                    {k.l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        {mode !== "done" ? (
          <>
            <div className="space-y-1">
              <Label className="text-xs">Due on</Label>
              <Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} className="h-8" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Status</Label>
              <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">To do</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                  <SelectItem value="skipped">Skipped</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        ) : null}
        {f.status === "done" ? (
          <div className="space-y-1">
            <Label className="text-xs">Done on</Label>
            <Input type="date" value={f.done_date} max={istToday()} onChange={(e) => setF({ ...f, done_date: e.target.value })} className="h-8" />
          </div>
        ) : null}
        <div className={f.status === "done" ? "space-y-1" : "col-span-2 space-y-1"}>
          <Label className="text-xs">Technician</Label>
          <Input list={listId} value={f.technician} onChange={(e) => setF({ ...f, technician: e.target.value })} placeholder="Pick or type" className="h-8" />
          <datalist id={listId}>
            {techs.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">{f.status === "done" ? "What was done" : "Notes"}</Label>
          <Textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder={f.status === "done" ? "Cleaning, general check-up, inverter reading…" : "Customer's complaint, what to carry…"} />
        </div>
        {!scheduled ? (
          <div className="space-y-1">
            <Label className="text-xs">Charge ₹ (0 if free)</Label>
            <Input inputMode="decimal" value={f.charge} onChange={(e) => setF({ ...f, charge: e.target.value.replace(/[^\d.]/g, "") })} className="h-8" />
          </div>
        ) : null}
        <Button className="col-span-2" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} {mode === "done" ? "Mark done" : visit ? "Save" : "Add visit"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
