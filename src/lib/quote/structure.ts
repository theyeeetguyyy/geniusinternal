/**
 * The structure walk-through used on the Structure page of the PDF and on the
 * customer's phone page: zoom-in circles on a real photo of our structure.
 */

export type Spot = { x: number; y: number; zoom: number };

/**
 * Zoom points for photos we know, as fractions of the photo (0..1), in the
 * order of structureCallouts(): frame joint, bracing, column, pedestal.
 * Photos not listed here are shown without zoom circles.
 */
export const STRUCTURE_SPOTS: Record<string, Spot[]> = {
  "elevated-array-terrace.jpg": [
    { x: 0.585, y: 0.215, zoom: 2.6 },
    { x: 0.42, y: 0.3, zoom: 2.2 },
    { x: 0.575, y: 0.5, zoom: 2.4 },
    { x: 0.59, y: 0.855, zoom: 2.4 },
  ],
};

/** Width / height of those photos, so the points land exactly. */
export const PHOTO_ASPECT: Record<string, number> = { "elevated-array-terrace.jpg": 3 / 4 };

export type StructureSpec = {
  type?: string;
  columns?: string;
  rafters?: string;
  purlins?: string;
  steel?: string;
  coating?: string;
  foundation?: string;
  wind?: string;
  warranty?: number;
  designLife?: number;
};

/** The four callouts, worded from the quote's own structure details. */
export function structureCallouts(s: StructureSpec) {
  return [
    { title: "Bolted C-channel frame", body: [s.rafters && `Rafters: ${s.rafters}.`, s.purlins && `Purlins: ${s.purlins}.`].filter(Boolean).join(" ") },
    { title: "Diagonal bracing", body: `Ties the front and back rows together against wind.${s.wind ? ` ${s.wind}.` : ""}` },
    { title: "Galvanised columns", body: [s.columns, s.coating && s.steel ? `${s.coating}, ${s.steel} steel` : s.coating || s.steel].filter(Boolean).join(". ") + "." },
    { title: "Concrete pedestals", body: s.foundation ?? "Columns stand on concrete pedestals." },
  ];
}

/** A tall-structure photo would mislead on a low structure. */
export const isElevated = (clearHeightFt: number | string | undefined) => (Number(clearHeightFt) || 0) >= 5;
