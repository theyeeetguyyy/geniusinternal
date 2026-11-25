import { describe, expect, it } from "vitest";

import { CORE_PAGES, DEFAULT_QUOTE, PAGE_ORDER, resolveQuote } from "./defaults";
import { segmentOf, templateFromQuote } from "./templates";

describe("resolveQuote pages", () => {
  it("starts a new quote in reading order with core pages on", () => {
    const q = resolveQuote({}, {});
    expect(q.pages.map((p) => p.id)).toEqual(PAGE_ORDER);
    for (const p of q.pages) expect(p.on).toBe(CORE_PAGES.includes(p.id));
  });

  it("slots pages added later next to the page they follow, keeping the saved order", () => {
    // A quote saved before Structure, Our work and Thank you existed, with price moved up.
    const old = ["cover", "price", "about", "system", "components", "savings", "journey", "warranty", "accept", "site", "drawings", "bom", "compare"];
    const saved = { pages: old.map((id) => ({ id, on: id !== "components" && !["site", "drawings", "bom", "compare"].includes(id) })) };
    const ids = resolveQuote({}, saved).pages.map((p) => p.id);
    expect(ids).toEqual([
      "cover", "price", "about", "gallery", "system", "structure", "components", "savings", "journey", "warranty",
      "accept", "site", "drawings", "bom", "compare", "thanks",
    ]);
    const on = Object.fromEntries(resolveQuote({}, saved).pages.map((p) => [p.id, p.on]));
    expect(on.structure).toBe(true);
    expect(on.thanks).toBe(true);
    expect(on.gallery).toBe(false);
    expect(on.components).toBe(false); // the saved choice wins
  });

  it("drops page ids the app no longer knows", () => {
    const q = resolveQuote({}, { pages: [{ id: "old-page", on: true }, { id: "cover", on: true }] });
    expect(q.pages.some((p) => (p.id as string) === "old-page")).toBe(false);
  });
});

describe("templateFromQuote", () => {
  it("keeps the setup and leaves out the customer, number, date and location", () => {
    const q = resolveQuote({}, { client: { name: "Ramesh Verma", phone: "+919800000000" }, meta: { number: "GSS/26/1001", date: "2026-11-25" } });
    const t = templateFromQuote(q) as Record<string, Record<string, unknown>>;
    expect(t.client).toBeUndefined();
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
