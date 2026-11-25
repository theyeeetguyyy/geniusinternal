import { CalendarCheck, Droplets, Headphones, LineChart, ShieldCheck } from "lucide-react";

import { qrPath, upiLink } from "@/lib/quote/compute";
import { singleLine, structureElevation, sunPath, roofPlan } from "@/lib/quote/engine/drawings.js";
import { lakh, rupee } from "@/lib/quote/engine/util.js";
import { CheckIcon, Heading, Page, Rich, SunMotif, Svg, fmtDocDate, type PageProps } from "./parts";

const fillT = (s: string, t: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => t[k] ?? m);
const SERVICE_ICONS = [CalendarCheck, LineChart, Droplets, Headphones, ShieldCheck];

/* ------------------------------------------------------------------ */
/* Warranty and service                                                */
/* ------------------------------------------------------------------ */
export function Warranty(p: PageProps) {
  const { q, t, ctx } = p;
  const max = Math.max(30, ...q.warranty.map((w) => w.years));
  return (
    <Page id="warranty" design={p.design} n={p.n} total={p.total} title="Warranty and service" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Warranty and service" title={q.copy.warranty.title} lead={q.copy.warranty.lead} t={t} />

        <div className="card">
          <div style={{ display: "grid", gridTemplateColumns: "52mm 1fr 14mm", gap: "3mm", marginBottom: "1mm" }}>
            <span className="label">What is covered</span>
            <span className="label" style={{ display: "flex", justifyContent: "space-between" }}>
              {[0, 5, 10, 15, 20, 25, 30].filter((y) => y <= max).map((y) => (
                <span key={y}>{y}</span>
              ))}
            </span>
            <span className="label" style={{ textAlign: "right" }}>
              Years
            </span>
          </div>
          {q.warranty.map((w) => (
            <div key={w.label} className="wbar">
              <div>
                <div style={{ fontWeight: 650, color: "var(--navy)" }}>{w.label}</div>
                <div className="small">{w.by}</div>
              </div>
              <div className="track">
                <div className={`fill ${w.self ? "self" : ""}`} style={{ width: `${(w.years / max) * 100}%` }} />
              </div>
              <div style={{ textAlign: "right", fontWeight: 700, fontSize: "12pt", color: "var(--navy)" }}>{w.years}</div>
            </div>
          ))}
          <div className="small" style={{ display: "flex", gap: "4mm", marginTop: "2mm" }}>
            <span>
              <span style={{ display: "inline-block", width: "3mm", height: "2mm", background: "var(--navy)", borderRadius: "1mm", marginRight: "1mm" }} />
              Manufacturer
            </span>
            <span>
              <span style={{ display: "inline-block", width: "3mm", height: "2mm", background: "var(--gold)", borderRadius: "1mm", marginRight: "1mm" }} />
              Genius Solar
            </span>
          </div>
        </div>

        <div>
          <div className="h2">5 years free service, included</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "3mm" }}>
            {q.service.items.map((s, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length]!;
              return (
                <div key={s.t} className="card" style={{ padding: "3.2mm", display: "flex", flexDirection: "column", gap: "1.6mm" }}>
                  <span style={{ width: "8mm", height: "8mm", borderRadius: "2.4mm", background: "var(--gold-soft)", color: "var(--gold-ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon size={15} />
                  </span>
                  <div style={{ fontWeight: 650, color: "var(--navy)", lineHeight: 1.2 }}>{s.t}</div>
                  <div className="small">{s.b}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "70mm 1fr", gap: "4mm", marginTop: "auto" }}>
          <div className="hero-card" style={{ position: "relative", overflow: "hidden" }}>
            <SunMotif size={60} opacity={0.4} style={{ position: "absolute", right: "-22mm", top: "-22mm" }} />
            <div className="label">Our promise</div>
            <div className="num-xl gold" style={{ marginTop: "2mm" }}>
              {q.service.responseHours} h
            </div>
            <div style={{ fontSize: "9pt", marginTop: "1mm" }}>to respond to any complaint</div>
            <div style={{ fontSize: "8pt", opacity: 0.75, marginTop: "3mm" }}>
              Call {ctx.company.phones?.[0]} · {ctx.company.hours}
            </div>
          </div>
          <div className="card">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Good to know
            </div>
            <ul className="plain">
              <li className="check">
                <CheckIcon />
                <span>We register your panels and inverter with the manufacturers at handover.</span>
              </li>
              <li className="check">
                <CheckIcon />
                <span>Warranty claims are filed and followed up by us. You never deal with the company alone.</span>
              </li>
              <li className="check">
                <CheckIcon />
                <span>After 5 years, an annual service plan is available at a fixed price.</span>
              </li>
            </ul>
            <p className="small" style={{ marginTop: "2.4mm" }}>
              {q.service.exclusions}
            </p>
          </div>
        </div>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Order and payment details                                           */
/* ------------------------------------------------------------------ */
export function Accept(p: PageProps) {
  const { q, c, t, ctx } = p;
  const booking = (c.milestones as { amount: number; label: string; pct: number }[])[0];
  const upi = upiLink(ctx.bank.upiId, ctx.bank.holder ?? ctx.company.name, booking?.amount, `Booking ${ctx.number}`);
  const qr = qrPath(upi);
  return (
    <Page id="accept" design={p.design} n={p.n} total={p.total} title="Order" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Order confirmation" title={q.copy.accept.title} lead={q.copy.accept.lead} t={t} />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 62mm", gap: "4mm" }}>
          <div className="hero-card">
            <div className="label">Order summary</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "3mm 6mm", marginTop: "3mm" }}>
              <Sum k="System" v={`${c.kwpLabel} kWp on-grid rooftop`} />
              <Sum k="Proposal" v={`${ctx.number}, ${fmtDocDate(ctx.issueDate)}`} />
              <Sum k="Total with GST" v={rupee(c.price.total)} />
              <Sum k="Subsidy (to your bank)" v={c.price.subsidy ? rupee(c.price.subsidy) : "Not applicable"} />
              <Sum k="Your effective cost" v={lakh(c.price.net, 2)} gold />
              <Sum k="Valid until" v={fmtDocDate(ctx.validUntil)} />
            </div>
            {booking ? (
              <div style={{ marginTop: "4mm", padding: "3mm", borderRadius: "2.5mm", background: "rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>
                  {booking.label} amount ({booking.pct}%)
                </span>
                <span className="gold" style={{ fontWeight: 700, fontSize: "13pt" }}>
                  {rupee(booking.amount)}
                </span>
              </div>
            ) : null}
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "2mm" }}>
            <div className="label">Scan to pay the booking amount</div>
            {qr ? (
              <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width="40mm" height="40mm" shapeRendering="crispEdges" style={{ background: "#fff", borderRadius: "2mm" }}>
                <path d={qr.d} fill="#0c1a35" />
              </svg>
            ) : (
              <div className="small" style={{ height: "40mm", display: "flex", alignItems: "center" }}>
                Add the UPI ID in Settings to show a QR code.
              </div>
            )}
            <div className="small">Any UPI app · {ctx.bank.upiId}</div>
          </div>
        </div>

        <div className="grid-2">
          <div className="card">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Bank transfer
            </div>
            <BankRow k="Account name" v={ctx.bank.holder} />
            <BankRow k="Account number" v={ctx.bank.account} mono />
            <BankRow k="Bank" v={[ctx.bank.bank, ctx.bank.branch].filter(Boolean).join(", ")} />
            <BankRow k="IFSC" v={ctx.bank.ifsc} mono />
            {ctx.company.gstin ? <BankRow k="Our GSTIN" v={ctx.company.gstin} mono /> : null}
          </div>
          <div className="card">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Terms
            </div>
            <ol style={{ margin: 0, paddingLeft: "4mm", display: "flex", flexDirection: "column", gap: "0.8mm" }} className="small">
              {q.terms.map((x) => (
                <li key={x}>{fillT(x, t)}</li>
              ))}
            </ol>
          </div>
        </div>

        <div className="grid-2" style={{ marginTop: "auto" }}>
          <div className="sign">
            <div style={{ fontWeight: 650, color: "var(--navy)" }}>{t.client}</div>
            <div className="small">I accept this proposal. Signature and date</div>
          </div>
          <div className="sign">
            <div style={{ fontWeight: 650, color: "var(--navy)" }}>For {ctx.company.name}</div>
            <div className="small">
              {q.meta.preparedBy}, {q.meta.preparedRole}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div className="h1" style={{ fontSize: "17pt" }}>
            <Rich s={q.copy.tagline} t={t} />
          </div>
          <div className="small" style={{ textAlign: "right" }}>
            {ctx.company.address?.join(", ")}
            <br />
            {ctx.company.phones?.join(" · ")} · {ctx.company.email}
          </div>
        </div>
      </div>
    </Page>
  );
}

function Sum({ k, v, gold }: { k: string; v: string; gold?: boolean }) {
  return (
    <div>
      <div className="label">{k}</div>
      <div style={{ fontWeight: 650, fontSize: gold ? "13pt" : "9.6pt" }} className={gold ? "gold" : undefined}>
        {v}
      </div>
    </div>
  );
}

function BankRow({ k, v, mono }: { k: string; v?: string; mono?: boolean }) {
  if (!v) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "3mm", padding: "1.2mm 0", borderBottom: "0.25mm solid var(--line)" }}>
      <span className="small">{k}</span>
      <span style={{ fontWeight: 600 }} className={mono ? "mono" : undefined}>
        {v}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Optional: Site and design                                           */
/* ------------------------------------------------------------------ */
export function Site(p: PageProps) {
  const { q, c, t, ctx } = p;
  const s = q.site;
  const rows: [string, string][] = [
    ["Building", s.building],
    ["Roof", s.roof],
    ["Floors", `G+${s.floors}`],
    ["Connection", q.client.connection],
    ["Sanctioned load", q.client.sanctionedLoad || "To be confirmed"],
    ["DISCOM", s.discom],
    ["Consumer number", q.client.consumerNo || "From your bill"],
    ["Orientation", `${s.azimuth === 180 ? "South" : `${s.azimuth}°`} facing, ${s.tilt}° tilt`],
    ["Clear height", `${s.clearHeightFt} ft`],
    ["Inverter", s.inverterLocation],
    ["Shadow", s.shading],
  ];
  return (
    <Page id="site" design={p.design} n={p.n} total={p.total} title="Site and design" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Site and design" title={q.copy.site.title} lead={q.copy.site.lead} t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm" }}>
          <table className="t">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <td className="small" style={{ width: "34mm" }}>
                    {k}
                  </td>
                  <td style={{ fontWeight: 600 }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div className="label" style={{ alignSelf: "flex-start" }}>
              Sun path at your site
            </div>
            <Svg html={sunPath({ lat: +s.latitude, azimuth: +s.azimuth, w: 76, h: 80 })} />
          </div>
        </div>
        <div className="card" style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
          <div className="label" style={{ alignSelf: "flex-start" }}>
            Roof layout
          </div>
          <Svg
            html={roofPlan({
              tables: c.tables,
              module: q.system.module,
              tilt: +s.tilt,
              roofW: +s.roofWidth,
              roofD: +s.roofDepth,
              arrangement: q.system.layout.arrangement,
              w: 150,
              h: 100,
              lat: +s.latitude,
            })}
          />
        </div>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Optional: Engineering drawings                                      */
/* ------------------------------------------------------------------ */
export function Drawings(p: PageProps) {
  const { q, c, t, ctx } = p;
  const inv = q.system.inverter;
  return (
    <Page id="drawings" design={p.design} n={p.n} total={p.total} title="Drawings" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Engineering" title={q.copy.drawings.title} lead={q.copy.drawings.lead} t={t} />
        <div className="card">
          <div className="label">Structure, side view</div>
          <Svg
            html={structureElevation({
              tilt: +q.site.tilt,
              clearFt: +q.site.clearHeightFt,
              module: q.system.module,
              rows: +q.system.layout.rowsPerTable || 2,
              s: q.system.structure,
              w: 174,
              h: 92,
            })}
          />
        </div>
        <div className="card">
          <div className="label">Single-line diagram</div>
          <Svg
            html={singleLine({
              strings: c.strings,
              watt: c.watt,
              inverter: `${inv.kw} kW`,
              phase: String(inv.phase).toUpperCase().includes("THREE") ? "3-PHASE" : "1-PHASE",
              w: 172,
              h: 70,
            })}
          />
        </div>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Optional: Full bill of materials                                    */
/* ------------------------------------------------------------------ */
export function Bom(p: PageProps) {
  const { q, t, ctx } = p;
  return (
    <Page id="bom" design={p.design} n={p.n} total={p.total} title="Bill of materials" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Bill of materials" title={q.copy.bom.title} lead={q.copy.bom.lead} t={t} />
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: "6mm" }}>#</th>
              <th style={{ width: "42mm" }}>Item</th>
              <th>Specification</th>
              <th style={{ width: "30mm" }}>Make</th>
              <th className="r" style={{ width: "22mm" }}>
                Qty
              </th>
            </tr>
          </thead>
          <tbody>
            {q.bom.map((r, i) => (
              <tr key={i}>
                <td className="small">{i + 1}</td>
                <td style={{ fontWeight: 650, color: "var(--navy)" }}>{r.item}</td>
                <td>{fillT(r.spec, t)}</td>
                <td>{r.make}</td>
                <td className="r">{fillT(r.qty, t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Optional: How to compare quotes                                     */
/* ------------------------------------------------------------------ */
export function Compare(p: PageProps) {
  const { q, t, ctx } = p;
  const rows = q.compare.filter((r) => r.show);
  return (
    <Page id="compare" design={p.design} n={p.n} total={p.total} title="Compare quotes" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Before you decide" title={q.copy.compare.title} lead={q.copy.compare.lead} t={t} />
        <div style={{ display: "flex", flexDirection: "column", gap: "3mm" }}>
          {rows.map((r, i) => (
            <div key={i} className="card" style={{ display: "grid", gridTemplateColumns: "8mm 1fr 1fr", gap: "4mm", alignItems: "start" }}>
              <span className="big" style={{ fontSize: "14pt", color: "var(--accent-ink)" }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div style={{ fontWeight: 650, color: "var(--navy)" }}>{fillT(r.q, t)}</div>
              <div className="check">
                <CheckIcon />
                <span>{fillT(r.a, t)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}
