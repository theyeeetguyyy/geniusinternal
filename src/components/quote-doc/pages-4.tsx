/* eslint-disable @next/next/no-img-element -- print documents need plain <img> */
import { Award, BadgeCheck, Clock, Droplets, Factory, Globe, Home, Leaf, Mail, MapPin, MessageCircle, Phone, Ruler, ShieldCheck, TreePine, Wind } from "lucide-react";

import { qrPath } from "@/lib/quote/compute";
import { structureElevation } from "@/lib/quote/engine/drawings.js";
import { num } from "@/lib/quote/engine/util.js";
import { PHOTO_ASPECT, STRUCTURE_SPOTS, isElevated, structureCallouts, type StructureSpec } from "@/lib/quote/structure";
import { PHOTO, Page, Rich, SunMotif, Svg, type PageProps } from "./parts";

/* ------------------------------------------------------------------ */
/* Structure: photo with magnified callouts (like a site walk-through) */
/* ------------------------------------------------------------------ */

export function Structure(p: PageProps) {
  const { q, t, ctx } = p;
  const s = q.system.structure as StructureSpec;
  const clear = Number(q.site.clearHeightFt) || 0;
  const hero = q.photos.structureHero || "elevated-array-terrace.jpg";
  const spots = STRUCTURE_SPOTS[hero];
  const showPhoto = isElevated(clear); // a tall-structure photo would mislead on a low structure
  const items = structureCallouts(s);

  // Figure geometry (mm). Photo keeps its own aspect so the spots land exactly.
  const FIG_H = 112;
  const photoW = Math.round(FIG_H * (PHOTO_ASPECT[hero] ?? 3 / 4));
  const R = 12.5; // magnifier radius
  const gap = 7;
  const cx = photoW + gap + R;
  const rowH = FIG_H / items.length;

  const badges = [
    { icon: ShieldCheck, v: s.warranty ? `${s.warranty} years` : null, l: "structure warranty" },
    { icon: Home, v: s.designLife ? `${s.designLife} years` : null, l: "design life" },
    { icon: Droplets, v: s.coating ? "Galvanised" : null, l: "rust protected" },
    { icon: Wind, v: s.wind ? "Wind-load" : null, l: "design for Indore" },
    { icon: Factory, v: s.steel ? s.steel.split(",")[0] : null, l: "steel" },
    { icon: Ruler, v: clear ? `${clear} ft` : null, l: "clear height" },
  ].filter((b) => b.v);

  return (
    <Page
      id="structure"
      design={p.design}
      n={p.n}
      total={p.total}
      title="Structure"
      q={q}
      ctx={ctx}
      t={t}
      head={{ eyebrow: "Structure", title: q.copy.structure?.title ?? "A structure built to *last*", lead: showPhoto ? q.copy.structure?.lead : "Galvanised steel, fixed on concrete pedestals and designed for Indore's wind." }}
    >
      <div className="qd-body">

        {showPhoto ? (
          <div data-edit="photos:photos.structureHero" style={{ position: "relative", height: `${FIG_H}mm` }}>
            <div className="photo" style={{ position: "absolute", left: 0, top: 0, width: `${photoW}mm`, height: `${FIG_H}mm` }}>
              <img src={PHOTO(hero)} alt="" />
            </div>
            {spots ? (
              <svg width="182mm" height={`${FIG_H}mm`} viewBox={`0 0 182 ${FIG_H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
                {spots.slice(0, items.length).map((sp, i) => {
                  const tx = sp.x * photoW;
                  const ty = sp.y * FIG_H;
                  const cy = rowH * i + rowH / 2;
                  return (
                    <g key={i}>
                      <line x1={tx} y1={ty} x2={cx - R} y2={cy} stroke="#ffffff" strokeWidth="0.9" opacity="0.9" />
                      <line x1={tx} y1={ty} x2={cx - R} y2={cy} stroke="var(--accent)" strokeWidth="0.45" />
                      <circle cx={tx} cy={ty} r="2.3" fill="var(--accent)" stroke="#ffffff" strokeWidth="0.7" />
                      <text x={tx} y={ty + 0.95} textAnchor="middle" fontSize="2.6" fontWeight="700" fill="var(--navy)">
                        {i + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : null}
            {items.map((it, i) => {
              const cy = rowH * i + rowH / 2;
              const sp = spots?.[i];
              return (
                <div key={it.title} data-edit="specs:system.structure.type" style={{ position: "absolute", left: `${cx - R}mm`, top: `${cy - R}mm`, right: 0, height: `${2 * R}mm`, display: "flex", alignItems: "center", gap: "4mm" }}>
                  <div
                    style={{
                      position: "relative",
                      flex: "none",
                      width: `${2 * R}mm`,
                      height: `${2 * R}mm`,
                      borderRadius: "50%",
                      overflow: "hidden",
                      border: "0.9mm solid var(--accent)",
                      boxShadow: "0 1.2mm 3mm rgba(12,26,53,0.18)",
                      background: "var(--panel)",
                    }}
                  >
                    {sp ? (
                      <img
                        src={PHOTO(hero)}
                        alt=""
                        style={{
                          position: "absolute",
                          width: `${photoW * sp.zoom}mm`,
                          height: `${FIG_H * sp.zoom}mm`,
                          maxWidth: "none",
                          left: `${R - 0.9 - sp.x * photoW * sp.zoom}mm`,
                          top: `${R - 0.9 - sp.y * FIG_H * sp.zoom}mm`,
                        }}
                      />
                    ) : null}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "1.6mm" }}>
                      <span
                        style={{
                          flex: "none",
                          width: "4.6mm",
                          height: "4.6mm",
                          borderRadius: "50%",
                          background: "var(--accent)",
                          color: "var(--navy)",
                          fontSize: "7pt",
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {i + 1}
                      </span>
                      <span style={{ fontWeight: 700, color: "var(--title)", fontSize: "9.6pt" }}>{it.title}</span>
                    </div>
                    <p className="small" style={{ margin: "1mm 0 0", lineHeight: 1.45 }}>
                      {it.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card" data-edit="system:site.clearHeightFt">
            <div className="label">Side view of your structure</div>
            <Svg
              html={structureElevation({
                tilt: +q.site.tilt,
                clearFt: clear,
                module: q.system.module,
                rows: +q.system.layout.rowsPerTable || 2,
                s: q.system.structure,
                w: 174,
                h: 92,
              })}
            />
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm", flex: 1, minHeight: 0 }}>
          <div className="card" style={{ padding: "3.4mm 4mm" }}>
            <div className="label" style={{ marginBottom: "2mm" }}>
              What it is made of
            </div>
            <table className="t" style={{ fontSize: "8pt" }}>
              <tbody>
                {[
                  ["Columns", s.columns, "specs:system.structure.columns"],
                  ["Rafters", s.rafters, "specs:system.structure.rafters"],
                  ["Purlins", s.purlins, "specs:system.structure.purlins"],
                  ["Steel", s.steel, "specs:system.structure.steel"],
                  ["Finish", s.coating, "specs:system.structure.type"],
                  ["Footing", s.foundation, "specs:system.structure.foundation"],
                  ["Clear height", clear ? `${clear} ft above the roof` : null, "system:site.clearHeightFt"],
                  ["Tilt", q.site.tilt ? `${q.site.tilt}°, facing ${Number(q.site.azimuth) === 180 ? "south" : `${q.site.azimuth}°`}` : null, "site:site.tilt"],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v, e]) => (
                    <tr key={k} data-edit={e ?? undefined}>
                      <td style={{ color: "var(--muted)", width: "24mm", verticalAlign: "top" }}>{k}</td>
                      <td style={{ fontWeight: 550 }}>{v}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {showPhoto ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3mm", minHeight: 0 }}>
              {[
                { file: "technician-bolting.jpg", caption: "Our own team builds it", pos: "50% 30%" },
                { file: "hdg-column.jpg", caption: s.coating ? `${s.coating} columns` : "Galvanised columns", pos: "50% 45%" },
              ].map((ph) => (
                <figure key={ph.file} className="photo" style={{ margin: 0 }}>
                  <img src={PHOTO(ph.file)} alt="" style={{ objectPosition: ph.pos }} />
                  <figcaption style={CAPTION}>{ph.caption}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr", gap: "3mm" }}>
              {items.map((it, i) => (
                <div key={it.title} className="card" data-edit="specs:system.structure.type" style={{ padding: "3mm" }}>
                  <div style={{ fontWeight: 700, color: "var(--title)", fontSize: "8.6pt" }}>
                    {i + 1}. {it.title}
                  </div>
                  <p className="small" style={{ margin: "1mm 0 0" }}>
                    {it.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {badges.length ? (
          <div className="hero-card" data-edit="specs:system.structure.warranty" style={{ display: "grid", gridTemplateColumns: `repeat(${badges.length}, 1fr)`, gap: "2mm", padding: "3.4mm 4mm" }}>
            {badges.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.l} style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "1mm" }}>
                  <Icon size={15} className="gold" style={{ color: "var(--accent)" }} />
                  <span style={{ fontWeight: 700, fontSize: "8.4pt", lineHeight: 1.1 }}>{b.v}</span>
                  <span className="label" style={{ fontSize: "5.8pt" }}>
                    {b.l}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Our work and awards                                                 */
/* ------------------------------------------------------------------ */

const CAPTION: React.CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  bottom: 0,
  padding: "6mm 3mm 2.4mm",
  background: "linear-gradient(to top, rgba(12,26,53,0.82), rgba(12,26,53,0))",
  color: "#fff",
  fontSize: "7.6pt",
  fontWeight: 600,
  lineHeight: 1.3,
};

/** Where to focus when a photo is cropped (default centre). */
const FOCUS: Record<string, string> = {
  "chota-bangarda.jpg": "50% 78%",
  "mukherjee-nagar.jpg": "50% 62%",
  "family-handover.jpg": "50% 45%",
  "metal-roof-array.jpg": "50% 55%",
  "homeowner-elevated.jpg": "50% 60%",
  "elevated-array-owner.jpg": "50% 60%",
};

/** Wide photos take two columns in the grid. */
const WIDE = new Set(["elevated-garden.jpg", "wide-elevated-array.jpg", "inverter-dcdb-acdb.jpg", "adani-certificate.jpg"]);

/** Keep the photos that fit a 3-column grid of `cells` cells (wide photos use two). */
function fitGrid<T extends { file: string }>(shots: T[], cells: number) {
  const out: T[] = [];
  let used = 0;
  for (const g of shots) {
    const w = WIDE.has(g.file) ? 2 : 1;
    if (used + w > cells) continue;
    used += w;
    out.push(g);
  }
  return out;
}

export function Gallery(p: PageProps) {
  const { q, t, ctx } = p;
  const co = ctx.company;
  const shots = (q.photos.gallery ?? []).filter((g) => g.file).slice(0, 7);
  const creds = co.credentials ?? [];
  const award = creds.find((c) => /award/i.test(c.title));
  const ambassador = creds.find((c) => /ambassador/i.test(c.title));
  const registered = creds.find((c) => /registered|empanel/i.test(c.title));
  const regItems = (registered?.body ?? "")
    .replace(/\.$/, "")
    .split(/,\s*/)
    .map((x) => x.trim())
    .filter(Boolean);

  const placed = fitGrid(shots, 9);

  return (
    <Page id="gallery" design={p.design} n={p.n} total={p.total} title="Our work" q={q} ctx={ctx} t={t} head={{ eyebrow: "Our work", title: q.copy.gallery?.title ?? "Our *work*", lead: q.copy.gallery?.lead }}>
      <div className="qd-body">

        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridAutoRows: "minmax(0, 1fr)", gridTemplateRows: "repeat(3, minmax(0, 1fr))", gap: "3mm" }}>
          {placed.map((g) => (
            <figure key={g.file + g.caption} className="photo" data-edit={`photos:photos.gallery.${(q.photos.gallery ?? []).indexOf(g)}`} style={{ margin: 0, gridColumn: WIDE.has(g.file) ? "span 2" : undefined }}>
              <img src={PHOTO(g.file)} alt="" style={FOCUS[g.file] ? { objectPosition: FOCUS[g.file] } : undefined} />
              {g.caption ? <figcaption style={CAPTION}>{g.caption}</figcaption> : null}
            </figure>
          ))}
        </div>

        <div data-edit="settings:company" style={{ display: "grid", gridTemplateColumns: "22mm 1fr 47mm 1fr", gap: "3.5mm", alignItems: "stretch", height: "40mm" }}>
          <div className="photo">
            <img src={PHOTO("award-2025.jpg")} alt="" style={{ objectPosition: "50% 30%" }} />
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "1.2mm", padding: "3mm" }}>
            <Award size={16} style={{ color: "var(--accent-ink)" }} />
            <div style={{ fontWeight: 700, color: "var(--title)", fontSize: "9pt" }}>{award?.title ?? "MP Annual Solar Awards 2025"}</div>
            <div className="small">{award?.body}</div>
          </div>
          <div className="photo" style={{ background: "#fff" }}>
            <img src={PHOTO("adani-certificate.jpg")} alt="" style={{ objectFit: "contain" }} />
          </div>
          <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "1.2mm", padding: "3mm" }}>
            <BadgeCheck size={16} style={{ color: "var(--accent-ink)" }} />
            <div style={{ fontWeight: 700, color: "var(--title)", fontSize: "9pt" }}>{ambassador?.title ?? "Most Valuable Solar Ambassador"}</div>
            <div className="small">{ambassador?.body}</div>
          </div>
        </div>

        {regItems.length ? (
          <div className="hero-card" data-edit="settings:company" style={{ display: "flex", alignItems: "center", gap: "4mm", padding: "3.2mm 4mm" }}>
            <span className="label" style={{ flex: "none" }}>
              {registered?.title ?? "Registered and empanelled"}
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "2mm", justifyContent: "flex-end", flex: 1 }}>
              {regItems.map((r) => (
                <span key={r} style={{ display: "inline-flex", alignItems: "center", gap: "1.2mm", fontSize: "8pt", fontWeight: 600 }}>
                  <BadgeCheck size={12} style={{ color: "var(--accent)" }} /> {r}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Thank you: closing page with contact and QR codes                   */
/* ------------------------------------------------------------------ */

function Qr({ text, label, sub }: { text: string; label: string; sub?: string }) {
  const qr = qrPath(text);
  if (!qr) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1.6mm", textAlign: "center" }}>
      <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width="30mm" height="30mm" shapeRendering="crispEdges" style={{ background: "#fff", borderRadius: "2mm" }}>
        <path d={qr.d} fill="#0c1a35" />
      </svg>
      <span style={{ fontWeight: 700, fontSize: "8.4pt" }}>{label}</span>
      {sub ? (
        <span className="label" style={{ fontSize: "5.8pt" }}>
          {sub}
        </span>
      ) : null}
    </div>
  );
}

export function Thanks(p: PageProps) {
  const { q, c, t, ctx } = p;
  const co = ctx.company;
  const wa = co.whatsapp ? `https://wa.me/${co.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello, I have a question about proposal ${ctx.number}.`)}` : "";
  const site = co.web ? (co.web.startsWith("http") ? co.web : `https://${co.web}`) : "";

  return (
    <Page id="thanks" design={p.design} n={p.n} total={p.total} title="Thank you" q={q} ctx={ctx} t={t} head={{ eyebrow: "Thank you", title: q.copy.thanks?.title ?? "Thank *you*" }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 62mm", gap: "5mm", alignItems: "stretch" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "3mm", justifyContent: "center" }}>
            <p className="lead" data-edit="wording:copy.thanks.body" style={{ margin: 0 }}>
              <Rich s={q.copy.thanks?.body} t={t} />
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "3mm", marginTop: "1mm" }}>
              <img src={PHOTO("proprietor.jpg")} alt="" style={{ width: "11mm", height: "11mm", borderRadius: "50%", objectFit: "cover", border: "0.5mm solid var(--accent)" }} />
              <div>
                <div style={{ fontWeight: 700 }}>{co.proprietor ?? q.meta.preparedBy}</div>
                <div className="label">
                  {co.proprietorRole ?? "Proprietor"} · {co.name}
                </div>
              </div>
            </div>
          </div>
          <div className="photo" style={{ height: "78mm" }}>
            <img src={PHOTO("family-handover.jpg")} alt="" style={{ objectPosition: "50% 40%" }} />
          </div>
        </div>

        <div className="hero-card" data-edit="savings:energy.years" style={{ position: "relative", overflow: "hidden", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "4mm", padding: "4.5mm 5mm" }}>
          <SunMotif size={60} opacity={0.3} style={{ position: "absolute", right: "-22mm", top: "-24mm" }} />
          <Impact icon={Leaf} v={`${num(c.co2Year, 1)} t`} s="CO₂ avoided every year" />
          <Impact icon={TreePine} v={num(c.trees)} s="trees' worth of clean air a year" />
          <Impact icon={Factory} v={`${num(c.co2Life, 0)} t`} s={`CO₂ avoided over ${c.years} years`} />
        </div>

        <div className="grid-3" style={{ gap: "3mm" }}>
          {[
            { n: "1", t: "Say yes", b: "Call or WhatsApp us, or sign the order page. Your price is held until the validity date." },
            { n: "2", t: "Site survey", b: "Our engineer checks the roof, shade and wiring, and confirms the design with you." },
            { n: "3", t: `Switch on in ${q.meta.installDays || "3 to 4"} days`, b: "We install, test and file the net meter and subsidy papers for you." },
          ].map((x) => (
            <div key={x.n} className="card" data-edit={x.n === "3" ? "meta:meta.installDays" : "process:journey"} style={{ padding: "3.2mm 3.6mm" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "2mm" }}>
                <span style={{ flex: "none", width: "5.4mm", height: "5.4mm", borderRadius: "50%", background: "var(--accent)", color: "var(--navy)", fontWeight: 700, fontSize: "7.6pt", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {x.n}
                </span>
                <span style={{ fontWeight: 700, color: "var(--title)", fontSize: "9.2pt" }}>{x.t}</span>
              </div>
              <p className="small" style={{ margin: "1.4mm 0 0" }}>
                {x.b}
              </p>
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "6mm", alignItems: "center" }} className="card" data-edit="settings:company">
          <div style={{ display: "flex", flexDirection: "column", gap: "2.4mm", fontSize: "9pt" }}>
            <div className="label">Talk to us</div>
            {co.phones?.length ? <Line icon={Phone} v={co.phones.join("  ·  ")} /> : null}
            {co.whatsapp ? <Line icon={MessageCircle} v={`WhatsApp +${co.whatsapp.replace(/\D/g, "").replace(/^(\d{2})(\d{5})(\d{5})$/, "$1 $2 $3")}`} /> : null}
            {co.email ? <Line icon={Mail} v={co.email} /> : null}
            {co.web ? <Line icon={Globe} v={co.web} /> : null}
            {co.address?.length ? <Line icon={MapPin} v={co.address.join(", ")} /> : null}
            {co.hours ? <Line icon={Clock} v={co.hours} /> : null}
          </div>
          <div style={{ display: "flex", gap: "5mm" }}>
            {co.maps ? <Qr text={co.maps} label="Find our office" sub="Opens Google Maps" /> : null}
            {wa ? <Qr text={wa} label="Chat on WhatsApp" sub="Ask us anything" /> : !co.maps && site ? <Qr text={site} label="Visit our website" /> : null}
          </div>
        </div>

        <div className="photo" style={{ flex: 1, minHeight: "30mm" }}>
          <img src={PHOTO("wide-elevated-array.jpg")} alt="" style={{ objectPosition: "50% 60%" }} />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "flex-end",
              padding: "5mm 6mm",
              background: "linear-gradient(to top, rgba(12,26,53,0.85), rgba(12,26,53,0.05) 70%)",
            }}
          >
            <span style={{ color: "#fff", fontSize: "18pt", fontWeight: 700, letterSpacing: "-0.02em" }} className="qd-tagline" data-edit="wording:copy.tagline">
              <Rich s={q.copy.tagline} t={t} />
            </span>
          </div>
        </div>
      </div>
    </Page>
  );
}

function Impact({ icon: Icon, v, s }: { icon: typeof Leaf; v: string; s: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "3mm", position: "relative" }}>
      <span style={{ flex: "none", width: "10mm", height: "10mm", borderRadius: "50%", background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent)" }}>
        <Icon size={17} />
      </span>
      <div className="stat">
        <span className="v">{v}</span>
        <span className="s">{s}</span>
      </div>
    </div>
  );
}

function Line({ icon: Icon, v }: { icon: typeof Phone; v: string }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "2.4mm" }}>
      <Icon size={13} style={{ flex: "none", marginTop: "0.5mm", color: "var(--accent-ink)" }} />
      <span>{v}</span>
    </div>
  );
}
