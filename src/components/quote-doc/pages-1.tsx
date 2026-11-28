/* eslint-disable @next/next/no-img-element */
import { Award, BadgeCheck, Gauge, Landmark, MapPin, Phone, Sun, Users, Wallet, Wrench, Zap } from "lucide-react";

import { fillTokens } from "@/lib/quote/compute";
import { lakh, num } from "@/lib/quote/engine/util.js";
import { isElevated } from "@/lib/quote/structure";
import { PHOTO, Page, Rich, SunMotif, fmtDocDate, logoFor, type PageProps } from "./parts";

const CRED_ICONS = [Award, BadgeCheck, Landmark, Users];

/** "Elevated hot-dip galvanised steel structure" -> "Galvanised steel structure" for short facts. */
const shortStructure = (type: string) => {
  const t = type.toLowerCase();
  if (t.includes("galvan")) return "Galvanised steel structure";
  return type;
};

export function structureFact(q: PageProps["q"]) {
  const clear = Number(q.site.clearHeightFt) || 0;
  return isElevated(clear) ? `${clear} ft elevated, galvanised steel` : shortStructure(q.system.structure.type);
}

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
    { k: "Solar panels", v: `${c.count} × ${q.system.module.brand} ${c.watt} Wp`, e: "system:system.module.count" },
    { k: "Inverter", v: `${q.system.inverter.brand} ${q.system.inverter.kw} kW`, e: "system:system.inverter.productId" },
    { k: "Structure", v: structureFact(q), e: "system:site.clearHeightFt" },
    { k: "Saves you", v: c.year1 > 0 ? `${lakh(c.year1, 2)} a year` : `${num(c.annual)} units a year`, e: "savings:energy.tariff" },
  ];
}

const placeOf = (p: PageProps) => p.q.client.address || p.q.client.city;

function CoverBold(p: PageProps) {
  const { q, c, t, ctx } = p;
  return (
    <Page id="cover" design={p.design} chrome={false} n={p.n} total={p.total} q={q} ctx={ctx} className="cover-bold">
      <div className="img" data-edit="photos:photos.cover">
        <img src={PHOTO(q.photos.cover)} alt="" />
      </div>
      <SunMotif size={150} opacity={0.85} style={{ position: "absolute", right: "-58mm", top: "120mm" }} />
      <div className="cover-top">
        <img className="logo" src="/brand/logo-white.png" alt="Genius Solar" />
        <div className="meta" data-edit="meta:meta.status">
          {ctx.draft ? <div style={{ color: "var(--gold-2)" }}>Draft pricing</div> : null}
          <div>Proposal {ctx.number}</div>
          <div>{fmtDocDate(ctx.issueDate)}</div>
        </div>
      </div>
      <div className="cover-text">
        <div className="eyebrow" style={{ color: "var(--gold-2)" }}>
          <span data-edit="wording:copy.cover.kicker"><Rich s={q.copy.cover.kicker} t={t} /></span>
        </div>
        {t.client ? (
          <div className="client" data-edit="customer:client.name" style={{ marginTop: "3mm" }}>
            {t.client}
          </div>
        ) : null}
        {placeOf(p) ? <div className="for" data-edit="customer:client.address">{placeOf(p)}</div> : null}
        <div className="size" data-edit="system:system.module.count">
          <span className="n">{c.kwpLabel}</span>
          <span className="u">kWp</span>
          <span className="d">on-grid rooftop solar plant</span>
        </div>
      </div>
      <div className="cover-facts">
        {coverFacts(p).map((f) => (
          <div key={f.k} data-edit={f.e}>
            <div className="label">{f.k}</div>
            <div className="v">{f.v}</div>
          </div>
        ))}
      </div>
      <div className="cover-foot">
        <span data-edit="meta:meta.preparedBy">
          Prepared by {[q.meta.preparedBy, q.meta.preparedRole].filter(Boolean).join(", ")}
          {q.meta.preparedPhone ? ` · ${q.meta.preparedPhone}` : ""}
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
      <div className="img" data-edit="photos:photos.cover">
        <img src={PHOTO(q.photos.cover)} alt="" />
      </div>
      <div className="side">
        <img className="logo" src="/brand/logo-dark.png" alt="Genius Solar" />
        <div style={{ marginTop: "14mm" }}>
          <div className="eyebrow">
            <span data-edit="wording:copy.cover.kicker"><Rich s={q.copy.cover.kicker} t={t} /></span>
          </div>
          <div className="label" data-edit="meta:meta.status" style={{ marginTop: "2mm" }}>
            {ctx.number} · {fmtDocDate(ctx.issueDate)}
            {ctx.draft ? " · Draft" : ""}
          </div>
        </div>
        <div className="title">
          {t.client ? (
            <>
              <div className="small" style={{ fontSize: "9pt", marginBottom: "3mm" }}>
                Prepared for
              </div>
              <div data-edit="customer:client.name" style={{ fontSize: "18pt", fontWeight: 700, color: "var(--navy)", letterSpacing: "-0.03em", lineHeight: 1.1 }}>{t.client}</div>
            </>
          ) : null}
          {placeOf(p) ? <div className="small" data-edit="customer:client.address">{placeOf(p)}</div> : null}
          <div className="n" data-edit="system:system.module.count" style={{ marginTop: "9mm" }}>
            {c.kwpLabel}
            <small> kWp</small>
          </div>
          <div className="t">rooftop solar power plant</div>
        </div>
        <div className="facts">
          {coverFacts(p).map((f) => (
            <div key={f.k} data-edit={f.e}>
              <div className="label">{f.k}</div>
              <div className="v">{f.v}</div>
            </div>
          ))}
        </div>
        <div className="small" data-edit="meta:meta.preparedBy" style={{ marginTop: "8mm" }}>
          {[q.meta.preparedBy, q.meta.preparedRole].filter(Boolean).join(", ")}
          {q.meta.preparedPhone ? ` · ${q.meta.preparedPhone}` : ""}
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
        <div className="meta" data-edit="meta:meta.status">
          {ctx.draft ? <div style={{ color: "var(--gold)" }}>Draft pricing</div> : null}
          <div>Proposal {ctx.number}</div>
          <div>{fmtDocDate(ctx.issueDate)}</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: "14mm", top: "40mm", width: "92mm", color: "#fff" }}>
        <div className="eyebrow" style={{ color: "var(--gold)" }}>
          <span data-edit="wording:copy.cover.kicker"><Rich s={q.copy.cover.kicker} t={t} /></span>
        </div>
        <div style={{ fontSize: "31pt", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, marginTop: "4mm" }}>
          Solar power plant
          <br />
          <span data-edit="system:system.module.count" style={{ color: "var(--gold)" }}>{c.kwpLabel} kWp</span>
        </div>
        {t.client ? (
          <>
            <div style={{ marginTop: "9mm", fontSize: "9pt", opacity: 0.75 }}>Prepared for</div>
            <div data-edit="customer:client.name" style={{ fontSize: "17pt", fontWeight: 700, marginTop: "1mm" }}>{t.client}</div>
          </>
        ) : null}
        {placeOf(p) ? <div data-edit="customer:client.address" style={{ fontSize: "9pt", opacity: 0.75 }}>{placeOf(p)}</div> : null}
      </div>
      <div
        style={{
          position: "absolute",
          right: "14mm",
          top: "38mm",
          width: "80mm",
          height: "116mm",
          borderRadius: "40mm 40mm 6mm 6mm",
          overflow: "hidden",
          border: "1.6mm solid rgba(255,255,255,0.9)",
          boxShadow: "0 3mm 10mm rgba(0,0,0,0.25)",
        }}
      >
        <img data-edit="photos:photos.cover" src={PHOTO(q.photos.cover)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      <div style={{ position: "absolute", left: "14mm", right: "14mm", top: "228mm", display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "3mm" }}>
        {coverFacts(p).map((f) => (
          <div key={f.k} data-edit={f.e} style={{ background: "#eef2ff", borderRadius: "3mm", padding: "3.5mm" }}>
            <div className="label" style={{ color: "#4b5b9c" }}>
              {f.k}
            </div>
            <div style={{ fontWeight: 700, color: "var(--navy)", marginTop: "1mm", fontSize: "9.6pt", lineHeight: 1.25 }}>{f.v}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: "14mm", right: "14mm", bottom: "10mm", display: "flex", justifyContent: "space-between", fontSize: "8pt", color: "var(--navy)" }}>
        <span data-edit="meta:meta.preparedBy">
          {[q.meta.preparedBy, q.meta.preparedRole].filter(Boolean).join(", ")}
          {q.meta.preparedPhone ? ` · ${q.meta.preparedPhone}` : ""}
        </span>
        <span style={{ fontWeight: 600 }}>{ctx.company.web}</span>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Why Genius Solar                                                    */
/* ------------------------------------------------------------------ */
export function About(p: PageProps) {
  const { q, t, ctx } = p;
  const co = ctx.company;
  const photos = q.photos.about ?? [];
  const brands = (co.brands ?? []).map((b) => ({ b, logo: logoFor(b) })).filter((x) => x.logo);
  const uniqueLogos = [...new Map(brands.map((x) => [x.logo, x])).values()];
  const st = co.stats ?? {};
  const facts = [
    co.yearsInBusiness ? { v: `${co.yearsInBusiness}+`, s: "years serving Indore" } : null,
    st.installations ? { v: num(st.installations), s: "rooftops installed" } : null,
    st.kwInstalled ? { v: `${num(st.kwInstalled)} kW`, s: "solar installed" } : null,
    st.googleRating ? { v: `${st.googleRating} ★`, s: `Google rating${st.googleReviews ? `, ${st.googleReviews} reviews` : ""}` } : null,
  ].filter(Boolean) as { v: string; s: string }[];
  const promises = [
    { icon: Wrench, t: "Our own installers", b: "No sub-contracting. One trained team builds every plant." },
    { icon: MapPin, t: "Local office", b: "Vijay Nagar, Indore. Engineers who know Indore roofs and DISCOM rules." },
    { icon: Phone, t: "One number for life", b: "Service, claims and questions: you call us, we handle it." },
  ].slice(0, Math.max(1, 4 - facts.length));

  return (
    <Page id="about" design={p.design} n={p.n} total={p.total} title="Why Genius Solar" q={q} ctx={ctx} t={t} head={{ eyebrow: "Why Genius Solar", title: q.copy.about.title, lead: q.copy.about.lead }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: "106mm 1fr", gap: "4mm", flex: 1, minHeight: "84mm" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gridTemplateRows: "minmax(0,1fr) minmax(0,1fr)", gap: "3mm", minHeight: 0 }}>
            <div className="photo" data-edit="photos:photos.about.0" style={{ gridRow: "span 2" }}>
              <img src={PHOTO(photos[0] ?? "team-under-array.jpg")} alt="" />
            </div>
            <div className="photo" data-edit="photos:photos.about.1">
              <img src={PHOTO(photos[1] ?? "handover-ceremony.jpg")} alt="" />
            </div>
            <div className="photo" data-edit="photos:photos.about.2">
              <img src={PHOTO(photos[2] ?? "crew-rooftop.jpg")} alt="" />
            </div>
          </div>
          <div className="hero-card" style={{ display: "flex", flexDirection: "column", gap: "3mm", position: "relative", overflow: "hidden" }}>
            <SunMotif size={70} opacity={0.35} style={{ position: "absolute", right: "-26mm", top: "-26mm" }} />
            <div className="label">A note from the proprietor</div>
            <p data-edit="wording:copy.note.body" style={{ margin: 0, fontSize: "10.4pt", lineHeight: 1.5 }}>
              <Rich s={q.copy.note.body} t={t} />
            </p>
            <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: "3mm" }}>
              <img src={PHOTO("proprietor.jpg")} alt="" style={{ width: "13mm", height: "13mm", borderRadius: "50%", objectFit: "cover", border: "0.5mm solid var(--accent)" }} />
              <div>
                <div style={{ fontWeight: 700 }}>{co.proprietor ?? q.meta.preparedBy}</div>
                <div className="label">
                  {co.proprietorRole ?? "Proprietor"} · {co.name}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hero-card" data-edit="settings:company" style={{ display: "grid", gridTemplateColumns: `repeat(${facts.length + promises.length}, 1fr)`, gap: "5mm", padding: "5mm 6mm" }}>
          {facts.map((f) => (
            <div key={f.s} className="stat">
              <span className="v gold" style={{ fontSize: "24pt" }}>
                {f.v}
              </span>
              <span className="s">{f.s}</span>
            </div>
          ))}
          {promises.map((x) => (
            <div key={x.t} style={{ display: "flex", flexDirection: "column", gap: "1.2mm" }}>
              <x.icon size={18} style={{ color: "var(--accent)" }} />
              <div style={{ fontWeight: 700, fontSize: "10pt" }}>{x.t}</div>
              <div style={{ fontSize: "8pt", opacity: 0.75, lineHeight: 1.35 }}>{x.b}</div>
            </div>
          ))}
        </div>

        <div className="grid-2" data-edit="settings:company" style={{ gap: "3mm" }}>
          {(co.credentials ?? []).slice(0, 4).map((cr, i) => {
            const Icon = CRED_ICONS[i % CRED_ICONS.length]!;
            return (
              <div key={cr.title} className="card" style={{ display: "flex", gap: "3.5mm", padding: "3.8mm", alignItems: "center" }}>
                <span style={{ flex: "none", width: "11mm", height: "11mm", borderRadius: "3mm", background: "var(--navy)", color: "var(--gold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon size={19} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, color: "var(--title)", fontSize: "10pt" }}>{cr.title}</div>
                  <div className="small">{cr.body}</div>
                </div>
              </div>
            );
          })}
        </div>

        {uniqueLogos.length ? (
          <div data-edit="settings:company" style={{ display: "flex", alignItems: "center", gap: "6mm", padding: "1mm 1mm 0" }}>
            <span className="label" style={{ flex: "none" }}>
              Brands we install
            </span>
            <div className="logos" style={{ flex: 1 }}>
              {uniqueLogos.map((x) => (
                <img key={x.b} src={x.logo!} alt={x.b} style={{ height: "9mm" }} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Your system and components                                          */
/* ------------------------------------------------------------------ */
const PIN_ITEMS = [
  { id: "modules", t: (p: PageProps) => `${p.c.count} × ${p.q.system.module.brand} ${p.c.watt} Wp panels` },
  { id: "structure", t: (p: PageProps) => structureFact(p.q) },
  { id: "pedestal", t: () => "RCC pedestals, no drilling" },
  { id: "la", t: () => "Lightning arrester" },
  { id: "inverter", t: (p: PageProps) => `${p.q.system.inverter.brand} ${p.q.system.inverter.kw} kW inverter` },
  { id: "meter", t: () => "Net meter (by the DISCOM)" },
];

export function System(p: PageProps) {
  const { q, c, t, ctx } = p;
  const shot = ctx.renders?.roof;
  const pins = shot?.src ? PIN_ITEMS.map((it, i) => ({ ...it, i, pos: shot.pins?.[it.id] })).filter((x) => x.pos) : [];
  const rows = q.bom.slice(0, 9);
  const fill = (s: string | undefined) => fillTokens(s, t);

  return (
    <Page id="system" design={p.design} n={p.n} total={p.total} title="Your system" q={q} ctx={ctx} t={t} head={{ eyebrow: "Your system", title: q.copy.system.title, lead: q.copy.system.lead }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: "124mm 1fr", gap: "4mm" }}>
          {/* Same aspect as the 3D picture (1820 x 1120) so the numbered pins land exactly. */}
          <div className="render" data-edit="site:site.roofWidth" style={{ aspectRatio: "182 / 112" }}>
            {shot?.src ? (
              <>
                <img src={shot.src} alt="3D model of your solar plant" style={{ position: "absolute", inset: 0 }} />
                {pins.map((it) => (
                  <span key={it.id} className={`pin ${it.i === 0 ? "gold" : ""}`} style={{ left: `${it.pos!.x}%`, top: `${it.pos!.y}%` }}>
                    {it.i + 1}
                  </span>
                ))}
                <span className="chip" style={{ position: "absolute", left: "3mm", top: "3mm", background: "rgba(255,255,255,0.92)", fontWeight: 600 }}>
                  3D model of your plant
                </span>
              </>
            ) : (
              <>
                <img src={PHOTO(isElevated(q.site.clearHeightFt) ? "wide-elevated-array.jpg" : "metal-roof-array.jpg")} alt="" style={{ position: "absolute", inset: 0 }} />
                <span className="chip" style={{ position: "absolute", left: "3mm", top: "3mm", background: "rgba(255,255,255,0.92)", fontWeight: 600 }}>
                  A plant built by our team
                </span>
              </>
            )}
          </div>
          <div style={{ display: "grid", gridTemplateRows: "repeat(4, 1fr)", gap: "2.6mm" }}>
            <Big e="system:system.module.count" icon={Sun} label="System size" v={`${c.kwpLabel} kWp`} s={`${c.count} panels of ${c.watt} Wp`} />
            <Big e="system:system.inverter.productId" icon={Zap} label="Inverter" v={`${q.system.inverter.kw} kW`} s={`${q.system.inverter.brand}, ${String(q.system.inverter.phase).toLowerCase()}`} />
            <Big e="system:system.module.count" icon={Gauge} label="Generation" v={num(c.annual)} s="units a year (estimated)" />
            <Big e="savings:energy.tariff" icon={Wallet} label="Saves you" v={lakh(c.year1, 2)} s="in the first year" />
          </div>
        </div>
        {pins.length ? (
          <div className="legend" data-edit="system:system.module.count" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginTop: "-1mm" }}>
            {pins.map((it) => (
              <div key={it.id} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <span className="k" style={it.i === 0 ? { background: "var(--gold)", color: "var(--navy)" } : undefined}>
                  {it.i + 1}
                </span>
                {it.t(p)}
              </div>
            ))}
          </div>
        ) : null}

        <div style={{ flex: 1, minHeight: 0 }}>
        <table className="t" style={{ height: "100%" }}>
          <thead data-edit="components:bom">
            <tr style={{ height: "7mm" }}>
              <th style={{ width: "40mm" }}>What goes on your roof</th>
              <th style={{ width: "27mm" }}>Brand</th>
              <th>Specification</th>
              <th style={{ width: "27mm" }}>Warranty</th>
              <th className="r" style={{ width: "19mm" }}>
                Qty
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const make = fill(r.make);
              const logo = logoFor(make);
              return (
                <tr key={i} data-edit={`components:bom.${i}`}>
                  <td style={{ fontWeight: 650, color: "var(--navy)" }}>{fill(r.item)}</td>
                  <td>{logo ? <img src={logo} alt={make} style={{ height: "6mm", maxWidth: "25mm", objectFit: "contain" }} /> : <span style={{ fontWeight: 600 }}>{make}</span>}</td>
                  <td>{fill(r.spec)}</td>
                  <td className="small">{fill(r.warranty)}</td>
                  <td className="r" style={{ whiteSpace: "nowrap" }}>
                    {fill(r.qty)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    </Page>
  );
}

function Big({ icon: Icon, label, v, s, e }: { icon: typeof Sun; label: string; v: string; s: string; e?: string }) {
  return (
    <div className="card stat" data-edit={e} style={{ padding: "3mm 3.6mm", justifyContent: "center" }}>
      <span className="label" style={{ display: "flex", alignItems: "center", gap: "1.4mm" }}>
        <Icon size={11} /> {label}
      </span>
      <span className="v">{v}</span>
      <span className="s">{s}</span>
    </div>
  );
}
