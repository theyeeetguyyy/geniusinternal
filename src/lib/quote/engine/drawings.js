/*
 * Engineering drawings as SVG, in quarter-millimetre units (viewBox = mm x 4).
 * Everything is computed from the quote data: latitude, tilt, clear height,
 * module size and count, table layout, string plan.
 */
import { esc, num } from "./util.js";
import { arrayPlacement } from "./calc.js";

const U = 4;
const PT = 0.3528 * U;
const K = {
  ink: "#0f1b33",
  ink2: "#1d2b4a",
  graphite: "#566079",
  stone: "#b9c1d0",
  stone2: "#d6dce6",
  line: "rgba(15,27,51,0.14)",
  grid: "rgba(15,27,51,0.07)",
  sun: "#f5a300",
  sunDeep: "#d98f00",
  sunSoft: "#ffeec7",
  paper: "#ffffff",
  white: "#ffffff",
  cell: "#16294a",
  cell2: "#223b66",
  glass: "#dfe8ef",
  steel: "#9aa3ad",
  steelLight: "#c9cfd6",
  concrete: "#cdd3dc",
  leaf: "#1c8e4c",
};
const rad = Math.PI / 180;

const txt = (x, y, s, { size = 5.6, fill = K.graphite, anchor = "start", weight = 400, sans = false, rotate = 0 } = {}) =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(size * PT).toFixed(1)}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" font-family="${sans ? "Geist, sans-serif" : "Geist Mono, monospace"}" ${sans ? "" : 'letter-spacing="0.35"'} ${rotate ? `transform="rotate(${rotate} ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}>${esc(s)}</text>`;
const ln = (x1, y1, x2, y2, stroke = K.ink, w = 0.25, extra = "") =>
  `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${(w * U).toFixed(2)}" ${extra}/>`;
const open = (w, h, cls = "") => `<svg class="dwg ${cls}" viewBox="0 0 ${w * U} ${h * U}" width="${w}mm" height="${h}mm" xmlns="http://www.w3.org/2000/svg">`;

/** Dimension line with ticks and centred label. */
function dim(x1, y1, x2, y2, label, { off = 0, size = 5.2, side = -1, color = K.ink2 } = {}) {
  const dx = x2 - x1,
    dy = y2 - y1;
  const L = Math.hypot(dx, dy) || 1;
  const nx = (-dy / L) * off,
    ny = (dx / L) * off;
  const a = [x1 + nx, y1 + ny],
    b = [x2 + nx, y2 + ny];
  const tk = 1.1 * U;
  const ux = dx / L,
    uy = dy / L;
  let s = "";
  if (off) {
    s += ln(x1, y1, a[0] + (nx / Math.abs(off || 1)) * 1.2 * U, a[1] + (ny / Math.abs(off || 1)) * 1.2 * U, K.stone, 0.15);
    s += ln(x2, y2, b[0] + (nx / Math.abs(off || 1)) * 1.2 * U, b[1] + (ny / Math.abs(off || 1)) * 1.2 * U, K.stone, 0.15);
  }
  s += ln(a[0], a[1], b[0], b[1], color, 0.18);
  // oblique architectural ticks
  for (const p of [a, b]) s += ln(p[0] - (ux + uy) * tk * 0.6, p[1] - (uy - ux) * tk * 0.6, p[0] + (ux + uy) * tk * 0.6, p[1] + (uy - ux) * tk * 0.6, color, 0.3);
  const mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const rot = ang > 90 || ang < -90 ? ang + 180 : ang;
  const lx = mx + (-uy) * side * 1.6 * U * (rot === ang ? 1 : -1),
    ly = my + ux * side * 1.6 * U * (rot === ang ? 1 : -1);
  s += `<g transform="translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${rot.toFixed(2)})">${txt(0, 0, label, { size, fill: color, anchor: "middle", weight: 500 })}</g>`;
  return s;
}

/** Leader line with dot and label. */
function leader(x1, y1, x2, y2, label, sub, { anchor = "start", color = K.ink } = {}) {
  let s = `<circle cx="${x1}" cy="${y1}" r="${0.7 * U}" fill="${color}" stroke="${K.white}" stroke-width="${0.3 * U}"/>`;
  s += ln(x1, y1, x2, y2, color, 0.18);
  const ex = anchor === "start" ? x2 + 6 * U : x2 - 6 * U;
  s += ln(x2, y2, ex, y2, color, 0.18);
  const tx = anchor === "start" ? ex + 1.2 * U : ex - 1.2 * U;
  s += txt(tx, y2 + 0.4 * U, label, { size: 6.2, fill: K.ink, anchor, weight: 600, sans: true });
  if (sub) s += txt(tx, y2 + 3.3 * U, sub, { size: 5, fill: K.graphite, anchor });
  return s;
}

/* ================================================================== */
/* Sun path, equidistant polar projection                               */
/* ================================================================== */
export function sunPosition(latDeg, declDeg, hourAngleDeg) {
  const lat = latDeg * rad,
    d = declDeg * rad,
    h = hourAngleDeg * rad;
  const sinEl = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(h);
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const cosAz = (Math.sin(d) - Math.sin(el) * Math.sin(lat)) / (Math.cos(el) * Math.cos(lat) || 1e-9);
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz))) / rad;
  if (hourAngleDeg > 0) az = 360 - az;
  return { el: el / rad, az };
}

/** @param {any} [opts] @returns {string} */
export function sunPath({ lat = 22.72, azimuth = 180, w = 80, h = 84 } = {}) {
  const W = w * U;
  const R = (Math.min(w - 16, h - 20) / 2) * U;
  const cx = W / 2,
    cy = R + 7 * U;
  const P = (el, az) => {
    const r = (R * (90 - el)) / 90;
    return [cx + r * Math.sin(az * rad), cy - r * Math.cos(az * rad)];
  };
  let s = open(w, h, "sunpath");
  // elevation rings, labelled on the north side where no sun path runs at this latitude
  for (const e of [0, 15, 30, 45, 60, 75]) {
    const r = (R * (90 - e)) / 90;
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${e === 0 ? "rgba(17,19,21,0.35)" : K.grid}" stroke-width="${(e === 0 ? 0.25 : 0.18) * U}"/>`;
    if (e > 0) {
      const [lx, ly] = P(e, 8);
      s += txt(lx + 0.6 * U, ly + 0.4 * U, `${e}°`, { size: 4.4, fill: K.stone });
    }
  }
  for (let a = 0; a < 360; a += 30) {
    const [x2, y2] = P(0, a);
    s += ln(cx, cy, x2, y2, K.grid, 0.15);
  }
  for (let a = 0; a < 360; a += 10) {
    const r2 = R + (a % 30 === 0 ? 1.6 : 0.9) * U;
    s += ln(cx + R * Math.sin(a * rad), cy - R * Math.cos(a * rad), cx + r2 * Math.sin(a * rad), cy - r2 * Math.cos(a * rad), "rgba(17,19,21,0.4)", 0.15);
  }
  for (const [lab, a] of [["N", 0], ["E", 90], ["S", 180], ["W", 270]]) {
    const r = R + 4.4 * U;
    s += txt(cx + r * Math.sin(a * rad), cy - r * Math.cos(a * rad) + 1.6 * U, lab, { size: 6.4, fill: K.ink, anchor: "middle", weight: 600 });
  }
  const days = [
    { d: 23.44, color: K.sun, w: 0.55 },
    { d: 20.1, color: K.stone2, w: 0.2 },
    { d: 11.6, color: K.stone2, w: 0.2 },
    { d: 0, color: K.graphite, w: 0.4 },
    { d: -11.6, color: K.stone2, w: 0.2 },
    { d: -20.1, color: K.stone2, w: 0.2 },
    { d: -23.44, color: K.ink, w: 0.55 },
  ];
  const hours = {};
  for (const day of days) {
    const pts = [];
    for (let ha = -120; ha <= 120; ha += 1) {
      const p = sunPosition(lat, day.d, ha);
      if (p.el >= -0.2) pts.push(P(Math.max(0, p.el), p.az));
    }
    s += `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("")}" fill="none" stroke="${day.color}" stroke-width="${day.w * U}" stroke-linecap="round"/>`;
    for (let hr = 6; hr <= 18; hr++) {
      const p = sunPosition(lat, day.d, (hr - 12) * 15);
      if (p.el > 0) (hours[hr] ||= []).push(P(p.el, p.az));
    }
  }
  for (const [hr, pts] of Object.entries(hours)) {
    if (pts.length > 1) s += `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("")}" fill="none" stroke="rgba(17,19,21,0.2)" stroke-width="${0.15 * U}"/>`;
    const p = sunPosition(lat, -23.44, (hr - 12) * 15);
    if (p.el > 2 && +hr % 2 === 0) {
      const [x, y] = P(p.el, p.az);
      s += `<circle cx="${x}" cy="${y}" r="${0.55 * U}" fill="${K.ink}"/>`;
      s += txt(x, y + 3.4 * U, `${hr}:00`, { size: 4.4, fill: K.ink2, anchor: "middle" });
    }
  }
  // arc labels, kept clear of the hour marks
  const jun = sunPosition(lat, 23.44, -24);
  const [jx, jy] = P(jun.el, jun.az);
  s += txt(jx + 1.4 * U, jy - 1.6 * U, "21 JUN", { size: 4.8, fill: K.sunDeep, weight: 600 });
  const eq = sunPosition(lat, 0, -52);
  const [ex, ey] = P(eq.el, eq.az);
  s += txt(ex + 1.6 * U, ey - 1.2 * U, "EQUINOX", { size: 4.6, fill: K.graphite, weight: 600 });
  const dec = sunPosition(lat, -23.44, -38);
  const [dx, dy] = P(dec.el, dec.az);
  s += txt(dx + 1.4 * U, dy - 1.6 * U, "21 DEC", { size: 4.8, fill: K.ink, weight: 600 });
  // array orientation: gold wedge on the horizon ring
  const [ax, ay] = P(0, azimuth);
  const ang = Math.atan2(cy - ay, cx - ax);
  const tip = [ax + Math.cos(ang) * 3.2 * U, ay + Math.sin(ang) * 3.2 * U];
  s += `<path d="M${tip[0]} ${tip[1]}L${ax + Math.cos(ang + 1.9) * 1.8 * U} ${ay + Math.sin(ang + 1.9) * 1.8 * U}L${ax + Math.cos(ang - 1.9) * 1.8 * U} ${ay + Math.sin(ang - 1.9) * 1.8 * U}Z" fill="${K.sunDeep}"/>`;
  s += txt(ax + 5 * U, ay + 5.9 * U, "ARRAY FACES", { size: 4.2, fill: K.sunDeep, weight: 600 });
  // legend
  const ly = cy + R + 10.5 * U;
  const lw = (W - 8 * U) / 3;
  [["Summer", K.sun, 0.55], ["Equinox", K.graphite, 0.4], ["Winter", K.ink, 0.55]].forEach(([l, col, sw], i) => {
    const x0 = 4 * U + i * lw;
    s += ln(x0, ly, x0 + 5 * U, ly, col, sw) + txt(x0 + 6.5 * U, ly + 0.9 * U, l, { size: 4.8, fill: K.ink2 });
  });
  return s + "</svg>";
}

/* ================================================================== */
/* Roof plan (indicative), north up                                     */
/* ================================================================== */
/** @param {any} [opts] @returns {string} */
export function roofPlan({ tables, module, tilt = 15, roofW = 12.2, roofD = 18.3, arrangement = "front-back", w = 100, h = 96, lat = 22.72 } = {}) {
  const P = arrayPlacement({ tables, module, tilt, roofW, roofD, arrangement, lat });
  const { RW, RD, pt, mw, ml, gap } = P;
  const pad = 12 * U;
  const avW = w * U - pad * 2,
    avH = h * U - pad * 2 - 4 * U;
  const sc = Math.min(avW / RW, avH / RD);
  const ox = (w * U - RW * sc) / 2,
    oy = pad;
  const X = (m) => ox + m * sc,
    Y = (m) => oy + m * sc;
  let s = open(w, h, "roofplan");
  s += `<rect x="${X(0)}" y="${Y(0)}" width="${RW * sc}" height="${RD * sc}" fill="${K.white}" stroke="${K.ink}" stroke-width="${0.35 * U}"/>`;
  s += `<rect x="${X(pt)}" y="${Y(pt)}" width="${(RW - 2 * pt) * sc}" height="${(RD - 2 * pt) * sc}" fill="#faf8f3" stroke="${K.ink}" stroke-width="${0.18 * U}"/>`;
  // staircase headroom (north-west) with hatch and tanks
  const mx = pt,
    my = pt,
    mW = 3.2,
    mD = 4.2;
  s += `<defs><pattern id="hatch" width="${1.4 * U}" height="${1.4 * U}" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="${1.4 * U}" stroke="rgba(17,19,21,0.28)" stroke-width="${0.15 * U}"/></pattern></defs>`;
  s += `<rect x="${X(mx)}" y="${Y(my)}" width="${mW * sc}" height="${mD * sc}" fill="url(#hatch)" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  s += txt(X(mx + mW / 2), Y(my + mD / 2) + 0.8 * U, "STAIR", { size: 4.6, fill: K.ink, anchor: "middle", weight: 600 });
  for (const tx of [0.95, 2.25]) s += `<circle cx="${X(mx + tx)}" cy="${Y(my + 0.9)}" r="${0.55 * sc}" fill="${K.white}" stroke="${K.ink}" stroke-width="${0.18 * U}"/>`;
  const letters = "ABCDEFGH";
  P.tables.forEach((t, i) => {
    for (let r = 0; r < t.rows; r++) {
      for (let cc = 0; cc < t.cols; cc++) {
        if (r * t.cols + cc >= t.modules) continue;
        const mxm = t.x + cc * (mw + gap);
        const mym = t.y + r * (ml * Math.cos(tilt * rad) + gap / 2);
        s += `<rect x="${X(mxm)}" y="${Y(mym)}" width="${mw * sc}" height="${ml * Math.cos(tilt * rad) * sc}" fill="${K.cell}" stroke="${K.white}" stroke-width="${0.12 * U}"/>`;
      }
    }
    const pairs = Math.max(2, Math.round(t.w / 2.4) + 1);
    for (let k = 0; k < pairs; k++) {
      const cxm = t.x + 0.35 + (k * (t.w - 0.7)) / (pairs - 1);
      for (const cym of [t.y + 0.55, t.y + t.d - 0.55]) s += `<rect x="${X(cxm) - 0.9 * U}" y="${Y(cym) - 0.9 * U}" width="${1.8 * U}" height="${1.8 * U}" fill="${K.sun}" stroke="${K.ink}" stroke-width="${0.12 * U}"/>`;
    }
    s += txt(X(t.x + t.w / 2), Y(t.y) - 1.6 * U, `TABLE ${letters[i]} · ${t.rows} × ${t.cols} · ${t.modules} MODULES`, { size: 4.6, fill: K.ink, anchor: "middle", weight: 600 });
  });
  // lightning arrester, just outside the north-east corner of the first table
  const tA = P.tables[0];
  const lax = tA ? tA.x + tA.w + 0.45 : RW - pt - 0.6,
    lay = tA ? tA.y + 0.35 : pt + 0.6;
  s += `<circle cx="${X(lax)}" cy="${Y(lay)}" r="${1.2 * U}" fill="${K.white}" stroke="${K.ink}" stroke-width="${0.2 * U}"/>`;
  s += ln(X(lax) - 0.8 * U, Y(lay), X(lax) + 0.8 * U, Y(lay), K.ink, 0.2) + ln(X(lax), Y(lay) - 0.8 * U, X(lax), Y(lay) + 0.8 * U, K.ink, 0.2);
  s += txt(X(lax) - 2 * U, Y(lay) + 0.8 * U, "LA", { size: 4.6, fill: K.ink, anchor: "end", weight: 600 });
  // cable route to the east facade, then down
  const rx = RW - pt - 0.35;
  const last = P.tables[P.tables.length - 1];
  s += `<path d="M${X(last.x + last.w)} ${Y(last.y + last.d / 2)}H${X(rx)}V${Y(RD - pt - 0.3)}" fill="none" stroke="${K.sunDeep}" stroke-width="${0.3 * U}" stroke-dasharray="${0.9 * U} ${0.6 * U}"/>`;
  s += `<circle cx="${X(rx)}" cy="${Y(RD - pt - 0.3)}" r="${0.8 * U}" fill="${K.sunDeep}"/>`;
  s += txt(X(rx) - 1.6 * U, Y(RD - pt - 0.3) + 4 * U, "CABLE DROP TO INVERTER", { size: 4.4, fill: K.ink2, anchor: "end" });
  // dimensions
  s += dim(X(0), Y(RD), X(RW), Y(RD), `${RW.toFixed(1)} m`, { off: 5 * U, side: 1 });
  s += dim(X(RW), Y(0), X(RW), Y(RD), `${RD.toFixed(1)} m`, { off: -5 * U, side: -1 });
  s += dim(X(P.x0), Y(P.y0), X(P.x0 + P.layoutW), Y(P.y0), `${P.layoutW.toFixed(2)} m`, { off: -6 * U });
  // north arrow
  const nx = X(0) - 7 * U,
    ny = Y(0) + 4 * U;
  s += `<path d="M${nx} ${ny - 3.2 * U}L${nx + 1.6 * U} ${ny + 1.8 * U}L${nx} ${ny + 0.8 * U}L${nx - 1.6 * U} ${ny + 1.8 * U}Z" fill="${K.ink}"/>`;
  s += txt(nx, ny + 5.4 * U, "N", { size: 6, fill: K.ink, anchor: "middle", weight: 600 });
  // slope arrow (down toward south)
  const sax = X(P.x0 - 0.9),
    say = Y(P.y0 + 0.6);
  s += ln(sax, say, sax, say + 7 * U, K.ink, 0.25);
  s += `<path d="M${sax} ${say + 8.2 * U}L${sax - 1 * U} ${say + 6.2 * U}L${sax + 1 * U} ${say + 6.2 * U}Z" fill="${K.ink}"/>`;
  s += txt(sax - 1.6 * U, say + 3.8 * U, `${tilt}° TILT`, { size: 4.4, fill: K.ink2, anchor: "end" });
  return s + "</svg>";
}

/* ================================================================== */
/* Structure side elevation                                              */
/* ================================================================== */
/** @param {any} [opts] @returns {string} */
export function structureElevation({ tilt = 15, clearFt = 8, module, rows = 2, s: spec = {}, w = 180, h = 100 } = {}) {
  const ml = (module?.lengthMm || 2382) / 1000;
  const T = tilt * rad;
  const clear = clearFt * 0.3048;
  const L = rows * ml + (rows - 1) * 0.02;
  const run = L * Math.cos(T),
    rise = L * Math.sin(T);
  const high = clear + rise;
  const colIn = 0.62;
  const colA = colIn,
    colB = run - colIn;
  const stack = 0.16; // rafter + purlin + module, vertical
  const ped = 0.3,
    pedW = 0.4;
  // structure zone on the left, label column on the right
  const zoneL = 18 * U,
    zoneR = 116 * U,
    labelX = 127 * U;
  const extraL = 0.95,
    extraR = 0.95;
  const baseY = (h - 18) * U;
  let sc = (zoneR - zoneL) / (run + extraL + extraR);
  sc = Math.min(sc, (baseY - 8 * U) / (high + 0.3));
  const X = (m) => zoneL + (m + extraL) * sc;
  const Y = (m) => baseY - m * sc;
  const planeY = (x) => clear + x * Math.tan(T);
  let s = open(w, h, "elevation");
  s += `<defs><pattern id="slabhatch" width="${1.6 * U}" height="${1.6 * U}" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="${1.6 * U}" stroke="rgba(17,19,21,0.3)" stroke-width="${0.14 * U}"/></pattern><pattern id="conc" width="${1.2 * U}" height="${1.2 * U}" patternUnits="userSpaceOnUse"><circle cx="${0.3 * U}" cy="${0.4 * U}" r="${0.12 * U}" fill="rgba(17,19,21,0.3)"/><circle cx="${0.9 * U}" cy="${0.95 * U}" r="${0.1 * U}" fill="rgba(17,19,21,0.22)"/></pattern></defs>`;
  // slab and parapets
  s += `<rect x="${X(-extraL)}" y="${Y(0)}" width="${(run + extraL + extraR) * sc}" height="${0.2 * sc}" fill="url(#slabhatch)" stroke="${K.ink}" stroke-width="${0.3 * U}"/>`;
  for (const px of [-extraL, run + extraR - 0.2]) s += `<rect x="${X(px)}" y="${Y(1.0)}" width="${0.2 * sc}" height="${1.0 * sc}" fill="url(#slabhatch)" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  s += txt(X(-extraL), Y(0) + 0.2 * sc + 3.6 * U, "TERRACE SLAB, WATERPROOFING UNTOUCHED", { size: 4.4, fill: K.graphite });
  // person for scale
  const hx = X(run * 0.5);
  s += `<g stroke="${K.stone}" stroke-width="${0.35 * U}" fill="none" stroke-linecap="round"><circle cx="${hx}" cy="${Y(1.6)}" r="${0.12 * sc}"/><path d="M${hx} ${Y(1.47)}V${Y(0.85)}M${hx} ${Y(0.85)}L${hx - 0.16 * sc} ${Y(0)}M${hx} ${Y(0.85)}L${hx + 0.16 * sc} ${Y(0)}M${hx - 0.25 * sc} ${Y(1.15)}L${hx} ${Y(1.38)}L${hx + 0.25 * sc} ${Y(1.15)}"/></g>`;
  s += txt(hx - 0.3 * sc, Y(1.55), "1.7 M", { size: 4.2, fill: K.stone, anchor: "end" });
  // pedestals and columns
  const colW = 0.14;
  for (const cx of [colA, colB]) {
    s += `<rect x="${X(cx - pedW / 2)}" y="${Y(ped)}" width="${pedW * sc}" height="${ped * sc}" fill="${K.concrete}" fill-opacity="0.45" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
    s += `<rect x="${X(cx - pedW / 2)}" y="${Y(ped)}" width="${pedW * sc}" height="${ped * sc}" fill="url(#conc)"/>`;
    const top = planeY(cx) - stack;
    s += `<rect x="${X(cx - colW / 2)}" y="${Y(top)}" width="${colW * sc}" height="${(top - ped) * sc}" fill="${K.steelLight}" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
    s += `<rect x="${X(cx - 0.13)}" y="${Y(ped) - 0.7 * U}" width="${0.26 * sc}" height="${0.7 * U}" fill="${K.ink}"/>`;
  }
  // bracing
  const aTop = planeY(colA) - stack - 0.25,
    bTop = planeY(colB) - stack - 0.25;
  s += ln(X(colA), Y(ped + 0.25), X(colB), Y(bTop), K.ink, 0.35);
  s += ln(X(colA), Y(aTop), X(colB), Y(ped + 0.25), K.ink, 0.35);
  s += ln(X(colA), Y(aTop - 0.45), X(colA + 0.55), Y(planeY(colA + 0.55) - stack), K.ink, 0.3);
  s += ln(X(colB), Y(bTop - 0.45), X(colB - 0.55), Y(planeY(colB - 0.55) - stack), K.ink, 0.3);
  // rafter
  const rafterD = 0.08;
  const rp = (x, off) => [X(x), Y(planeY(x) - stack + off)];
  const r1 = rp(-0.05, 0),
    r2 = rp(run + 0.05, 0),
    r3 = rp(run + 0.05, rafterD),
    r4 = rp(-0.05, rafterD);
  s += `<path d="M${r1}L${r2}L${r3}L${r4}Z" fill="${K.steelLight}" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  // purlins
  const purlins = rows * 2;
  let purlinPt = null;
  for (let i = 0; i < purlins; i++) {
    const px = (L / purlins) * (i + 0.5) * Math.cos(T);
    const [x, y] = rp(px, rafterD + 0.041);
    s += `<rect x="${x - 0.021 * sc}" y="${y}" width="${0.042 * sc}" height="${0.041 * sc}" fill="${K.steel}" stroke="${K.ink}" stroke-width="${0.15 * U}"/>`;
    if (i === purlins - 1) purlinPt = [x, y + 0.02 * sc];
  }
  // modules
  for (let r = 0; r < rows; r++) {
    const a0 = r * (ml + 0.02),
      a1 = a0 + ml;
    const p0 = [a0 * Math.cos(T), clear + a0 * Math.sin(T)],
      p1 = [a1 * Math.cos(T), clear + a1 * Math.sin(T)];
    const th = 0.035;
    const nx = -Math.sin(T) * th,
      ny = Math.cos(T) * th;
    s += `<path d="M${X(p0[0])} ${Y(p0[1])}L${X(p1[0])} ${Y(p1[1])}L${X(p1[0] + nx)} ${Y(p1[1] + ny)}L${X(p0[0] + nx)} ${Y(p0[1] + ny)}Z" fill="${K.cell}" stroke="${K.ink}" stroke-width="${0.2 * U}"/>`;
  }
  // dimensions
  s += dim(X(-0.4), Y(0), X(-0.4), Y(clear), `${num(Math.round(clear * 1000))} (${clearFt}'-0")`, { side: -1, size: 5 });
  s += ln(X(-0.4) - 1.2 * U, Y(clear), X(0), Y(clear), K.stone, 0.15);
  s += dim(X(run + 0.45), Y(0), X(run + 0.45), Y(high), num(Math.round(high * 1000)), { side: 1, size: 5 });
  s += ln(X(run), Y(high), X(run + 0.45) + 1.2 * U, Y(high), K.stone, 0.15);
  s += dim(X(0), Y(0), X(run), Y(0), num(Math.round(run * 1000)), { off: 8.5 * U, side: 1, size: 5 });
  s += dim(X(colA), Y(0), X(colB), Y(0), `COLUMNS ${num(Math.round((colB - colA) * 1000))} C/C`, { off: 13.5 * U, side: 1, size: 5 });
  // tilt arc
  const ax = X(0),
    ay = Y(clear);
  const ar = 9 * U;
  s += ln(ax, ay, ax + ar + 3 * U, ay, K.stone, 0.15);
  s += `<path d="M${ax + ar} ${ay}A${ar} ${ar} 0 0 0 ${ax + ar * Math.cos(T)} ${ay - ar * Math.sin(T)}" fill="none" stroke="${K.ink}" stroke-width="${0.2 * U}"/>`;
  s += txt(ax + ar + 1.2 * U, ay + 3.4 * U, `${tilt}°`, { size: 5.4, fill: K.ink, weight: 600 });
  // leaders to a clean label column, ordered top to bottom
  const bm = (colA + colB) / 2 + 0.35;
  const braceY = ped + 0.25 + ((bTop - ped - 0.25) * (bm - colA)) / (colB - colA);
  const anchors = [
    { p: [X(run * 0.55), Y(planeY(run * 0.55) + 0.03)], t: `${rows} modules, portrait`, sub: `${module?.lengthMm || 2382} × ${module?.widthMm || 1134} mm each` },
    { p: purlinPt, t: "Purlin", sub: spec.purlins || "41 × 41 × 2 mm" },
    { p: rp(run * 0.64, rafterD / 2), t: "Rafter", sub: spec.rafters || "80 × 40 mm" },
    { p: [X(colB) + (colW / 2) * sc, Y((planeY(colB) - stack + ped) / 2 + 0.25)], t: "Column", sub: spec.columns || "140 × 40 mm" },
    { p: [X(bm), Y(braceY)], t: "Cross bracing", sub: "Front to back, both sides" },
    { p: [X(colB + pedW / 2), Y(ped * 0.55)], t: "RCC pedestal", sub: "Anchor bolts, no slab drilling" },
  ].filter((a) => a.p);
  anchors.sort((a, b) => a.p[1] - b.p[1]);
  const top = 7 * U,
    bottom = baseY - 1 * U;
  anchors.forEach((a, i) => {
    const ly = top + ((bottom - top) * i) / Math.max(1, anchors.length - 1);
    s += `<circle cx="${a.p[0]}" cy="${a.p[1]}" r="${0.75 * U}" fill="${K.ink}" stroke="${K.white}" stroke-width="${0.3 * U}"/>`;
    s += `<path d="M${a.p[0]} ${a.p[1]}L${labelX - 6 * U} ${ly}H${labelX - 1.5 * U}" fill="none" stroke="${K.ink}" stroke-width="${0.18 * U}"/>`;
    s += txt(labelX, ly + 0.5 * U, a.t, { size: 6.2, fill: K.ink, weight: 600, sans: true });
    s += txt(labelX, ly + 3.5 * U, a.sub, { size: 4.6, fill: K.graphite });
  });
  // title block
  const tbx = labelX,
    tby = h * U - 13 * U,
    tbw = w * U - labelX - 1 * U;
  s += `<rect x="${tbx}" y="${tby}" width="${tbw}" height="${11 * U}" fill="${K.white}" stroke="${K.ink}" stroke-width="${0.2 * U}"/>`;
  s += ln(tbx, tby + 5.2 * U, tbx + tbw, tby + 5.2 * U, K.ink, 0.15);
  s += txt(tbx + 2 * U, tby + 3.6 * U, "SIDE ELEVATION · ONE TABLE", { size: 4.6, fill: K.ink, weight: 600 });
  s += txt(tbx + 2 * U, tby + 8.9 * U, "MM · NOT TO SCALE · INDICATIVE", { size: 4.2, fill: K.graphite });
  return s + "</svg>";
}

/* ================================================================== */
/* Exploded module layers (isometric)                                    */
/* ================================================================== */
/** @param {any} [opts] @returns {string} */
export function moduleLayers({ w = 82, h = 104, labels } = {}) {
  const a = 12.5 * U,
    b = 26 * U;
  const cos30 = Math.cos(30 * rad),
    sin30 = Math.sin(30 * rad);
  const iso = (x, y, z) => [x * cos30 - y * cos30, (x + y) * sin30 - z];
  const cx = 24 * U;
  const layers = labels || [
    { t: "Front glass", s: "2 mm tempered, anti-reflective", kind: "glass" },
    { t: "Encapsulant", s: "POE film, blocks moisture and PID", kind: "film" },
    { t: "N-type TOPCon cells", s: "144 half-cut cells, multi-busbar", kind: "cells" },
    { t: "Encapsulant", s: "POE film", kind: "film" },
    { t: "Rear glass", s: "2 mm, adds rear-side yield", kind: "glass" },
    { t: "Frame and junction box", s: "Aluminium, IP68, 3 bypass diodes", kind: "frame" },
  ];
  const n = layers.length;
  const baseY = 5 * U;
  const gapZ = ((h - 9) * U - (a + b) * sin30 - 2 * U) / (n - 1);
  let s = open(w, h, "layers");
  const poly = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${(p[0] + cx).toFixed(1)} ${(p[1] + baseY).toFixed(1)}`).join("") + "Z";
  layers.forEach((ly, i) => {
    const z = -i * gapZ;
    const c = [iso(0, 0, z), iso(a, 0, z), iso(a, b, z), iso(0, b, z)];
    const th = ly.kind === "frame" ? 1.6 * U : ly.kind === "glass" ? 0.8 * U : 0.45 * U;
    const side = [iso(a, 0, z), iso(a, b, z), iso(a, b, z - th), iso(a, 0, z - th)];
    const front = [iso(0, b, z), iso(a, b, z), iso(a, b, z - th), iso(0, b, z - th)];
    const fills = {
      glass: ["#e3ecf2", "#c9d7e1", "#b8c8d4"],
      film: ["#f7f6f2", "#e7e4dc", "#dcd8ce"],
      cells: [K.cell, "#0f1d36", "#0b1629"],
      frame: ["none", "#aeb6bf", "#98a1ab"],
    }[ly.kind];
    if (ly.kind === "frame") {
      const inset = 1.1 * U;
      const inner = [iso(inset, inset, z), iso(a - inset, inset, z), iso(a - inset, b - inset, z), iso(inset, b - inset, z)];
      s += `<path d="${poly(c)} ${poly(inner)}" fill="#c9cfd6" fill-rule="evenodd" stroke="${K.ink}" stroke-width="${0.2 * U}"/>`;
      s += `<path d="${poly(side)}" fill="${fills[1]}" stroke="${K.ink}" stroke-width="${0.15 * U}"/>`;
      s += `<path d="${poly(front)}" fill="${fills[2]}" stroke="${K.ink}" stroke-width="${0.15 * U}"/>`;
      const jb = [iso(a * 0.36, b * 0.1, z + 0.1 * U), iso(a * 0.64, b * 0.1, z + 0.1 * U), iso(a * 0.64, b * 0.2, z + 0.1 * U), iso(a * 0.36, b * 0.2, z + 0.1 * U)];
      s += `<path d="${poly(jb)}" fill="${K.ink2}"/>`;
    } else {
      s += `<path d="${poly(side)}" fill="${fills[1]}" stroke="${K.ink}" stroke-width="${0.12 * U}"/>`;
      s += `<path d="${poly(front)}" fill="${fills[2]}" stroke="${K.ink}" stroke-width="${0.12 * U}"/>`;
      s += `<path d="${poly(c)}" fill="${fills[0]}" stroke="${K.ink}" stroke-width="${0.18 * U}"/>`;
      if (ly.kind === "cells") {
        const cols = 6,
          rowsN = 24;
        for (let k = 1; k < cols; k++) {
          const p = iso((a * k) / cols, 0, z),
            q = iso((a * k) / cols, b, z);
          s += `<line x1="${p[0] + cx}" y1="${p[1] + baseY}" x2="${q[0] + cx}" y2="${q[1] + baseY}" stroke="#4d6a96" stroke-width="${0.12 * U}"/>`;
        }
        for (let k = 1; k < rowsN; k++) {
          const p = iso(0, (b * k) / rowsN, z),
            q = iso(a, (b * k) / rowsN, z);
          s += `<line x1="${p[0] + cx}" y1="${p[1] + baseY}" x2="${q[0] + cx}" y2="${q[1] + baseY}" stroke="${k === rowsN / 2 ? "#8fa6c8" : "#3a5580"}" stroke-width="${(k === rowsN / 2 ? 0.22 : 0.08) * U}"/>`;
        }
      }
      if (ly.kind === "glass") {
        const g = [iso(a * 0.15, b * 0.05, z), iso(a * 0.55, b * 0.05, z), iso(a * 0.25, b * 0.6, z), iso(a * 0.05, b * 0.45, z)];
        s += `<path d="${poly(g)}" fill="#ffffff" fill-opacity="0.55"/>`;
      }
    }
    const anchor = iso(a, b * 0.14, z);
    const lx = anchor[0] + cx,
      ly2 = anchor[1] + baseY;
    const tx = 39 * U;
    s += `<circle cx="${lx}" cy="${ly2}" r="${0.6 * U}" fill="${K.ink}"/>`;
    s += ln(lx, ly2, tx - 1.5 * U, ly2, K.ink, 0.15);
    s += txt(tx, ly2 - 0.2 * U, `${String(i + 1).padStart(2, "0")}  ${ly.t}`, { size: 6.2, fill: K.ink, weight: 600, sans: true });
    s += txt(tx + 5.2 * U, ly2 + 3.2 * U, ly.s, { size: 5.2, fill: K.graphite, sans: true });
  });
  return s + "</svg>";
}

/* ================================================================== */
/* Single-line diagram                                                   */
/* ================================================================== */
/** @param {any} [opts] @returns {string} */
export function singleLine({ strings = [13, 13], watt = 600, inverter = "15 kW", phase = "3-PHASE", w = 180, h = 70 } = {}) {
  const W = w * U;
  let s = open(w, h, "sld");
  const busY = 27 * U;
  const head = (x, bw, y, title, sub) => txt(x + bw / 2, y - 6.4 * U, title, { size: 5.4, fill: K.ink, anchor: "middle", weight: 600 }) + (sub ? txt(x + bw / 2, y - 2.6 * U, sub, { size: 4.2, fill: K.graphite, anchor: "middle" }) : "");
  const boxR = (x, y, bw, bh, fill = K.white) => `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${1.2 * U}" fill="${fill}" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  const earth = (x, y) =>
    ln(x, y, x, y + 3 * U, K.ink, 0.25) + ln(x - 2 * U, y + 3 * U, x + 2 * U, y + 3 * U, K.ink, 0.3) + ln(x - 1.3 * U, y + 3.9 * U, x + 1.3 * U, y + 3.9 * U, K.ink, 0.3) + ln(x - 0.6 * U, y + 4.8 * U, x + 0.6 * U, y + 4.8 * U, K.ink, 0.3);
  const spd = (x, y) => ln(x, y, x, y + 2.5 * U, K.ink, 0.2) + `<rect x="${x - 1.2 * U}" y="${y + 2.5 * U}" width="${2.4 * U}" height="${3 * U}" fill="${K.sunSoft}" stroke="${K.ink}" stroke-width="${0.2 * U}"/>`;
  // PV strings
  const pvX = 2 * U;
  const n = strings.length;
  const pitch = Math.min(13, 34 / Math.max(1, n)) * U;
  strings.forEach((cnt, i) => {
    const y = busY - ((n - 1) * pitch) / 2 + i * pitch - 4 * U;
    const mw = 14 * U,
      mh = 8 * U;
    s += `<rect x="${pvX}" y="${y}" width="${mw}" height="${mh}" rx="${0.6 * U}" fill="${K.cell}"/>`;
    for (let k = 1; k < 4; k++) s += ln(pvX + (mw * k) / 4, y, pvX + (mw * k) / 4, y + mh, "#3a5580", 0.12);
    s += ln(pvX, y + mh / 2, pvX + mw, y + mh / 2, "#3a5580", 0.12);
    s += txt(pvX + mw + 2 * U, y + 3 * U, `STRING ${i + 1}`, { size: 4.8, fill: K.ink, weight: 600 });
    s += txt(pvX + mw + 2 * U, y + 6.4 * U, `${cnt} × ${watt} Wp`, { size: 4.4, fill: K.graphite });
    s += `<path d="M${pvX + mw} ${y + mh / 2}H${38 * U}V${busY}" fill="none" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  });
  const pvBottom = busY + ((n - 1) * pitch) / 2 + 4 * U;
  s += txt(pvX, pvBottom + 5 * U, "PV ARRAY", { size: 4.8, fill: K.ink, weight: 600 });
  s += txt(pvX, pvBottom + 8.2 * U, `${strings.reduce((a, b) => a + b, 0)} × ${watt} Wp TOPCON`, { size: 4.2, fill: K.graphite });
  // DCDB
  const dcX = 40 * U,
    dcW = 28 * U,
    dcH = 14 * U;
  s += ln(38 * U, busY, dcX, busY, K.ink, 0.25);
  s += head(dcX, dcW, busY - dcH / 2, "DCDB", "FUSE · SPD · ISOLATOR") + boxR(dcX, busY - dcH / 2, dcW, dcH);
  s += `<rect x="${dcX + 3 * U}" y="${busY - 1.2 * U}" width="${5 * U}" height="${2.4 * U}" fill="${K.white}" stroke="${K.ink}" stroke-width="${0.2 * U}"/>` + ln(dcX + 3 * U, busY, dcX + 8 * U, busY, K.ink, 0.15);
  s += ln(dcX, busY, dcX + 3 * U, busY, K.ink, 0.25) + ln(dcX + 8 * U, busY, dcX + 16 * U, busY, K.ink, 0.25);
  s += spd(dcX + 11 * U, busY);
  s += ln(dcX + 16 * U, busY, dcX + 21 * U, busY - 2.6 * U, K.ink, 0.25) + ln(dcX + 21.5 * U, busY, dcX + dcW, busY, K.ink, 0.25) + `<circle cx="${dcX + 16 * U}" cy="${busY}" r="${0.5 * U}" fill="${K.ink}"/>`;
  s += earth(dcX + dcW / 2, busY + dcH / 2);
  // inverter
  const ivX = 80 * U,
    ivW = 22 * U,
    ivH = 20 * U;
  s += ln(dcX + dcW, busY, ivX, busY, K.ink, 0.25) + txt((dcX + dcW + ivX) / 2, busY - 1.4 * U, "DC", { size: 4.4, fill: K.graphite, anchor: "middle" });
  s += head(ivX, ivW, busY - ivH / 2, "INVERTER", `${inverter} · ${phase}`) + boxR(ivX, busY - ivH / 2, ivW, ivH, K.sunSoft);
  s += ln(ivX + 2 * U, busY + ivH / 2 - 2 * U, ivX + ivW - 2 * U, busY - ivH / 2 + 2 * U, K.ink, 0.2);
  s += txt(ivX + 5.5 * U, busY - 3 * U, "=", { size: 9, fill: K.ink, anchor: "middle", weight: 600, sans: true });
  s += txt(ivX + ivW - 5.5 * U, busY + 6.4 * U, "~", { size: 10, fill: K.ink, anchor: "middle", weight: 600, sans: true });
  s += earth(ivX + ivW / 2, busY + ivH / 2);
  // ACDB
  const acX = 114 * U,
    acW = 24 * U,
    acH = 14 * U;
  s += ln(ivX + ivW, busY, acX, busY, K.ink, 0.25) + txt((ivX + ivW + acX) / 2, busY - 1.4 * U, "AC", { size: 4.4, fill: K.graphite, anchor: "middle" });
  s += head(acX, acW, busY - acH / 2, "ACDB", "MCB · SPD") + boxR(acX, busY - acH / 2, acW, acH);
  s += ln(acX, busY, acX + 6 * U, busY, K.ink, 0.25) + ln(acX + 6 * U, busY, acX + 11 * U, busY - 2.6 * U, K.ink, 0.25) + ln(acX + 11.5 * U, busY, acX + acW, busY, K.ink, 0.25);
  s += ln(acX + 5.2 * U, busY - 0.8 * U, acX + 6.8 * U, busY + 0.8 * U, K.ink, 0.2) + ln(acX + 5.2 * U, busY + 0.8 * U, acX + 6.8 * U, busY - 0.8 * U, K.ink, 0.2);
  s += spd(acX + 17 * U, busY);
  s += earth(acX + acW / 2, busY + acH / 2);
  // net meter
  const nmX = 146 * U;
  s += ln(acX + acW, busY, nmX - 5 * U, busY, K.ink, 0.25);
  s += `<circle cx="${nmX}" cy="${busY}" r="${5 * U}" fill="${K.white}" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  s += txt(nmX, busY + 1.2 * U, "kWh", { size: 4.6, fill: K.ink, anchor: "middle", weight: 600 });
  s += txt(nmX, busY - 8.4 * U, "NET METER", { size: 5.4, fill: K.ink, anchor: "middle", weight: 600 });
  s += txt(nmX, busY + 9.2 * U, "IMPORT · EXPORT", { size: 4.2, fill: K.graphite, anchor: "middle" });
  // grid
  const gX = 160 * U;
  s += ln(nmX + 5 * U, busY, gX, busY, K.ink, 0.25);
  s += `<g stroke="${K.ink}" stroke-width="${0.25 * U}" fill="none"><path d="M${gX} ${busY + 8 * U}L${gX + 4 * U} ${busY - 8 * U}L${gX + 8 * U} ${busY + 8 * U}M${gX + 1 * U} ${busY + 4 * U}H${gX + 7 * U}M${gX + 2.2 * U} ${busY - 1 * U}H${gX + 5.8 * U}M${gX + 0.5 * U} ${busY - 5 * U}H${gX + 7.5 * U}"/></g>`;
  s += txt(gX + 4 * U, busY - 10.4 * U, "GRID", { size: 5.4, fill: K.ink, anchor: "middle", weight: 600 });
  s += txt(gX + 4 * U, busY + 12 * U, "VIA LT PANEL", { size: 4.2, fill: K.graphite, anchor: "middle" });
  // legend
  const ly = h * U - 7 * U;
  s += ln(0, ly - 5 * U, W, ly - 5 * U, K.line, 0.15);
  s += `<path d="M${2 * U} ${ly + 3 * U}V${ly - 2.2 * U}M${0.9 * U} ${ly - 0.6 * U}L${2 * U} ${ly - 2.4 * U}L${3.1 * U} ${ly - 0.6 * U}" fill="none" stroke="${K.ink}" stroke-width="${0.25 * U}"/>`;
  s += txt(6 * U, ly, "LIGHTNING ARRESTER", { size: 4.8, fill: K.ink, weight: 600 }) + txt(6 * U, ly + 3.2 * U, "Spike type, own earth pit", { size: 4.4, fill: K.graphite });
  s += earth(64 * U, ly - 3 * U) + txt(68 * U, ly, "EARTHING · 3 PITS", { size: 4.8, fill: K.ink, weight: 600 }) + txt(68 * U, ly + 3.2 * U, "DC, AC and lightning, tested", { size: 4.4, fill: K.graphite });
  s += `<rect x="${120 * U}" y="${ly - 2.8 * U}" width="${2.4 * U}" height="${3 * U}" fill="${K.sunSoft}" stroke="${K.ink}" stroke-width="${0.2 * U}"/>` + txt(125 * U, ly, "SURGE PROTECTION", { size: 4.8, fill: K.ink, weight: 600 }) + txt(125 * U, ly + 3.2 * U, "Type II on DC and AC sides", { size: 4.4, fill: K.graphite });
  return s + "</svg>";
}
