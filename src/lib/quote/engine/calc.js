/*
 * Every number the proposal prints is derived here from the quote data, so the
 * studio, the PDF and the charts can never disagree with each other.
 */
import { sum } from "./util.js";

const n = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

/**
 * EMI options the way the finance company works them out: down payment on the
 * project cost, flat interest on the loan (loan × rate% × years), EMI = (loan +
 * interest) ÷ months. One-time charges: processing fee on the loan, and stamp
 * duty on the loan plus 18% GST on it.
 * @param {number} projectCost
 * @param {{ downPct?: number, plans?: { years: number, rate: number }[], feePct?: number, stampPct?: number }} [f]
 */
export function financeOptions(projectCost, f = {}) {
  const cost = Math.max(0, n(projectCost));
  const downPct = Math.min(100, Math.max(0, n(f.downPct, 10)));
  const down = Math.round((cost * downPct) / 100);
  const loan = Math.max(0, cost - down);
  const emis = (Array.isArray(f.plans) ? f.plans : [])
    .map((p) => ({ years: n(p?.years), rate: n(p?.rate) }))
    .filter((p) => p.years > 0)
    .map((p) => {
      const months = Math.round(p.years * 12);
      const interest = (loan * p.rate * p.years) / 100;
      return { years: p.years, months, rate: p.rate, emi: months ? Math.ceil((loan + interest) / months) : 0, interest, totalPaid: loan + interest };
    });
  const fee = Math.round((loan * n(f.feePct)) / 100);
  const stamp = Math.round(((loan * n(f.stampPct)) / 100) * 1.18);
  return { downPct, down, loan, emis, fee, stamp, charges: fee + stamp };
}

/** Standard EMI formula (reducing balance). */
export function emi(principal, annualRatePct, months) {
  const r = n(annualRatePct) / 1200;
  if (principal <= 0 || months <= 0) return 0;
  if (r === 0) return principal / months;
  return (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
}

/** IRR by bisection on yearly cash flows (cf[0] is the upfront, negative). */
export function irr(cf) {
  const npv = (rate) => cf.reduce((s, v, t) => s + v / (1 + rate) ** t, 0);
  let lo = -0.9,
    hi = 3;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/** Split a module count into tables of rows x columns (portrait), filled left to right. */
export function arrayLayout(count, rowsPerTable = 2, maxCols = 7) {
  const rows = Math.max(1, Math.round(n(rowsPerTable, 2)));
  const perTable = rows * Math.max(1, Math.round(n(maxCols, 7)));
  const tables = [];
  let left = Math.max(0, Math.round(n(count)));
  while (left > 0) {
    const take = Math.min(perTable, left);
    const cols = Math.ceil(take / rows);
    tables.push({ rows, cols, modules: take });
    left -= take;
  }
  return tables;
}

/**
 * Where each table sits on the roof (metres, origin at the north-west roof corner,
 * x to the east, y to the south). Shared by the roof plan drawing and the 3D model.
 */
export function arrayPlacement({ tables, module = {}, tilt = 15, roofW = 12.2, roofD = 18.3, arrangement = "front-back", lat = 22.72 }) {
  const rad = Math.PI / 180;
  const mw = (+module.widthMm || 1134) / 1000;
  const ml = (+module.lengthMm || 2382) / 1000;
  const gap = 0.02;
  const rows = tables[0]?.rows || 2;
  const slope = rows * ml + (rows - 1) * gap;
  const depthH = slope * Math.cos(tilt * rad);
  const rise = slope * Math.sin(tilt * rad);
  const winterNoonEl = 90 - lat - 23.44;
  const shadow = rise / Math.tan(Math.max(10, winterNoonEl) * rad);
  const spacing = Math.max(0.9, shadow + 0.3);
  const tw = tables.map((t) => t.cols * mw + (t.cols - 1) * gap);
  const sideBySide = arrangement === "side-by-side";
  const layoutW = sideBySide ? tw.reduce((a, b) => a + b, 0) + (tables.length - 1) * 0.6 : Math.max(...tw, 1);
  const layoutD = sideBySide ? depthH : tables.length * depthH + (tables.length - 1) * spacing;
  const RW = Math.max(+roofW || 0, layoutW + 3);
  const RD = Math.max(+roofD || 0, layoutD + 5.5);
  const pt = 0.23;
  const x0 = (RW - layoutW) / 2 + 0.6;
  const y0 = RD - pt - 1.4 - layoutD;
  let cx = x0,
    cy = y0;
  const placed = tables.map((t, i) => {
    const w = tw[i];
    const pos = { ...t, x: sideBySide ? cx : x0 + (layoutW - w) / 2, y: sideBySide ? y0 : cy, w, d: depthH };
    if (sideBySide) cx += w + 0.6;
    else cy += depthH + spacing;
    return pos;
  });
  return { RW, RD, pt, mw, ml, gap, slope, depthH, rise, layoutW, layoutD, x0, y0, tables: placed };
}

/** Split modules into near-equal strings, two per MPPT at most. */
export function stringPlan(count, mppt = 2) {
  const c = Math.max(0, Math.round(n(count)));
  if (!c) return [];
  const strings = c <= 16 ? Math.max(1, Math.min(n(mppt, 2), c)) : Math.ceil(c / 16);
  const base = Math.floor(c / strings);
  const extra = c % strings;
  return Array.from({ length: strings }, (_, i) => base + (i < extra ? 1 : 0));
}

export function compute(q) {
  const m = q.system.module;
  const inv = q.system.inverter;
  const e = q.energy;
  const p = q.pricing;

  /* ---------- system ---------- */
  const count = Math.round(n(m.count));
  const watt = n(m.watt);
  const kwp = (count * watt) / 1000;
  const moduleArea = (n(m.lengthMm, 2382) / 1000) * (n(m.widthMm, 1134) / 1000);
  const arrayArea = count * moduleArea;
  const tables = arrayLayout(count, q.system.layout?.rowsPerTable, q.system.layout?.maxColumnsPerTable);
  const strings = stringPlan(count, inv.mppt);
  const dcAcRatio = n(inv.kw) ? kwp / n(inv.kw) : 0;

  /* ---------- generation ---------- */
  const gain = 1 + n(e.bifacialGain) / 100;
  const yieldMonthly = (e.monthlyYield?.length === 12 ? e.monthlyYield : [127, 127, 148, 139, 142, 113, 88, 85, 109, 131, 126, 124]).map((v) => n(v));
  const monthly = yieldMonthly.map((y) => y * kwp * gain);
  const annual = sum(monthly);
  const specificYield = kwp ? annual / kwp : 0;
  const daily = annual / 365;
  const years = Math.max(1, Math.round(n(e.years, 25)));
  const dFirst = n(m.degradationFirst, 1) / 100;
  const dYear = n(m.degradationAnnual, 0.4) / 100;
  // Year-1 output is the modelled figure (the model already carries typical first-year losses);
  // from year 2 the module's warranted annual degradation applies.
  const genFactor = (y) => (y <= 1 ? 1 : Math.max(0, 1 - dYear * (y - 1)));
  const consumption = n(e.monthlyConsumption) > 0 ? n(e.monthlyConsumption) * 12 : Infinity;

  /* ---------- price ---------- */
  const items = (p.items || []).map((it) => ({ ...it, amount: n(it.amount) }));
  const gross = sum(items.map((i) => i.amount));
  const discount = Math.abs(n(p.discount?.amount));
  const afterDiscount = gross - discount;
  const g = p.gst || {};
  const supplyShare = n(g.supplyShare, 70) / 100;
  const gstRate = supplyShare * n(g.supplyRate, 5) + (1 - supplyShare) * n(g.serviceRate, 18); // % composite
  let taxable, gst, total;
  if (p.mode === "exclusive") {
    taxable = afterDiscount;
    gst = (taxable * gstRate) / 100;
    total = taxable + gst;
  } else {
    total = afterDiscount;
    taxable = total / (1 + gstRate / 100);
    gst = total - taxable;
  }
  const gstSupply = (taxable * supplyShare * n(g.supplyRate, 5)) / 100;
  const gstService = gst - gstSupply;
  const subsidy = p.subsidy?.enabled ? n(p.subsidy.amount) : 0;
  const net = Math.max(0, total - subsidy);
  const perWp = kwp ? total / (kwp * 1000) : 0;
  const netPerWp = kwp ? net / (kwp * 1000) : 0;

  /* ---------- savings ---------- */
  const tariff = n(e.tariff, 8);
  const esc = n(e.escalation, 3) / 100;
  const exportRate = n(e.exportRate, 3);
  const yearly = [];
  let cumulative = 0,
    payback = null,
    lifetimeGen = 0;
  for (let y = 1; y <= years; y++) {
    const gen = annual * genFactor(y);
    const t = tariff * (1 + esc) ** (y - 1);
    const self = Math.min(gen, consumption);
    const surplus = Math.max(0, gen - consumption);
    const savings = self * t + surplus * exportRate;
    const before = cumulative;
    cumulative += savings;
    lifetimeGen += gen;
    if (payback === null && cumulative >= net) payback = y - 1 + (net - before) / savings;
    yearly.push({ year: y, gen, tariff: t, savings, cumulative, position: cumulative - net });
  }
  const year1 = yearly[0]?.savings ?? 0;
  const savingsTotal = cumulative;
  const irrValue = irr([-net, ...yearly.map((r) => r.savings)]);
  const lcoe = lifetimeGen ? net / lifetimeGen : 0;
  const avgGridTariff = yearly.length ? sum(yearly.map((r) => r.tariff * r.gen)) / lifetimeGen : tariff;

  /* ---------- environment ---------- */
  const ef = n(e.emissionFactor, 0.71);
  const co2Year = (annual * ef) / 1000; // tonnes
  const co2Life = (lifetimeGen * ef) / 1000;
  const trees = Math.round((co2Year * 1000) / 21);

  /* ---------- payment & finance ---------- */
  const milestones = (q.payment?.milestones || []).map((ms) => ({ ...ms, amount: (total * n(ms.pct)) / 100 }));
  const milestonePct = sum(milestones.map((ms) => n(ms.pct)));
  const f = q.finance || {};
  const finance = financeOptions(total, f);

  /* ---------- tokens for copy strings ---------- */
  const r1 = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toString();

  return {
    count,
    watt,
    kwp,
    kwpLabel: kwp.toFixed(2),
    moduleArea,
    arrayArea,
    tables,
    strings,
    dcAcRatio,
    monthly,
    annual,
    daily,
    specificYield,
    years,
    genFactor,
    price: { items, gross, discount, afterDiscount, taxable, gst, gstRate, gstSupply, gstService, total, subsidy, net, perWp, netPerWp },
    yearly,
    year1,
    monthlySavings: year1 / 12,
    savingsTotal,
    payback,
    paybackLabel: payback == null ? `${years}+` : r1(payback),
    irr: irrValue,
    roiMultiple: net ? savingsTotal / net : 0,
    lifetimeGen,
    lcoe,
    avgGridTariff,
    co2Year,
    co2Life,
    trees,
    milestones,
    milestonePct,
    finance,
  };
}
