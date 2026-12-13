import { describe, expect, it } from "vitest";

import { DEFAULT_QUOTE, resolveQuote } from "./defaults";
import { financeOptions } from "./engine/calc.js";

describe("EMI options (finance company's flat-rate calculator)", () => {
  it("matches the calculator sheet for a ₹2,02,000 loan", () => {
    // Sheet: EMI = (loan + loan × total interest %) ÷ months; 2 yr 17.52%, 3 yr 26.58%, 5 yr 45.95%.
    const f = financeOptions(202000, { ...DEFAULT_QUOTE.finance, downPct: 0 });
    expect(f.loan).toBe(202000);
    const byYears = Object.fromEntries(f.emis.map((e) => [e.years, e]));
    expect(byYears[2]!.months).toBe(24);
    expect(byYears[2]!.emi).toBe(Math.ceil((202000 + 202000 * 0.1752) / 24)); // 9,892
    expect(byYears[3]!.emi).toBe(Math.ceil((202000 + 202000 * 0.2658) / 36)); // 7,103
    expect(byYears[5]!.emi).toBe(Math.ceil((202000 + 202000 * 0.4595) / 60)); // 4,914
    // Processing fee 0.75% and stamp duty 0.25% + 18% GST, as on the sheet.
    expect(f.fee).toBe(1515);
    expect(f.stamp).toBe(Math.round(202000 * 0.0025 * 1.18));
  });

  it("takes 10% down and puts 90% of the project cost on EMI", () => {
    const f = financeOptions(300000, DEFAULT_QUOTE.finance);
    expect(f.down).toBe(30000);
    expect(f.loan).toBe(270000);
    expect(f.emis.map((e) => e.years)).toEqual([2, 3, 5]);
  });

  it("is off for new quotes", () => {
    expect(resolveQuote({}, {}).finance.enabled).toBe(false);
  });

  it("upgrades quotes saved with the old loan block, keeping only on/off", () => {
    const old = { finance: { enabled: true, downPaymentPct: 20, rate: 9.5, tenures: [36, 60, 84], processingFeePct: 0, note: "old" } };
    const q = resolveQuote({}, old);
    expect(q.finance.enabled).toBe(true);
    expect(q.finance.downPct).toBe(10);
    expect(q.finance.plans).toEqual(DEFAULT_QUOTE.finance.plans);
    expect(q.finance.note).toBe(DEFAULT_QUOTE.finance.note);
    expect("rate" in q.finance).toBe(false);
  });

  it("keeps a new-style saved block as it is", () => {
    const q = resolveQuote({}, { finance: { enabled: true, downPct: 15, plans: [{ years: 3, rate: 9 }] } });
    expect(q.finance.downPct).toBe(15);
    expect(q.finance.plans).toEqual([{ years: 3, rate: 9 }]);
  });
});
