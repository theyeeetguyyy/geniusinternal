import { Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";

import { fillTokens, qrPath, upiLink } from "@/lib/quote/compute";
import { roofPlan, singleLine, structureElevation, sunPath } from "@/lib/quote/engine/drawings.js";
import { lakh, rupee } from "@/lib/quote/engine/util.js";
import { CheckIcon, Page, Rich, Svg, fmtDocDate, type PageProps } from "./parts";

/* ------------------------------------------------------------------ */
/* Order and contact (the closing page)                                */
/* ------------------------------------------------------------------ */
export function Accept(p: PageProps) {
  const { q, c, t, ctx } = p;
  const co = ctx.company;
  const priced = c.price.total > 0;
  const booking = (c.milestones as { amount: number; label: string; pct: number }[])[0];
  const upi = priced ? upiLink(ctx.bank.upiId, ctx.bank.holder ?? co.name, booking?.amount, `Booking ${ctx.number}`) : upiLink(ctx.bank.upiId, ctx.bank.holder ?? co.name);
  const qr = qrPath(upi);
  const wa = co.whatsapp ? `https://wa.me/${co.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello, I have a question about proposal ${ctx.number}.`)}` : "";

  return (
    <Page id="accept" design={p.design} n={p.n} total={p.total} title="Order and contact" q={q} ctx={ctx} t={t} head={{ eyebrow: "Order confirmation", title: q.copy.accept.title, lead: q.copy.accept.lead }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 58mm", gap: "4mm" }}>
          <div className="hero-card" style={{ padding: "4.5mm 5mm" }}>
            <div className="label" data-edit="price:pricing.items.0.amount">Order summary</div>
            <div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr 1fr", gap: "3mm 5mm", marginTop: "2.6mm" }}>
              <Sum e="system:system.module.count" k="System" v={`${c.kwpLabel} kWp on-grid`} />
              <Sum e="meta:meta.status" k="Proposal" v={ctx.number} />
              <Sum e="meta:meta.validDays" k="Price valid until" v={fmtDocDate(ctx.validUntil)} />
              <Sum e="price:pricing.items.0.amount" k="Total with GST" v={priced ? rupee(c.price.total) : "On request"} />
              <Sum e="price:pricing.subsidy.enabled" k="Subsidy (to your bank)" v={c.price.subsidy ? rupee(c.price.subsidy) : "Not applicable"} />
              {priced ? <Sum e="price:pricing.items.0.amount" k={c.price.subsidy ? "Your cost after subsidy" : "You pay"} v={lakh(c.price.net, 2)} gold /> : null}
            </div>
            {booking && priced ? (
              <div data-edit="payment:payment.milestones.0" style={{ marginTop: "3.4mm", padding: "2.6mm 3.5mm", borderRadius: "2.5mm", background: "rgba(255,255,255,0.09)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>
                  {booking.label} amount ({booking.pct}%)
                </span>
                <span className="gold" style={{ fontWeight: 700, fontSize: "14pt" }}>
                  {rupee(booking.amount)}
                </span>
              </div>
            ) : null}
          </div>
          <div className="card" data-edit="settings:bank" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: "2mm" }}>
            <div className="label">{priced && booking ? "Scan to pay the booking amount" : "Scan to pay by UPI"}</div>
            {qr ? (
              <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width="33mm" height="33mm" shapeRendering="crispEdges" style={{ background: "#fff", borderRadius: "2mm" }}>
                <path d={qr.d} fill="#0c1a35" />
              </svg>
            ) : (
              <div className="small" style={{ height: "36mm", display: "flex", alignItems: "center" }}>
                Add the UPI ID in Settings to show a QR code.
              </div>
            )}
            {ctx.bank.upiId ? <div className="small">Any UPI app · {ctx.bank.upiId}</div> : null}
          </div>
        </div>

        <div className="grid-2">
          <div className="card" data-edit="settings:bank">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Bank transfer
            </div>
            <BankRow k="Account name" v={ctx.bank.holder} />
            <BankRow k="Account number" v={ctx.bank.account} mono />
            <BankRow k="Bank" v={[ctx.bank.bank, ctx.bank.branch].filter(Boolean).join(", ")} />
            <BankRow k="IFSC" v={ctx.bank.ifsc} mono />
            {co.gstin ? <BankRow k="Our GSTIN" v={co.gstin} mono /> : null}
          </div>
          <div className="card" data-edit="process:documents">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Documents we need from you
            </div>
            <ul className="plain" style={{ gap: "1.1mm", fontSize: "9.2pt" }}>
              {q.documents.map((x, i) => (
                <li key={x} className="check" data-edit={`process:documents.${i}`}>
                  <CheckIcon />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card" data-edit="process:terms" style={{ flex: 1, padding: "3.4mm 4mm" }}>
          <div className="label" style={{ marginBottom: "1.6mm" }}>
            Terms
          </div>
          <ol style={{ margin: 0, paddingLeft: "4mm", columns: 2, columnGap: "8mm", fontSize: "7.6pt", lineHeight: 1.38 }} className="small">
            {q.terms.map((x, i) => (
              <li key={x} data-edit={`process:terms.${i}`} style={{ breakInside: "avoid", marginBottom: "0.7mm" }}>
                {fillTokens(x, t)}
              </li>
            ))}
            {q.scope.exclusions.length ? <li data-edit="process:scope.exclusions" style={{ breakInside: "avoid" }}>Not included: {q.scope.exclusions.join("; ")}.</li> : null}
          </ol>
        </div>

        <div className="grid-2">
          <div className="sign" data-edit="customer:client.name" style={{ height: "15mm" }}>
            <div style={{ fontWeight: 650, color: "var(--navy)" }}>{t.client || "Customer"}</div>
            <div className="small">I accept this proposal. Signature and date</div>
          </div>
          <div className="sign" data-edit="meta:meta.preparedBy" style={{ height: "15mm" }}>
            <div style={{ fontWeight: 650, color: "var(--navy)" }}>For {co.name}</div>
            <div className="small">{[q.meta.preparedBy, q.meta.preparedRole].filter(Boolean).join(", ")}</div>
          </div>
        </div>

        <div className="hero-card" data-edit="settings:company" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "5mm", alignItems: "center", padding: "3.6mm 5mm" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "1.3mm", fontSize: "8.4pt" }}>
            <div className="h1" data-edit="wording:copy.tagline" style={{ fontSize: "14pt", color: "inherit", margin: "0 0 0.4mm" }}>
              <Rich s={q.copy.tagline} t={t} />
            </div>
            {co.phones?.length ? <Line icon={Phone} v={co.phones.join("  ·  ")} /> : null}
            {co.email || co.web ? <Line icon={Mail} v={[co.email, co.web].filter(Boolean).join("  ·  ")} /> : null}
            {co.address?.length ? <Line icon={MapPin} v={`${co.address.join(", ")}${co.hours ? ` · ${co.hours}` : ""}`} /> : null}
          </div>
          <div style={{ display: "flex", gap: "4mm" }}>
            {co.maps ? <Qr text={co.maps} label="Our office" icon={Globe} /> : null}
            {wa ? <Qr text={wa} label="WhatsApp us" icon={MessageCircle} /> : null}
          </div>
        </div>
      </div>
    </Page>
  );
}

function Sum({ k, v, gold, e }: { k: string; v: string; gold?: boolean; e?: string }) {
  return (
    <div data-edit={e}>
      <div className="label">{k}</div>
      <div style={{ fontWeight: 650, fontSize: gold ? "13pt" : "9.6pt", lineHeight: 1.25 }} className={gold ? "gold" : undefined}>
        {v}
      </div>
    </div>
  );
}

function BankRow({ k, v, mono }: { k: string; v?: string; mono?: boolean }) {
  if (!v) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "3mm", padding: "1.1mm 0", borderBottom: "0.25mm solid var(--line)" }}>
      <span className="small">{k}</span>
      <span style={{ fontWeight: 600, textAlign: "right" }} className={mono ? "mono" : undefined}>
        {v}
      </span>
    </div>
  );
}

function Line({ icon: Icon, v }: { icon: typeof Phone; v: string }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "2.2mm", opacity: 0.92 }}>
      <Icon size={12} style={{ flex: "none", marginTop: "0.6mm", color: "var(--accent)" }} />
      <span>{v}</span>
    </div>
  );
}

function Qr({ text, label, icon: Icon }: { text: string; label: string; icon: typeof Phone }) {
  const qr = qrPath(text);
  if (!qr) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1.4mm" }}>
      <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width="21mm" height="21mm" shapeRendering="crispEdges" style={{ background: "#fff", borderRadius: "1.6mm" }}>
        <path d={qr.d} fill="#0c1a35" />
      </svg>
      <span style={{ display: "inline-flex", alignItems: "center", gap: "1mm", fontWeight: 650, fontSize: "7.8pt" }}>
        <Icon size={10} /> {label}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Optional: Site and roof layout                                      */
/* ------------------------------------------------------------------ */
export function Site(p: PageProps) {
  const { q, c, t, ctx } = p;
  const s = q.site;
  const rows: [string, string, string][] = [
    ["Building", s.building, "site.building"],
    ["Roof", s.roof, "site.roof"],
    ["Floors", `G+${s.floors}`, "site.floors"],
    ["Connection", q.client.connection, "client.connection"],
    ["Sanctioned load", q.client.sanctionedLoad || "To be confirmed", "client.connection"],
    ["DISCOM", s.discom, "site.discom"],
    ["Consumer number", q.client.consumerNo || "From your bill", "client.consumerNo"],
    ["Orientation", `${Number(s.azimuth) === 180 ? "South" : `${s.azimuth}°`} facing, ${s.tilt}° tilt`, "site.tilt"],
    ["Clear height", `${s.clearHeightFt} ft`, "site.clearHeightFt"],
    ["Inverter", s.inverterLocation, "site.inverterLocation"],
    ["Shadow", s.shading, "site.shading"],
  ];
  return (
    <Page id="site" design={p.design} n={p.n} total={p.total} title="Site and design" q={q} ctx={ctx} t={t} head={{ eyebrow: "Site and design", title: q.copy.site.title, lead: q.copy.site.lead }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm" }}>
          <table className="t">
            <tbody>
              {rows.map(([k, v, f]) => (
                <tr key={k} data-edit={`site:${f}`}>
                  <td className="small" style={{ width: "34mm" }}>
                    {k}
                  </td>
                  <td style={{ fontWeight: 600 }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card" data-edit="site:site.latitude" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div className="label" style={{ alignSelf: "flex-start" }}>
              Sun path at your site
            </div>
            <Svg html={sunPath({ lat: +s.latitude, azimuth: +s.azimuth, w: 76, h: 80 })} />
          </div>
        </div>
        <div className="card" data-edit="site:site.roofWidth" style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, minHeight: 0 }}>
          <div className="label" style={{ alignSelf: "flex-start" }}>
            Roof layout
          </div>
          <div style={{ flex: 1, minHeight: 0, width: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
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
    <Page id="drawings" design={p.design} n={p.n} total={p.total} title="Drawings" q={q} ctx={ctx} t={t} head={{ eyebrow: "Engineering", title: q.copy.drawings.title, lead: q.copy.drawings.lead }}>
      <div className="qd-body">
        <div className="card" data-edit="specs:system.structure.type" style={{ flex: 1.3, display: "flex", flexDirection: "column" }}>
          <div className="label">Structure, side view</div>
          <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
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
              style={{ width: "100%" }}
            />
          </div>
        </div>
        <div className="card" data-edit="system:system.inverter.productId" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          <div className="label">Single-line diagram</div>
          <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
            <Svg
              html={singleLine({
                strings: c.strings,
                watt: c.watt,
                inverter: `${inv.kw} kW`,
                phase: String(inv.phase).toUpperCase().includes("THREE") ? "3-PHASE" : "1-PHASE",
                w: 172,
                h: 70,
              })}
              style={{ width: "100%" }}
            />
          </div>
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
    <Page id="bom" design={p.design} n={p.n} total={p.total} title="Bill of materials" q={q} ctx={ctx} t={t} head={{ eyebrow: "Bill of materials", title: q.copy.bom.title, lead: q.copy.bom.lead }}>
      <div className="qd-body">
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
              <tr key={i} data-edit={`components:bom.${i}`}>
                <td className="small">{i + 1}</td>
                <td style={{ fontWeight: 650, color: "var(--navy)" }}>{fillTokens(r.item, t)}</td>
                <td>{fillTokens(r.spec, t)}</td>
                <td>{fillTokens(r.make, t)}</td>
                <td className="r">{fillTokens(r.qty, t)}</td>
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
    <Page id="compare" design={p.design} n={p.n} total={p.total} title="Compare quotes" q={q} ctx={ctx} t={t} head={{ eyebrow: "Before you decide", title: q.copy.compare.title, lead: q.copy.compare.lead }}>
      <div className="qd-body">
        <div style={{ display: "flex", flexDirection: "column", gap: "3mm", flex: 1, maxHeight: `${rows.length * 42}mm` }}>
          {rows.map((r, i) => (
            <div key={i} className="card" data-edit="process:scope.ours" style={{ display: "grid", gridTemplateColumns: "10mm 1fr 1fr", gap: "4mm", alignItems: "center", flex: 1 }}>
              <span className="big" style={{ fontSize: "15pt", color: "var(--accent-ink)" }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div style={{ fontWeight: 650, color: "var(--navy)" }}>{fillTokens(r.q, t)}</div>
              <div className="check">
                <CheckIcon />
                <span>{fillTokens(r.a, t)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}
