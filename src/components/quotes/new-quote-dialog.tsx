"use client";

import { useQuery } from "@tanstack/react-query";
import { FilePlus2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/lib/access";
import { inr, phoneDisplay } from "@/lib/format";
import { byKind, inverterFromProduct, moduleFromProduct, useCatalogue } from "@/lib/queries/products";
import { useCreateQuote, useDocSettings, useTemplates } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Average units per kWp per month in Indore (1,459 a year). */
const UNITS_PER_KW_MONTH = 1459 / 12;

export function NewQuoteDialog({ open, onOpenChange, leadId }: { open: boolean; onOpenChange: (o: boolean) => void; leadId?: string | null }) {
  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange} title="New quote" description="Fill the basics. Everything else can be changed in the editor." className="sm:max-w-xl">
      {open ? <Form leadId={leadId ?? null} onDone={() => onOpenChange(false)} /> : null}
    </ResponsiveModal>
  );
}

function Form({ leadId, onDone }: { leadId: string | null; onDone: () => void }) {
  const router = useRouter();
  const { profile } = useAccess();
  const templates = useTemplates();
  const catalogue = useCatalogue();
  const settings = useDocSettings();
  const create = useCreateQuote();

  const lead = useQuery({
    queryKey: ["leads", "one", leadId],
    enabled: Boolean(leadId),
    queryFn: async () => {
      const { data } = await supabaseBrowser().from("leads").select("*").eq("id", leadId!).maybeSingle();
      return data;
    },
  });

  const panels = byKind(catalogue.data, "panel");
  const inverters = byKind(catalogue.data, "inverter");
  const defaultTemplate = templates.data?.find((t) => t.is_default) ?? templates.data?.[0];

  const [templateId, setTemplateId] = useState<string>("");
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [bill, setBill] = useState<string | null>(null);
  const [panelId, setPanelId] = useState<string>("");
  const [count, setCount] = useState<string>("");
  const [inverterId, setInverterId] = useState<string>("");
  const [price, setPrice] = useState<string>("");

  // Values from the lead until the person edits them.
  const L = lead.data;
  const vName = name ?? L?.name ?? "";
  const vPhone = phone ?? (L?.phone ? phoneDisplay(L.phone) : "");
  const vAddress = address ?? [L?.address, L?.area, L?.city].filter(Boolean).join(", ");
  const vBill = bill ?? (L?.monthly_bill ? String(L.monthly_bill) : "");
  const panel = panels.find((p) => p.id === panelId) ?? panels[0];
  const watt = Number((panel?.specs as Record<string, unknown> | undefined)?.watt ?? 600);

  // Suggested size: from the lead's kW, else from the bill (₹8/unit, minus fixed charges).
  const billUnits = vBill ? Math.max(0, (Number(vBill) - 150) / 8) : 0;
  const suggestedKw = L?.required_kw ? Number(L.required_kw) : billUnits ? Math.max(1, billUnits / UNITS_PER_KW_MONTH) : 3;
  const suggestedCount = Math.max(1, Math.ceil((suggestedKw * 1000) / watt));
  const vCount = count || String(suggestedCount);
  const kwp = (Number(vCount) * watt) / 1000;
  const template = templates.data?.find((t) => t.id === templateId) ?? defaultTemplate ?? null;

  async function submit() {
    if (!vName.trim()) return toast.error("Enter the client's name.");
    const inv = inverters.find((p) => p.id === inverterId);
    // "Mr Ramesh Verma" -> salutation "Mr.", name "Ramesh Verma", short "Mr. Verma". No title typed -> none added.
    const SAL: Record<string, string> = { mr: "Mr.", mrs: "Mrs.", ms: "Ms.", dr: "Dr.", shri: "Shri", smt: "Smt." };
    const m = vName.trim().match(/^(mr|mrs|ms|dr|shri|smt)\.?\s+(.+)$/i);
    const salutation = m ? SAL[m[1]!.toLowerCase()]! : "";
    const rest = (m ? m[2]! : vName.trim()).trim();
    const words = rest.split(/\s+/);
    const seed = {
      client: {
        salutation,
        name: rest,
        shortName: salutation ? `${salutation} ${words[words.length - 1]}` : words[0] ?? rest,
        phone: vPhone,
        address: vAddress,
        city: L?.city ?? "Indore",
        monthlyBill: Number(vBill) || 0,
        category: L?.segment === "commercial" || L?.segment === "industrial" ? "Commercial" : L?.segment === "society" ? "Society" : "Residential",
        consumerNo: L?.consumer_no ?? "",
      },
      meta: { preparedBy: profile.full_name, preparedPhone: profile.phone ? phoneDisplay(profile.phone) : "+91 98267 12299", preparedRole: profile.designation ?? "" },
      site: L?.floors ? { floors: L.floors } : {},
      system: {
        module: { ...(panel ? moduleFromProduct(panel) : {}), count: Number(vCount) },
        ...(inv ? { inverter: inverterFromProduct(inv) } : {}),
      },
      pricing: price
        ? {
            items: [
              { label: "{kwp} kWp rooftop solar power plant, turnkey", detail: "Panels, inverter, elevated structure, cabling, protection, installation and commissioning", amount: Number(price) },
              { label: "Net metering and DISCOM work", detail: "Application, inspection and paperwork", amount: 0 },
              { label: "PM Surya Ghar subsidy filing", detail: "Portal registration and follow-up till credit", amount: 0 },
              { label: "5 years free service", detail: "Visits, generation check, breakdown support", amount: 0 },
            ],
          }
        : {},
    };
    try {
      const row = await create.mutateAsync({ template, leadId, seed: seed as never, rules: settings.data?.subsidy });
      toast.success(`Quote ${row.number} created`);
      onDone();
      router.push(`/quotes/${row.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-4 pt-1">
      {L ? (
        <p className="rounded-lg bg-sky-soft px-3 py-2 text-sm">
          For lead <b>{L.name}</b>. Details are filled in from the lead.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Template</Label>
          <Select value={template?.id ?? ""} onValueChange={setTemplateId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Template" />
            </SelectTrigger>
            <SelectContent>
              {templates.data?.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Field label="Client name" value={vName} onChange={setName} placeholder="Mr. Ramesh Verma" span />
        <Field label="Phone" value={vPhone} onChange={setPhone} />
        <Field label="Monthly bill (₹)" value={vBill} onChange={(v) => setBill(v.replace(/\D/g, ""))} />
        <Field label="Address" value={vAddress} onChange={setAddress} span />
      </div>

      <div className="rounded-xl border bg-muted/30 p-3">
        <p className="eyebrow mb-2 flex items-center gap-1">
          <Sparkles className="size-3" /> System
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Panels</Label>
            <Select value={panel?.id ?? ""} onValueChange={setPanelId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose panel" />
              </SelectTrigger>
              <SelectContent>
                {panels.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Number of panels</Label>
            <Input inputMode="numeric" value={vCount} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} />
            <p className="text-xs text-muted-foreground">
              = {kwp.toFixed(2)} kWp{vBill || L?.required_kw ? ` (suggested ${suggestedCount})` : ""}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Inverter</Label>
            <Select value={inverterId} onValueChange={setInverterId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Template default" />
              </SelectTrigger>
              <SelectContent>
                {inverters.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Total price with GST (₹)</Label>
            <Input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 385000" className="tabular" />
            <p className="text-xs text-muted-foreground">{price ? `${inr(Number(price))} · ${inr(Number(price) / (kwp * 1000 || 1))} per watt` : "You can also set it in the editor."}</p>
          </div>
        </div>
      </div>
      <Button className="h-11 w-full" disabled={create.isPending || !vName.trim()} onClick={() => void submit()}>
        {create.isPending ? <Spinner /> : <FilePlus2 />} Create and open editor
      </Button>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, span }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; span?: boolean }) {
  return (
    <div className={span ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
