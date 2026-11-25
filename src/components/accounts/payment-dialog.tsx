"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { istToday } from "@/lib/format";
import { PAYMENT_MODES } from "@/lib/queries/projects";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Payment = Tables<"payments">;

/** Projects to pick from in payment and expense forms. */
export function useProjectsLite(enabled = true) {
  return useQuery({
    queryKey: ["projects", "lite"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("projects")
        .select("id, code, client_name, lead_id")
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
}

/** Record a new payment, or edit one (pass `payment`). */
export function PaymentDialog({ projectId, payment, onClose }: { projectId?: string; payment?: Payment; onClose: () => void }) {
  const qc = useQueryClient();
  const [project, setProject] = useState(payment?.project_id ?? projectId ?? "");
  const [amount, setAmount] = useState(payment ? String(payment.amount) : "");
  const [mode, setMode] = useState(payment?.mode ?? "upi");
  const [reference, setReference] = useState(payment?.reference ?? "");
  const [milestone, setMilestone] = useState(payment?.milestone ?? "");
  const [notes, setNotes] = useState(payment?.notes ?? "");
  const [date, setDate] = useState(payment?.received_on ?? istToday());
  const [busy, setBusy] = useState(false);
  const pickProject = !projectId;
  const projects = useProjectsLite(pickProject);

  async function save() {
    if (!project || !(Number(amount) > 0)) return toast.error("Choose the project and enter the amount.");
    setBusy(true);
    const row = {
      project_id: project,
      amount: Number(amount),
      mode,
      reference: reference.trim() || null,
      milestone: milestone.trim() || null,
      notes: notes.trim() || null,
      received_on: date,
    };
    const sb = supabaseBrowser();
    const res = payment ? await sb.from("payments").update(row).eq("id", payment.id).select("id") : await sb.from("payments").insert(row).select("id");
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    if (!res.data.length) return toast.error("This payment is verified. Only accounts can change it now.");
    toast.success(payment ? "Payment saved" : "Payment recorded. Accounts will verify it.");
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["accounts"] });
    qc.invalidateQueries({ queryKey: ["leads"] });
    onClose();
  }

  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={payment ? "Edit payment" : "Record a payment"}
      description={payment ? undefined : "Money received from the customer."}
    >
      <div className="grid grid-cols-2 gap-3 pt-1">
        {pickProject ? (
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Project</Label>
            <Select value={project} onValueChange={setProject}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={projects.isPending ? "Loading…" : "Choose project"} />
              </SelectTrigger>
              <SelectContent>
                {projects.data?.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} · {p.client_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label className="text-xs">Amount ₹</Label>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className="tabular" autoFocus={!payment} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Mode</Label>
          <Select value={mode} onValueChange={setMode}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_MODES.map((m) => (
                <SelectItem key={m.v} value={m.v}>
                  {m.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Received on</Label>
          <Input type="date" value={date} max={istToday()} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">For stage</Label>
          <Input value={milestone} onChange={(e) => setMilestone(e.target.value)} placeholder="Booking, dispatch…" />
        </div>
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">Reference (UTR / cheque no.)</Label>
          <Input value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">Note (optional)</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <Button className="col-span-2 h-10" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} {payment ? "Save" : "Save payment"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
