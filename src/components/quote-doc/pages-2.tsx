import { ArrowRight, Banknote, Factory, Home, Leaf, Landmark, TreePine, TrendingUp, Wallet } from "lucide-react";

import { cumulativeChart, monthlyBars } from "@/lib/quote/engine/charts.js";
import { MONTHS, lakh, num, rupee } from "@/lib/quote/engine/util.js";
import { CheckIcon, Heading, Page, Rich, SunMotif, Svg, type PageProps } from "./parts";

const fillT = (s: string, t: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => t[k] ?? m);

/* ------------------------------------------------------------------ */
/* Price and payment                                                   */
/* ------------------------------------------------------------------ */
export function Price(p: PageProps) {
  const { q, c, t, ctx } = p;
  const pr = c.price;
  const items = pr.items as { label: string; detail?: string; amount: number }[];
  const fin = c.finance as { down: number; loan: number; emis: { months: number; emi: number; fee: number }[] };
  const gst = q.pricing.gst;

  return (
    <Page id="price" design={p.design} n={p.n} total={p.total} title="Price and payment" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Price and payment" title={q.copy.price.title} lead={q.copy.price.lead} t={t} />

        <div style={{ display: "grid", gridTemplateColumns: "66mm 1fr", gap: "4mm" }}>
          <div className="hero-card" style={{ position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", gap: "3mm" }}>
            <SunMotif size={60} opacity={0.4} style={{ position: "absolute", right: "-22mm", bottom: "-22mm" }} />
            <div className="label">Your cost after subsidy</div>
            <div className="num-xl gold">{lakh(pr.net, 2)}</div>
            <div style={{ fontSize: "8pt", opacity: 0.8 }}>
              {rupee(pr.netPerWp, 1)} per watt · {rupee(pr.net)}
            </div>
            <div style={{ height: "0.3mm", background: "currentColor", opacity: 0.15, margin: "1mm 0" }} />
            <Row k="Total price with GST" v={rupee(pr.total)} />
            {pr.subsidy ? <Row k={q.pricing.subsidy.label} v={`− ${rupee(pr.subsidy)}`} gold /> : null}
            <Row k="Price per watt" v={`${rupee(pr.perWp, 1)}`} />
            {pr.subsidy ? (
              <div style={{ fontSize: "7.2pt", opacity: 0.75, marginTop: "auto", lineHeight: 1.4 }}>{q.pricing.subsidy.note}</div>
            ) : null}
          </div>

          <table className="t">
            <thead>
              <tr>
                <th>Item</th>
                <th className="r">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i}>
                  <td>
                    <b style={{ color: "var(--navy)" }}>{fillT(it.label, t)}</b>
                    {it.detail ? <span className="sub">{it.detail}</span> : null}
                  </td>
                  <td className="r" style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                    {it.amount ? rupee(it.amount) : <span style={{ color: "var(--leaf)" }}>Included</span>}
                  </td>
                </tr>
              ))}
              {pr.discount ? (
                <tr>
                  <td>{q.pricing.discount.label || "Discount"}</td>
                  <td className="r">− {rupee(pr.discount)}</td>
                </tr>
              ) : null}
              <tr>
                <td className="small">
                  Taxable value · GST {gst.supplyShare}% supply at {gst.supplyRate}%, {100 - gst.supplyShare}% service at {gst.serviceRate}%
                </td>
                <td className="r small">{rupee(pr.taxable)}</td>
              </tr>
              <tr>
                <td className="small">GST ({num(pr.gstRate, 1)}% effective)</td>
                <td className="r small">{rupee(pr.gst)}</td>
              </tr>
              <tr className="total">
                <td>Total price (GST included)</td>
                <td className="r">{rupee(pr.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card" style={{ padding: "3.4mm" }}>
          <div className="label" style={{ marginBottom: "2mm" }}>
            Included at no extra cost
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2mm 4mm" }}>
            {q.pricing.included.map((x) => (
              <span key={x} className="check" style={{ alignItems: "center" }}>
                <CheckIcon />
                {fillT(x, t)}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="h2">Pay in {c.milestones.length} stages, linked to work done</div>
          <div className="steps" style={{ gridTemplateColumns: `repeat(${c.milestones.length}, 1fr)` }}>
            {(c.milestones as { label: string; detail?: string; pct: number; amount: number }[]).map((m, i) => (
              <div key={i} className="step" style={{ display: "flex", gap: "3mm", alignItems: "flex-start" }}>
                <span className="badge">{i + 1}</span>
                <div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "2mm" }}>
                    <span className="big" style={{ fontSize: "16pt", color: "var(--navy)" }}>
                      {m.pct}%
                    </span>
                    <span style={{ fontWeight: 600 }}>{rupee(m.amount)}</span>
                  </div>
                  <div style={{ fontWeight: 650, color: "var(--navy)" }}>{m.label}</div>
                  <div className="small">{m.detail}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="small" style={{ marginTop: "1.6mm" }}>
            {q.payment.note}
          </div>
        </div>

        {q.finance.enabled ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 52mm", gap: "3mm", marginTop: "auto" }}>
            {fin.emis.map((e) => (
              <div key={e.months} className="card" style={{ padding: "3.2mm" }}>
                <div className="label">{e.months / 12} years</div>
                <div className="big" style={{ fontSize: "15pt", color: "var(--navy)", marginTop: "1mm" }}>
                  {rupee(e.emi)}
                  <span style={{ fontSize: "8pt", fontWeight: 500, color: "var(--muted)" }}> /month</span>
                </div>
                <div className="small">
                  {e.emi <= c.monthlySavings ? "Less than your monthly saving" : `${rupee(e.emi - c.monthlySavings)} more than the saving`}
                </div>
              </div>
            ))}
            <div className="card" style={{ padding: "3.2mm", background: "var(--gold-soft)" }}>
              <div className="label" style={{ color: "var(--gold-ink)" }}>
                Easy bank loan
              </div>
              <div className="small" style={{ color: "var(--ink-2)", marginTop: "1mm" }}>
                {rupee(fin.down)} down, rest at about {q.finance.rate}% a year. {q.finance.note}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Page>
  );
}

function Row({ k, v, gold }: { k: string; v: string; gold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "3mm", fontSize: "8.6pt" }}>
      <span style={{ opacity: 0.8 }}>{k}</span>
      <span style={{ fontWeight: 650 }} className={gold ? "gold" : undefined}>
        {v}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Savings and payback                                                 */
/* ------------------------------------------------------------------ */
export function Savings(p: PageProps) {
  const { q, c, t, ctx } = p;
  const monthly = (c.monthly as number[]).map((v) => Math.round(v));
  const best = MONTHS[monthly.indexOf(Math.max(...monthly))];
  return (
    <Page id="savings" design={p.design} n={p.n} total={p.total} title="Savings and payback" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Savings and payback" title={q.copy.savings.title} lead={q.copy.savings.lead} t={t} />

        <div className="hero-card" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4mm", position: "relative", overflow: "hidden" }}>
          <HeroStat icon={Wallet} label="Saved in year 1" v={lakh(c.year1, 2)} s={`about ${rupee(c.monthlySavings)} a month`} />
          <HeroStat icon={TrendingUp} label="Pays for itself in" v={`${c.paybackLabel} years`} s="then free electricity" />
          <HeroStat icon={Banknote} label={`Saved in ${c.years} years`} v={lakh(c.savingsTotal, 1)} s={`${num(c.roiMultiple, 1)}× your investment`} />
          <HeroStat icon={Landmark} label="Return (IRR)" v={c.irr == null ? "—" : `${num(c.irr * 100, 1)}%`} s="better than an FD" />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 64mm", gap: "4mm" }}>
          <div className="card" style={{ padding: "3.6mm" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div className="h2" style={{ margin: 0 }}>
                Units every month
              </div>
              <div className="small">{num(c.annual)} units a year · best in {best}</div>
            </div>
            <Svg html={monthlyBars(monthly, MONTHS, { w: 104, h: 52 })} style={{ marginTop: "2mm" }} />
          </div>
          <div className="card" style={{ padding: "3.6mm", display: "flex", flexDirection: "column", gap: "2.4mm" }}>
            <div className="h2" style={{ margin: 0 }}>
              Cost of one unit
            </div>
            <UnitBar label="From your solar" v={c.lcoe} max={Math.max(c.lcoe, c.avgGridTariff)} color="var(--leaf)" />
            <UnitBar label="From the grid (average)" v={c.avgGridTariff} max={Math.max(c.lcoe, c.avgGridTariff)} color="var(--red)" />
            <div className="small" style={{ marginTop: "auto" }}>
              Solar cost over {c.years} years divided by units generated. Grid rate grows {q.energy.escalation}% a year from ₹{q.energy.tariff}.
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: "3.6mm" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div className="h2" style={{ margin: 0 }}>
              Total savings against your cost
            </div>
            <div className="small">Gold line crosses the cost line at year {c.paybackLabel}</div>
          </div>
          <Svg html={cumulativeChart(c.yearly, c.price.net, c.payback, { w: 174, h: 58 })} style={{ marginTop: "2mm" }} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3mm", marginTop: "auto" }}>
          <Eco icon={Leaf} v={`${num(c.co2Year, 1)} t`} s="CO₂ avoided every year" />
          <Eco icon={TreePine} v={num(c.trees)} s="trees' worth of clean air a year" />
          <Eco icon={Factory} v={`${num(c.co2Life, 0)} t`} s={`CO₂ avoided over ${c.years} years`} />
        </div>
        <div className="small">
          Estimates use Indore sunlight data and conservative losses (heat, dust, wiring). Tariff ₹{q.energy.tariff}/unit growing {q.energy.escalation}% a year, panel
          ageing {q.system.module.degradationAnnual}% a year. Actual results depend on weather and usage.
        </div>
      </div>
    </Page>
  );
}

function HeroStat({ icon: Icon, label, v, s }: { icon: typeof Wallet; label: string; v: string; s: string }) {
  return (
    <div className="stat">
      <span className="label" style={{ display: "flex", alignItems: "center", gap: "1.4mm" }}>
        <Icon size={11} /> {label}
      </span>
      <span className="v gold" style={{ fontSize: "17pt" }}>
        {v}
      </span>
      <span className="s">{s}</span>
    </div>
  );
}

function UnitBar({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "8pt" }}>
        <span>{label}</span>
        <b>₹{num(v, 2)}</b>
      </div>
      <div style={{ height: "3.2mm", background: "var(--panel)", borderRadius: "2mm", marginTop: "1mm", overflow: "hidden" }}>
        <div style={{ width: `${Math.max(6, (v / (max || 1)) * 100)}%`, height: "100%", background: color, borderRadius: "0 2mm 2mm 0" }} />
      </div>
    </div>
  );
}

function Eco({ icon: Icon, v, s }: { icon: typeof Leaf; v: string; s: string }) {
  return (
    <div className="card" style={{ display: "flex", alignItems: "center", gap: "3mm", padding: "3.2mm", background: "var(--leaf-soft)" }}>
      <Icon size={18} color="var(--leaf)" />
      <div>
        <div style={{ fontWeight: 700, fontSize: "12pt", color: "var(--leaf)" }}>{v}</div>
        <div className="small" style={{ color: "#2f5d43" }}>
          {s}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Process and scope                                                   */
/* ------------------------------------------------------------------ */
const OWNER_LABEL = { us: "Genius Solar", you: "You", discom: "DISCOM / Govt." } as const;

export function Journey(p: PageProps) {
  const { q, t, ctx } = p;
  return (
    <Page id="journey" design={p.design} n={p.n} total={p.total} title="Process and scope" q={q} ctx={ctx}>
      <div className="qd-body">
        <Heading eyebrow="Process and scope" title={q.copy.journey.title} lead={q.copy.journey.lead} t={t} />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3mm" }}>
          {q.journey.map((s, i) => (
            <div key={i} className="step" style={{ display: "flex", flexDirection: "column", gap: "1.6mm", minHeight: "36mm" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "2mm" }}>
                <span className="badge">{i + 1}</span>
                <span className="chip" style={{ background: s.owner === "us" ? "var(--gold-soft)" : "#fff", color: s.owner === "us" ? "var(--gold-ink)" : "var(--ink-2)" }}>
                  {OWNER_LABEL[s.owner]}
                </span>
                {i < q.journey.length - 1 && (i + 1) % 3 !== 0 ? <ArrowRight size={13} style={{ marginLeft: "auto", color: "var(--muted)" }} /> : null}
              </div>
              <div style={{ fontWeight: 700, color: "var(--navy)", fontSize: "10pt", lineHeight: 1.2 }}>{fillT(s.title, t)}</div>
              <div className="small">{fillT(s.detail, t)}</div>
              <div style={{ marginTop: "auto", fontWeight: 650, fontSize: "8pt", color: "var(--accent-ink)" }}>{fillT(s.days, t)}</div>
            </div>
          ))}
        </div>

        <div className="grid-2">
          <div className="hero-card">
            <div className="label" style={{ marginBottom: "2mm" }}>
              We take care of
            </div>
            <ul className="plain">
              {q.scope.ours.map((x) => (
                <li key={x} className="check">
                  <span style={{ color: "var(--accent)", display: "inline-flex" }}>
                    <CheckIcon />
                  </span>
                  <span>{fillT(x, t)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <div className="label" style={{ marginBottom: "2mm", display: "flex", alignItems: "center", gap: "1.4mm" }}>
              <Home size={11} /> We need from you
            </div>
            <ul className="plain">
              {q.scope.client.map((x) => (
                <li key={x} style={{ display: "flex", gap: "2mm" }}>
                  <span style={{ width: "1.6mm", height: "1.6mm", borderRadius: "50%", background: "var(--navy)", marginTop: "1.8mm", flex: "none" }} />
                  <span>{fillT(x, t)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid-2" style={{ marginTop: "auto" }}>
          <div className="card">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Documents we need
            </div>
            <ul className="plain">
              {q.documents.map((x) => (
                <li key={x} className="check">
                  <CheckIcon />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <div className="label" style={{ marginBottom: "2mm" }}>
              Not included
            </div>
            <ul className="plain">
              {q.scope.exclusions.map((x) => (
                <li key={x} style={{ display: "flex", gap: "2mm" }} className="small">
                  <span>×</span>
                  <span>{x}</span>
                </li>
              ))}
            </ul>
            <p className="small" style={{ marginTop: "3mm" }}>
              <Rich s="Questions about any step? Call us any working day: we will explain it on the phone or at your home." t={t} />
            </p>
          </div>
        </div>
      </div>
    </Page>
  );
}
