/* eslint-disable @next/next/no-img-element */
import { Award, BadgeCheck, Building2, CalendarClock, Gauge, Landmark, MapPin, Phone, ShieldCheck, Sun, Users, Zap } from "lucide-react";

import { roofPlan } from "@/lib/quote/engine/drawings.js";
import { lakh, num } from "@/lib/quote/engine/util.js";
import { CheckIcon, Heading, PHOTO, Page, PanelArt, Rich, SunMotif, Svg, fmtDocDate, logoFor, type PageProps } from "./parts";

const CRED_ICONS = [Award, BadgeCheck, Landmark, Users];

/* ------------------------------------------------------------------ */
/* Cover                                                               */
/* ------------------------------------------------------------------ */
export function Cover(p: PageProps) {
  if (p.design === "clean") return <CoverClean {...p} />;
  if (p.design === "royal") return <CoverRoyal {...p} />;
  return <CoverBold {...p} />;
}

function coverFacts(p: PageProps) {
  const { q, c } = p;
  return [
    { k: "Solar panels", v: `${c.count} × ${q.system.module.brand} ${c.watt} Wp` },
    { k: "Inverter", v: `${q.system.inverter.brand} ${q.system.inverter.kw} kW` },
    { k: "Structure", v: `${q.site.clearHeightFt} ft elevated, HDG steel` },
    { k: "Saves you", v: `${lakh(c.year1, 2)} a year` },
  ];
}

function CoverBold(p: PageProps) {
  const { q, c, t, ctx } = p;
  return (
    <Page id="cover" design={p.design} chrome={false} n={p.n} total={p.total} q={q} ctx={ctx} className="cover-bold">
      <div className="img">
        <img src={PHOTO(q.photos.cover)} alt="" />
      </div>
      <SunMotif size={170} opacity={0.9} style={{ position: "absolute", right: "-62mm", top: "112mm" }} />
      <div className="cover-top">
        <img className="logo" src="/brand/logo-white.png" alt="Genius Solar" />
        <div className="meta">
          {ctx.draft ? <div style={{ color: "var(--gold-2)" }}>Draft pricing</div> : null}
          <div>Proposal {ctx.number}</div>
          <div>{fmtDocDate(ctx.issueDate)}</div>
        </div>
      </div>
      <div className="cover-text">
        <div className="eyebrow" style={{ color: "var(--gold-2)" }}>
          <Rich s={q.copy.cover.kicker} t={t} />
        </div>
        <div className="client" style={{ marginTop: "3mm" }}>
          {t.client}
        </div>
        <div className="for">{[q.client.address || q.client.city].filter(Boolean).join(", ")}</div>
        <div className="size">
          <span className="n">{c.kwpLabel}</span>
          <span className="u">kWp</span>
          <span className="d">on-grid rooftop solar plant</span>
        </div>
      </div>
      <div className="cover-facts">
        {coverFacts(p).map((f) => (
          <div key={f.k}>
            <div className="label">{f.k}</div>
            <div className="v">{f.v}</div>
          </div>
        ))}
      </div>
      <div className="cover-foot">
        <span>
          Prepared by {q.meta.preparedBy}, {q.meta.preparedRole} · {q.meta.preparedPhone}
        </span>
        <span>{ctx.company.web}</span>
      </div>
    </Page>
  );
}

function CoverClean(p: PageProps) {
  const { q, c, t, ctx } = p;
  return (
    <Page id="cover" design={p.design} chrome={false} n={p.n} total={p.total} q={q} ctx={ctx} className="cover-clean">
      <div className="img">
        <img src={PHOTO(q.photos.cover)} alt="" />
      </div>
      <div className="side">
        <img className="logo" src="/brand/logo-dark.png" alt="Genius Solar" />
        <div style={{ marginTop: "14mm" }}>
          <div className="eyebrow">
            <Rich s={q.copy.cover.kicker} t={t} />
          </div>
          <div className="label" style={{ marginTop: "2mm" }}>
            {ctx.number} · {fmtDocDate(ctx.issueDate)}
            {ctx.draft ? " · Draft" : ""}
          </div>
        </div>
        <div className="title">
          <div className="small" style={{ fontSize: "9pt", marginBottom: "3mm" }}>
            Prepared for
          </div>
          <div style={{ fontSize: "17pt", fontWeight: 700, color: "var(--navy)", letterSpacing: "-0.03em", lineHeight: 1.1 }}>{t.client}</div>
          <div className="small">{q.client.address || q.client.city}</div>
          <div className="n" style={{ marginTop: "9mm" }}>
            {c.kwpLabel}
            <small> kWp</small>
          </div>
          <div className="t">rooftop solar power plant</div>
        </div>
        <div className="facts">
          {coverFacts(p).map((f) => (
            <div key={f.k}>
              <div className="label">{f.k}</div>
              <div className="v">{f.v}</div>
            </div>
          ))}
        </div>
        <div className="small" style={{ marginTop: "8mm" }}>
          {q.meta.preparedBy}, {q.meta.preparedRole} · {q.meta.preparedPhone}
          <br />
          {ctx.company.web}
        </div>
      </div>
      <SunMotif size={64} opacity={0.9} style={{ position: "absolute", left: "70mm", top: "-20mm" }} />
    </Page>
  );
}

function CoverRoyal(p: PageProps) {
  const { q, c, t, ctx } = p;
  return (
    <Page id="cover" design={p.design} chrome={false} n={p.n} total={p.total} q={q} ctx={ctx}>
      <div style={{ position: "absolute", inset: 0, background: "var(--hero)" }} />
      <svg viewBox="0 0 210 297" width="210mm" height="297mm" style={{ position: "absolute", inset: 0 }} aria-hidden>
        <path d="M0 214 C 60 196, 140 236, 210 206 L210 297 L0 297Z" fill="#ffffff" />
        <path d="M0 206 C 60 188, 140 228, 210 198" fill="none" stroke="var(--gold)" strokeWidth="1.4" />
      </svg>
      <SunMotif size={110} opacity={0.5} style={{ position: "absolute", right: "-30mm", top: "-28mm" }} />
      <div className="cover-top">
        <img className="logo" src="/brand/logo-white.png" alt="Genius Solar" style={{ height: "12mm" }} />
        <div className="meta">
          {ctx.draft ? <div style={{ color: "var(--gold)" }}>Draft pricing</div> : null}
          <div>Proposal {ctx.number}</div>
          <div>{fmtDocDate(ctx.issueDate)}</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: "14mm", top: "38mm", width: "90mm", color: "#fff" }}>
        <div className="eyebrow" style={{ color: "var(--gold)" }}>
          <Rich s={q.copy.cover.kicker} t={t} />
        </div>
        <div style={{ fontSize: "30pt", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, marginTop: "4mm" }}>
          Solar power plant
          <br />
          <span style={{ color: "var(--gold)" }}>{c.kwpLabel} kWp</span>
        </div>
        <div style={{ marginTop: "8mm", fontSize: "9pt", opacity: 0.75 }}>Prepared for</div>
        <div style={{ fontSize: "16pt", fontWeight: 700, marginTop: "1mm" }}>{t.client}</div>
        <div style={{ fontSize: "9pt", opacity: 0.75 }}>{q.client.address || q.client.city}</div>
      </div>
      <div
        style={{
          position: "absolute",
          right: "14mm",
          top: "38mm",
          width: "80mm",
          height: "112mm",
          borderRadius: "40mm 40mm 6mm 6mm",
          overflow: "hidden",
          border: "1.6mm solid rgba(255,255,255,0.9)",
          boxShadow: "0 3mm 10mm rgba(0,0,0,0.25)",
        }}
      >
        <img src={PHOTO(q.photos.cover)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      <div style={{ position: "absolute", left: "14mm", right: "14mm", top: "226mm", display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "3mm" }}>
        {coverFacts(p).map((f) => (
          <div key={f.k} style={{ background: "#eef2ff", borderRadius: "3mm", padding: "3.5mm" }}>
            <div className="label" style={{ color: "#4b5b9c" }}>
              {f.k}
            </div>
            <div style={{ fontWeight: 700, color: "var(--navy)", marginTop: "1mm", fontSize: "9.4pt", lineHeight: 1.25 }}>{f.v}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: "14mm", right: "14mm", bottom: "10mm", display: "flex", justifyContent: "space-between", fontSize: "8pt", color: "var(--navy)" }}>
        <span>
          {q.meta.preparedBy}, {q.meta.preparedRole} · {q.meta.preparedPhone}
        </span>
        <span style={{ fontWeight: 600 }}>{ctx.company.web}</span>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* About us                                                            */
/* ------------------------------------------------------------------ */
export function About(p: PageProps) {
  const { q, t, ctx } = p;
  const co = ctx.company;
  const photos = q.photos.about ?? [];
  const brands = (co.brands ?? []).map((b) => ({ b, logo: logoFor(b) })).filter((x) => x.logo);
  const uniqueLogos = [...new Map(brands.map((x) => [x.logo, x])).values()];
  const stats = co.stats ?? {};
  const hasStats = Boolean(stats.installations || stats.kwInstalled || stats.googleRating);

  return (
    <Page id="about" design={p.design} n={p.n} total={p.total} title="About us" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="About us" title={q.copy.about.title} lead={q.copy.about.lead} t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "104mm 1fr", gridTemplateRows: "92mm", gap: "4mm" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gridTemplateRows: "minmax(0,1fr) minmax(0,1fr)", gap: "3mm", minHeight: 0 }}>
            <div className="photo" style={{ gridRow: "span 2" }}>
              <img src={PHOTO(photos[0] ?? "team-under-array.jpg")} alt="" />
            </div>
            <div className="photo">
              <img src={PHOTO(photos[1] ?? "handover-ceremony.jpg")} alt="" />
            </div>
            <div className="photo">
              <img src={PHOTO(photos[2] ?? "crew-rooftop.jpg")} alt="" />
            </div>
          </div>
          <div className="hero-card" style={{ display: "flex", flexDirection: "column", gap: "3mm", position: "relative", overflow: "hidden" }}>
            <SunMotif size={70} opacity={0.35} style={{ position: "absolute", right: "-26mm", top: "-26mm" }} />
            <div className="label">A note from the proprietor</div>
            <p style={{ margin: 0, fontSize: "9.6pt", lineHeight: 1.5 }}>
              <Rich s={q.copy.note.body} t={t} />
            </p>
            <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: "3mm" }}>
              <img src={PHOTO("proprietor.jpg")} alt="" style={{ width: "12mm", height: "12mm", borderRadius: "50%", objectFit: "cover", border: "0.5mm solid var(--accent)" }} />
              <div>
                <div style={{ fontWeight: 700 }}>{co.proprietor ?? q.meta.preparedBy}</div>
                <div className="label">
                  {co.proprietorRole ?? "Proprietor"} · {co.name}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid-2" style={{ gap: "3mm" }}>
          {(co.credentials ?? []).slice(0, 4).map((cr, i) => {
            const Icon = CRED_ICONS[i % CRED_ICONS.length]!;
            return (
              <div key={cr.title} className="card" style={{ display: "flex", gap: "3mm", padding: "3.4mm" }}>
                <span style={{ flex: "none", width: "9mm", height: "9mm", borderRadius: "2.5mm", background: "var(--gold-soft)", color: "var(--gold-ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon size={16} />
                </span>
                <div>
                  <div style={{ fontWeight: 650, color: "var(--navy)" }}>{cr.title}</div>
                  <div className="small">{cr.body}</div>
                </div>
              </div>
            );
          })}
        </div>

        {hasStats ? (
          <div className="grid-4">
            {stats.installations ? <Stat v={num(stats.installations)} s="rooftops installed" /> : null}
            {stats.kwInstalled ? <Stat v={`${num(stats.kwInstalled)} kW`} s="solar installed" /> : null}
            {stats.googleRating ? <Stat v={`${stats.googleRating} ★`} s={`Google rating${stats.googleReviews ? ` (${stats.googleReviews})` : ""}`} /> : null}
            {co.yearsInBusiness ? <Stat v={`${co.yearsInBusiness}+ years`} s="serving Indore" /> : null}
          </div>
        ) : (
          <div className="grid-3">
            <Why icon={MapPin} t="Local team" b="Office in Vijay Nagar. Our engineers know Indore roofs and DISCOM rules." />
            <Why icon={Users} t="Our own installers" b="No sub-contracting. The same trained team builds every plant." />
            <Why icon={Phone} t="One number for life" b="Service, claims and questions: you call us, we handle it." />
          </div>
        )}

        <div className="card" style={{ marginTop: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3mm" }}>
            <div className="label">Brands we install</div>
            <div className="label">Service area</div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6mm" }}>
            <div className="logos" style={{ flex: 1, justifyContent: "flex-start", gap: "8mm" }}>
              {uniqueLogos.map((x) => (
                <img key={x.b} src={x.logo!} alt={x.b} style={{ height: "8.5mm" }} />
              ))}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5mm", justifyContent: "flex-end", maxWidth: "80mm" }}>
              {(co.serviceArea ?? []).map((a) => (
                <span key={a} className="chip" style={{ background: "#fff" }}>
                  {a}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

function Stat({ v, s }: { v: string; s: string }) {
  return (
    <div className="card stat">
      <span className="v">{v}</span>
      <span className="s">{s}</span>
    </div>
  );
}

function Why({ icon: Icon, t, b }: { icon: typeof Sun; t: string; b: string }) {
  return (
    <div className="card" style={{ padding: "3.6mm" }}>
      <Icon size={17} color="var(--gold-ink)" />
      <div style={{ fontWeight: 650, color: "var(--navy)", marginTop: "1.6mm" }}>{t}</div>
      <div className="small" style={{ marginTop: "0.6mm" }}>
        {b}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Your system (3D model with callouts)                                */
/* ------------------------------------------------------------------ */
const PIN_ITEMS = [
  { id: "modules", t: (p: PageProps) => `${p.c.count} × ${p.q.system.module.brand} ${p.c.watt} Wp panels`, s: () => "N-type TOPCon bifacial, made in India (DCR)" },
  { id: "structure", t: (p: PageProps) => `Elevated structure, ${p.q.site.clearHeightFt} ft high`, s: () => "Hot-dip galvanised steel, braced" },
  { id: "pedestal", t: () => "RCC pedestals", s: () => "No drilling into your roof" },
  { id: "la", t: () => "Lightning arrester", s: () => "Above the highest point of the array" },
  { id: "inverter", t: (p: PageProps) => `${p.q.system.inverter.brand} ${p.q.system.inverter.kw} kW inverter`, s: (p: PageProps) => p.q.site.inverterLocation },
  { id: "meter", t: () => "Net meter", s: () => "Two-way meter fitted by the DISCOM" },
];

export function System(p: PageProps) {
  const { q, c, t, ctx } = p;
  const shot = ctx.renders?.roof;
  const area = c.arrayArea * 10.764;
  return (
    <Page id="system" design={p.design} n={p.n} total={p.total} title="Your system" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Your system" title={q.copy.system.title} lead={q.copy.system.lead} t={t} />
        <div className="render" style={{ height: "112mm" }}>
          {shot?.src ? (
            <>
              <img src={shot.src} alt="3D model of your solar plant" />
              {PIN_ITEMS.map((it, i) => {
                const pos = shot.pins?.[it.id];
                return pos ? (
                  <span key={it.id} className={`pin ${i === 0 ? "gold" : ""}`} style={{ left: `${pos.x}%`, top: `${pos.y}%` }}>
                    {i + 1}
                  </span>
                ) : null;
              })}
              <span className="chip" style={{ position: "absolute", left: "3mm", top: "3mm", background: "rgba(255,255,255,0.9)" }}>
                3D model of your plant
              </span>
            </>
          ) : (
            <>
              <img src={PHOTO("wide-elevated-array.jpg")} alt="" />
              <span className="chip" style={{ position: "absolute", left: "3mm", top: "3mm", background: "rgba(255,255,255,0.9)" }}>
                A similar elevated plant by our team
              </span>
            </>
          )}
        </div>
        {shot?.src ? (
          <div className="legend">
            {PIN_ITEMS.map((it, i) => !shot.pins?.[it.id] ? null : (
              <div key={it.id}>
                <span className="k" style={i === 0 ? { background: "var(--gold)", color: "var(--navy)" } : undefined}>
                  {i + 1}
                </span>
                <b>{it.t(p)}</b> <span className="small">· {it.s(p)}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className="grid-4">
          <Big icon={Sun} label="System size" v={`${c.kwpLabel} kWp`} s={`${c.count} panels of ${c.watt} Wp`} />
          <Big icon={Zap} label="Inverter" v={`${q.system.inverter.kw} kW`} s={`${q.system.inverter.brand}, ${String(q.system.inverter.phase).toLowerCase()}`} />
          <Big icon={Gauge} label="Generation" v={`${num(c.annual)}`} s="units a year (estimated)" />
          <Big icon={Building2} label="Panel area" v={`${num(area)} sq ft`} s={`${q.site.clearHeightFt} ft clear height below`} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 74mm", gap: "4mm", alignItems: "stretch", minHeight: 0, flex: 1 }}>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1.8mm" }}>
            <div className="h2" style={{ margin: 0 }}>
              Designed for your site
            </div>
            {[
              `South-facing at ${q.site.tilt}° for the most units in Indore's sun`,
              `${q.site.clearHeightFt} ft clear height: your terrace stays usable and shaded`,
              `${q.site.shading}`,
              `Cables in conduit, ${q.site.inverterLocation.toLowerCase()} inverter`,
            ].map((x) => (
              <div key={x} className="check">
                <CheckIcon />
                <span>{x}</span>
              </div>
            ))}
          </div>
          <div className="card" style={{ padding: "2mm", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Svg
              html={roofPlan({
                tables: c.tables,
                module: q.system.module,
                tilt: +q.site.tilt,
                roofW: +q.site.roofWidth,
                roofD: +q.site.roofDepth,
                arrangement: q.system.layout.arrangement,
                w: 68,
                h: 50,
                lat: +q.site.latitude,
              })}
            />
          </div>
        </div>
      </div>
    </Page>
  );
}

function Big({ icon: Icon, label, v, s }: { icon: typeof Sun; label: string; v: string; s: string }) {
  return (
    <div className="card stat" style={{ padding: "3.4mm" }}>
      <span className="label" style={{ display: "flex", alignItems: "center", gap: "1.4mm" }}>
        <Icon size={11} /> {label}
      </span>
      <span className="v">{v}</span>
      <span className="s">{s}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Components and brands                                               */
/* ------------------------------------------------------------------ */
export function Components(p: PageProps) {
  const { q, t, ctx } = p;
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => t[k] ?? m);
  const rows = q.bom.slice(0, 9);
  return (
    <Page id="components" design={p.design} n={p.n} total={p.total} title="Components" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Components and brands" title={q.copy.components.title} lead={q.copy.components.lead} t={t} />
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: "40mm" }}>Component</th>
              <th style={{ width: "26mm" }}>Brand</th>
              <th>Specification</th>
              <th style={{ width: "28mm" }}>Warranty</th>
              <th className="r" style={{ width: "20mm" }}>
                Qty
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const logo = logoFor(r.make);
              return (
                <tr key={r.item}>
                  <td style={{ fontWeight: 650, color: "var(--navy)" }}>{r.item}</td>
                  <td>{logo ? <img src={logo} alt={r.make} style={{ height: "6mm", maxWidth: "24mm", objectFit: "contain" }} /> : <span style={{ fontWeight: 600 }}>{r.make}</span>}</td>
                  <td>{fill(r.spec)}</td>
                  <td className="small">{fill(r.warranty ?? "")}</td>
                  <td className="r" style={{ whiteSpace: "nowrap" }}>
                    {fill(r.qty)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm", flex: 1, minHeight: 0 }}>
          <div className="hero-card" style={{ display: "grid", gridTemplateColumns: "34mm 1fr", gap: "4mm", padding: "4mm" }}>
            <div className="photo" style={{ height: "100%", minHeight: "52mm" }}>
              <img src={PHOTO(q.photos.structure)} alt="" />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2mm" }}>
              <div className="label">Why the structure lasts</div>
              {[
                ["Hot-dip galvanised", "Zinc-coated inside and out: no rust for decades."],
                ["RCC pedestals", "Anchored on concrete. Your roof waterproofing stays untouched."],
                [`${q.site.clearHeightFt} ft clear height`, "Walk, dry clothes or sit under the panels."],
                ["Wind-load design", "Built for Indore storms (IS 875)."],
              ].map(([a, b]) => (
                <div key={a}>
                  <div style={{ fontWeight: 650 }} className="gold">
                    {a}
                  </div>
                  <div style={{ fontSize: "7.8pt", opacity: 0.8 }}>{b}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "2.4mm" }}>
            <div className="label">Why N-type TOPCon panels</div>
            <PanelArt cols={7} rows={2} style={{ width: "100%", height: "22mm" }} />
            {[
              ["More units in summer", `Loses only ${Math.abs(q.system.module.tempCoeff)}% per °C of heat.`],
              ["Lasts longer", `${q.system.module.degradationAnnual}% loss a year, ${q.system.module.warrantyPerformance} year power warranty.`],
              ["Bifacial glass", "Also catches light reflected from your roof."],
            ].map(([a, b]) => (
              <div key={a} className="check">
                <CheckIcon />
                <span>
                  <b style={{ color: "var(--navy)" }}>{a}.</b> {b}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="small" style={{ display: "flex", alignItems: "center", gap: "2mm" }}>
          <ShieldCheck size={12} /> All material is new, genuine and bought from authorised distributors. Datasheets on request.
          <CalendarClock size={12} style={{ marginLeft: "auto" }} /> Valid till {fmtDocDate(ctx.validUntil)}
        </div>
      </div>
    </Page>
  );
}
