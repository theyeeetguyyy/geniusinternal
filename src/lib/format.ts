/**
 * Formatting for Indian business use: rupees with lakh grouping, IST dates,
 * +91 phone numbers. Everything here is pure and safe on server and client.
 */
export const TZ = "Asia/Kolkata";

const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inrFmt2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const num = (v: number | null | undefined, digits = 2) =>
  v == null || !Number.isFinite(+v) ? "—" : new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(+v);

/** ₹8,59,000 */
export function inr(v: number | null | undefined, opts: { paise?: boolean } = {}) {
  if (v == null || !Number.isFinite(+v)) return "—";
  const s = (opts.paise ? inrFmt2 : inrFmt).format(Math.abs(+v));
  return `${+v < 0 ? "−" : ""}₹${s}`;
}

/** ₹17 · ₹20.06 · ₹10,030 (paise only when there are any; for item rates and bills) */
export function inrExact(v: number | null | undefined) {
  if (v == null || !Number.isFinite(+v)) return "—";
  const r = Math.round(+v * 100) / 100;
  return inr(r, { paise: !Number.isInteger(r) });
}

/** ₹8.59 L · ₹1.25 Cr · ₹45,000 (short form for cards and charts) */
export function inrShort(v: number | null | undefined) {
  if (v == null || !Number.isFinite(+v)) return "—";
  const a = Math.abs(+v);
  const sign = +v < 0 ? "−" : "";
  if (a >= 1e7) return `${sign}₹${trimZeros((a / 1e7).toFixed(2))} Cr`;
  if (a >= 1e5) return `${sign}₹${trimZeros((a / 1e5).toFixed(2))} L`;
  return `${sign}₹${inrFmt.format(a)}`;
}

const trimZeros = (s: string) => s.replace(/\.?0+$/, "");

export const pct = (v: number | null | undefined, digits = 0) =>
  v == null || !Number.isFinite(+v) ? "—" : `${(+v).toFixed(digits)}%`;

export const plain = (v: number | null | undefined) => (v == null ? "—" : numFmt.format(v));

// ---------------------------------------------------------------------------
// Phones
// ---------------------------------------------------------------------------
/** Same rules as the database: 10-digit Indian mobiles become +91XXXXXXXXXX. */
export function normalizePhone(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(d)) return `+91${d}`;
  if (/^0[6-9]\d{9}$/.test(d)) return `+91${d.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(d)) return `+${d}`;
  return d ? `+${d}` : "";
}

/** +91 98260 11111 */
export function phoneDisplay(p: string | null | undefined) {
  if (!p) return "—";
  const m = p.match(/^\+91(\d{5})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : p;
}

export const telHref = (p: string) => `tel:${p}`;

export function waHref(p: string, text?: string) {
  const digits = p.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

// ---------------------------------------------------------------------------
// Dates (always shown in IST)
// ---------------------------------------------------------------------------
const dtf = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o });
const fDate = dtf({ day: "numeric", month: "short", year: "numeric" });
const fDateShort = dtf({ day: "numeric", month: "short" });
const fTime = dtf({ hour: "numeric", minute: "2-digit", hour12: true });
const fWeekday = dtf({ weekday: "short" });
const fYmd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

const toDate = (v: string | number | Date) => (v instanceof Date ? v : new Date(v));

/** 2026-11-25 (IST calendar day) */
export const ymd = (v: string | number | Date = new Date()) => fYmd.format(toDate(v));
export const istToday = () => ymd(new Date());

export function addDays(isoDay: string, days: number) {
  const d = new Date(`${isoDay}T00:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + days);
  return ymd(d);
}

export const date = (v: string | number | Date | null | undefined) => (v ? fDate.format(toDate(v)) : "—");
export const dateShort = (v: string | number | Date | null | undefined) => (v ? fDateShort.format(toDate(v)) : "—");
export const time = (v: string | number | Date | null | undefined) => (v ? fTime.format(toDate(v)).toLowerCase() : "—");
export const weekday = (v: string | number | Date) => fWeekday.format(toDate(v));

/** "Today, 4:30 pm" · "Tomorrow, 11:00 am" · "Mon, 2 Dec, 10:00 am" */
export function dateTime(v: string | number | Date | null | undefined) {
  if (!v) return "—";
  const d = toDate(v);
  const day = ymd(d);
  const today = istToday();
  const t = time(d);
  if (day === today) return `Today, ${t}`;
  if (day === addDays(today, 1)) return `Tomorrow, ${t}`;
  if (day === addDays(today, -1)) return `Yesterday, ${t}`;
  return `${weekday(d)}, ${dateShort(d)}, ${t}`;
}

/** "just now" · "5 min ago" · "3 h ago" · "in 2 days" */
export function relative(v: string | number | Date | null | undefined, now = Date.now()) {
  if (!v) return "—";
  const diff = toDate(v).getTime() - now;
  const a = Math.abs(diff);
  const future = diff > 0;
  const m = Math.round(a / 60_000);
  let s: string;
  if (m < 1) return "just now";
  if (m < 60) s = `${m} min`;
  else if (m < 60 * 24) s = `${Math.round(m / 60)} h`;
  else if (m < 60 * 24 * 30) {
    const d = Math.round(m / 1440);
    s = `${d} day${d === 1 ? "" : "s"}`;
  } else {
    const mo = Math.round(m / 43_200);
    s = `${mo} month${mo === 1 ? "" : "s"}`;
  }
  return future ? `in ${s}` : `${s} ago`;
}

/** 2m 05s · 1h 04m */
export function duration(sec: number | null | undefined) {
  if (!sec || sec < 0) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

export const initials = (name: string | null | undefined) =>
  (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Hours like 0.5 -> "30 min", 26 -> "1 day 2 h" for human summaries. */
export function hoursLabel(h: number) {
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 24) return `${Math.round(h)} h`;
  const d = Math.floor(h / 24);
  const r = Math.round(h % 24);
  return r ? `${d} day${d > 1 ? "s" : ""} ${r} h` : `${d} day${d > 1 ? "s" : ""}`;
}
