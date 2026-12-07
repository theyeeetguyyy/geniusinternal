"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Copy, FilePlus2, LayoutTemplate, Minus, Plus, Search, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/lib/access";
import { inr, inrShort, phoneDisplay } from "@/lib/format";
import { resolveQuote, type QuoteData } from "@/lib/quote/defaults";
import { priceFor } from "@/lib/quote/price-list";
import { byKind, inverterFromProduct, moduleFromProduct, panelWatt, useCatalogue } from "@/lib/queries/products";
import { useCreateQuote, useDocSettings, useQuotes, useTemplates } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { UNITS_PER_KW_MONTH } from "./editor/sections";

/**
 * New quote in one short form: start from a template (or copy an old quote),
 * type the customer, check panels and price, done. Everything else can be
 * changed in the editor.
 */
export function NewQuoteDialog({
  open,
  onOpenChange,
  leadId,
  templateId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  leadId?: string | null;
  templateId?: string | null;
}) {
  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange} title="New quote" description="Pick a starting point, type the customer, check the size and price." className="sm:max-w-xl">
      {open ? <Form leadId={leadId ?? null} presetTemplate={templateId ?? null} onDone={() => onOpenChange(false)} /> : null}
    </ResponsiveModal>
  );
}

const SAL: Record<string, string> = { mr: "Mr.", mrs: "Mrs.", ms: "Ms.", dr: "Dr.", shri: "Shri", smt: "Smt." };

function Form({ leadId, presetTemplate, onDone }: { leadId: string | null; presetTemplate: string | null; onDone: () => void }) {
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

  const [from, setFrom] = useState<"template" | "copy">("template");
  const [templateId, setTemplateId] = useState<string>(presetTemplate ?? "");
  const [copyId, setCopyId] = useState<string>("");
  const [search, setSearch] = useState("");
  const old = useQuotes({ q: search, status: "all", owner: "all" });
  const copySrc = useQuery({
    queryKey: ["quotes", "one", copyId],
    enabled: Boolean(copyId),
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("quotes").select("id, number, template_id, data").eq("id", copyId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [bill, setBill] = useState<string | null>(null);
  const [panelId, setPanelId] = useState<string>("");
  const [count, setCount] = useState<number | null>(null);
  const [wattTyped, setWattTyped] = useState<string | null>(null);
  const [inverterId, setInverterId] = useState<string>("");
  const [price, setPrice] = useState<string | null>(null);

  const template = templates.data?.find((t) => t.id === templateId) ?? templates.data?.find((t) => t.is_default) ?? templates.data?.[0] ?? null;
  const base: QuoteData = useMemo(
    () => (from === "copy" && copySrc.data ? resolveQuote({}, copySrc.data.data) : resolveQuote(template?.data ?? {}, {})),
    [from, copySrc.data, template],
  );

  const panels = byKind(catalogue.data, "panel");
  const inverters = byKind(catalogue.data, "inverter");
  const L = lead.data;
  const vName = name ?? L?.name ?? "";
  const vPhone = phone ?? (L?.phone ? phoneDisplay(L.phone) : "");
  const vAddress = address ?? [L?.address, L?.area, L?.city].filter(Boolean).join(", ");
  const vBill = bill ?? (L?.monthly_bill ? String(L.monthly_bill) : "");
  const panel = panels.find((p) => p.id === (panelId || base.system.module.productId)) ?? null;
  // Watt of one panel: typed here, else the picked item's (its spec or the number in its name), else the starting point's.
  const itemWatt = panel ? panelWatt(panel) : null;
  const autoWatt = itemWatt ?? (Number(base.system.module.watt) || 600);
  const watt = Number(wattTyped) > 0 ? Number(wattTyped) : autoWatt;

  // Size: typed, else from the lead's kW, else from the bill (₹8 a unit after ₹150 fixed), else the starting point's.
  const billKw = Number(vBill) > 150 ? (Number(vBill) - 150) / 8 / UNITS_PER_KW_MONTH : 0;
  const suggested = L?.required_kw ? Math.ceil((Number(L.required_kw) * 1000) / watt) : billKw ? Math.max(1, Math.ceil((billKw * 1000) / watt)) : 0;
  const vCount = count ?? (suggested || Number(base.system.module.count) || 6);
  const kwp = (vCount * watt) / 1000;
  const listPrice = from === "template" ? priceFor(base.pricing.priceList, kwp) : null;
  const basePrice = Number(base.pricing.items[0]?.amount) || 0;
  const autoPrice = listPrice ?? (from === "copy" ? basePrice : basePrice || null);
  const vPrice = price ?? (autoPrice ? String(autoPrice) : "");

  async function submit() {
    if (!vName.trim()) return toast.error("Enter the customer's name.");
    if (from === "copy" && !copySrc.data) return toast.error("Pick the quote to copy.");
    // "Mr Ramesh Verma" -> salutation "Mr.", name "Ramesh Verma", short "Mr. Verma". No title typed -> none added.
    const m = vName.trim().match(/^(mr|mrs|ms|dr|shri|smt)\.?\s+(.+)$/i);
    const salutation = m ? SAL[m[1]!.toLowerCase()]! : "";
    const rest = (m ? m[2]! : vName.trim()).trim();
    const words = rest.split(/\s+/);
    const inv = inverters.find((p) => p.id === inverterId);
    const category = L?.segment
      ? L.segment === "commercial" || L.segment === "industrial"
        ? "Commercial"
        : L.segment === "society"
          ? "Society"
          : "Residential"
      : base.client.category || "Residential";
    const items = base.pricing.items.length ? base.pricing.items : [{ label: "{kwp} kWp rooftop solar power plant, turnkey", detail: "", amount: 0 }];
    const seed = {
      client: {
        ...resolveQuote({}, {}).client,
        salutation,
        name: rest,
        shortName: salutation ? `${salutation} ${words[words.length - 1]}` : (words[0] ?? rest),
        phone: vPhone,
        address: vAddress,
        city: L?.city ?? base.client.city ?? "Indore",
        monthlyBill: Number(vBill) || 0,
        category,
        consumerNo: L?.consumer_no ?? "",
      },
      meta: {
        number: "",
        status: "draft",
        preparedBy: profile.full_name,
        preparedPhone: profile.phone ? phoneDisplay(profile.phone) : base.meta.preparedPhone,
        preparedRole: profile.designation ?? "",
      },
      // A copied quote keeps its roof setup but not the old customer's map location.
      site: { latitude: resolveQuote({}, {}).site.latitude, longitude: resolveQuote({}, {}).site.longitude, ...(L?.floors ? { floors: L.floors } : {}) },
      system: {
        module: { ...(panel ? moduleFromProduct(panel) : {}), count: vCount, watt },
        ...(inv ? { inverter: inverterFromProduct(inv) } : {}),
      },
      pricing: {
        items: items.map((it, i) => (i === 0 ? { ...it, amount: Number(vPrice) || 0 } : it)),
        subsidy: { ...base.pricing.subsidy, enabled: category !== "Commercial" && base.pricing.subsidy.enabled },
      },
    };
    try {
      const row = await create.mutateAsync({
        template: from === "template" ? template : null,
        templateId: from === "copy" ? (copySrc.data?.template_id ?? null) : (template?.id ?? null),
        base: from === "copy" ? base : undefined,
        leadId,
        seed: seed as never,
        rules: settings.data?.subsidy,
      });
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

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <Button type="button" variant={from === "template" ? "default" : "outline"} onClick={() => setFrom("template")}>
            <LayoutTemplate /> From a template
          </Button>
          <Button type="button" variant={from === "copy" ? "default" : "outline"} onClick={() => setFrom("copy")}>
            <Copy /> Copy an old quote
          </Button>
        </div>
        {from === "template" ? (
          <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border">
            {templates.data?.map((t) => {
              const active = template?.id === t.id;
              const hasList = ((t.data as { pricing?: { priceList?: unknown[] } })?.pricing?.priceList ?? []).length > 0;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateId(t.id);
                      setPrice(null);
                      setWattTyped(null);
                    }}
                    className={cn("flex w-full items-start gap-2 px-3 py-2 text-left transition-colors", active ? "bg-primary/5" : "hover:bg-muted/60")}
                  >
                    <Check className={cn("mt-0.5 size-4 shrink-0", active ? "text-primary" : "opacity-0")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {t.name}
                        {t.is_default ? <ToneBadge color="amber">Default</ToneBadge> : null}
                        {hasList ? <ToneBadge color="green">Price list</ToneBadge> : null}
                      </span>
                      {t.description ? <span className="block truncate text-xs text-muted-foreground">{t.description}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="space-y-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number, customer, city" className="pl-8" />
            </div>
            <ul className="max-h-44 divide-y overflow-y-auto rounded-lg border">
              {(old.data?.rows ?? []).slice(0, 30).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCopyId(r.id);
                      setPrice(null);
                      setCount(null);
                      setWattTyped(null);
                    }}
                    className={cn("flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors", copyId === r.id ? "bg-primary/5" : "hover:bg-muted/60")}
                  >
                    <Check className={cn("size-4 shrink-0", copyId === r.id ? "text-primary" : "opacity-0")} />
                    <span className="font-mono text-xs">{r.number}</span>
                    <span className="min-w-0 flex-1 truncate">{r.client_name || "Untitled"}</span>
                    <span className="tabular shrink-0 text-xs text-muted-foreground">
                      {r.kwp ? `${Number(r.kwp)} kWp · ` : ""}
                      {inrShort(r.total)}
                    </span>
                  </button>
                </li>
              ))}
              {old.data && !old.data.rows.length ? <li className="px-3 py-4 text-center text-xs text-muted-foreground">No quotes found.</li> : null}
            </ul>
            <p className="text-[11px] text-muted-foreground">The copy keeps the system, price, wording and pages; only the customer is new.</p>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Customer name" value={vName} onChange={setName} placeholder="Mr. Ramesh Verma" span autoFocus />
        <Field label="Phone" value={vPhone} onChange={setPhone} />
        <Field label="Monthly bill (₹, optional)" value={vBill} onChange={(v) => setBill(v.replace(/\D/g, ""))} />
        <Field label="Address" value={vAddress} onChange={setAddress} span />
      </div>

      <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label>Panels</Label>
            <Select
              value={panel?.id ?? ""}
              onValueChange={(v) => {
                setPanelId(v);
                setWattTyped(null);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={`${base.system.module.brand} ${base.system.module.watt} Wp (from the ${from === "copy" ? "old quote" : "template"})`} />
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
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" size="icon" aria-label="One less" onClick={() => setCount(Math.max(1, vCount - 1))}>
                <Minus />
              </Button>
              <Input inputMode="numeric" value={vCount} onChange={(e) => setCount(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))} className="tabular w-16 text-center font-semibold" />
              <Button type="button" variant="outline" size="icon" aria-label="One more" onClick={() => setCount(vCount + 1)}>
                <Plus />
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Watt per panel</Label>
            <div className="relative">
              <Input
                inputMode="numeric"
                value={wattTyped ?? String(autoWatt)}
                onChange={(e) => setWattTyped(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="tabular pr-10 font-semibold"
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">Wp</span>
            </div>
          </div>
          <div className="col-span-2 space-y-1">
            <p className="tabular text-xs text-muted-foreground">
              {vCount} × {watt} W = <b className="text-sm text-foreground">{kwp.toFixed(2)} kWp</b>
              {suggested && count === null ? " (from the bill)" : suggested && count !== suggested ? ` · bill suggests ${suggested}` : ""}
            </p>
            {panel && !itemWatt && wattTyped === null ? (
              <p className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-3 shrink-0" /> {panel.name} does not say its watt. Check the watt above.
              </p>
            ) : null}
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Inverter</Label>
            <Select value={inverterId} onValueChange={setInverterId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={`${base.system.inverter.brand} ${base.system.inverter.kw} kW`} />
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
          <div className="col-span-2 space-y-1.5">
            <Label>Price with GST (₹)</Label>
            <Input inputMode="numeric" value={vPrice} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 385000" className="tabular text-base font-semibold" />
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {listPrice && price === null ? (
                <>
                  <Sparkles className="size-3" /> From the template&apos;s price list for {kwp.toFixed(2)} kWp.
                </>
              ) : vPrice ? (
                `${inr(Number(vPrice))} · ${inr(Number(vPrice) / (kwp * 1000 || 1), { paise: true })} per watt`
              ) : (
                "You can also set it in the editor."
              )}
            </p>
          </div>
        </div>
      </div>
      <Button className="h-11 w-full" disabled={create.isPending || !vName.trim() || (from === "copy" && !copySrc.data)} onClick={() => void submit()}>
        {create.isPending ? <Spinner /> : <FilePlus2 />} Create and open
      </Button>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, span, autoFocus }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; span?: boolean; autoFocus?: boolean }) {
  return (
    <div className={span ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} />
    </div>
  );
}
