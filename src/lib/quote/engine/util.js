/* Small shared helpers: escaping, Indian number formats, dates, path access. */

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const nf = (d) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 1234567 -> "12,34,567" (Indian grouping). */
export const num = (n, d = 0) => (Number.isFinite(+n) ? nf(d).format(+n) : "");

/** Rupee amount with Indian grouping. Negative values keep the sign in front of the symbol. */
export const rupee = (n, d = 0) => {
  if (!Number.isFinite(+n)) return "";
  const v = +n;
  return `${v < 0 ? "−" : ""}₹${nf(d).format(Math.abs(v))}`;
};

/** ₹7.81 lakh / ₹1.2 crore, the way buyers read big numbers. */
export const lakh = (n, d = 2) => {
  const v = Math.abs(+n);
  const sign = +n < 0 ? "−" : "";
  if (v >= 1e7) return `${sign}₹${trim((v / 1e7).toFixed(d))} crore`;
  if (v >= 1e5) return `${sign}₹${trim((v / 1e5).toFixed(d))} lakh`;
  return rupee(n);
};
/** Drop trailing zeros after a decimal point only ("62.80" -> "62.8", "80" stays "80"). */
const trim = (s) => (s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s);

/** Compact lakh number without symbol: 781000 -> "7.81". */
export const lakhNum = (n, d = 2) => trim((Math.abs(+n) / 1e5).toFixed(d));

export const pct = (n, d = 1) => `${trim((+n).toFixed(d))}%`;

export const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function set(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  keys.slice(0, -1).forEach((k, i) => {
    if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    o = o[k];
  });
  o[keys.at(-1)] = value;
}

export const clone = (o) => JSON.parse(JSON.stringify(o));

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseISO(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y ? new Date(Date.UTC(y, (m || 1) - 1, d || 1)) : new Date();
}
export const fmtDate = (iso) => {
  const d = parseISO(iso);
  return `${d.getUTCDate()} ${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const fmtDateShort = (iso) => {
  const d = parseISO(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const addDays = (iso, days) => {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + (+days || 0));
  return d.toISOString().slice(0, 10);
};

const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
export const numberWord = (n) => WORDS[n] ?? String(n);

export const pad2 = (n) => String(n).padStart(2, "0");

export const sum = (a) => a.reduce((s, v) => s + (+v || 0), 0);

/** Stable short hash for cache keys. */
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export const debounce = (fn, ms) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};
