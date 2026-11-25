"use client";

/* eslint-disable @next/next/no-img-element */
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { DESIGNS, type Design } from "@/components/quote-doc/parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { inr } from "@/lib/format";
import type { Calc } from "@/lib/quote/compute";
import { PAGE_LABELS, type PageId, type QuoteData } from "@/lib/quote/defaults";
import { byKind, inverterFromProduct, moduleFromProduct, type Product } from "@/lib/queries/products";
import { cn } from "@/lib/utils";
import { AreaF, Grid, LinesF, NumF, RowsF, SelectF, TextF, ToggleF, type Bind } from "./fields";

export const PHOTOS = [
  "elevated-array-terrace.jpg", "wide-elevated-array.jpg", "elevated-array-owner.jpg", "elevated-garden.jpg", "homeowner-elevated.jpg",
  "two-level-structure.jpg", "terrace-shade.jpg", "metal-roof-array.jpg", "modules-closeup.jpg", "team-under-array.jpg", "team-rooftop.jpg",
  "crew-rooftop.jpg", "handover-ceremony.jpg", "family-handover.jpg", "technician-bolting.jpg", "technician-fastening.jpg", "hdg-column.jpg",
  "havells-inverter.jpg", "wall-inverter.jpg", "inverter-dcdb-acdb.jpg", "award-2025.jpg", "adani-certificate.jpg", "chota-bangarda.jpg",
  "mukherjee-nagar.jpg", "proprietor.jpg",
];

type Props = { q: QuoteData; c: Calc; b: Bind; catalogue: Product[] | undefined; setData: (fn: (d: QuoteData) => QuoteData) => void };

export type StepId = "customer" | "system" | "price" | "payment" | "design" | "content" | "photos";

/** Editor steps, in the order a salesperson fills a quote. page = preview page to show. */
export const STEPS: { id: StepId; label: string; hint: string; page: PageId }[] = [
  { id: "customer", label: "Customer", hint: "Name, contact, who prepared it", page: "cover" },
  { id: "system", label: "System", hint: "Panels, inverter, structure, roof", page: "system" },
  { id: "price", label: "Price", hint: "Price lines, GST, subsidy, savings", page: "price" },
  { id: "payment", label: "Payment", hint: "Stages and bank loan", page: "price" },
  { id: "design", label: "Design", hint: "Look and which pages to include", page: "cover" },
  { id: "content", label: "Wording", hint: "Titles, components list, warranty, terms", page: "components" },
  { id: "photos", label: "Photos", hint: "Cover and page photos", page: "about" },
];

export function StepBody({ step, ...p }: Props & { step: StepId }) {
  switch (step) {
    case "customer":
      return <ClientSection {...p} />;
    case "system":
      return (
        <div className="space-y-5">
          <SystemSection {...p} />
          <Sub title="Site details">
            <SiteSection {...p} />
          </Sub>
        </div>
      );
    case "price":
      return (
        <div className="space-y-5">
          <PriceSection {...p} />
          <Sub title="Savings assumptions">
            <SavingsSection {...p} />
          </Sub>
        </div>
      );
    case "payment":
      return <PaymentSection {...p} />;
    case "design":
      return <PagesSection {...p} />;
    case "content":
      return (
        <Accordion type="multiple" defaultValue={["text"]} className="w-full">
          <Section id="text" title="Titles and intros">
            <TextSection {...p} />
          </Section>
          <Section id="bom" title="Components list">
            <Grid>
              <RowsF
                b={p.b}
                path="bom"
                label="Rows (Components page shows the first 9; Bill of materials page shows all)"
                cols={[
                  { key: "item", label: "Item", width: "col-span-3" },
                  { key: "make", label: "Brand", width: "col-span-3" },
                  { key: "spec", label: "Specification", type: "area" },
                  { key: "warranty", label: "Warranty", width: "col-span-3" },
                  { key: "qty", label: "Qty", width: "col-span-3" },
                ]}
                blank={{ item: "", spec: "", make: "", qty: "1 no", warranty: "" }}
                hint="Tokens like {count}, {kwp}, {watt}, {inverterKw} fill in automatically."
              />
            </Grid>
          </Section>
          <Section id="warranty" title="Warranty and service">
            <Grid>
              <RowsF
                b={p.b}
                path="warranty"
                label="Warranty rows"
                cols={[
                  { key: "label", label: "What", width: "col-span-4" },
                  { key: "years", label: "Years", type: "number", width: "col-span-2" },
                  { key: "by", label: "Given by / note" },
                ]}
                blank={{ label: "", years: 5, by: "" }}
              />
              <NumF b={p.b} path="service.responseHours" label="Response time" suffix="hours" />
              <AreaF b={p.b} path="service.exclusions" label="Not covered" rows={2} />
            </Grid>
          </Section>
          <Section id="scope" title="Process, scope and terms">
            <Grid>
              <RowsF
                b={p.b}
                path="journey"
                label="Steps"
                cols={[
                  { key: "title", label: "Step", width: "col-span-4" },
                  { key: "days", label: "Time", width: "col-span-2" },
                  { key: "detail", label: "Detail", type: "area" },
                ]}
                blank={{ title: "", detail: "", days: "", owner: "us" }}
              />
              <LinesF b={p.b} path="scope.ours" label="We take care of" />
              <LinesF b={p.b} path="scope.client" label="We need from you" />
              <LinesF b={p.b} path="scope.exclusions" label="Not included" />
              <LinesF b={p.b} path="documents" label="Documents needed" />
              <LinesF b={p.b} path="terms" label="Terms" hint="{validDays} fills in the validity." />
            </Grid>
          </Section>
        </Accordion>
      );
    case "photos":
      return <PhotosSection {...p} />;
  }
}

function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow mb-2 border-t pt-4">{title}</p>
      {children}
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <AccordionItem value={id} className="border-b">
      <AccordionTrigger className="px-1 text-sm font-semibold">{title}</AccordionTrigger>
      <AccordionContent className="px-1 pb-4">{children}</AccordionContent>
    </AccordionItem>
  );
}

function ClientSection({ b }: Props) {
  return (
    <Grid>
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
      <TextF b={b} path="client.name" label="Full name" />
      <TextF b={b} path="client.shortName" label="Short name (letter)" placeholder="Mr. Verma" />
      <TextF b={b} path="client.phone" label="Phone" />
      <TextF b={b} path="client.address" label="Address" span />
      <TextF b={b} path="client.city" label="City" />
      <SelectF
        b={b}
        path="client.category"
        label="Type"
        options={[
          { v: "Residential", l: "Home (subsidy)" },
          { v: "Society", l: "Housing society" },
          { v: "Commercial", l: "Commercial / industrial" },
        ]}
      />
      <TextF b={b} path="client.connection" label="Connection" />
      <TextF b={b} path="client.consumerNo" label="Consumer number" />
      <TextF b={b} path="meta.preparedBy" label="Prepared by" />
      <TextF b={b} path="meta.preparedRole" label="Their role" />
      <TextF b={b} path="meta.preparedPhone" label="Their phone" />
      <NumF b={b} path="meta.validDays" label="Valid for" suffix="days" />
      <TextF b={b} path="meta.installDays" label="Installation takes" hint='Used as "{installDays} days"' />
      <label className="col-span-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
        <span>
          <span className="text-sm">Final pricing</span>
          <span className="block text-[11px] text-muted-foreground">Off shows a &quot;Draft pricing&quot; tag on the cover.</span>
        </span>
        <Switch checked={b.get("meta.status") === "final"} onCheckedChange={(c) => b.set("meta.status", c ? "final" : "draft")} />
      </label>
    </Grid>
  );
}

function SystemSection({ q, c, b, catalogue, setData }: Props) {
  const panels = byKind(catalogue, "panel");
  const inverters = byKind(catalogue, "inverter");
  return (
    <Grid>
      <div className="col-span-2 space-y-1">
        <Label className="text-xs">Panel (from inventory)</Label>
        <Select
          value={q.system.module.productId ?? ""}
          onValueChange={(id) => {
            const prod = panels.find((x) => x.id === id);
            if (prod) setData((d) => ({ ...d, system: { ...d.system, module: { ...d.system.module, ...moduleFromProduct(prod) } } }));
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={`${q.system.module.brand} ${q.system.module.watt} Wp (typed in)`} />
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
      <NumF b={b} path="system.module.count" label="Number of panels" hint={`= ${c.kwpLabel} kWp`} />
      <NumF b={b} path="system.module.watt" label="Panel watt" suffix="Wp" />
      <TextF b={b} path="system.module.brand" label="Panel brand" />
      <TextF b={b} path="system.module.model" label="Panel model" />
      <div className="col-span-2 space-y-1">
        <Label className="text-xs">Inverter (from inventory)</Label>
        <Select
          value={q.system.inverter.productId ?? ""}
          onValueChange={(id) => {
            const prod = inverters.find((x) => x.id === id);
            if (prod) setData((d) => ({ ...d, system: { ...d.system, inverter: { ...d.system.inverter, ...inverterFromProduct(prod) } } }));
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={`${q.system.inverter.brand} ${q.system.inverter.kw} kW (typed in)`} />
          </SelectTrigger>
          <SelectContent>
            {inverters.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <TextF b={b} path="system.inverter.brand" label="Inverter brand" />
      <NumF b={b} path="system.inverter.kw" label="Inverter size" suffix="kW" />
      <TextF b={b} path="system.inverter.model" label="Inverter model" span />
      <SelectF b={b} path="system.inverter.phase" label="Phase" options={[{ v: "Single phase", l: "Single phase" }, { v: "Three phase", l: "Three phase" }]} />
      <NumF b={b} path="system.inverter.warranty" label="Inverter warranty" suffix="yrs" />
      <NumF b={b} path="site.clearHeightFt" label="Structure height" suffix="ft" />
      <NumF b={b} path="site.tilt" label="Tilt" suffix="°" />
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
      <p className="col-span-2 text-xs text-muted-foreground">
        Dc/Ac ratio {c.dcAcRatio.toFixed(2)} · {c.tables.length} table{c.tables.length === 1 ? "" : "s"} · {c.strings.join(" + ")} panels per string
      </p>
    </Grid>
  );
}

function PriceSection({ q, c, b }: Props) {
  const pr = c.price;
  return (
    <Grid>
      <RowsF
        b={b}
        path="pricing.items"
        label="Price lines (0 = shows 'Included')"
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
      <NumF b={b} path="pricing.discount.amount" label="Discount (₹)" />
      <NumF b={b} path="pricing.gst.supplyShare" label="Supply share" suffix="%" hint="Rest is service" />
      <NumF b={b} path="pricing.gst.supplyRate" label="GST on supply" suffix="%" />
      <NumF b={b} path="pricing.gst.serviceRate" label="GST on service" suffix="%" />
      <ToggleF b={b} path="pricing.subsidy.enabled" label="Show PM Surya Ghar subsidy" />
      {q.pricing.subsidy.enabled ? (
        <>
          <ToggleF b={b} path="pricing.subsidy.auto" label="Calculate subsidy automatically" hint="₹30,000/kW up to 2 kW, ₹18,000 for the 3rd kW, max ₹78,000 (homes)." />
          {!q.pricing.subsidy.auto ? <NumF b={b} path="pricing.subsidy.amount" label="Subsidy amount (₹)" span /> : null}
        </>
      ) : null}
      <LinesF b={b} path="pricing.included" label="Included at no extra cost" />
      <div className="col-span-2 rounded-lg bg-muted/50 p-3 text-sm">
        <Row k="Total with GST" v={inr(pr.total)} strong />
        <Row k={`GST (${pr.gstRate.toFixed(1)}% effective)`} v={inr(pr.gst)} />
        <Row k="Subsidy" v={pr.subsidy ? `− ${inr(pr.subsidy)}` : "—"} />
        <Row k="After subsidy" v={inr(pr.net)} strong />
        <Row k="Per watt" v={`${inr(pr.perWp, { paise: true })} · after subsidy ${inr(pr.netPerWp, { paise: true })}`} />
      </div>
    </Grid>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-2 py-0.5">
      <span className="text-muted-foreground">{k}</span>
      <span className={cn("tabular", strong && "font-semibold")}>{v}</span>
    </div>
  );
}

function PaymentSection({ q, b }: Props) {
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
      />
      <TextF b={b} path="payment.note" label="Payment note" span />
      <ToggleF b={b} path="finance.enabled" label="Show loan / EMI options" />
      {q.finance.enabled ? (
        <>
          <NumF b={b} path="finance.downPaymentPct" label="Down payment" suffix="%" />
          <NumF b={b} path="finance.rate" label="Interest" suffix="% / yr" />
        </>
      ) : null}
    </Grid>
  );
}

function SiteSection({ b }: Props) {
  return (
    <Grid>
      <TextF b={b} path="site.building" label="Building" />
      <NumF b={b} path="site.floors" label="Floors above ground" />
      <TextF b={b} path="site.roof" label="Roof" />
      <TextF b={b} path="site.discom" label="DISCOM" />
      <NumF b={b} path="site.roofWidth" label="Roof width" suffix="m" />
      <NumF b={b} path="site.roofDepth" label="Roof depth" suffix="m" />
      <TextF b={b} path="site.inverterLocation" label="Inverter location" span />
      <AreaF b={b} path="site.shading" label="Shadow note" rows={2} />
      <NumF b={b} path="site.latitude" label="Latitude" step={0.0001} />
      <NumF b={b} path="site.longitude" label="Longitude" step={0.0001} />
    </Grid>
  );
}

function SavingsSection({ b }: Props) {
  return (
    <Grid>
      <NumF b={b} path="energy.tariff" label="Electricity rate" suffix="₹/unit" />
      <NumF b={b} path="energy.escalation" label="Rate increase" suffix="% / yr" />
      <NumF b={b} path="energy.exportRate" label="Export rate" suffix="₹/unit" />
      <NumF b={b} path="energy.monthlyConsumption" label="Monthly use" suffix="units" hint="0 = all units count as saved" />
      <NumF b={b} path="energy.years" label="Years" />
      <NumF b={b} path="energy.bifacialGain" label="Bifacial gain" suffix="%" />
    </Grid>
  );
}

function PagesSection({ q, setData }: Props) {
  const pages = q.pages;
  const setPages = (next: QuoteData["pages"]) => setData((d) => ({ ...d, pages: next }));
  return (
    <div className="space-y-3">
      <div>
        <Label className="text-xs">Design for the whole quote</Label>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {DESIGNS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setData((x) => ({ ...x, meta: { ...x.meta, design: d.id } }))}
              className={cn(
                "rounded-lg border p-2 text-left transition-colors",
                q.meta.design === d.id ? "border-transparent bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              <DesignSwatch id={d.id} />
              <p className="mt-1.5 text-sm font-medium">{d.label}</p>
              <p className={cn("text-[11px] leading-tight", q.meta.design === d.id ? "opacity-80" : "text-muted-foreground")}>{d.note}</p>
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label className="text-xs">Pages (switch off, reorder, or give one page another design)</Label>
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
              <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => setPages(swap(pages, i, i - 1))} aria-label="Up">
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-sm" disabled={i === pages.length - 1} onClick={() => setPages(swap(pages, i, i + 1))} aria-label="Down">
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

function TextSection({ b }: Props) {
  const pages: [string, string][] = [
    ["cover", "Cover"],
    ["about", "About us"],
    ["system", "Your system"],
    ["structure", "Structure"],
    ["components", "Components"],
    ["price", "Price"],
    ["savings", "Savings"],
    ["journey", "Process"],
    ["warranty", "Warranty"],
    ["accept", "Order"],
    ["gallery", "Our work"],
  ];
  return (
    <Grid>
      <p className="col-span-2 text-[11px] text-muted-foreground">
        Put *stars* around words to highlight them. Tokens: {"{client} {kwp} {count} {watt} {annual} {payback} {net} {total} {city} {installDays}"}
      </p>
      <TextF b={b} path="copy.cover.kicker" label="Cover label" span />
      {pages.slice(1).map(([id, label]) => (
        <div key={id} className="col-span-2 grid grid-cols-2 gap-2 rounded-lg border p-2">
          <TextF b={b} path={`copy.${id}.title`} label={`${label}: title`} span />
          <AreaF b={b} path={`copy.${id}.lead`} label={`${label}: intro`} rows={2} />
        </div>
      ))}
      <AreaF b={b} path="copy.note.body" label="Proprietor's note (About page)" rows={4} />
      <TextF b={b} path="copy.thanks.title" label="Thank-you page: title" span />
      <AreaF b={b} path="copy.thanks.body" label="Thank-you page: message" rows={3} />
      <TextF b={b} path="copy.tagline" label="Closing line" span />
    </Grid>
  );
}

function PhotosSection({ q, setData }: Props) {
  const pick = (slot: "cover" | "structure" | "structureHero", file: string) => setData((d) => ({ ...d, photos: { ...d.photos, [slot]: file } }));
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
      <PhotoPicker label="Cover photo" value={q.photos.cover} onPick={(f) => pick("cover", f)} />
      <PhotoPicker label="Structure photo (Components page)" value={q.photos.structure} onPick={(f) => pick("structure", f)} />
      <PhotoPicker
        label="Structure page photo (zoom-in circles are drawn on the first photo; other photos show without them)"
        value={q.photos.structureHero}
        onPick={(f) => pick("structureHero", f)}
      />
      {[0, 1, 2].map((i) => (
        <PhotoPicker key={i} label={`About page photo ${i + 1}`} value={q.photos.about?.[i] ?? ""} onPick={(f) => pickAbout(i, f)} />
      ))}
      <div className="space-y-2 rounded-lg border p-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Our work page photos (wide photos take two spaces, 9 spaces in all)</Label>
          <Button
            size="xs"
            variant="ghost"
            disabled={gallery.length >= 9}
            onClick={() => setGallery((g) => [...g, { file: "elevated-array-owner.jpg", caption: "" }])}
          >
            <Plus /> Add
          </Button>
        </div>
        {gallery.map((g, i) => (
          <div key={i} className="space-y-1 rounded-md bg-muted/40 p-1.5">
            <div className="flex items-center gap-1.5">
              <Input
                value={g.caption}
                placeholder="Caption"
                className="h-7 text-xs"
                onChange={(e) => setGallery((list) => list.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))}
              />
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

function PhotoPicker({ label, value, onPick }: { label: string; value: string; onPick: (f: string) => void }) {
  return (
    <div>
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
