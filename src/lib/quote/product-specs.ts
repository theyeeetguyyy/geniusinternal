/**
 * Read a panel's watt or an inverter's kW from the text people type in item
 * names and models ("ADANI 630 DCR PANELS", "Waaree 615 Wp", "HAVELLS
 * INVERTER 3.3 KW"), for items whose specs were never filled in.
 */

type Text = string | null | undefined;

/** Panels sold today are 250 to 800 W; this skips cell counts (144) and sizes (2278 mm). */
const isPanelWatt = (v: number) => v >= 250 && v <= 800;

/** Watt of one panel, from the first text that names one. */
export function wattFromText(...texts: Text[]): number | null {
  for (const t of texts) {
    if (!t) continue;
    const s = String(t);
    for (const m of s.matchAll(/(?<![\d.])(\d{3})\s*(?:wp|w|watts?)\b/gi)) if (isPanelWatt(+m[1]!)) return +m[1]!;
    for (const m of s.matchAll(/(?<![\d.])(\d{3})(?![\d.])/g)) if (isPanelWatt(+m[1]!)) return +m[1]!;
  }
  return null;
}

/** Inverter size in kW, from the first text that names one ("3.3 KW", "5kW"). */
export function kwFromText(...texts: Text[]): number | null {
  for (const t of texts) {
    if (!t) continue;
    const m = String(t).match(/(?<![\d.])(\d{1,3}(?:\.\d+)?)\s*kw\b/i);
    if (m && +m[1]! > 0) return +m[1]!;
  }
  return null;
}

/** A spec value saved on the item, if it is a positive number. */
export function specNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}
