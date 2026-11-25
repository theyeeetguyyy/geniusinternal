/*
 * SVG charts for print. Every chart is drawn in quarter-millimetre units
 * (viewBox = physical size x 4), so strokes and type land at exact print sizes.
 * Rules: thin marks, 4-unit (1 mm) rounded data ends on a square baseline,
 * hairline solid grid, one y-axis, selective direct labels, text in ink tokens.
 */
import { num, lakhNum, esc } from "./util.js";

const U = 4; // units per mm
const PT = 0.3528 * U; // units per point
const C = {
  ink: "#0f1b33",
  ink2: "#1d2b4a",
  graphite: "#566079",
  mute: "#8891a5",
  grid: "rgba(15,27,51,0.09)",
  axis: "rgba(15,27,51,0.28)",
  sun: "#f5a300",
  sunDeep: "#d98f00",
  sunSoft: "#ffeec7",
  paper: "#ffffff",
  white: "#ffffff",
  stone: "#b9c1d0",
  leaf: "#1c8e4c",
  navy: "#13254a",
};

const t = (x, y, s, { size = 6, fill = C.graphite, anchor = "start", weight = 400, mono = true, extra = "" } = {}) =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(size * PT).toFixed(1)}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" font-family="${mono ? "Geist Mono, monospace" : "Geist, sans-serif"}" ${mono ? 'letter-spacing="0.4"' : ""} ${extra}>${esc(s)}</text>`;

/** Nice tick step for a max value. */
function niceStep(max, target = 5) {
  const raw = max / target;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const norm = raw / mag;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * mag;
}

/** Column with rounded data end and square baseline. */
function column(x, yTop, w, yBase, r, fill) {
  const h = yBase - yTop;
  if (h <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `<path d="M${x} ${yBase}V${yTop + rr}Q${x} ${yTop} ${x + rr} ${yTop}H${x + w - rr}Q${x + w} ${yTop} ${x + w} ${yTop + rr}V${yBase}Z" fill="${fill}"/>`;
}

/** Horizontal bar, square at the start, rounded at the end. */
function hbar(x0, y, x1, h, r, fill) {
  const w = x1 - x0;
  if (w <= 0) return "";
  const rr = Math.min(r, h / 2, w);
  return `<path d="M${x0} ${y}H${x1 - rr}Q${x1} ${y} ${x1} ${y + rr}V${y + h - rr}Q${x1} ${y + h} ${x1 - rr} ${y + h}H${x0}Z" fill="${fill}"/>`;
}

const svgOpen = (wMm, hMm, cls = "") =>
  `<svg class="chart ${cls}" viewBox="0 0 ${wMm * U} ${hMm * U}" width="${wMm}mm" height="${hMm}mm" xmlns="http://www.w3.org/2000/svg" role="img">`;

/* ------------------------------------------------------------------ */
/* Monthly generation                                                   */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function monthlyBars(values, labels, { w = 110, h = 64 } = {}) {
  const W = w * U,
    H = h * U;
  const L = 12 * U,
    R = 1 * U,
    T = 6 * U,
    B = 7 * U;
  const pw = W - L - R,
    ph = H - T - B;
  const max = Math.max(...values, 1);
  const step = niceStep(max, 4);
  const top = Math.ceil(max / step) * step;
  const y = (v) => T + ph - (v / top) * ph;
  const band = pw / values.length;
  const bw = Math.min(band * 0.56, 6.2 * U);
  const iMax = values.indexOf(Math.max(...values));
  const iMin = values.indexOf(Math.min(...values));
  let s = svgOpen(w, h);
  for (let v = 0; v <= top + 0.001; v += step) {
    const yy = y(v);
    s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${v === 0 ? C.axis : C.grid}" stroke-width="${0.2 * U}"/>`;
    s += t(L - 2 * U, yy + 2.2 * PT, num(v), { anchor: "end", size: 5.6 });
  }
  values.forEach((v, i) => {
    const x = L + band * i + (band - bw) / 2;
    s += column(x, y(v), bw, y(0), 1 * U, i === iMax ? C.sunDeep : C.sun);
    s += t(x + bw / 2, H - B + 4.6 * U, labels[i], { anchor: "middle", size: 5.6, fill: C.ink2 });
    if (i === iMax || i === iMin) {
      s += t(x + bw / 2, y(v) - 1.8 * U, num(v), { anchor: "middle", size: 6, fill: C.ink, weight: 600 });
    }
  });
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* Cumulative savings vs net investment                                 */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function cumulativeChart(yearly, net, payback, { w = 180, h = 78, compact = false } = {}) {
  const W = w * U,
    H = h * U;
  const L = (compact ? 11 : 14) * U,
    R = (compact ? 19 : 22) * U,
    T = (compact ? 4 : 6) * U,
    B = (compact ? 6.5 : 8) * U;
  const pw = W - L - R,
    ph = H - T - B;
  const n = yearly.length;
  const max = Math.max(yearly[n - 1]?.cumulative || 1, net);
  const step = niceStep(max / 1e5, compact ? 3 : 5) * 1e5;
  const top = Math.ceil(max / step) * step;
  const x = (yr) => L + (yr / n) * pw;
  const y = (v) => T + ph - (v / top) * ph;
  let s = svgOpen(w, h);
  for (let v = 0; v <= top + 1; v += step) {
    const yy = y(v);
    s += `<line x1="${L}" x2="${L + pw}" y1="${yy}" y2="${yy}" stroke="${v === 0 ? C.axis : C.grid}" stroke-width="${0.2 * U}"/>`;
    s += t(L - 2 * U, yy + 2.2 * PT, v === 0 ? "0" : `₹${lakhNum(v, 0)}L`, { anchor: "end", size: 5.6 });
  }
  for (let yr = 0; yr <= n; yr += 5) {
    s += t(x(yr), H - B + (compact ? 4.4 : 5) * U, yr === 0 ? "Year 0" : String(yr), { anchor: yr === 0 ? "start" : "middle", size: compact ? 5.2 : 5.6, fill: C.ink2 });
  }
  const pts = [[x(0), y(0)], ...yearly.map((r) => [x(r.year), y(r.cumulative)])];
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  s += `<path d="${line}L${x(n)} ${y(0)}L${x(0)} ${y(0)}Z" fill="${C.sun}" fill-opacity="0.12"/>`;
  s += `<path d="${line}" fill="none" stroke="${C.sun}" stroke-width="${0.55 * U}" stroke-linejoin="round" stroke-linecap="round"/>`;
  // net investment reference
  const yn = y(net);
  s += `<line x1="${L}" x2="${L + pw}" y1="${yn}" y2="${yn}" stroke="${C.ink}" stroke-width="${0.25 * U}"/>`;
  if (!compact) s += t(L + 1.5 * U, yn - 1.6 * U, `Your cost ₹${lakhNum(net)} lakh`, { size: 5.8, fill: C.ink, weight: 500 });
  // payback marker
  if (payback != null && payback <= n) {
    const px = x(payback);
    s += `<line x1="${px}" x2="${px}" y1="${yn}" y2="${y(0)}" stroke="${C.ink}" stroke-width="${0.2 * U}"/>`;
    s += `<circle cx="${px}" cy="${yn}" r="${1.35 * U}" fill="${C.ink}" stroke="${C.paper}" stroke-width="${0.55 * U}"/>`;
    s += compact
      ? t(px + 2.2 * U, yn - 2 * U, `Payback ${payback.toFixed(1)} yrs`, { size: 5.2, fill: C.ink, weight: 600 })
      : t(px + 2.4 * U, y(0) - 2 * U, `Payback ${payback.toFixed(1)} yrs`, { size: 5.8, fill: C.ink, weight: 600 });
  }
  // end label
  const last = yearly[n - 1];
  if (last) {
    const ex = x(n),
      ey = y(last.cumulative);
    s += `<circle cx="${ex}" cy="${ey}" r="${1.2 * U}" fill="${C.sun}" stroke="${C.paper}" stroke-width="${0.55 * U}"/>`;
    s += t(ex + 2.6 * U, ey + 0.8 * U, `₹${lakhNum(last.cumulative, 1)} L`, { size: compact ? 6.4 : 7, fill: C.ink, weight: 600, mono: false });
    s += t(ex + 2.6 * U, ey + 4.2 * U, `${n}-yr savings`, { size: compact ? 5 : 5.4 });
  }
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* Power retained: TOPCon vs PERC                                       */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function retentionChart(series, { w = 84, h = 52, years = 30, min = 80 } = {}) {
  const W = w * U,
    H = h * U;
  const L = 9 * U,
    R = 15 * U,
    T = 4 * U,
    B = 7 * U;
  const pw = W - L - R,
    ph = H - T - B;
  const x = (yr) => L + (yr / years) * pw;
  const y = (v) => T + ph - ((v - min) / (100 - min)) * ph;
  let s = svgOpen(w, h);
  for (let v = min; v <= 100; v += 5) {
    s += `<line x1="${L}" x2="${L + pw}" y1="${y(v)}" y2="${y(v)}" stroke="${v === min ? C.axis : C.grid}" stroke-width="${0.2 * U}"/>`;
    s += t(L - 1.6 * U, y(v) + 2.1 * PT, `${v}%`, { anchor: "end", size: 5.4 });
  }
  for (let yr = 0; yr <= years; yr += 10) s += t(x(yr), H - B + 4.6 * U, yr === 0 ? "Yr 0" : `Yr ${yr}`, { anchor: yr === 0 ? "start" : "middle", size: 5.4, fill: C.ink2 });
  series.forEach((sr) => {
    const d = sr.points.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("");
    s += `<path d="${d}" fill="none" stroke="${sr.color}" stroke-width="${0.5 * U}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const e = sr.points.at(-1);
    s += `<circle cx="${x(e[0])}" cy="${y(e[1])}" r="${1.1 * U}" fill="${sr.color}" stroke="${C.paper}" stroke-width="${0.5 * U}"/>`;
    s += t(x(e[0]) + 2.2 * U, y(e[1]) + 1 * U, `${e[1].toFixed(1)}%`, { size: 6.2, fill: C.ink, weight: 600, mono: false });
    s += t(x(e[0]) + 2.2 * U, y(e[1]) + 4.2 * U, sr.short, { size: 5.2 });
  });
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* Warranty timeline                                                     */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function warrantyChart(rows, { w = 180, maxYears = 30, rowH = 9.5, labelW = 52 } = {}) {
  const h = rows.length * rowH + 10;
  const W = w * U,
    H = h * U;
  const L = labelW * U,
    R = 14 * U,
    T = 2 * U;
  const pw = W - L - R;
  const x = (yr) => L + (Math.min(yr, maxYears) / maxYears) * pw;
  let s = svgOpen(w, h);
  for (let yr = 0; yr <= maxYears; yr += 5) {
    s += `<line x1="${x(yr)}" x2="${x(yr)}" y1="${T}" y2="${H - 7 * U}" stroke="${yr === 0 ? C.axis : C.grid}" stroke-width="${0.2 * U}"/>`;
    s += t(x(yr), H - 2.4 * U, yr === 0 ? "0" : `${yr} yrs`, { anchor: "middle", size: 5.4, fill: C.ink2 });
  }
  rows.forEach((r, i) => {
    const cy = T + i * rowH * U + (rowH * U) / 2;
    const bh = 3.4 * U;
    s += t(0, cy - 0.4 * U, r.label, { size: 7.4, fill: C.ink, weight: 600, mono: false });
    s += t(0, cy + 3.6 * U, r.by, { size: 4.8 });
    s += hbar(L, cy - bh / 2, x(r.years), bh, 1 * U, r.self ? C.sun : C.ink);
    s += t(x(r.years) + 2 * U, cy + 2.2 * PT, `${r.years} yrs`, { size: 7, fill: C.ink, weight: 600, mono: false });
  });
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* Project timeline (Gantt)                                             */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function gantt(tasks, { w = 180, weeks = 12, rowH = 11, labelW = 56 } = {}) {
  const h = tasks.length * rowH + 12;
  const W = w * U,
    H = h * U;
  const L = labelW * U,
    R = 2 * U,
    T = 8 * U;
  const pw = W - L - R;
  const x = (wk) => L + (Math.min(wk, weeks) / weeks) * pw;
  let s = svgOpen(w, h);
  for (let wk = 0; wk <= weeks; wk++) {
    s += `<line x1="${x(wk)}" x2="${x(wk)}" y1="${T - 1 * U}" y2="${H - 1 * U}" stroke="${wk % 4 === 0 ? C.axis : C.grid}" stroke-width="${0.2 * U}"/>`;
    if (wk % 2 === 0) s += t(x(wk), T - 3 * U, wk === 0 ? "Week 0" : `W${wk}`, { anchor: wk === 0 ? "start" : "middle", size: 5.4, fill: C.ink2 });
  }
  tasks.forEach((tk, i) => {
    const cy = T + i * rowH * U + (rowH * U) / 2;
    const bh = 4.2 * U;
    s += t(0, cy - 0.6 * U, tk.label, { size: 7.2, fill: C.ink, weight: 600, mono: false });
    s += t(0, cy + 3.4 * U, tk.detail || "", { size: 5.2 });
    const x0 = x(+tk.start || 0),
      x1 = Math.max(x0 + 1.6 * U, x(+tk.start + +tk.duration));
    const fill = tk.owner === "discom" ? C.stone : tk.owner === "client" ? C.ink : C.sun;
    s += `<rect x="${x0}" y="${cy - bh / 2}" width="${x1 - x0}" height="${bh}" rx="${1 * U}" fill="${fill}"/>`;
    if (tk.note) {
      const room = W - R - x1;
      const est = tk.note.length * 5.6 * PT * 0.62 + 2 * U;
      s += est < room ? t(x1 + 1.8 * U, cy + 2.1 * PT, tk.note, { size: 5.6, fill: C.graphite }) : t(x0 - 1.8 * U, cy + 2.1 * PT, tk.note, { size: 5.6, fill: C.graphite, anchor: "end" });
    }
  });
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* Cost per unit: solar vs grid (two bars, one axis)                    */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function unitCostChart(solar, grid, { w = 84, h = 30 } = {}) {
  const W = w * U,
    H = h * U;
  const L = 0,
    R = 16 * U;
  const pw = W - L - R;
  const max = Math.max(solar, grid) * 1.02;
  const x = (v) => L + (v / max) * pw;
  const bh = 4.6 * U;
  const rows = [
    { label: "Your solar unit", v: solar, fill: C.sun, y: 5 * U },
    { label: "Grid unit, 25-yr average", v: grid, fill: C.ink, y: 19 * U },
  ];
  let s = svgOpen(w, h);
  rows.forEach((r) => {
    s += t(0, r.y - 1.6 * U, r.label, { size: 5.6, fill: C.ink2 });
    s += hbar(L, r.y, x(r.v), bh, 1 * U, r.fill);
    s += t(x(r.v) + 2 * U, r.y + bh / 2 + 2.2 * PT, `₹${r.v.toFixed(2)}`, { size: 7.6, fill: C.ink, weight: 600, mono: false });
  });
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* EMI vs monthly savings (grouped bars, one axis)                      */
/* ------------------------------------------------------------------ */
/** @returns {string} */
export function emiChart(emis, monthlySavings, { w = 84, h = 46 } = {}) {
  const W = w * U,
    H = h * U;
  const L = 11 * U,
    R = 2 * U,
    T = 5 * U,
    B = 7 * U;
  const pw = W - L - R,
    ph = H - T - B;
  const max = Math.max(monthlySavings, ...emis.map((e) => e.emi), 1);
  const step = niceStep(max, 4);
  const top = Math.ceil(max / step) * step;
  const y = (v) => T + ph - (v / top) * ph;
  let s = svgOpen(w, h);
  for (let v = 0; v <= top + 1; v += step) {
    s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? C.axis : C.grid}" stroke-width="${0.2 * U}"/>`;
    s += t(L - 1.6 * U, y(v) + 2.1 * PT, v >= 1000 ? `₹${num(v / 1000)}k` : `₹${num(v)}`, { anchor: "end", size: 5.4 });
  }
  // savings reference line
  s += `<line x1="${L}" x2="${W - R}" y1="${y(monthlySavings)}" y2="${y(monthlySavings)}" stroke="${C.sun}" stroke-width="${0.5 * U}"/>`;
  const band = pw / emis.length;
  const bw = Math.min(band * 0.4, 6 * U);
  emis.forEach((e, i) => {
    const bx = L + band * i + (band - bw) / 2;
    s += column(bx, y(e.emi), bw, y(0), 1 * U, C.ink);
    s += t(bx + bw / 2, y(e.emi) - 1.6 * U, `₹${num(e.emi)}`, { anchor: "middle", size: 5.6, fill: C.ink, weight: 600 });
    s += t(bx + bw / 2, H - B + 4.6 * U, `${e.months} mo`, { anchor: "middle", size: 5.4, fill: C.ink2 });
  });
  return s + "</svg>";
}

/* ------------------------------------------------------------------ */
/* Decorative: sun rings for dark cards and the back cover              */
/* ------------------------------------------------------------------ */
export function sunburst({ rings = 7, rays = 48, color = "#ffb81c" } = {}) {
  let s = `<svg viewBox="-100 -100 200 200" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="sbg"><stop offset="0" stop-color="${color}" stop-opacity="0.9"/><stop offset="0.28" stop-color="${color}" stop-opacity="0.38"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>`;
  s += `<circle r="100" fill="url(#sbg)" opacity="0.5"/>`;
  s += `<circle r="15" fill="${color}"/>`;
  for (let i = 1; i <= rings; i++) s += `<circle r="${15 + i * 11}" fill="none" stroke="${color}" stroke-opacity="${0.5 - i * 0.055}" stroke-width="0.35"/>`;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const r0 = 20,
      r1 = i % 4 === 0 ? 70 : 44;
    s += `<line x1="${(Math.cos(a) * r0).toFixed(2)}" y1="${(Math.sin(a) * r0).toFixed(2)}" x2="${(Math.cos(a) * r1).toFixed(2)}" y2="${(Math.sin(a) * r1).toFixed(2)}" stroke="${color}" stroke-opacity="${i % 4 === 0 ? 0.42 : 0.2}" stroke-width="0.35"/>`;
  }
  return s + "</svg>";
}

/** Back-cover motif: a sun rising behind a hairline horizon, fine rings and rays. */
export function sunrise({ color = "#ffb81c" } = {}) {
  const W = 210,
    H = 297;
  const cx = W / 2,
    cy = 176,
    r0 = 24;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="210mm" height="297mm" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><defs>
    <radialGradient id="srg" cx="${cx}" cy="${cy}" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${color}" stop-opacity="0.34"/><stop offset="0.22" stop-color="${color}" stop-opacity="0.14"/><stop offset="0.6" stop-color="${color}" stop-opacity="0.03"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>
    <linearGradient id="srd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#f08c00"/></linearGradient>
    <clipPath id="above"><rect x="0" y="0" width="${W}" height="${cy + 8}"/></clipPath></defs>`;
  s += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#srg)"/>`;
  s += `<g clip-path="url(#above)">`;
  for (let i = 1; i <= 7; i++) s += `<circle cx="${cx}" cy="${cy}" r="${r0 + i * 13}" fill="none" stroke="${color}" stroke-opacity="${(0.3 - i * 0.034).toFixed(3)}" stroke-width="0.18"/>`;
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI + (i / 36) * Math.PI;
    const r1 = r0 + 6,
      r2 = i % 3 === 0 ? 118 : 70;
    s += `<line x1="${(cx + Math.cos(a) * r1).toFixed(2)}" y1="${(cy + Math.sin(a) * r1).toFixed(2)}" x2="${(cx + Math.cos(a) * r2).toFixed(2)}" y2="${(cy + Math.sin(a) * r2).toFixed(2)}" stroke="${color}" stroke-opacity="${i % 3 === 0 ? 0.22 : 0.1}" stroke-width="0.16"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${r0}" fill="url(#srd)"/></g>`;
  s += `<line x1="0" y1="${cy + 8}" x2="${W}" y2="${cy + 8}" stroke="${color}" stroke-opacity="0.45" stroke-width="0.2"/>`;
  return s + "</svg>";
}
