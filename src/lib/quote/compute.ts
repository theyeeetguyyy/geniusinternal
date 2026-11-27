import QRCode from "qrcode";

import { residentialSubsidy, type QuoteData } from "./defaults";
import { compute as engineCompute } from "./engine/calc.js";
import { lakh, num, rupee } from "./engine/util.js";

export type Calc = ReturnType<typeof engineCompute>;

export type CompanyInfo = {
  name: string;
  shortName?: string;
  tagline?: string;
  proprietor?: string;
  proprietorRole?: string;
  gstin?: string;
  email?: string;
  web?: string;
  phones?: string[];
  whatsapp?: string;
  address?: string[];
  city?: string;
  hours?: string;
  serviceArea?: string[];
  yearsInBusiness?: number;
  credentials?: { title: string; body: string }[];
  brands?: string[];
  stats?: { installations?: number | null; kwInstalled?: number | null; googleRating?: number | null; googleReviews?: number | null };
  /** Google Maps link to the office (QR on the closing page). */
  maps?: string;
};

export type BankInfo = { holder?: string; account?: string; bank?: string; branch?: string; ifsc?: string; upiId?: string };

export type SubsidyRules = {
  residential?: { slabs: { uptoKw: number; perKw: number }[]; cap: number };
  society?: { perKw: number; maxKw: number };
};

/** Apply automatic rules (subsidy) before the engine runs. Returns a new object. */
export function prepare(q: QuoteData, rules?: SubsidyRules): QuoteData {
  const out = structuredClone(q);
  const kwp = ((+out.system.module.count || 0) * (+out.system.module.watt || 0)) / 1000;
  if (out.pricing.subsidy.enabled && out.pricing.subsidy.auto) {
    const cat = (out.client.category || "").toLowerCase();
    if (cat.includes("society") && rules?.society) {
      out.pricing.subsidy.amount = Math.round(Math.min(kwp, rules.society.maxKw) * rules.society.perKw);
    } else if (cat.includes("residential") || cat === "") {
      out.pricing.subsidy.amount = residentialSubsidy(kwp, rules?.residential);
    }
  }
  return out;
}

export function computeQuote(q: QuoteData, rules?: SubsidyRules) {
  const prepared = prepare(q, rules);
  const c = engineCompute(prepared) as Calc;
  return { q: prepared, c };
}

export type Tokens = Record<string, string>;

export function makeTokens(q: QuoteData, c: Calc): Tokens {
  const client = `${q.client.salutation ?? ""} ${q.client.name ?? ""}`.trim();
  return {
    client,
    shortName: q.client.shortName || client,
    city: q.client.city || "Indore",
    kwp: c.kwpLabel,
    count: String(c.count),
    watt: String(c.watt),
    moduleBrand: q.system.module.brand,
    moduleModel: q.system.module.model,
    moduleTech: [q.system.module.technology, /dcr/i.test(q.system.module.model + q.system.module.certifications) ? "DCR" : ""].filter(Boolean).join(", "),
    panelWarranty: `${q.system.module.warrantyProduct} yr product · ${q.system.module.warrantyPerformance} yr power`,
    powerAtEnd: `${num(Math.max(0, 100 - (+q.system.module.degradationFirst || 0) - (+q.system.module.degradationAnnual || 0) * Math.max(0, (+q.system.module.warrantyPerformance || 30) - 1)), 1)}%`,
    inverterBrand: q.system.inverter.brand,
    inverterKw: String(q.system.inverter.kw),
    inverterWarranty: String(q.system.inverter.warranty ?? 10),
    mppt: String(q.system.inverter.mppt ?? 2),
    annual: num(c.annual),
    payback: c.paybackLabel,
    savings25: lakh(c.savingsTotal, 1),
    year1: rupee(c.year1),
    net: rupee(c.price.net),
    total: rupee(c.price.total),
    clearHeight: String(q.site.clearHeightFt),
    structureType: q.system.structure.type,
    structureLine: (Number(q.site.clearHeightFt) || 0) >= 5 ? `${q.site.clearHeightFt} ft elevated structure` : "Galvanised mounting structure",
    structureWarranty: String(q.system.structure.warranty ?? 10),
    floors: String(q.site.floors),
    years: String(c.years),
    validDays: String(q.meta.validDays),
    installDays: q.meta.installDays || "3 to 4",
  };
}

export const fillTokens = (s: string | undefined | null, t: Tokens) =>
  String(s ?? "").replace(/\{(\w+)\}/g, (m, k: string) => (k in t ? t[k]! : m));

/** "Your *system*" -> [{text:"Your ", accent:false},{text:"system", accent:true}] */
export function accentParts(s: string): { text: string; accent: boolean }[] {
  const parts: { text: string; accent: boolean }[] = [];
  const re = /\*([^*]+)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) parts.push({ text: s.slice(last, m.index), accent: false });
    parts.push({ text: m[1]!, accent: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push({ text: s.slice(last), accent: false });
  return parts;
}

export const plainText = (s: string) => s.replace(/\*([^*]+)\*/g, "$1");

/** QR code as an SVG path (works on server and in the browser). */
export function qrPath(text: string): { d: string; size: number } | null {
  if (!text) return null;
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  let d = "";
  for (let r = 0; r < size; r++) for (let col = 0; col < size; col++) if (qr.modules.get(r, col)) d += `M${col} ${r}h1v1h-1z`;
  return { d, size };
}

/** UPI payment link with amount and note filled in. */
export function upiLink(upiId: string | undefined, payee: string, amount?: number, note?: string) {
  if (!upiId) return "";
  const p = new URLSearchParams({ pa: upiId, pn: payee, cu: "INR" });
  if (amount && amount > 0) p.set("am", amount.toFixed(2));
  if (note) p.set("tn", note.slice(0, 60));
  return `upi://pay?${p.toString()}`;
}
