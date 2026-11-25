"use client";

import { AlertTriangle, ArrowRight, Check, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { startCall } from "@/components/calls/call-store";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { normalizePhone, phoneDisplay } from "@/lib/format";
import { checkPhone, useCreateLead, type PhoneCheck } from "@/lib/queries/leads";
import { supabaseBrowser } from "@/lib/supabase/client";
import { usePeople, useSources } from "@/lib/queries/lookups";

const SEGMENTS = [
  { v: "residential", l: "Home" },
  { v: "society", l: "Society" },
  { v: "commercial", l: "Shop / office" },
  { v: "industrial", l: "Factory" },
  { v: "institutional", l: "School / hospital" },
];

export function QuickAddLead({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange} title="New lead" description="Phone first: we check for duplicates as you type.">
      {open ? <QuickAddForm onDone={() => onOpenChange(false)} /> : null}
    </ResponsiveModal>
  );
}

function QuickAddForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const access = useAccess();
  const sources = useSources();
  const people = usePeople();
  const create = useCreateLead();

  const [phone, setPhone] = useState("");
  const [checked, setChecked] = useState<{ phone: string; result: PhoneCheck } | null>(null);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Indore");
  const [bill, setBill] = useState("");
  const [segment, setSegment] = useState("residential");
  const [source, setSource] = useState<string>("");
  const [notes, setNotes] = useState("");
  // Callers own what they add; supervisors give it to the least busy caller by default.
  const [owner, setOwner] = useState<string>(access.profile.takes_calls ? access.userId : "auto");

  const normalized = normalizePhone(phone);
  const validPhone = /^\+91[6-9]\d{9}$/.test(normalized) || /^\+\d{10,15}$/.test(normalized);

  const check = validPhone && checked?.phone === normalized ? checked.result : null;

  useEffect(() => {
    if (!validPhone) return;
    let alive = true;
    const t = setTimeout(() => {
      checkPhone(normalized)
        .then((r) => {
          if (alive) setChecked({ phone: normalized, result: r });
        })
        .catch(() => undefined);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [normalized, validPhone]);

  const duplicate = check?.exists;
  const canSave = validPhone && name.trim().length > 1 && !duplicate && !create.isPending;

  async function save(thenCall: boolean) {
    if (!canSave) return;
    try {
      let assignee: string | null = owner;
      if (owner === "pool") assignee = null;
      if (owner === "auto") {
        const { data } = await supabaseBrowser().rpc("least_busy_caller");
        assignee = (data as string | null) ?? null;
      }
      const lead = await create.mutateAsync({
        name: name.trim(),
        phone: normalized,
        area: area.trim() || null,
        city: city.trim() || "Indore",
        monthly_bill: bill ? Number(bill) : null,
        segment,
        source_id: source || null,
        notes: notes.trim() || null,
        assigned_to: assignee,
      });
      toast.success(`${lead.name} added`);
      onDone();
      if (thenCall && assignee === access.userId) startCall({ leadId: lead.id, name: lead.name, phone: normalized, source: "lead" });
      router.push(`/leads/${lead.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <form
      className="space-y-4 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="ql-phone">Mobile number</Label>
        <Input
          id="ql-phone"
          type="tel"
          inputMode="tel"
          autoFocus
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="98260 12345"
          className="h-11 text-base tabular"
        />
        {duplicate ? (
          <div className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
            <div>
              <p className="font-medium">
                Already in the system{check?.name ? `: ${check.name}` : ""} ({check?.stage ?? check?.status})
              </p>
              <p className="text-muted-foreground">Owned by {check?.owner ?? "nobody"}.</p>
              {check?.visible && check.id ? (
                <Link href={`/leads/${check.id}`} onClick={onDone} className="mt-1 inline-flex items-center gap-1 font-medium underline underline-offset-4">
                  Open lead <ArrowRight className="size-3.5" />
                </Link>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">Ask your manager if it should be moved to you.</p>
              )}
            </div>
          </div>
        ) : validPhone && check && !check.exists ? (
          <p className="flex items-center gap-1 text-xs text-leaf">
            <Check className="size-3.5" /> New number · {phoneDisplay(normalized)}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ql-name">Name</Label>
        <Input id="ql-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ramesh Verma" className="h-11" autoComplete="off" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ql-area">Area</Label>
          <Input id="ql-area" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Vijay Nagar" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ql-city">City</Label>
          <Input id="ql-city" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ql-bill">Monthly bill (₹)</Label>
          <Input id="ql-bill" inputMode="numeric" value={bill} onChange={(e) => setBill(e.target.value.replace(/\D/g, ""))} placeholder="3500" className="tabular" />
        </div>
        <div className="space-y-1.5">
          <Label>Type</Label>
          <Select value={segment} onValueChange={setSegment}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SEGMENTS.map((s) => (
                <SelectItem key={s.v} value={s.v}>
                  {s.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Source</Label>
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Where from?" />
            </SelectTrigger>
            <SelectContent>
              {sources.data?.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {access.can("leads.assign") ? (
          <div className="space-y-1.5">
            <Label>Owner</Label>
            <Select value={owner} onValueChange={setOwner}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto: least busy caller</SelectItem>
                <SelectItem value="pool">Unassigned (allot later)</SelectItem>
                {people.data
                  ?.filter((p) => p.active && (p.takes_calls || p.id === access.userId))
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name}
                      {p.id === access.userId ? " (me)" : ""}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ql-notes">Notes</Label>
        <Textarea id="ql-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything useful: roof, timing, who referred…" className="min-h-16" />
      </div>

      <div className="flex gap-2 pt-1">
        <Button type="submit" variant={access.profile.takes_calls ? "outline" : "default"} className="h-11 flex-1" disabled={!canSave}>
          {create.isPending ? <Spinner /> : <UserPlus />} Save lead
        </Button>
        {access.profile.takes_calls ? (
          <Button type="button" className="h-11 flex-1 bg-leaf text-white hover:bg-leaf/90" disabled={!canSave} onClick={() => void save(true)}>
            Save and call
          </Button>
        ) : null}
      </div>
    </form>
  );
}
