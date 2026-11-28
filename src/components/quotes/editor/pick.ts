/**
 * Click-to-edit: the proposal marks its blocks with data-edit="<where>:<field path>".
 * <where> is a form card (customer, system, price), an optional section id, or "settings".
 * The editor opens that place, scrolls to the field and focuses it.
 */
import type { PageId } from "@/lib/quote/defaults";
import type { SectionId } from "./sections";

export type CardId = "customer" | "system" | "price";
export type PickTarget = { loc: CardId | SectionId | "settings"; path: string; page?: PageId };

const SECTIONS = new Set<string>(["payment", "lines", "savings", "site", "specs", "design", "wording", "components", "process", "photos", "meta"]);
export const isSection = (loc: string): loc is SectionId => SECTIONS.has(loc);

/** Where a click lands when it is not on a marked block. */
const PAGE_TARGET: Record<PageId, string> = {
  cover: "customer:client.name",
  about: "wording:copy.note.body",
  system: "system:system.module.count",
  structure: "specs:system.structure.type",
  price: "price:pricing.items.0.amount",
  savings: "savings:energy.tariff",
  journey: "process:journey",
  accept: "process:terms",
  gallery: "photos:photos.gallery",
  site: "site:site.building",
  drawings: "specs:system.structure.type",
  bom: "components:bom",
  compare: "process:scope.ours",
  thanks: "wording:copy.thanks.body",
};

export function parseTarget(raw: string, page?: PageId): PickTarget {
  const i = raw.indexOf(":");
  const loc = (i < 0 ? raw : raw.slice(0, i)) as PickTarget["loc"];
  return { loc, path: i < 0 ? "" : raw.slice(i + 1), page };
}

/** Read the target under a click inside the proposal, or null. */
export function targetFromClick(el: Element | null): PickTarget | null {
  const page = el?.closest<HTMLElement>(".qd-page[data-page]")?.dataset.page as PageId | undefined;
  const marked = el?.closest<HTMLElement>("[data-edit]")?.dataset.edit;
  if (marked) return parseTarget(marked, page);
  return page && PAGE_TARGET[page] ? parseTarget(PAGE_TARGET[page], page) : null;
}

/**
 * Find the form element for a field path inside the form. "bom.3.spec" tries the field
 * "bom.3.spec", then "bom.3", then "bom" and walks down into row 3, column "spec".
 */
export function findField(root: Element, path: string): HTMLElement | null {
  if (!path) return null;
  const keys = path.split(".");
  for (let n = keys.length; n > 0; n--) {
    const el = root.querySelector<HTMLElement>(`[data-field="${CSS.escape(keys.slice(0, n).join("."))}"]`);
    if (!el) continue;
    const rest = keys.slice(n);
    let hit: HTMLElement = el;
    if (rest[0] && /^\d+$/.test(rest[0])) {
      const row = el.querySelector<HTMLElement>(`[data-row="${rest[0]}"]`);
      if (row) {
        hit = row;
        const col = rest[1] ? row.querySelector<HTMLElement>(`[data-col="${CSS.escape(rest[1])}"]`) : null;
        if (col) hit = col;
      }
    }
    return hit;
  }
  return null;
}

/** First thing a person can type into or press inside an element. */
export function firstControl(el: HTMLElement): HTMLElement | null {
  if (el.matches("input, textarea, button, [role=combobox]")) return el;
  return el.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), [role=combobox], button:not([disabled])");
}
