import { describe, expect, it } from "vitest";

import { computeQuote, fillTokens, makeTokens } from "./compute";
import { CORE_PAGES, DEFAULT_QUOTE, PAGE_ORDER, resolveQuote } from "./defaults";
import { priceFor } from "./price-list";
import { segmentOf, templateFromQuote } from "./templates";

describe("resolveQuote pages", () => {
  it("starts a new quote in reading order with core pages on", () => {
    const q = resolveQuote({}, {});
    expect(q.pages.map((p) => p.id)).toEqual(PAGE_ORDER);
    for (const p of q.pages) expect(p.on).toBe(CORE_PAGES.includes(p.id));
  });

  it("slots pages added later next to the page they follow, keeping the saved order", () => {
    // A quote saved with the older 11-page set (Components and Warranty pages, since merged), price moved up.
    const old = ["cover", "price", "about", "system", "components", "savings", "journey", "warranty", "accept", "site", "drawings", "bom", "compare"];
    const saved = { pages: old.map((id) => ({ id, on: !["site", "drawings", "bom", "compare"].includes(id) })) };
    const ids = resolveQuote({}, saved).pages.map((p) => p.id);
    expect(ids).toEqual([
      "cover", "price", "about", "gallery", "system", "structure", "savings", "journey",
      "accept", "site", "drawings", "bom", "compare", "thanks",
    ]);
    const on = Object.fromEntries(resolveQuote({}, saved).pages.map((p) => [p.id, p.on]));
    expect(on.structure).toBe(true); // a core page added later comes in switched on
    expect(on.thanks).toBe(false); // optional pages come in switched off
    expect(on.gallery).toBe(false);
    expect(on.site).toBe(false); // the saved choice wins
  });

  it("drops page ids the app no longer knows", () => {
    const q = resolveQuote({}, { pages: [{ id: "old-page", on: true }, { id: "cover", on: true }] });
    expect(q.pages.some((p) => (p.id as string) === "old-page")).toBe(false);
  });
});

describe("templateFromQuote", () => {
  it("keeps the setup and leaves out the customer, number, date and location", () => {
    const q = resolveQuote({}, { client: { name: "Ramesh Verma", phone: "+919800000000", category: "Commercial" }, meta: { number: "GSS/26/1001", date: "2026-11-25" } });
    const t = templateFromQuote(q) as Record<string, Record<string, unknown>>;
    expect(t.client).toEqual({ category: "Commercial" }); // only the customer type
    expect(t.meta).toEqual({ validDays: q.meta.validDays, design: q.meta.design, installDays: q.meta.installDays });
    expect(t.site.latitude).toBeUndefined();
    expect(t.site.clearHeightFt).toBe(q.site.clearHeightFt);
    expect(t.system).toEqual(q.system);
    // A quote made from the template gets the defaults back for what was left out.
    const again = resolveQuote(t, {});
    expect(again.client.name).toBe(DEFAULT_QUOTE.client.name);
    expect(again.system).toEqual(q.system);
  });

  it("maps customer categories to template segments", () => {
    expect(segmentOf("Residential")).toBe("residential");
    expect(segmentOf("Commercial shop")).toBe("commercial");
    expect(segmentOf("Housing society / RWA")).toBe("society");
    expect(segmentOf("Factory")).toBe("industrial");
    expect(segmentOf("School")).toBe("institutional");
  });
});

describe("price list", () => {
  const list = [
    { kw: 3, price: 180000 },
    { kw: 5, price: 280000 },
  ];
  it("uses the exact size when listed", () => {
    expect(priceFor(list, 3)).toBe(180000);
    expect(priceFor(list, 5)).toBe(280000);
  });
  it("works out sizes in between in proportion, rounded to 100", () => {
    expect(priceFor(list, 4)).toBe(230000);
    expect(priceFor(list, 4.2)).toBe(240000);
  });
  it("uses the nearest per-kW rate outside the list", () => {
    expect(priceFor(list, 2)).toBe(120000);
    expect(priceFor(list, 6)).toBe(336000);
  });
  it("gives nothing without a list or a size", () => {
    expect(priceFor([], 3)).toBeNull();
    expect(priceFor(list, 0)).toBeNull();
  });
});

describe("components follow the chosen products", () => {
  it("fills panel and inverter brands into the components and warranty rows", () => {
    const q = resolveQuote({}, { system: { module: { brand: "Waaree", technology: "Mono PERC", model: "540 Wp DCR" }, inverter: { brand: "Sungrow" } } });
    const { q: p, c } = computeQuote(q);
    const t = makeTokens(p, c);
    expect(fillTokens(p.bom[0]!.make, t)).toBe("Waaree");
    expect(fillTokens(p.bom[0]!.spec, t)).toContain("Mono PERC, DCR");
    expect(fillTokens(p.bom[1]!.make, t)).toBe("Sungrow");
    expect(fillTokens(p.warranty[0]!.by, t)).toContain("Waaree");
    expect(t.powerAtEnd).toBe("87.4%");
  });
});
