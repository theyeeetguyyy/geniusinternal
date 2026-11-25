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

export function PaymentDialog({ projectId, onClose }: { projectId?: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [project, setProject] = useState(projectId ?? "");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("upi");
  const [reference, setReference] = useState("");
  const [milestone, setMilestone] = useState("");
  const [date, setDate] = useState(istToday());
  const [busy, setBusy] = useState(false);
  const projects = useQuery({
    queryKey: ["projects", "lite"],
    enabled: !projectId,
    queryFn: async () => {
      const { data } = await supabaseBrowser().from("projects").select("id, code, client_name, lead_id").neq("status", "cancelled").order("created_at", { ascending: false }).limit(200);
      return data ?? [];
    },
  });

  async function save() {
    if (!project || !Number(amount)) return toast.error("Choose the project and enter the amount.");
    setBusy(true);
    const { error } = await supabaseBrowser()
      .from("payments")
      .insert({ project_id: project, amount: Number(amount), mode, reference: reference.trim() || null, milestone: milestone.trim() || null, received_on: date });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Payment recorded. Accounts will verify it.");
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["accounts"] });
    onClose();
  }

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Record a payment" description="Money received from the customer.">
      <div className="grid grid-cols-2 gap-3 pt-1">
        {!projectId ? (
          <div className="col-span-2 space-y-1">
            <Label className="text-xs">Project</Label>
            <Select value={project} onValueChange={setProject}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose project" />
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
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className="tabular" autoFocus />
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
        <Button className="col-span-2 h-11" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Save payment
        </Button>
      </div>
    </ResponsiveModal>
  );
}
