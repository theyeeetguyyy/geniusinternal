import type { PriceRow } from "./defaults";

/**
 * Price for a plant size from a template's price list.
 * Exact size: that price. Between two sizes: in proportion. Outside the
 * list: the per-kW rate of the nearest size. Worked-out prices round to ₹100.
 */
export function priceFor(list: PriceRow[] | undefined, kwp: number): number | null {
  const rows = (list ?? []).filter((r) => Number(r.kw) > 0 && Number(r.price) > 0).sort((a, b) => a.kw - b.kw);
  if (!rows.length || !(kwp > 0)) return null;
  const exact = rows.find((r) => Math.abs(r.kw - kwp) < 0.005);
  if (exact) return exact.price;
  const round = (v: number) => Math.round(v / 100) * 100;
  const first = rows[0]!;
  const last = rows[rows.length - 1]!;
  if (kwp < first.kw) return round((first.price / first.kw) * kwp);
  if (kwp > last.kw) return round((last.price / last.kw) * kwp);
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i]!;
    const b = rows[i + 1]!;
    if (kwp > a.kw && kwp < b.kw) return round(a.price + ((b.price - a.price) * (kwp - a.kw)) / (b.kw - a.kw));
  }
  return null;
}
