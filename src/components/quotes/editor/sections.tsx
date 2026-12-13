"use client";

/* eslint-disable @next/next/no-img-element */
import { AlertTriangle, ArrowDown, ArrowUp, Minus, Plus, Sparkles, Trash2, X } from "lucide-react";

import { DESIGNS, type Design } from "@/components/quote-doc/parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { inr } from "@/lib/format";
import type { Calc } from "@/lib/quote/compute";
import { PAGE_LABELS, type PageId, type PriceRow, type QuoteData } from "@/lib/quote/defaults";
import { priceFor } from "@/lib/quote/price-list";
import { byKind, inverterFromProduct, moduleFromProduct, panelWatt, type Product } from "@/lib/queries/products";
import { cn } from "@/lib/utils";
import { AreaF, Grid, LinesF, NumF, RowsF, SelectF, TextF, ToggleF, type Bind } from "./fields";

export const PHOTOS = [
  "elevated-array-terrace.jpg", "wide-elevated-array.jpg", "elevated-array-owner.jpg", "elevated-garden.jpg", "homeowner-elevated.jpg",
  "two-level-structure.jpg", "terrace-shade.jpg", "metal-roof-array.jpg", "modules-closeup.jpg", "team-under-array.jpg", "team-rooftop.jpg",
  "crew-rooftop.jpg", "handover-ceremony.jpg", "family-handover.jpg", "technician-bolting.jpg", "technician-fastening.jpg", "hdg-column.jpg",
  "havells-inverter.jpg", "wall-inverter.jpg", "inverter-dcdb-acdb.jpg", "award-2025.jpg", "adani-certificate.jpg", "chota-bangarda.jpg",
  "mukherjee-nagar.jpg", "proprietor.jpg",
];

/** Average units per kWp per month in Indore (1,459 a year). */
export const UNITS_PER_KW_MONTH = 1459 / 12;

export type FormProps = {
  q: QuoteData;
  c: Calc;
  b: Bind;
  catalogue: Product[] | undefined;
  setData: (fn: (d: QuoteData) => QuoteData) => void;
  /** Editing a template: no customer, a price list instead of one price. */
  template?: boolean;
};

const STRUCTURES = {
  elevated: { type: "Elevated hot-dip galvanised steel structure", height: 8 },
  low: { type: "Standard galvanised steel structure", height: 2 },
};

/** Keep warranty rows in step with the chosen panel and inverter. */
function syncWarranty(d: QuoteData): QuoteData {
  const m = d.system.module;
  const inv = d.system.inverter;
  const warranty = d.warranty.map((w) => {
    if (/^panel power/i.test(w.label)) return { ...w, years: Number(m.warrantyPerformance) || w.years };
    if (/^panel product/i.test(w.label)) return { ...w, years: Number(m.warrantyProduct) || w.years };
    if (/^inverter/i.test(w.label)) return { ...w, years: Number(inv.warranty) || w.years };
    return w;
  });
  return { ...d, warranty };
}

/* ================================================================== */
/* The three things every quote needs                                  */
/* ================================================================== */

export function Card({ title, icon, right, children, className }: { title: string; icon?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card p-3 shadow-card", className)}>
      <div className="mb-2.5 flex items-center gap-2">
        {icon ? <span className="flex size-6 items-center justify-center rounded-md bg-sun-soft text-[oklch(0.45_0.12_65)]">{icon}</span> : null}
        <h3 className="text-sm font-semibold">{title}</h3>
        {right ? <div className="ml-auto text-xs text-muted-foreground">{right}</div> : null}
      </div>
      {children}
    </section>
  );
}

const TYPES = [
  { v: "Residential", l: "Home", hint: "Subsidy" },
  { v: "Society", l: "Society", hint: "Subsidy" },
  { v: "Commercial", l: "Business", hint: "No subsidy" },
];

export function CustomerCard({ q, b, setData }: FormProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[84px_1fr] gap-2">
        <SelectF
          b={b}
          path="client.salutation"
          label="Title"
          options={[
            { v: "", l: "None" },
            { v: "Mr.", l: "Mr." },
            { v: "Mrs.", l: "Mrs." },
            { v: "Ms.", l: "Ms." },
            { v: "Dr.", l: "Dr." },
            { v: "Shri", l: "Shri" },
            { v: "Smt.", l: "Smt." },
          ]}
        />
        <TextF b={b} path="client.name" label="Customer name" placeholder="Ramesh Verma" />
      </div>
      <Grid>
        <TextF b={b} path="client.phone" label="Phone" />
        <TextF b={b} path="client.city" label="City" />
        <TextF b={b} path="client.address" label="Address" span />
      </Grid>
      <div data-field="client.category" className="space-y-1">
        <Label className="text-xs">Customer type</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {TYPES.map((x) => {
            const active = (q.client.category || "Residential") === x.v;
            return (
              <button
                key={x.v}
                type="button"
                onClick={() =>
                  setData((d) => ({
                    ...d,
                    client: { ...d.client, category: x.v },
                    // Businesses do not get the PM Surya Ghar subsidy; homes and societies do.
                    pricing: { ...d.pricing, subsidy: { ...d.pricing.subsidy, enabled: x.v !== "Commercial" } },
                  }))
                }
                className={cn("rounded-lg border px-2 py-1.5 text-left transition-colors", active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted")}
              >
                <span className="block text-sm font-medium">{x.l}</span>
                <span className="block text-[11px] text-muted-foreground">{x.hint}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SystemCard({ q, c, b, catalogue, setData }: FormProps) {
  const panels = byKind(catalogue, "panel");
  const inverters = byKind(catalogue, "inverter");
  const count = Number(q.system.module.count) || 0;
  const setCount = (n: number) => b.set("system.module.count", Math.max(1, Math.round(n)));
  const watt = Number(q.system.module.watt) || 0;
  const picked = panels.find((x) => x.id === q.system.module.productId);
  const wattUnknown = Boolean(picked && !panelWatt(picked));
  const bill = Number(q.client.monthlyBill) || 0;
  const billKw = bill > 150 ? (bill - 150) / 8 / UNITS_PER_KW_MONTH : 0;
  const suggested = billKw ? Math.max(1, Math.ceil((billKw * 1000) / (Number(q.system.module.watt) || 600))) : 0;
  const clear = Number(q.site.clearHeightFt) || 0;
  const elevated = clear >= 5;
  const ratio = c.dcAcRatio;
  const ratioNote = !q.system.inverter.kw ? null : ratio > 1.45 ? "Inverter looks small for this many panels." : ratio < 0.75 ? "Inverter looks big for this many panels." : null;

  return (
    <div className="space-y-3">
      <div data-field="system.module.productId" className="space-y-1">
        <Label className="text-xs">Panels</Label>
        <Select
          value={q.system.module.productId ?? ""}
          onValueChange={(id) => {
            const prod = panels.find((x) => x.id === id);
            if (prod) setData((d) => syncWarranty({ ...d, system: { ...d.system, module: { ...d.system.module, ...moduleFromProduct(prod) } } }));
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={`${q.system.module.brand} ${q.system.module.watt} Wp${panels.length ? "" : " (add panels in Inventory to pick here)"}`} />
          </SelectTrigger>
          <SelectContent>
            {panels.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div data-field="system.module.count" className="space-y-1">
          <Label className="text-xs">Number of panels</Label>
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon" aria-label="One panel less" onClick={() => setCount(count - 1)} disabled={count <= 1}>
              <Minus />
            </Button>
            <Input
              inputMode="numeric"
              value={count || ""}
              onChange={(e) => setCount(Number(e.target.value.replace(/\D/g, "")) || 1)}
              className="tabular h-8 w-16 text-center text-base font-semibold"
            />
            <Button type="button" variant="outline" size="icon" aria-label="One panel more" onClick={() => setCount(count + 1)}>
              <Plus />
            </Button>
          </div>
        </div>
        <div data-field="system.module.watt" className="space-y-1">
          <Label className="text-xs">Watt per panel</Label>
          <div className="relative w-24">
            <Input
              inputMode="numeric"
              value={watt || ""}
              onChange={(e) => b.set("system.module.watt", Number(e.target.value.replace(/\D/g, "").slice(0, 4)) || 0)}
              className="tabular h-8 pr-9 text-base font-semibold"
            />
            <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">Wp</span>
          </div>
        </div>
        <div className="pb-1">
          <p className="tabular text-lg leading-none font-semibold">{c.kwpLabel} kWp</p>
          <p className="tabular text-[11px] text-muted-foreground">
            {count} × {watt} W · about {Math.round(c.annual).toLocaleString("en-IN")} units a year
          </p>
        </div>
      </div>
      {wattUnknown ? (
        <p className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
          <AlertTriangle className="size-3 shrink-0" /> {picked!.name} does not say its watt. Check the watt per panel.
        </p>
      ) : null}
      {suggested && suggested !== count ? (
        <button type="button" onClick={() => setCount(suggested)} className="flex w-full items-center gap-2 rounded-lg bg-sky-soft px-2.5 py-1.5 text-left text-xs">
          <Sparkles className="size-3.5 shrink-0" /> Bill of {inr(bill)} a month suits about {suggested} panels ({((suggested * Number(q.system.module.watt)) / 1000).toFixed(2)} kWp).
          <span className="ml-auto font-medium underline">Use</span>
        </button>
      ) : null}
      <div data-field="system.inverter.productId" className="space-y-1">
        <Label className="text-xs">Inverter</Label>
        <Select
          value={q.system.inverter.productId ?? ""}
          onValueChange={(id) => {
            const prod = inverters.find((x) => x.id === id);
            if (prod) setData((d) => syncWarranty({ ...d, system: { ...d.system, inverter: { ...d.system.inverter, ...inverterFromProduct(prod) } } }));
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={`${q.system.inverter.brand} ${q.system.inverter.kw} kW${inverters.length ? "" : " (add inverters in Inventory to pick here)"}`} />
          </SelectTrigger>
          <SelectContent>
            {inverters.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {ratioNote ? (
          <p className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
            <AlertTriangle className="size-3" /> {ratioNote} ({ratio.toFixed(2)} panel kW per inverter kW)
          </p>
        ) : null}
      </div>
      <Grid>
        <NumF b={b} path="system.inverter.kw" label="Inverter size" suffix="kW" />
        <SelectF b={b} path="system.inverter.phase" label="Phase" options={[{ v: "Single phase", l: "Single phase" }, { v: "Three phase", l: "Three phase" }]} />
      </Grid>
      <div data-field="site.clearHeightFt" className="space-y-1">
        <Label className="text-xs">Structure</Label>
        <div className="flex gap-1.5">
          {(["elevated", "low"] as const).map((k) => {
            const active = k === "elevated" ? elevated : !elevated;
            return (
              <Button
                key={k}
                type="button"
                variant={active ? "default" : "outline"}
                size="sm"
                className="h-8 flex-1"
                onClick={() =>
                  setData((d) => ({
                    ...d,
                    site: { ...d.site, clearHeightFt: STRUCTURES[k].height },
                    system: { ...d.system, structure: { ...d.system.structure, type: STRUCTURES[k].type } },
                  }))
                }
              >
                {k === "elevated" ? "Elevated (walk under)" : "Low on the roof"}
              </Button>
            );
          })}
          <div className="relative w-20">
            <Input
              type="number"
              inputMode="decimal"
              value={q.site.clearHeightFt ?? ""}
              onChange={(e) => b.set("site.clearHeightFt", e.target.value === "" ? 0 : Number(e.target.value))}
              className="tabular h-8 pr-6"
              aria-label="Height above the roof in feet"
            />
            <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">ft</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PriceCard({ q, c, b, template }: FormProps) {
  const pr = c.price;
  const listPrice = priceFor(q.pricing.priceList, c.kwp);
  const first = Number(q.pricing.items[0]?.amount) || 0;
  const others = q.pricing.items.slice(1).reduce((a, it) => a + (Number(it.amount) || 0), 0);
  const inclusive = q.pricing.mode !== "exclusive";

  return (
    <div className="space-y-3">
      {template ? <PriceListEditor q={q} b={b} kwp={c.kwp} /> : null}
      <div data-field="pricing.items.0.amount" className="space-y-1">
        <Label className="text-xs">{template ? "Price when the list has no answer" : "Plant price"} {inclusive ? "(with GST)" : "(before GST)"}</Label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
          <Input
            inputMode="numeric"
            value={first ? String(first) : ""}
            placeholder="Enter the price"
            onChange={(e) => {
              const v = Number(e.target.value.replace(/[^\d.]/g, "")) || 0;
              const items = q.pricing.items.length ? q.pricing.items : [{ label: "{kwp} kWp rooftop solar power plant, turnkey", detail: "", amount: 0 }];
              b.set("pricing.items", items.map((it, i) => (i === 0 ? { ...it, amount: v } : it)));
            }}
            className={cn("tabular h-10 pl-6 text-lg font-semibold", !pr.total && !template && "border-amber-500")}
          />
        </div>
        {first && c.kwp ? <p className="text-[11px] text-muted-foreground">{inr(first / (c.kwp * 1000), { paise: true })} per watt</p> : null}
        {!template && listPrice && Math.round(listPrice) !== Math.round(first) ? (
          <button type="button" onClick={() => b.set("pricing.items", q.pricing.items.map((it, i) => (i === 0 ? { ...it, amount: listPrice } : it)))} className="flex w-full items-center gap-2 rounded-lg bg-sky-soft px-2.5 py-1.5 text-left text-xs">
            <Sparkles className="size-3.5 shrink-0" /> Price list says {inr(listPrice)} for {c.kwpLabel} kWp.
            <span className="ml-auto font-medium underline">Use</span>
          </button>
        ) : null}
        {others ? <p className="text-[11px] text-muted-foreground">Plus {inr(others)} in other price lines (More → Price lines and GST).</p> : null}
      </div>
      <Grid>
        <NumF b={b} path="pricing.discount.amount" label="Discount (₹)" />
        <div data-field="pricing.subsidy.enabled" className="space-y-1">
          <Label className="text-xs">Subsidy</Label>
          <label className="flex h-8 items-center justify-between gap-2 rounded-lg border px-2.5 text-sm">
            <span className="tabular truncate">{q.pricing.subsidy.enabled ? inr(pr.subsidy) : "None"}</span>
            <Switch checked={q.pricing.subsidy.enabled} onCheckedChange={(v) => b.set("pricing.subsidy.enabled", v)} aria-label="PM Surya Ghar subsidy" />
          </label>
        </div>
      </Grid>
      {q.pricing.subsidy.enabled ? (
        <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          Work out the subsidy from the size (₹30,000/kW up to 2 kW, ₹18,000 for the 3rd, max ₹78,000)
          <Switch checked={q.pricing.subsidy.auto} onCheckedChange={(v) => b.set("pricing.subsidy.auto", v)} />
        </label>
      ) : null}
      {q.pricing.subsidy.enabled && !q.pricing.subsidy.auto ? <NumF b={b} path="pricing.subsidy.amount" label="Subsidy amount (₹)" /> : null}
      <div className="tabular rounded-lg bg-muted/50 p-2.5 text-sm">
        <Row k="Total with GST" v={pr.total ? inr(pr.total) : "—"} strong />
        <Row k={`GST included (${pr.gstRate.toFixed(1)}%)`} v={pr.total ? inr(pr.gst) : "—"} />
        {pr.subsidy ? <Row k="Subsidy to the customer's bank" v={`− ${inr(pr.subsidy)}`} /> : null}
        {pr.subsidy ? <Row k="Customer's cost after subsidy" v={pr.total ? inr(pr.net) : "—"} strong /> : null}
        {pr.total ? <Row k="Per watt" v={`${inr(pr.perWp, { paise: true })}${pr.subsidy ? ` · after subsidy ${inr(pr.netPerWp, { paise: true })}` : ""}`} /> : null}
      </div>
      <EmiToggle q={q} c={c} b={b} />
    </div>
  );
}

type Fin = { downPct: number; down: number; loan: number; charges: number; emis: { years: number; months: number; rate: number; emi: number }[] };

/** Write EMI options in the quote or not, with the numbers it will print. */
function EmiToggle({ q, c, b }: Pick<FormProps, "q" | "c" | "b">) {
  const fin = c.finance as Fin;
  const on = Boolean(q.finance.enabled);
  return (
    <div data-field="finance.enabled" className="rounded-lg border px-3 py-2">
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-sm">EMI options in the quote</span>
          <span className="block text-[11px] text-muted-foreground">
            {on ? `${fin.downPct}% down, rest in EMIs over ${fin.emis.map((e) => e.years).join(", ")} years` : "Off: the quote shows cash payment stages only"}
          </span>
        </span>
        <Switch checked={on} onCheckedChange={(v) => b.set("finance.enabled", v)} aria-label="EMI options in the quote" />
      </label>
      {on && c.price.total > 0 ? (
        <div className="tabular mt-2 space-y-0.5 border-t pt-2 text-xs">
          <Row k={`Down payment (${fin.downPct}%)`} v={inr(fin.down)} />
          <Row k="Loan" v={inr(fin.loan)} />
          {fin.emis.map((e) => (
            <Row key={e.years} k={`${e.years} years (${e.months} EMIs, ${e.rate}% flat)`} v={`${inr(e.emi)} / month`} strong />
          ))}
          {fin.charges ? <Row k="One-time loan charges" v={inr(fin.charges)} /> : null}
          <p className="pt-1 text-[11px] text-muted-foreground">Rates, down payment and documents: More → Payment stages and EMI.</p>
        </div>
      ) : null}
    </div>
  );
}

function PriceListEditor({ q, b, kwp }: { q: QuoteData; b: Bind; kwp: number }) {
  const list = q.pricing.priceList ?? [];
  const set = (next: PriceRow[]) => b.set("pricing.priceList", next);
  const sample = priceFor(list, kwp);
  return (
    <div data-field="pricing.priceList" className="space-y-2 rounded-lg border border-dashed p-2.5">
      <div>
        <p className="text-sm font-medium">Price list by size</p>
        <p className="text-[11px] text-muted-foreground">New quotes from this template take their price from here. Sizes in between are worked out; you can still change the price in each quote.</p>
      </div>
      {list.map((r, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className="relative w-24">
            <Input
              type="number"
              inputMode="decimal"
              value={r.kw || ""}
              onChange={(e) => set(list.map((x, j) => (j === i ? { ...x, kw: Number(e.target.value) || 0 } : x)))}
              className="tabular h-8 pr-9"
              aria-label="Size in kW"
            />
            <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">kW</span>
          </div>
          <div className="relative flex-1">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
            <Input
              inputMode="numeric"
              value={r.price || ""}
              onChange={(e) => set(list.map((x, j) => (j === i ? { ...x, price: Number(e.target.value.replace(/\D/g, "")) || 0 } : x)))}
              className="tabular h-8 pl-6"
              aria-label="Price with GST"
              placeholder="Price with GST"
            />
          </div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove size" onClick={() => set(list.filter((_, j) => j !== i))}>
            <Trash2 />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const last = list[list.length - 1];
            set([...list, { kw: last ? last.kw + 1 : 3, price: 0 }]);
          }}
        >
          <Plus /> Add a size
        </Button>
        {sample ? (
          <span className="text-[11px] text-muted-foreground">
            Preview ({kwp.toFixed(2)} kWp): <b className="text-foreground">{inr(sample)}</b>
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-2 py-0.5">
      <span className="text-muted-foreground">{k}</span>
      <span className={cn(strong && "font-semibold")}>{v}</span>
    </div>
  );
}

/* ================================================================== */
/* Everything else: optional, one section open at a time               */
/* ================================================================== */

export type SectionId = "payment" | "lines" | "savings" | "site" | "specs" | "design" | "wording" | "components" | "process" | "photos" | "meta";

export const SECTION_PAGE: Record<SectionId, PageId> = {
  payment: "price",
  lines: "price",
  savings: "savings",
  site: "system",
  specs: "system",
  design: "cover",
  wording: "about",
  components: "system",
  process: "journey",
  photos: "about",
  meta: "cover",
};

export function MoreSections({ open, onOpen, ...p }: FormProps & { open: string; onOpen: (id: string) => void }) {
  const { q, c } = p;
  const pagesOn = q.pages.filter((x) => x.on).length;
  const design = DESIGNS.find((d) => d.id === q.meta.design)?.label ?? "Bold";
  return (
    <Accordion type="single" collapsible value={open} onValueChange={onOpen} className="overflow-hidden rounded-xl border bg-card shadow-card">
      <Sec id="design" title="Design and pages" summary={`${design} · ${pagesOn} pages`}>
        <PagesSection {...p} />
      </Sec>
      <Sec id="payment" title="Payment stages and EMI" summary={"Cash " + q.payment.milestones.map((m) => `${m.pct}%`).join(" · ") + (q.finance.enabled ? ` · EMI ${q.finance.plans.map((p) => `${p.years}`).join("/")} yr` : " · no EMI")}>
        <PaymentSection {...p} />
      </Sec>
      <Sec id="lines" title="Price lines and GST" summary={`${q.pricing.items.length} lines · GST ${c.price.gstRate.toFixed(1)}%`}>
        <PriceLinesSection {...p} />
      </Sec>
      <Sec id="savings" title="Savings assumptions" summary={`₹${q.energy.tariff}/unit, +${q.energy.escalation}% a year`}>
        <SavingsSection {...p} />
      </Sec>
      <Sec id="components" title="Components and warranty" summary={`${q.bom.length} components · ${q.warranty.length} warranties`}>
        <ComponentsSection {...p} />
      </Sec>
      <Sec id="specs" title="Panel, inverter and structure details" summary={`${q.system.module.brand} · ${q.system.inverter.brand}`}>
        <SpecsSection {...p} />
      </Sec>
      <Sec id="site" title="Site details" summary={[q.site.building, q.site.roof].filter(Boolean).join(" · ")}>
        <SiteSection {...p} />
      </Sec>
      <Sec id="process" title="Process, scope and terms" summary={`${q.journey.length} steps · ${q.terms.length} terms`}>
        <ProcessSection {...p} />
      </Sec>
      <Sec id="wording" title="Titles and wording" summary="Headings, intros, closing line">
        <WordingSection {...p} />
      </Sec>
      <Sec id="photos" title="Photos" summary="Cover and page photos">
        <PhotosSection {...p} />
      </Sec>
      {!p.template ? (
        <Sec id="meta" title="Prepared by and validity" summary={`${q.meta.preparedBy || "—"} · valid ${q.meta.validDays} days`}>
          <MetaSection {...p} />
        </Sec>
      ) : (
        <Sec id="meta" title="Validity" summary={`Valid ${q.meta.validDays} days`}>
          <Grid>
            <NumF b={p.b} path="meta.validDays" label="Valid for" suffix="days" />
            <TextF b={p.b} path="meta.installDays" label="Installation takes" hint='Shown as "{installDays} days"' />
          </Grid>
        </Sec>
      )}
    </Accordion>
  );
}

function Sec({ id, title, summary, children }: { id: SectionId; title: string; summary: string; children: React.ReactNode }) {
  return (
    <AccordionItem value={id} data-loc={id} className="border-b last:border-b-0">
      <AccordionTrigger className="px-3 py-2.5 hover:no-underline">
        <span className="min-w-0 text-left">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block truncate text-[11px] font-normal text-muted-foreground">{summary}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">{children}</AccordionContent>
    </AccordionItem>
  );
}

function PaymentSection({ q, b }: FormProps) {
  const sum = q.payment.milestones.reduce((a, m) => a + Number(m.pct || 0), 0);
  return (
    <Grid>
      <RowsF
        b={b}
        path="payment.milestones"
        label="Payment stages"
        cols={[
          { key: "label", label: "Stage", width: "col-span-4" },
          { key: "pct", label: "%", type: "number", width: "col-span-2" },
          { key: "detail", label: "When" },
        ]}
        blank={{ label: "", detail: "", pct: 0 }}
        hint={sum === 100 ? "Adds up to 100%." : `Adds up to ${sum}%: make it 100%.`}
        warn={sum !== 100}
      />
      <TextF b={b} path="payment.note" label="Payment note" span />
      <ToggleF b={b} path="finance.enabled" label="EMI options in the quote" hint="Down payment on the project cost, the rest in monthly EMIs" />
      {q.finance.enabled ? (
        <>
          <NumF b={b} path="finance.downPct" label="Down payment" suffix="% of cost" />
          <div />
          <RowsF
            b={b}
            path="finance.plans"
            label="EMI options (flat interest, as on the finance company's calculator)"
            cols={[
              { key: "years", label: "Years", type: "number", width: "col-span-3" },
              { key: "rate", label: "Flat interest % a year", type: "number", width: "col-span-3" },
            ]}
            blank={{ years: 4, rate: 9.09 }}
            hint="Calculator rates: 2 yr 8.76 · 2.5 yr 8.8 · 3 yr 8.86 · 4 yr 9.09 · 5 yr 9.19 · 6 yr 9.69 · 7 yr 9.99"
          />
          <NumF b={b} path="finance.feePct" label="Processing fee" suffix="% of loan" step={0.05} />
          <NumF b={b} path="finance.stampPct" label="Stamp duty (+18% GST)" suffix="% of loan" step={0.05} />
          <LinesF b={b} path="finance.documents" label="Documents for the loan" />
          <TextF b={b} path="finance.note" label="EMI note" span />
        </>
      ) : null}
    </Grid>
  );
}

function PriceLinesSection({ b }: FormProps) {
  return (
    <Grid>
      <RowsF
        b={b}
        path="pricing.items"
        label="Price lines (amount 0 shows 'Included')"
        cols={[
          { key: "label", label: "Item" },
          { key: "detail", label: "Detail" },
          { key: "amount", label: "Amount (₹)", type: "number", width: "col-span-3" },
        ]}
        blank={{ label: "", detail: "", amount: 0 }}
      />
      <SelectF
        b={b}
        path="pricing.mode"
        label="Amounts are"
        options={[
          { v: "inclusive", l: "Including GST" },
          { v: "exclusive", l: "Before GST" },
        ]}
      />
      <TextF b={b} path="pricing.discount.label" label="Discount name" placeholder="Discount" />
      <NumF b={b} path="pricing.gst.supplyShare" label="Supply share" suffix="%" hint="The rest is service" />
      <NumF b={b} path="pricing.gst.supplyRate" label="GST on supply" suffix="%" />
      <NumF b={b} path="pricing.gst.serviceRate" label="GST on service" suffix="%" />
      <LinesF b={b} path="pricing.included" label="Included at no extra cost" />
    </Grid>
  );
}

function SiteSection({ b }: FormProps) {
  return (
    <Grid>
      <TextF b={b} path="site.building" label="Building" />
      <NumF b={b} path="site.floors" label="Floors above ground" />
      <TextF b={b} path="site.roof" label="Roof" />
      <TextF b={b} path="site.discom" label="DISCOM" />
      <NumF b={b} path="site.roofWidth" label="Roof width" suffix="m" />
      <NumF b={b} path="site.roofDepth" label="Roof depth" suffix="m" />
      <NumF b={b} path="site.tilt" label="Tilt" suffix="°" />
      <NumF b={b} path="client.monthlyBill" label="Monthly bill" suffix="₹" />
      <TextF b={b} path="site.inverterLocation" label="Inverter location" span />
      <AreaF b={b} path="site.shading" label="Shadow note" rows={2} />
      <TextF b={b} path="client.consumerNo" label="Consumer number" />
      <TextF b={b} path="client.connection" label="Connection" />
      <NumF b={b} path="site.latitude" label="Latitude" step={0.0001} />
      <NumF b={b} path="site.longitude" label="Longitude" step={0.0001} />
      <NumF b={b} path="system.layout.rowsPerTable" label="Panel rows per table" />
      <NumF b={b} path="system.layout.maxColumnsPerTable" label="Max panels per row" />
      <SelectF
        b={b}
        path="system.layout.arrangement"
        label="Tables"
        span
        options={[
          { v: "front-back", l: "One behind the other" },
          { v: "side-by-side", l: "Side by side" },
        ]}
      />
    </Grid>
  );
}

function SpecsSection({ b }: FormProps) {
  return (
    <div className="space-y-4">
      <Grid>
        <p className="eyebrow col-span-2">Panel</p>
        <TextF b={b} path="system.module.brand" label="Brand" />
        <NumF b={b} path="system.module.watt" label="Watt" suffix="Wp" />
        <TextF b={b} path="system.module.model" label="Model" span />
        <TextF b={b} path="system.module.technology" label="Technology" span />
        <NumF b={b} path="system.module.warrantyProduct" label="Product warranty" suffix="yrs" />
        <NumF b={b} path="system.module.warrantyPerformance" label="Power warranty" suffix="yrs" />
      </Grid>
      <Grid>
        <p className="eyebrow col-span-2">Inverter</p>
        <TextF b={b} path="system.inverter.brand" label="Brand" />
        <NumF b={b} path="system.inverter.mppt" label="MPPT" />
        <TextF b={b} path="system.inverter.model" label="Model" span />
        <NumF b={b} path="system.inverter.warranty" label="Warranty" suffix="yrs" />
      </Grid>
      <Grid>
        <p className="eyebrow col-span-2">Structure</p>
        <TextF b={b} path="system.structure.type" label="Type" span />
        <TextF b={b} path="system.structure.columns" label="Columns" />
        <TextF b={b} path="system.structure.rafters" label="Rafters" />
        <TextF b={b} path="system.structure.purlins" label="Purlins" />
        <TextF b={b} path="system.structure.steel" label="Steel" />
        <TextF b={b} path="system.structure.foundation" label="Footing" span />
        <NumF b={b} path="system.structure.warranty" label="Warranty" suffix="yrs" />
        <NumF b={b} path="system.structure.designLife" label="Design life" suffix="yrs" />
      </Grid>
    </div>
  );
}

function SavingsSection({ b }: FormProps) {
  return (
    <Grid>
      <NumF b={b} path="energy.tariff" label="Electricity rate" suffix="₹/unit" />
      <NumF b={b} path="energy.escalation" label="Rate rises" suffix="% / yr" />
      <NumF b={b} path="energy.exportRate" label="Export rate" suffix="₹/unit" />
      <NumF b={b} path="energy.monthlyConsumption" label="Monthly use" suffix="units" hint="0 = every unit counts as saved" />
      <NumF b={b} path="energy.years" label="Years" />
      <NumF b={b} path="energy.bifacialGain" label="Bifacial gain" suffix="%" />
    </Grid>
  );
}

function ComponentsSection({ b }: FormProps) {
  return (
    <Grid>
      <RowsF
        b={b}
        path="bom"
        label="Components (the system page shows the first 9; the full list page shows all)"
        cols={[
          { key: "item", label: "Item", width: "col-span-3" },
          { key: "make", label: "Brand", width: "col-span-3" },
          { key: "spec", label: "Specification", type: "area" },
          { key: "warranty", label: "Warranty", width: "col-span-3" },
          { key: "qty", label: "Qty", width: "col-span-3" },
        ]}
        blank={{ item: "", spec: "", make: "", qty: "1 no", warranty: "" }}
        hint="{moduleBrand}, {inverterBrand}, {count}, {kwp}, {watt}, {inverterKw} fill in from the system."
      />
      <RowsF
        b={b}
        path="warranty"
        label="Warranty bars"
        cols={[
          { key: "label", label: "What", width: "col-span-4" },
          { key: "years", label: "Years", type: "number", width: "col-span-2" },
          { key: "by", label: "Given by / note" },
        ]}
        blank={{ label: "", years: 5, by: "" }}
      />
      <NumF b={b} path="service.responseHours" label="We respond within" suffix="hours" />
      <AreaF b={b} path="service.exclusions" label="Not covered" rows={2} />
    </Grid>
  );
}

function ProcessSection({ b }: FormProps) {
  return (
    <Grid>
      <RowsF
        b={b}
        path="journey"
        label="Steps"
        cols={[
          { key: "title", label: "Step", width: "col-span-4" },
          { key: "days", label: "Time", width: "col-span-2" },
          { key: "detail", label: "Detail", type: "area" },
        ]}
        blank={{ title: "", detail: "", days: "", owner: "us" }}
      />
      <LinesF b={b} path="documents" label="Documents we need" />
      <LinesF b={b} path="terms" label="Terms" hint="{validDays} fills in the validity." />
      <LinesF b={b} path="scope.exclusions" label="Not included" />
      <LinesF b={b} path="scope.ours" label="We take care of (Compare page)" />
    </Grid>
  );
}

function WordingSection({ q, b }: FormProps) {
  const ids = q.pages.filter((p) => p.on && p.id !== "cover").map((p) => p.id);
  const copy = q.copy as Record<string, { title?: string; lead?: string; body?: string }>;
  return (
    <Grid>
      <p className="col-span-2 text-[11px] text-muted-foreground">
        Put *stars* around words to colour them. Live numbers: {"{client} {kwp} {count} {annual} {payback} {net} {total} {city} {installDays}"}
      </p>
      <TextF b={b} path="copy.cover.kicker" label="Cover label" span />
      {ids.map((id) =>
        copy[id] ? (
          <div key={id} className="col-span-2 grid grid-cols-2 gap-2 rounded-lg border p-2">
            <TextF b={b} path={`copy.${id}.title`} label={`${PAGE_LABELS[id]}: title`} span />
            {id === "thanks" ? <AreaF b={b} path="copy.thanks.body" label="Message" rows={3} /> : <AreaF b={b} path={`copy.${id}.lead`} label="Intro" rows={2} />}
          </div>
        ) : null,
      )}
      <AreaF b={b} path="copy.note.body" label="Proprietor's note (Why Genius Solar page)" rows={4} />
      <TextF b={b} path="copy.tagline" label="Closing line" span />
    </Grid>
  );
}

function MetaSection({ b }: FormProps) {
  return (
    <Grid>
      <TextF b={b} path="meta.preparedBy" label="Prepared by" />
      <TextF b={b} path="meta.preparedRole" label="Their role" />
      <TextF b={b} path="meta.preparedPhone" label="Their phone" span />
      <NumF b={b} path="meta.validDays" label="Valid for" suffix="days" />
      <TextF b={b} path="meta.installDays" label="Installation takes" hint='Shown as "{installDays} days"' />
      <TextF b={b} path="client.shortName" label="Short name for the letter" placeholder="Mr. Verma" span />
      <label className="col-span-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
        <span>
          <span className="text-sm">Final pricing</span>
          <span className="block text-[11px] text-muted-foreground">Off shows a &quot;Draft pricing&quot; tag on the cover.</span>
        </span>
        <Switch checked={b.get("meta.status") === "final"} onCheckedChange={(v) => b.set("meta.status", v ? "final" : "draft")} />
      </label>
    </Grid>
  );
}

export function DesignPicker({ value, onChange, compact }: { value: Design; onChange: (d: Design) => void; compact?: boolean }) {
  return (
    <div className={cn("grid grid-cols-3 gap-1.5", compact && "gap-1")} role="radiogroup" aria-label="Design">
      {DESIGNS.map((d) => (
        <button
          key={d.id}
          type="button"
          role="radio"
          aria-checked={value === d.id}
          title={d.note}
          onClick={() => onChange(d.id)}
          className={cn(
            "rounded-lg border text-left transition-colors",
            compact ? "flex items-center gap-1.5 px-2 py-1" : "p-2",
            value === d.id ? "border-primary ring-1 ring-primary" : "hover:bg-muted",
          )}
        >
          <span className={compact ? "w-5 shrink-0" : "block"}>
            <DesignSwatch id={d.id} />
          </span>
          <span className={cn("font-medium", compact ? "text-xs" : "mt-1.5 block text-sm")}>{d.label}</span>
          {!compact ? <span className="block text-[11px] leading-tight text-muted-foreground">{d.note}</span> : null}
        </button>
      ))}
    </div>
  );
}

function PagesSection({ q, setData }: FormProps) {
  const pages = q.pages;
  const setPages = (next: QuoteData["pages"]) => setData((d) => ({ ...d, pages: next }));
  return (
    <div className="space-y-3">
      <DesignPicker value={q.meta.design} onChange={(id) => setData((x) => ({ ...x, meta: { ...x.meta, design: id } }))} />
      <div data-field="pages">
        <Label className="text-xs">Pages: switch on or off, change the order, or give one page another design</Label>
        <ul className="mt-1.5 divide-y rounded-lg border">
          {pages.map((pg, i) => (
            <li key={pg.id} className="flex items-center gap-2 px-2 py-1.5">
              <Switch checked={pg.on} onCheckedChange={(on) => setPages(pages.map((x, j) => (j === i ? { ...x, on } : x)))} aria-label={`Show ${PAGE_LABELS[pg.id]}`} />
              <span className={cn("min-w-0 flex-1 truncate text-sm", !pg.on && "text-muted-foreground")}>{PAGE_LABELS[pg.id]}</span>
              <Select value={pg.design ?? "inherit"} onValueChange={(v) => setPages(pages.map((x, j) => (j === i ? { ...x, design: v === "inherit" ? undefined : (v as Design) } : x)))}>
                <SelectTrigger size="sm" className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inherit">Same</SelectItem>
                  {DESIGNS.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => setPages(swap(pages, i, i - 1))} aria-label="Move up">
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-sm" disabled={i === pages.length - 1} onClick={() => setPages(swap(pages, i, i + 1))} aria-label="Move down">
                <ArrowDown />
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function swap<T>(a: T[], i: number, j: number) {
  const n = [...a];
  [n[i], n[j]] = [n[j]!, n[i]!];
  return n;
}

export function DesignSwatch({ id }: { id: Design }) {
  const c = id === "bold" ? ["#0c1a35", "#f5a300", "#ffffff"] : id === "clean" ? ["#ffffff", "#8d5c00", "#0c1a35"] : ["#1f36a8", "#ffc21a", "#eef2ff"];
  return (
    <span className="flex h-6 overflow-hidden rounded border">
      {c.map((x) => (
        <span key={x} className="flex-1" style={{ background: x }} />
      ))}
    </span>
  );
}

function PhotosSection({ q, setData }: FormProps) {
  const pick = (slot: "cover" | "structureHero", file: string) => setData((d) => ({ ...d, photos: { ...d.photos, [slot]: file } }));
  const gallery = q.photos.gallery ?? [];
  const setGallery = (fn: (g: { file: string; caption: string }[]) => { file: string; caption: string }[]) =>
    setData((d) => ({ ...d, photos: { ...d.photos, gallery: fn([...(d.photos.gallery ?? [])]) } }));
  const pickAbout = (i: number, file: string) =>
    setData((d) => {
      const about = [...(d.photos.about ?? [])];
      about[i] = file;
      return { ...d, photos: { ...d.photos, about } };
    });
  return (
    <div className="space-y-3">
      <PhotoPicker field="photos.cover" label="Cover photo" value={q.photos.cover} onPick={(f) => pick("cover", f)} />
      <PhotoPicker field="photos.structureHero" label="Structure page photo (zoom circles are drawn on the first photo only)" value={q.photos.structureHero} onPick={(f) => pick("structureHero", f)} />
      {[0, 1, 2].map((i) => (
        <PhotoPicker key={i} field={`photos.about.${i}`} label={`Why Genius Solar page, photo ${i + 1}`} value={q.photos.about?.[i] ?? ""} onPick={(f) => pickAbout(i, f)} />
      ))}
      <div data-field="photos.gallery" className="space-y-2 rounded-lg border p-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Our work page (wide photos take two spaces, 9 spaces in all)</Label>
          <Button size="xs" variant="ghost" disabled={gallery.length >= 9} onClick={() => setGallery((g) => [...g, { file: "elevated-array-owner.jpg", caption: "" }])}>
            <Plus /> Add
          </Button>
        </div>
        {gallery.map((g, i) => (
          <div key={i} data-row={i} className="space-y-1 rounded-md bg-muted/40 p-1.5">
            <div className="flex items-center gap-1.5">
              <Input value={g.caption} placeholder="Caption" className="h-7 text-xs" onChange={(e) => setGallery((list) => list.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
              <Button size="icon-xs" variant="ghost" aria-label="Remove photo" onClick={() => setGallery((list) => list.filter((_, j) => j !== i))}>
                <X />
              </Button>
            </div>
            <PhotoPicker label="" value={g.file} onPick={(f) => setGallery((list) => list.map((x, j) => (j === i ? { ...x, file: f } : x)))} />
          </div>
        ))}
      </div>
    </div>
  );
}

function PhotoPicker({ label, value, onPick, field }: { label: string; value: string; onPick: (f: string) => void; field?: string }) {
  return (
    <div data-field={field}>
      {label ? <Label className="text-xs">{label}</Label> : null}
      <div className={cn("flex gap-1.5 overflow-x-auto pb-1", label && "mt-1")}>
        {PHOTOS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => onPick(f)}
            className={cn("relative size-14 shrink-0 overflow-hidden rounded-md border-2", value === f ? "border-sun" : "border-transparent opacity-80 hover:opacity-100")}
            title={f}
          >
            <img src={`/quote/photos/${f}`} alt="" className="size-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  );
}
