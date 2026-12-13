import { ArrowRight, Banknote, CalendarCheck, Droplets, Factory, Headphones, Landmark, Leaf, LineChart, ShieldCheck, TreePine, TrendingUp, Wallet } from "lucide-react";

import { fillTokens } from "@/lib/quote/compute";
import { cumulativeChart, monthlyBars } from "@/lib/quote/engine/charts.js";
import { MONTHS, lakh, num, rupee } from "@/lib/quote/engine/util.js";
import { CheckIcon, Page, Rich, SunMotif, Svg, type PageProps } from "./parts";

type Milestone = { label: string; detail?: string; pct: number; amount: number };

/* ------------------------------------------------------------------ */
/* Price and payment                                                   */
/* ------------------------------------------------------------------ */
export function Price(p: PageProps) {
  const { q, c, t, ctx } = p;
  const pr = c.price;
  const priced = pr.total > 0;
  const items = pr.items as { label: string; detail?: string; amount: number }[];
  const fin = c.finance as { downPct: number; down: number; loan: number; charges: number; emis: { years: number; months: number; rate: number; emi: number }[] };
  const emiOn = Boolean(q.finance.enabled) && priced && fin.emis.length > 0;
  const milestones = c.milestones as Milestone[];

  return (
    <Page id="price" design={p.design} n={p.n} total={p.total} title="Price and payment" q={q} ctx={ctx} t={t} head={{ eyebrow: "Price and payment", title: q.copy.price.title, lead: q.copy.price.lead }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: "70mm 1fr", gap: "4mm", flex: 1, minHeight: 0 }}>
          <div className="hero-card" data-edit="price:pricing.items.0.amount" style={{ position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", gap: "2.6mm", padding: "5.5mm" }}>
            <SunMotif size={64} opacity={0.4} style={{ position: "absolute", right: "-24mm", bottom: "-24mm" }} />
            <div className="label">{pr.subsidy ? "Your cost after subsidy" : "Total price with GST"}</div>
            {priced ? (
              <>
                <div className="num-xl gold" style={{ fontSize: "38pt" }}>
                  {lakh(pr.subsidy ? pr.net : pr.total, 2)}
                </div>
                <div style={{ fontSize: "8.6pt", opacity: 0.8 }}>
                  {rupee(pr.subsidy ? pr.netPerWp : pr.perWp, 1)} per watt · {rupee(pr.subsidy ? pr.net : pr.total)}
                </div>
              </>
            ) : (
              <div className="num-xl gold" style={{ fontSize: "24pt" }}>
                On request
              </div>
            )}
            <div style={{ height: "0.3mm", background: "currentColor", opacity: 0.15, margin: "1mm 0" }} />
            {priced && pr.subsidy ? <Row k="Total price with GST" v={rupee(pr.total)} /> : null}
            {pr.subsidy ? <Row e="price:pricing.subsidy.enabled" k={q.pricing.subsidy.label} v={`− ${rupee(pr.subsidy)}`} gold /> : null}
            {priced ? <Row k="Price per watt" v={rupee(pr.perWp, 1)} /> : null}
            {pr.subsidy ? <div data-edit="price:pricing.subsidy.enabled" style={{ fontSize: "7.6pt", opacity: 0.75, marginTop: "auto", lineHeight: 1.4, position: "relative" }}>{q.pricing.subsidy.note}</div> : null}
          </div>

          <table className="t" style={{ fontSize: "9.2pt", height: "100%" }}>
            <thead data-edit="lines:pricing.items">
              <tr>
                <th>What you pay for</th>
                <th className="r">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i} data-edit={`lines:pricing.items.${i}`}>
                  <td style={{ verticalAlign: "middle" }}>
                    <b style={{ color: "var(--navy)" }}>{fillTokens(it.label, t)}</b>
                    {it.detail ? <span className="sub">{fillTokens(it.detail, t)}</span> : null}
                  </td>
                  <td className="r" style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                    {it.amount ? rupee(it.amount) : <span style={{ color: "var(--leaf)" }}>Included</span>}
                  </td>
                </tr>
              ))}
              {pr.discount ? (
                <tr data-edit="price:pricing.discount.amount">
                  <td>{q.pricing.discount.label || "Discount"}</td>
                  <td className="r">− {rupee(pr.discount)}</td>
                </tr>
              ) : null}
              {priced ? (
                <tr data-edit="lines:pricing.gst.supplyRate">
                  <td className="small">GST included ({num(pr.gstRate, 1)}% on the value of {rupee(pr.taxable)})</td>
                  <td className="r small">{rupee(pr.gst)}</td>
                </tr>
              ) : null}
              <tr className="total" data-edit="price:pricing.items.0.amount">
                <td>Total price (GST included)</td>
                <td className="r">{priced ? rupee(pr.total) : "On request"}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {q.pricing.included.length ? (
          <div className="card" data-edit="lines:pricing.included" style={{ padding: "3.6mm 4mm" }}>
            <div className="label" style={{ marginBottom: "2.2mm" }}>
              Included at no extra cost
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "2.2mm 5mm" }}>
              {q.pricing.included.map((x) => (
                <span key={x} className="check" style={{ alignItems: "center", fontWeight: 500 }}>
                  <CheckIcon />
                  {fillTokens(x, t)}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {milestones.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "2.5mm" }}>
            <div className="h2" data-edit="payment:payment.milestones" style={{ margin: 0 }}>
              {emiOn ? "Cash payment: " : "Pay in "}
              {milestones.length} stage{milestones.length === 1 ? "" : "s"}, linked to work done
            </div>
            <div className="steps" style={{ gridTemplateColumns: `repeat(${milestones.length}, 1fr)` }}>
              {milestones.map((m, i) => (
                <div key={i} className="step" data-edit={`payment:payment.milestones.${i}`} style={{ display: "flex", flexDirection: "column", gap: "1.6mm", padding: "4mm", minHeight: "34mm" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "2.4mm" }}>
                    <span className="badge">{i + 1}</span>
                    <span style={{ fontWeight: 700, color: "var(--navy)", fontSize: "10.4pt" }}>{m.label}</span>
                  </div>
                  <div className="small">{m.detail}</div>
                  <div style={{ marginTop: "auto", display: "flex", alignItems: "baseline", gap: "2.4mm" }}>
                    <span className="big" style={{ fontSize: "24pt", color: "var(--navy)" }}>
                      {m.pct}%
                    </span>
                    {priced ? <span style={{ fontWeight: 650, fontSize: "10pt" }}>{rupee(m.amount)}</span> : null}
                  </div>
                </div>
              ))}
            </div>
            {q.payment.note ? <div className="small" data-edit="payment:payment.note">{q.payment.note}</div> : null}
          </div>
        ) : null}

        {emiOn ? (
          <div data-edit="payment:finance.enabled" style={{ display: "flex", flexDirection: "column", gap: "1.8mm" }}>
            <div style={{ display: "grid", gridTemplateColumns: `58mm repeat(${fin.emis.length}, 1fr)`, gap: "3mm" }}>
              <div className="card" style={{ padding: "3mm 3.4mm", background: "var(--gold-soft)", display: "flex", flexDirection: "column", gap: "1mm" }}>
                <div className="label" style={{ color: "var(--gold-ink)" }}>
                  Or pay in EMIs
                </div>
                <div style={{ fontWeight: 700, color: "var(--navy)", fontSize: "10pt", lineHeight: 1.25 }}>
                  {fin.downPct}% now: {rupee(fin.down)}
                </div>
                <div className="small" style={{ color: "var(--ink-2)" }}>
                  Loan {rupee(fin.loan)}
                  {fin.charges ? <>, one-time charges about {rupee(fin.charges)}</> : null}
                </div>
              </div>
              {fin.emis.map((e) => (
                <div key={e.years} className="card" data-edit="payment:finance.plans" style={{ padding: "3mm 3.4mm", display: "flex", flexDirection: "column", gap: "0.6mm" }}>
                  <div className="label">
                    {e.years} years · {e.months} EMIs
                  </div>
                  <div className="big" style={{ fontSize: "15pt", color: "var(--navy)", whiteSpace: "nowrap" }}>
                    {rupee(e.emi)}
                    <span style={{ fontSize: "7.6pt", fontWeight: 500, color: "var(--muted)" }}> /month</span>
                  </div>
                  <div className="small">
                    {num(e.rate, 2)}% flat a year{e.emi <= c.monthlySavings ? <span style={{ color: "var(--leaf)", fontWeight: 600 }}> · below your saving</span> : null}
                  </div>
                </div>
              ))}
            </div>
            {q.finance.documents.length || q.finance.note ? (
              <div className="small" data-edit="payment:finance.documents" style={{ fontSize: "7.4pt", lineHeight: 1.4 }}>
                {q.finance.documents.length ? (
                  <>
                    <b>Documents for the loan:</b> {q.finance.documents.join(", ")}.{" "}
                  </>
                ) : null}
                {q.finance.note}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Page>
  );
}

function Row({ k, v, gold, e }: { k: string; v: string; gold?: boolean; e?: string }) {
  return (
    <div data-edit={e} style={{ display: "flex", justifyContent: "space-between", gap: "3mm", fontSize: "9pt", position: "relative" }}>
      <span style={{ opacity: 0.8 }}>{k}</span>
      <span style={{ fontWeight: 650 }} className={gold ? "gold" : undefined}>
        {v}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Savings                                                             */
/* ------------------------------------------------------------------ */
export function Savings(p: PageProps) {
  const { q, c, t, ctx } = p;
  const priced = c.price.total > 0;
  const monthly = (c.monthly as number[]).map((v) => Math.round(v));
  const best = MONTHS[monthly.indexOf(Math.max(...monthly))];
  return (
    <Page id="savings" design={p.design} n={p.n} total={p.total} title="Savings" q={q} ctx={ctx} t={t} head={{ eyebrow: "Savings and payback", title: q.copy.savings.title, lead: q.copy.savings.lead }}>
      <div className="qd-body">
        <div className="hero-card" data-edit="savings:energy.tariff" style={{ display: "grid", gridTemplateColumns: `repeat(${priced ? 4 : 2}, 1fr)`, gap: "4mm", position: "relative", overflow: "hidden", padding: "5mm 5.5mm" }}>
          <HeroStat icon={Wallet} label="Saved in year 1" v={lakh(c.year1, 2)} s={`about ${rupee(c.monthlySavings)} a month`} />
          {priced ? <HeroStat icon={TrendingUp} label="Pays for itself in" v={`${c.paybackLabel} years`} s="then free electricity" /> : null}
          <HeroStat icon={Banknote} label={`Saved in ${c.years} years`} v={lakh(c.savingsTotal, 1)} s={priced ? `${num(c.roiMultiple, 1)}× what you pay` : "on your electricity bills"} />
          {priced ? <HeroStat icon={Landmark} label="Return (IRR)" v={c.irr == null ? "—" : `${num(c.irr * 100, 1)}%`} s="a year, better than an FD" /> : null}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 62mm", gap: "4mm" }}>
          <div className="card" data-edit="system:system.module.count" style={{ padding: "3.8mm" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div className="h2" style={{ margin: 0 }}>
                Units every month
              </div>
              <div className="small">
                {num(c.annual)} a year · best in {best}
              </div>
            </div>
            <Svg html={monthlyBars(monthly, MONTHS, { w: 108, h: 56 })} style={{ marginTop: "2mm" }} />
          </div>
          <div className="card" data-edit="savings:energy.tariff" style={{ padding: "3.8mm", display: "flex", flexDirection: "column", gap: "3mm" }}>
            <div className="h2" style={{ margin: 0 }}>
              Cost of one unit
            </div>
            {priced ? <UnitBar label="From your solar" v={c.lcoe} max={Math.max(c.lcoe, c.avgGridTariff)} color="var(--leaf)" /> : null}
            <UnitBar label="From the grid (average)" v={c.avgGridTariff} max={Math.max(c.lcoe, c.avgGridTariff)} color="var(--red)" />
            <div className="small" style={{ marginTop: "auto" }}>
              {priced ? `Solar: what you pay divided by the units over ${c.years} years. ` : ""}Grid rate grows {q.energy.escalation}% a year from ₹{q.energy.tariff}.
            </div>
          </div>
        </div>

        {priced ? (
          <div className="card" data-edit="savings:energy.escalation" style={{ padding: "3.8mm", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div className="h2" style={{ margin: 0 }}>
                Total savings against what you pay
              </div>
              <div className="small">The gold line passes your cost in year {c.paybackLabel}</div>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center" }}>
              <Svg html={cumulativeChart(c.yearly, c.price.net, c.payback, { w: 176, h: 70 })} style={{ width: "100%" }} />
            </div>
          </div>
        ) : (
          <div style={{ flex: 1 }} />
        )}

        <div data-edit="savings:energy.years" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3mm" }}>
          <Eco icon={Leaf} v={`${num(c.co2Year, 1)} t`} s="CO₂ avoided every year" />
          <Eco icon={TreePine} v={num(c.trees)} s="trees' worth of clean air a year" />
          <Eco icon={Factory} v={`${num(c.co2Life, 0)} t`} s={`CO₂ avoided over ${c.years} years`} />
        </div>
        <div className="small" data-edit="savings:energy.escalation">
          Estimates use Indore sunlight data and normal losses (heat, dust, wiring). Grid rate ₹{q.energy.tariff} a unit, rising {q.energy.escalation}% a year; panels lose{" "}
          {q.system.module.degradationAnnual}% a year. Actual results depend on weather and use.
        </div>
      </div>
    </Page>
  );
}

function HeroStat({ icon: Icon, label, v, s }: { icon: typeof Wallet; label: string; v: string; s: string }) {
  return (
    <div className="stat" style={{ position: "relative" }}>
      <span className="label" style={{ display: "flex", alignItems: "center", gap: "1.4mm" }}>
        <Icon size={11} /> {label}
      </span>
      <span className="v gold" style={{ fontSize: "20pt" }}>
        {v}
      </span>
      <span className="s">{s}</span>
    </div>
  );
}

function UnitBar({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "8.6pt" }}>
        <span>{label}</span>
        <b>₹{num(v, 2)}</b>
      </div>
      <div style={{ height: "3.4mm", background: "var(--panel)", borderRadius: "2mm", marginTop: "1mm", overflow: "hidden" }}>
        <div style={{ width: `${Math.max(6, (v / (max || 1)) * 100)}%`, height: "100%", background: color, borderRadius: "0 2mm 2mm 0" }} />
      </div>
    </div>
  );
}

function Eco({ icon: Icon, v, s }: { icon: typeof Leaf; v: string; s: string }) {
  return (
    <div className="card" style={{ display: "flex", alignItems: "center", gap: "3mm", padding: "3.4mm", background: "var(--leaf-soft)" }}>
      <Icon size={19} color="var(--leaf)" />
      <div>
        <div style={{ fontWeight: 700, fontSize: "13pt", color: "var(--leaf)" }}>{v}</div>
        <div className="small" style={{ color: "#2f5d43" }}>
          {s}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Process and warranty                                                */
/* ------------------------------------------------------------------ */
const OWNER_LABEL = { us: "Genius Solar", you: "You", discom: "DISCOM / Govt." } as const;
const SERVICE_ICONS = [CalendarCheck, LineChart, Droplets, Headphones, ShieldCheck];

export function Journey(p: PageProps) {
  const { q, t, ctx } = p;
  const max = Math.max(25, ...q.warranty.map((w) => Number(w.years) || 0));
  const ticks = [0, 5, 10, 15, 20, 25, 30, 35, 40].filter((y) => y <= max);
  const steps = q.journey;
  const cols = steps.length > 4 ? 3 : Math.max(1, steps.length);
  return (
    <Page id="journey" design={p.design} n={p.n} total={p.total} title="Process and warranty" q={q} ctx={ctx} t={t} head={{ eyebrow: "Process and warranty", title: q.copy.journey.title, lead: q.copy.journey.lead }}>
      <div className="qd-body">
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoRows: "1fr", gap: "3mm", flex: 1, minHeight: 0 }}>
          {steps.map((s, i) => (
            <div key={i} className="step" data-edit={`process:journey.${i}`} style={{ display: "flex", flexDirection: "column", gap: "1.6mm" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "2mm" }}>
                <span className="badge">{i + 1}</span>
                <span className="chip" style={{ background: s.owner === "us" ? "var(--gold-soft)" : "#fff", color: s.owner === "us" ? "var(--gold-ink)" : "var(--ink-2)" }}>
                  {OWNER_LABEL[s.owner] ?? ""}
                </span>
                {i < steps.length - 1 && (i + 1) % cols !== 0 ? <ArrowRight size={13} style={{ marginLeft: "auto", color: "var(--muted)" }} /> : null}
              </div>
              <div style={{ fontWeight: 700, color: "var(--navy)", fontSize: "10.4pt", lineHeight: 1.2 }}>{fillTokens(s.title, t)}</div>
              <div className="small">{fillTokens(s.detail, t)}</div>
              <div style={{ marginTop: "auto", fontWeight: 650, fontSize: "8.6pt", color: "var(--accent-ink)" }}>{fillTokens(s.days, t)}</div>
            </div>
          ))}
        </div>

        <div className="card" data-edit="components:warranty" style={{ padding: "3.6mm 4mm" }}>
          <div style={{ display: "grid", gridTemplateColumns: "56mm 1fr 12mm", gap: "3mm", marginBottom: "1mm" }}>
            <span className="label">Warranty: what is covered</span>
            <span className="label" style={{ display: "flex", justifyContent: "space-between" }}>
              {ticks.map((y) => (
                <span key={y}>{y}</span>
              ))}
            </span>
            <span className="label" style={{ textAlign: "right" }}>
              Years
            </span>
          </div>
          {q.warranty.map((w, i) => (
            <div key={w.label} data-edit={`components:warranty.${i}`} className="wbar" style={{ gridTemplateColumns: "56mm 1fr 12mm" }}>
              <div>
                <div style={{ fontWeight: 650, color: "var(--navy)" }}>{w.label}</div>
                <div className="small">{fillTokens(w.by, t)}</div>
              </div>
              <div className="track">
                <div className={`fill ${w.self ? "self" : ""}`} style={{ width: `${(Math.min(Number(w.years) || 0, ticks[ticks.length - 1]!) / ticks[ticks.length - 1]!) * 100}%` }} />
              </div>
              <div style={{ textAlign: "right", fontWeight: 700, fontSize: "12pt", color: "var(--navy)" }}>{w.years}</div>
            </div>
          ))}
          <div className="small" style={{ display: "flex", gap: "4mm", marginTop: "2mm" }}>
            <span>
              <span style={{ display: "inline-block", width: "3mm", height: "2mm", background: "var(--navy)", borderRadius: "1mm", marginRight: "1mm" }} />
              By the manufacturer
            </span>
            <span>
              <span style={{ display: "inline-block", width: "3mm", height: "2mm", background: "var(--gold)", borderRadius: "1mm", marginRight: "1mm" }} />
              By Genius Solar
            </span>
            <span style={{ marginLeft: "auto" }}>We file and follow up every warranty claim for you.</span>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "62mm 1fr", gap: "4mm" }}>
          <div className="hero-card" data-edit="components:service.responseHours" style={{ position: "relative", overflow: "hidden" }}>
            <SunMotif size={60} opacity={0.4} style={{ position: "absolute", right: "-22mm", top: "-22mm" }} />
            <div className="label">Our promise</div>
            <div className="num-xl gold" style={{ marginTop: "2mm", position: "relative" }}>
              {q.service.responseHours} h
            </div>
            <div style={{ fontSize: "9.4pt", marginTop: "1mm", position: "relative" }}>to respond to any complaint</div>
            <div style={{ fontSize: "8pt", opacity: 0.75, marginTop: "2.5mm", position: "relative" }}>
              {ctx.company.phones?.[0]}
              {ctx.company.hours ? ` · ${ctx.company.hours}` : ""}
            </div>
          </div>
          <div className="card" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2mm 4mm", padding: "3.6mm 4mm" }}>
            <div className="label" style={{ gridColumn: "span 2" }}>
              Free service, included
            </div>
            {q.service.items.slice(0, 4).map((s, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length]!;
              return (
                <div key={s.t} style={{ display: "flex", gap: "2.4mm" }}>
                  <span style={{ flex: "none", width: "7mm", height: "7mm", borderRadius: "2mm", background: "var(--gold-soft)", color: "var(--gold-ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon size={13} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 650, color: "var(--navy)", lineHeight: 1.2 }}>{s.t}</div>
                    <div className="small">{s.b}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <p className="small" data-edit="components:service.exclusions" style={{ margin: 0 }}>
          <Rich s={q.service.exclusions} t={t} />
        </p>
      </div>
    </Page>
  );
}
