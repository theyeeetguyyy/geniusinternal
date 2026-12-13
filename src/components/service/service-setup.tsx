"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/lib/access";
import { useServiceLists, type ServiceLists } from "@/lib/queries/service";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ServiceTabs } from "./service-due";

export function ServiceSetup() {
  const lists = useServiceLists();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Service" description="Lists and the default free-service plan." />
      <ServiceTabs />
      {lists.isPending ? <Skeleton className="h-72" /> : lists.isError ? <p className="text-sm text-destructive">{lists.error.message}</p> : <Editor key={JSON.stringify(lists.data)} initial={lists.data} />}
    </div>
  );
}

function Editor({ initial }: { initial: ServiceLists }) {
  const qc = useQueryClient();
  const access = useAccess();
  const canEdit = access.can("service.manage");
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  async function save() {
    const every = Math.round(Number(v.visitEveryMonths));
    const count = Math.round(Number(v.freeVisits));
    if (!(every >= 1 && every <= 24)) return toast.error("A visit every 1 to 24 months.");
    if (!(count >= 0 && count <= 60)) return toast.error("Free visits: 0 to 60.");
    setBusy(true);
    const value = { ...v, visitEveryMonths: every, freeVisits: count };
    const { data, error } = await supabaseBrowser().from("app_settings").update({ value }).eq("key", "service").select("key");
    setBusy(false);
    if (error) return toast.error(error.message);
    if (!data?.length) return toast.error("Not saved: you need the Manage service permission.");
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["service", "lists"] });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <ListCard title="Technicians" hint="Suggested when a visit is marked done. Team members are suggested too." items={v.technicians} onChange={(technicians) => setV({ ...v, technicians })} disabled={!canEdit} />
        <ListCard title="Panel brands" items={v.panelBrands} onChange={(panelBrands) => setV({ ...v, panelBrands })} disabled={!canEdit} />
        <ListCard title="Inverter brands" items={v.inverterBrands} onChange={(inverterBrands) => setV({ ...v, inverterBrands })} disabled={!canEdit} />
      </div>
      <div className="rounded-xl border bg-card p-3 shadow-card">
        <p className="text-sm font-semibold">Default free-service plan for new plants</p>
        <p className="text-xs text-muted-foreground">Each plant can have its own plan. Changing this does not change plants already added.</p>
        <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">A visit every (months)</Label>
            <Input inputMode="numeric" disabled={!canEdit} value={String(v.visitEveryMonths)} onChange={(e) => setV({ ...v, visitEveryMonths: Number(e.target.value.replace(/\D/g, "")) })} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Number of free visits</Label>
            <Input inputMode="numeric" disabled={!canEdit} value={String(v.freeVisits)} onChange={(e) => setV({ ...v, freeVisits: Number(e.target.value.replace(/\D/g, "")) })} className="h-8" />
          </div>
        </div>
      </div>
      {canEdit ? (
        <Button onClick={() => void save()} disabled={busy || !dirty}>
          {busy ? <Spinner /> : null} Save
        </Button>
      ) : null}
    </div>
  );
}

function ListCard({ title, hint, items, onChange, disabled }: { title: string; hint?: string; items: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [text, setText] = useState("");
  function add() {
    const t = text.replace(/\s+/g, " ").trim();
    if (!t) return;
    if (items.some((x) => x.toLowerCase() === t.toLowerCase())) return toast.error(`${t} is already in the list.`);
    onChange([...items, t]);
    setText("");
  }
  return (
    <div className="rounded-xl border bg-card p-3 shadow-card">
      <p className="text-sm font-semibold">{title}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.length ? (
          items.map((x) => (
            <span key={x} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pr-1 pl-2.5 text-xs">
              {x}
              {!disabled ? (
                <button type="button" aria-label={`Remove ${x}`} className="rounded-full p-0.5 hover:bg-muted" onClick={() => onChange(items.filter((i) => i !== x))}>
                  <X className="size-3" />
                </button>
              ) : null}
            </span>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">None yet</span>
        )}
      </div>
      {!disabled ? (
        <div className="mt-2 flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} placeholder="Add…" className="h-8" />
          <Button size="icon" variant="outline" className="size-8 shrink-0" onClick={add} aria-label="Add">
            <Plus />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
