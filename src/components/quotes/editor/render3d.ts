"use client";

import type { Renders } from "@/components/quote-doc/parts";
import { computeQuote, type SubsidyRules } from "@/lib/quote/compute";
import type { QuoteData } from "@/lib/quote/defaults";
import { supabaseBrowser } from "@/lib/supabase/client";

export type StoredRenders = {
  key?: string;
  roof?: { path: string; pins?: Record<string, { x: number; y: number }> };
};

/** Same inputs -> same picture. Changing these fields means the 3D view must be rebuilt. */
export function sceneKeyOf(q: QuoteData, rules?: SubsidyRules) {
  const { c } = computeQuote(q, rules);
  return JSON.stringify([
    c.tables,
    q.site.floors,
    q.site.tilt,
    q.site.clearHeightFt,
    q.site.roofWidth,
    q.site.roofDepth,
    q.system.layout,
    q.system.module.lengthMm,
    q.system.module.widthMm,
    q.site.inverterLocation,
  ]);
}

/** Render the 3D model in this browser (Three.js) and return a JPEG data URL + callout positions. */
export async function render3d(q: QuoteData, rules?: SubsidyRules) {
  const { c, q: prepared } = computeQuote(q, rules);
  const { renderSystem } = await import("@/lib/quote/engine/scene3d.js");
  // Same aspect as the picture frame on the "Your system" page (182 x 112 mm).
  const out = (await renderSystem(prepared, c, { views: [{ name: "roof", width: 1820, height: 1120 }] })) as Renders;
  return out.roof ?? null;
}

async function dataUrlToBlob(url: string) {
  const res = await fetch(url);
  return res.blob();
}

/** Upload the render (one file per quote, overwritten) and return what to store on the quote. */
export async function uploadRender(quoteId: string, shot: { src: string; pins?: Record<string, { x: number; y: number }> }, key: string): Promise<StoredRenders> {
  const path = `quotes/${quoteId}/roof.jpg`;
  const blob = await dataUrlToBlob(shot.src);
  const { error } = await supabaseBrowser().storage.from("files").upload(path, blob, { upsert: true, contentType: "image/jpeg", cacheControl: "60" });
  if (error) throw error;
  return { key, roof: { path, pins: shot.pins } };
}

export async function signedRenderUrl(path: string) {
  const { data, error } = await supabaseBrowser().storage.from("files").createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}
