"use client";

/* eslint-disable @next/next/no-img-element */
import { BadgeCheck, CalendarCheck, Check, ChevronDown, Download, Leaf, MessageCircle, Phone, ShieldCheck, Sparkles, TreePine, Zap } from "lucide-react";
import { useMemo, useState } from "react";

import { logoFor, PHOTO, type DocContext } from "@/components/quote-doc/parts";
import { computeQuote, fillTokens, makeTokens, plainText, qrPath, upiLink, type SubsidyRules } from "@/lib/quote/compute";
import type { QuoteData } from "@/lib/quote/defaults";
import { PHOTO_ASPECT, STRUCTURE_SPOTS, isElevated, structureCallouts, type StructureSpec } from "@/lib/quote/structure";
import { lakh, num, rupee } from "@/lib/quote/engine/util.js";
import { Plant3D } from "./plant-3d";

const NAVY = "#0c1a35";
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export function CustomerProposal({ data, ctx, rules, token }: { data: QuoteData; ctx: DocContext; rules?: SubsidyRules; token: string }) {
  const { q, c } = useMemo(() => computeQuote(data, rules), [data, rules]);
  const t = useMemo(() => makeTokens(q, c), [q, c]);
  const fill = (s: string) => plainText(fillTokens(s, t));
  const booking = (c.milestones as { label: string; pct: number; amount: number }[])[0];
  const fin = c.finance as { downPct: number; down: number; loan: number; charges: number; emis: { years: number; months: number; rate: number; emi: number }[] };
  const phone = ctx.company.phones?.[0]?.replace(/\s/g, "") ?? "";
  const wa = ctx.company.whatsapp ?? "";
  const upi = upiLink(ctx.bank.upiId, ctx.bank.holder ?? ctx.company.name, booking?.amount, `Booking ${ctx.number}`);
  const [showLines, setShowLines] = useState(false);

  const pinLabels: Record<string, string> = {
    modules: `${c.count} × ${q.system.module.brand} ${c.watt} Wp TOPCon panels`,
    structure: `Elevated steel structure, ${q.site.clearHeightFt} ft high`,
    pedestal: "Concrete pedestals: no drilling into your roof",
    la: "Lightning arrester above the panels",
    inverter: `${q.system.inverter.brand} ${q.system.inverter.kw} kW inverter`,
    meter: "Net meter (fitted by the DISCOM)",
  };

  return (
    <div className="min-h-dvh bg-[#eef1f6] font-sans text-[#0f1b33]">
      <div className="mx-auto max-w-[480px] bg-white pb-28 shadow-[0_0_60px_rgba(12,26,53,0.12)]">
        {/* Hero */}
        <header className="relative overflow-hidden px-5 pt-5 pb-8 text-white" style={{ background: NAVY }}>
          <Glow className="absolute -top-24 -right-24 size-80" />
          <div className="relative flex items-center justify-between">
            <img src="/brand/logo-white.png" alt="Genius Solar" className="h-9 w-auto" />
            <span className="font-mono text-[10px] tracking-widest text-white/70 uppercase">{ctx.number}</span>
          </div>
          <p className="relative mt-8 font-mono text-[11px] tracking-[0.2em] text-[#ffc233] uppercase">Your solar proposal</p>
          <h1 className="relative mt-2 text-[28px] leading-tight font-bold tracking-tight">{t.client}</h1>
          <p className="relative text-sm text-white/70">{q.client.address || q.client.city}</p>
          <div className="relative mt-6 flex items-baseline gap-2">
            <span className="text-[64px] leading-none font-bold tracking-[-0.05em] text-[#f5a300]">{c.kwpLabel}</span>
            <span className="text-xl font-semibold">kWp</span>
          </div>
          <p className="relative text-sm text-white/75">rooftop solar power plant</p>
          <div className="relative mt-6 grid grid-cols-3 gap-2">
            <HeroChip k="Saves" v={`${lakh(c.year1, 2)}/yr`} />
            <HeroChip k="Pays back" v={`${c.paybackLabel} yrs`} />
            <HeroChip k={c.price.subsidy ? "Subsidy" : "Units/yr"} v={c.price.subsidy ? rupee(c.price.subsidy) : num(c.annual)} />
          </div>
        </header>

        {/* 3D */}
        <Section eyebrow="Your system" title="See it on your roof">
          <Plant3D q={q} c={c} poster={ctx.renders?.roof?.src} labels={pinLabels} />
        </Section>

        {/* Price */}
        <Section eyebrow="Your investment" title="One clear price">
          <div className="rounded-3xl p-5 text-white" style={{ background: NAVY }}>
            <p className="text-xs text-white/65">Your cost after subsidy</p>
            <p className="mt-1 text-[40px] leading-none font-bold tracking-tight text-[#f5a300]">{lakh(c.price.net, 2)}</p>
            <p className="mt-1 text-xs text-white/65">{rupee(c.price.netPerWp, 1)} per watt</p>
            <div className="mt-4 space-y-2 border-t border-white/15 pt-3 text-sm">
              <Row k="Total price with GST" v={rupee(c.price.total)} />
              {c.price.subsidy ? <Row k="Govt. subsidy to your bank" v={`− ${rupee(c.price.subsidy)}`} gold /> : null}
            </div>
          </div>
          <button type="button" onClick={() => setShowLines((s) => !s)} className="mt-3 flex w-full items-center justify-between rounded-2xl bg-[#f3f5f9] px-4 py-3 text-sm font-medium">
            See price breakup <ChevronDown className={`size-4 transition-transform ${showLines ? "rotate-180" : ""}`} />
          </button>
          {showLines ? (
            <ul className="mt-2 divide-y rounded-2xl border text-sm">
              {(c.price.items as { label: string; amount: number; detail?: string }[]).map((it, i) => (
                <li key={i} className="flex justify-between gap-3 px-4 py-2.5">
                  <span>
                    {fill(it.label)}
                    {it.detail ? <span className="block text-xs text-[#667089]">{it.detail}</span> : null}
                  </span>
                  <span className="shrink-0 font-medium">{it.amount ? rupee(it.amount) : <span className="text-[#1c8e4c]">Included</span>}</span>
                </li>
              ))}
              <li className="flex justify-between px-4 py-2.5 text-xs text-[#667089]">
                <span>GST included ({num(c.price.gstRate, 1)}%)</span>
                <span>{rupee(c.price.gst)}</span>
              </li>
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {q.pricing.included.map((x) => (
              <span key={x} className="inline-flex items-center gap-1 rounded-full bg-[#e5f3eb] px-3 py-1 text-xs font-medium text-[#1c6b3d]">
                <Check className="size-3" /> {fill(x)}
              </span>
            ))}
          </div>
        </Section>

        {/* Savings */}
        <Section eyebrow="What it saves" title={`${num(c.annual)} units a year`}>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat k="Every month" v={rupee(c.monthlySavings)} />
            <Stat k="First year" v={lakh(c.year1, 2)} />
            <Stat k={`In ${c.years} years`} v={lakh(c.savingsTotal, 1)} />
            <Stat k="Return" v={c.irr == null ? "—" : `${num(c.irr * 100, 1)}% a year`} />
          </div>
          <MonthlyBars values={(c.monthly as number[]).map((v) => Math.round(v))} />
          <Cumulative yearly={c.yearly as { year: number; cumulative: number }[]} net={c.price.net} payback={c.payback} />
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Eco icon={Leaf} v={`${num(c.co2Year, 1)} t`} k="CO₂ avoided a year" />
            <Eco icon={TreePine} v={num(c.trees)} k="trees' worth a year" />
          </div>
        </Section>

        {/* Components */}
        <Section eyebrow="What goes on your roof" title="Named brands, exact models">
          <ul className="space-y-2.5">
            {q.bom.slice(0, 8).map((r) => {
              const logo = logoFor(fill(r.make));
              return (
                <li key={r.item} className="flex items-center gap-3 rounded-2xl border p-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#f3f5f9] p-1.5">
                    {logo ? <img src={logo} alt={fill(r.make)} className="max-h-full max-w-full object-contain" /> : <Zap className="size-5 text-[#8d5c00]" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{fill(r.item)}</span>
                    <span className="block text-xs text-[#667089]">{fill(r.spec)}</span>
                    {r.warranty ? <span className="mt-0.5 block text-[11px] font-medium text-[#8d5c00]">{fill(r.warranty)}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>

        {/* Structure walk-through (only for raised structures, where the photo matches) */}
        {isElevated(q.site.clearHeightFt) && STRUCTURE_SPOTS[q.photos.structureHero] ? (
          <Section eyebrow="Structure" title="Built to last">
            <StructureWalk hero={q.photos.structureHero} spec={q.system.structure as StructureSpec} clear={Number(q.site.clearHeightFt)} />
          </Section>
        ) : null}

        {/* Why us */}
        <Section eyebrow="About us" title="Indore's rooftop solar team">
          <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2">
            {["elevated-array-terrace.jpg", "team-under-array.jpg", "handover-ceremony.jpg", "homeowner-elevated.jpg", "crew-rooftop.jpg", "elevated-garden.jpg"].map((f) => (
              <img key={f} src={PHOTO(f)} alt="" className="h-48 w-64 shrink-0 snap-start rounded-2xl object-cover" loading="lazy" />
            ))}
          </div>
          <ul className="mt-4 space-y-2.5">
            {(ctx.company.credentials ?? []).map((cr) => (
              <li key={cr.title} className="flex gap-3">
                <BadgeCheck className="mt-0.5 size-5 shrink-0 text-[#f5a300]" />
                <span>
                  <span className="block text-sm font-semibold">{cr.title}</span>
                  <span className="block text-xs text-[#667089]">{cr.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-[#f3f5f9] p-4">
            {[...new Set((ctx.company.brands ?? []).map((b) => logoFor(b)).filter(Boolean))].map((l) => (
              <img key={l} src={l!} alt="" className="h-7 w-auto" />
            ))}
          </div>
        </Section>

        {/* Process */}
        <Section eyebrow="How it happens" title={`Installation in ${t.installDays} days`}>
          <ol className="relative space-y-4 border-l-2 border-[#e1e5ed] pl-6">
            {q.journey.map((s, i) => (
              <li key={i} className="relative">
                <span className="absolute top-0 -left-[33px] flex size-6 items-center justify-center rounded-full text-[11px] font-bold text-[#f5a300]" style={{ background: NAVY }}>
                  {i + 1}
                </span>
                <p className="text-sm font-semibold">{fill(s.title)}</p>
                <p className="text-xs text-[#667089]">{fill(s.detail)}</p>
                <p className="mt-0.5 text-xs font-medium text-[#8d5c00]">{fill(s.days)}</p>
              </li>
            ))}
          </ol>
        </Section>

        {/* Warranty */}
        <Section eyebrow="Peace of mind" title="Warranty and service">
          <ul className="space-y-3">
            {q.warranty.map((w) => (
              <li key={w.label}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{w.label}</span>
                  <span className="font-bold">{w.years} yrs</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#f3f5f9]">
                  <div className={`h-full rounded-full ${w.self ? "bg-[#f5a300]" : "bg-[#0c1a35]"}`} style={{ width: `${(w.years / 30) * 100}%` }} />
                </div>
                <p className="mt-0.5 text-[11px] text-[#667089]">{fill(w.by)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#fff3d6] p-4">
            <ShieldCheck className="size-6 text-[#8d5c00]" />
            <p className="text-sm">
              <b>{q.service.responseHours} hour response</b> to any complaint, plus 5 years free service visits.
            </p>
          </div>
        </Section>

        {/* Payment */}
        <Section eyebrow="Payment" title={q.finance.enabled ? "Pay in stages, or in EMIs" : "Pay in stages, linked to work"}>
          <ul className="space-y-2">
            {(c.milestones as { label: string; detail?: string; pct: number; amount: number }[]).map((m, i) => (
              <li key={i} className="flex items-center justify-between rounded-2xl border px-4 py-3">
                <span>
                  <span className="block text-sm font-semibold">
                    {m.pct}% · {m.label}
                  </span>
                  <span className="block text-xs text-[#667089]">{m.detail}</span>
                </span>
                <span className="font-semibold">{rupee(m.amount)}</span>
              </li>
            ))}
          </ul>
          {q.finance.enabled && fin.emis.length && c.price.total > 0 ? (
            <div className="mt-4">
              <p className="text-sm font-semibold">Or pay {fin.downPct}% now and the rest in EMIs</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {fin.emis.map((e) => (
                  <div key={e.years} className="rounded-2xl border px-2.5 py-2.5 text-center">
                    <p className="text-[11px] text-[#667089]">
                      {e.years} years · {e.months} EMIs
                    </p>
                    <p className="mt-0.5 text-base font-semibold text-[#0c1a35]">{rupee(e.emi)}</p>
                    <p className="text-[10.5px] text-[#667089]">a month · {e.rate}% flat</p>
                  </div>
                ))}
              </div>
              <div className="mt-2 rounded-2xl bg-[#f3f5f9] p-3 text-xs text-[#33405c]">
                <p>
                  Pay <b>{rupee(fin.down)}</b> now. Loan of <b>{rupee(fin.loan)}</b>
                  {fin.charges ? `, with one-time loan charges of about ${rupee(fin.charges)}` : ""}.
                </p>
                {q.finance.documents.length ? (
                  <p className="mt-1.5">
                    <b>Documents:</b> {q.finance.documents.join(", ")}.
                  </p>
                ) : null}
                {q.finance.note ? <p className="mt-1.5 opacity-80">{q.finance.note}</p> : null}
              </div>
            </div>
          ) : null}
          {booking && upi ? <PayBox upi={upi} amount={booking.amount} label={booking.label} upiId={ctx.bank.upiId ?? ""} /> : null}
          <dl className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border p-4 text-xs">
            <Def k="Account name" v={ctx.bank.holder} />
            <Def k="Account no." v={ctx.bank.account} />
            <Def k="Bank" v={ctx.bank.bank} />
            <Def k="IFSC" v={ctx.bank.ifsc} />
          </dl>
        </Section>

        <Respond token={token} />

        <footer className="px-5 pt-6 text-center text-xs text-[#667089]">
          <p className="font-semibold text-[#0f1b33]">{ctx.company.name}</p>
          <p>{ctx.company.address?.join(", ")}</p>
          <p className="mt-1">
            {ctx.company.phones?.join(" · ")} · {ctx.company.web}
          </p>
          <p className="mt-3">
            Proposal {ctx.number} · valid till {new Date(`${ctx.validUntil}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </footer>
      </div>

      {/* Sticky actions */}
      <nav className="fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-[480px] grid-cols-3 gap-2 border-t bg-white/95 p-3 backdrop-blur">
          <a href={`tel:${phone}`} className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold">
            <Phone className="size-4" /> Call
          </a>
          <a
            href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi, I have a question about proposal ${ctx.number}.`)}`}
            target="_blank"
            rel="noopener"
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-[#1fa855] text-sm font-semibold text-white"
          >
            <MessageCircle className="size-4" /> WhatsApp
          </a>
          <a href={`/api/q/${token}/pdf`} className="flex h-12 items-center justify-center gap-1.5 rounded-2xl text-sm font-semibold text-white" style={{ background: NAVY }}>
            <Download className="size-4" /> PDF
          </a>
        </div>
      </nav>
    </div>
  );
}

/** Photo with numbered points and zoom circles: the same walk-through as the PDF page. */
function StructureWalk({ hero, spec, clear }: { hero: string; spec: StructureSpec; clear: number }) {
  const spots = STRUCTURE_SPOTS[hero] ?? [];
  const items = structureCallouts(spec);
  const aspect = PHOTO_ASPECT[hero] ?? 3 / 4;
  const D = 76; // circle size in px
  const ratio = 3.36; // photo width / circle size, as on the printed page
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: String(aspect) }}>
        <img src={PHOTO(hero)} alt="Our elevated solar structure on an Indore terrace" className="absolute inset-0 size-full object-cover" loading="lazy" />
        {spots.map((sp, i) => (
          <span
            key={i}
            className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#f5a300] text-[13px] font-bold text-[#0c1a35] shadow-md"
            style={{ left: `${sp.x * 100}%`, top: `${sp.y * 100}%` }}
          >
            {i + 1}
          </span>
        ))}
        {clear ? (
          <span className="absolute top-3 left-3 rounded-full bg-[#0c1a35]/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
            {clear} ft clear height
          </span>
        ) : null}
      </div>
      <ul className="mt-4 space-y-3">
        {items.map((it, i) => {
          const sp = spots[i];
          const w = D * ratio * (sp?.zoom ?? 1);
          const h = w / aspect;
          return (
            <li key={it.title} className="flex items-center gap-3.5">
              <span className="relative shrink-0 overflow-hidden rounded-full border-[3px] border-[#f5a300] bg-[#f3f5f9] shadow-sm" style={{ width: D, height: D }}>
                {sp ? (
                  <img
                    src={PHOTO(hero)}
                    alt=""
                    loading="lazy"
                    className="absolute max-w-none"
                    style={{ width: w, height: h, left: D / 2 - 3 - sp.x * w, top: D / 2 - 3 - sp.y * h }}
                  />
                ) : null}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  <span className="flex size-5 items-center justify-center rounded-full bg-[#f5a300] text-[11px] font-bold text-[#0c1a35]">{i + 1}</span>
                  {it.title}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[#667089]">{it.body}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Section({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section className="px-5 pt-9">
      <p className="font-mono text-[11px] tracking-[0.18em] text-[#8d5c00] uppercase">{eyebrow}</p>
      <h2 className="mt-1 mb-4 text-[22px] leading-tight font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function HeroChip({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur">
      <p className="text-[10px] text-white/60 uppercase">{k}</p>
      <p className="text-sm font-semibold">{v}</p>
    </div>
  );
}

function Row({ k, v, gold }: { k: string; v: string; gold?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-white/75">{k}</span>
      <span className={gold ? "font-semibold text-[#f5a300]" : "font-semibold"}>{v}</span>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl bg-[#f3f5f9] px-4 py-3">
      <p className="text-[11px] text-[#667089]">{k}</p>
      <p className="text-lg font-bold tracking-tight">{v}</p>
    </div>
  );
}

function Eco({ icon: Icon, v, k }: { icon: typeof Leaf; v: string; k: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[#e5f3eb] px-4 py-3">
      <Icon className="size-5 text-[#1c8e4c]" />
      <span>
        <span className="block font-bold text-[#1c6b3d]">{v}</span>
        <span className="block text-[11px] text-[#2f5d43]">{k}</span>
      </span>
    </div>
  );
}

function Def({ k, v }: { k: string; v?: string }) {
  if (!v) return null;
  return (
    <div>
      <dt className="text-[#667089]">{k}</dt>
      <dd className="font-semibold break-all">{v}</dd>
    </div>
  );
}

function MonthlyBars({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const best = values.indexOf(Math.max(...values));
  return (
    <div className="mt-5 rounded-2xl border p-4">
      <p className="text-sm font-semibold">Units every month</p>
      <svg viewBox="0 0 240 110" className="mt-3 w-full" role="img" aria-label="Monthly generation">
        {values.map((v, i) => {
          const h = (v / max) * 80;
          const x = 6 + i * 19.5;
          return (
            <g key={i}>
              <rect x={x} y={90 - h} width="12" height={h} rx="3" fill={i === best ? "#d98f00" : "#f5a300"} />
              <text x={x + 6} y="104" textAnchor="middle" fontSize="8" fill="#667089">
                {MONTHS[i]}
              </text>
              {i === best ? (
                <text x={x + 6} y={86 - h} textAnchor="middle" fontSize="8" fontWeight="700" fill="#0f1b33">
                  {v}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Cumulative({ yearly, net, payback }: { yearly: { year: number; cumulative: number }[]; net: number; payback: number | null }) {
  const max = Math.max(net, ...yearly.map((y) => y.cumulative), 1);
  const W = 240;
  const H = 110;
  const x = (yr: number) => 8 + ((yr - 1) / Math.max(1, yearly.length - 1)) * (W - 16);
  const y = (v: number) => 95 - (v / max) * 85;
  const path = yearly.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)} ${y(p.cumulative).toFixed(1)}`).join(" ");
  return (
    <div className="mt-3 rounded-2xl border p-4">
      <p className="text-sm font-semibold">Savings grow past your cost</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label="Total savings over the years">
        <line x1="8" x2={W - 8} y1={y(net)} y2={y(net)} stroke="#0c1a35" strokeDasharray="3 3" strokeWidth="1" />
        <text x="10" y={y(net) - 3} fontSize="8" fill="#0c1a35">
          Your cost {lakh(net, 1)}
        </text>
        <path d={`${path} L${x(yearly.length)} 95 L8 95 Z`} fill="#f5a300" opacity="0.12" />
        <path d={path} fill="none" stroke="#f5a300" strokeWidth="2.2" strokeLinejoin="round" />
        {payback ? <circle cx={x(payback + 1)} cy={y(net)} r="3.5" fill="#1c8e4c" stroke="white" strokeWidth="1.5" /> : null}
        <text x={W - 10} y="106" fontSize="8" textAnchor="end" fill="#667089">
          {yearly.length} years
        </text>
        <text x="8" y="106" fontSize="8" fill="#667089">
          Year 1
        </text>
      </svg>
      {payback ? <p className="mt-1 text-xs text-[#1c6b3d]">Green dot: the plant has paid for itself.</p> : null}
    </div>
  );
}

function PayBox({ upi, amount, label, upiId }: { upi: string; amount: number; label: string; upiId: string }) {
  const qr = qrPath(upi);
  return (
    <div className="mt-4 rounded-3xl border-2 border-[#f5a300] p-4">
      <p className="text-sm font-semibold">
        {label} amount: {rupee(amount)}
      </p>
      <a href={upi} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#f5a300] font-semibold text-[#0c1a35]">
        <Sparkles className="size-4" /> Pay with any UPI app
      </a>
      {qr ? (
        <div className="mt-3 flex items-center gap-3">
          <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} className="size-24 shrink-0 rounded-lg bg-white" shapeRendering="crispEdges">
            <path d={qr.d} fill="#0c1a35" />
          </svg>
          <p className="text-xs text-[#667089]">
            On a computer? Scan this code with your phone. UPI ID: <span className="font-mono break-all">{upiId}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Respond({ token }: { token: string }) {
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function send(action: "accept" | "callback") {
    setBusy(true);
    try {
      await fetch(`/api/q/${token}/respond`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      setSent(action);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="px-5 pt-9">
      <div className="rounded-3xl p-5 text-white" style={{ background: NAVY }}>
        {sent ? (
          <div className="text-center">
            <CalendarCheck className="mx-auto size-8 text-[#f5a300]" />
            <p className="mt-2 text-lg font-semibold">{sent === "accept" ? "Wonderful! We will call you shortly." : "We will call you back soon."}</p>
            <p className="mt-1 text-sm text-white/70">Our team has been notified.</p>
          </div>
        ) : (
          <>
            <p className="text-lg font-semibold">Ready to go solar?</p>
            <p className="mt-1 text-sm text-white/70">Tell us and our engineer will plan your site visit within 48 hours.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void send("accept")}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#f5a300] font-semibold text-[#0c1a35] disabled:opacity-60"
            >
              <Check className="size-5" /> Yes, I want to go ahead
            </button>
            <button type="button" disabled={busy} onClick={() => void send("callback")} className="mt-2 h-11 w-full rounded-2xl border border-white/25 text-sm font-medium disabled:opacity-60">
              I have questions, call me
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function Glow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <defs>
        <radialGradient id="cp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd25a" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#f5a300" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#f5a300" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="100" fill="url(#cp-glow)" />
      {Array.from({ length: 36 }, (_, i) => i * 10).map((d) => (
        <line key={d} x1="100" y1="100" x2={100 + 98 * Math.cos((d * Math.PI) / 180)} y2={100 + 98 * Math.sin((d * Math.PI) / 180)} stroke="#f5a300" strokeOpacity="0.18" strokeWidth="0.6" />
      ))}
    </svg>
  );
}
