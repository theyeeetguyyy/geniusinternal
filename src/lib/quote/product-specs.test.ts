import { describe, expect, it } from "vitest";

import { computeQuote } from "./compute";
import { resolveQuote } from "./defaults";
import { kwFromText, specNumber, wattFromText } from "./product-specs";

describe("wattFromText", () => {
  it("reads the panel watt from names people type", () => {
    expect(wattFromText("ADANI 630 DCR PANELS")).toBe(630);
    expect(wattFromText("ADANI PANAL 625 DCR")).toBe(625);
    expect(wattFromText("PREMIER 610 WATT DCR")).toBe(610);
    expect(wattFromText("Waaree 615Wp bifacial")).toBe(615);
    expect(wattFromText("600 Wp+ N-type TOPCon bifacial (DCR)")).toBe(600);
  });

  it("skips cell counts, sizes and names with no watt", () => {
    expect(wattFromText("WAREE PANEL")).toBeNull();
    expect(wattFromText("Mono PERC 144 cell")).toBeNull();
    expect(wattFromText("2278 x 1134 mm")).toBeNull();
    expect(wattFromText("", null, undefined)).toBeNull();
  });

  it("falls back to the next text (name, then model)", () => {
    expect(wattFromText("WAREE PANEL", "540 Wp DCR")).toBe(540);
    expect(wattFromText("ADANI 630 DCR", "600 Wp")).toBe(630);
  });
});

describe("kwFromText", () => {
  it("reads the inverter size", () => {
    expect(kwFromText("HAVELLS INVERTER 3.3 KW")).toBe(3.3);
    expect(kwFromText("HAVELLS INVERTER 5 KW")).toBe(5);
    expect(kwFromText("Enviro 15kW three-phase")).toBe(15);
    expect(kwFromText("Sungrow inverter")).toBeNull();
  });
});

describe("specNumber", () => {
  it("keeps only positive numbers", () => {
    expect(specNumber(630)).toBe(630);
    expect(specNumber("625")).toBe(625);
    expect(specNumber("")).toBeNull();
    expect(specNumber(null)).toBeNull();
    expect(specNumber(0)).toBeNull();
    expect(specNumber("abc")).toBeNull();
  });
});

describe("plant size", () => {
  it("is panels x watt per panel", () => {
    const { c } = computeQuote(resolveQuote({}, { system: { module: { count: 8, watt: 630 } } }));
    expect(c.kwp).toBeCloseTo(5.04);
    expect(c.kwpLabel).toBe("5.04");
  });
});
