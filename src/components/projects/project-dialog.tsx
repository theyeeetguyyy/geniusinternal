"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { usePeople } from "@/lib/queries/lookups";
import type { Project } from "@/lib/queries/projects";
import { supabaseBrowser } from "@/lib/supabase/client";

export const STATUS_LABEL: Record<string, string> = { active: "Active", on_hold: "On hold", completed: "Completed", cancelled: "Cancelled" };
export const STATUS_TONE: Record<string, string> = { active: "blue", on_hold: "amber", completed: "green", cancelled: "red" };

/** Create a project by hand, or edit an existing one's basics. */
export function ProjectDialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const people = usePeople();
  const [f, setF] = useState({
    client_name: project?.client_name ?? "",
    client_phone: project?.client_phone ?? "",
    address: project?.address ?? "",
    city: project?.city ?? "Indore",
    kwp: project?.kwp != null ? String(project.kwp) : "",
    contract_value: project ? String(project.contract_value) : "",
    manager_id: project?.manager_id ?? "",
    start_date: project?.start_date ?? new Date().toISOString().slice(0, 10),
  });
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!f.client_name.trim()) return toast.error("Enter the client's name.");
    setBusy(true);
    const kwp = f.kwp ? Number(f.kwp) : null;
    const row = {
      client_name: f.client_name.trim(),
      name: `${f.client_name.trim()}${kwp ? ` · ${kwp} kWp` : ""}`,
      client_phone: f.client_phone.trim() || null,
      address: f.address.trim() || null,
      city: f.city.trim() || null,
      kwp,
      contract_value: Number(f.contract_value || 0),
      manager_id: f.manager_id || null,
      start_date: f.start_date,
    };
    const sb = supabaseBrowser();
    const res = project ? await sb.from("projects").update(row).eq("id", project.id).select("id").single() : await sb.from("projects").insert(row).select("id").single();
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    toast.success(project ? "Project saved" : "Project started");
    qc.invalidateQueries({ queryKey: ["projects"] });
    onClose();
    if (!project) router.push(`/projects/${res.data.id}`);
  }

  const F = (k: keyof typeof f, label: string, opts: { span?: boolean; type?: string; num?: boolean } = {}) => (
    <div className={opts.span ? "col-span-2 space-y-1" : "space-y-1"}>
      <Label className="text-xs">{label}</Label>
      <Input
        type={opts.type}
        inputMode={opts.num ? "decimal" : undefined}
        value={f[k]}
        onChange={(e) => setF({ ...f, [k]: opts.num ? e.target.value.replace(/[^\d.]/g, "") : e.target.value })}
        className="h-8"
      />
    </div>
  );

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={project ? `Edit ${project.code}` : "New project"} description={project ? undefined : "Usually projects start from an accepted quote. Use this for jobs without one."}>
      <div className="grid grid-cols-2 gap-3 pt-1">
        {F("client_name", "Client name", { span: true })}
        {F("client_phone", "Phone")}
        {F("city", "City")}
        {F("address", "Address", { span: true })}
        {F("kwp", "System size (kWp)", { num: true })}
        {F("contract_value", "Contract value ₹", { num: true })}
        {F("start_date", "Start date", { type: "date" })}
        <div className="space-y-1">
          <Label className="text-xs">Project manager</Label>
          <Select value={f.manager_id} onValueChange={(v) => setF({ ...f, manager_id: v })}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose" />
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
        </div>
        <Button className="col-span-2" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} {project ? "Save" : "Start project"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
