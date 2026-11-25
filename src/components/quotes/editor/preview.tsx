"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { QuoteDocument } from "@/components/quote-doc/document";
import type { DocContext } from "@/components/quote-doc/parts";
import type { SubsidyRules } from "@/lib/quote/compute";
import { PAGE_LABELS, type PageId, type QuoteData } from "@/lib/quote/defaults";

const A4_PX = (210 / 25.4) * 96; // page width in CSS px

/** The real document, scaled to fit. Pages whose content runs past the bottom get a red outline. */
export function DocPreview({ data, ctx, rules, focusPage }: { data: QuoteData; ctx: DocContext; rules?: SubsidyRules; focusPage?: PageId }) {
  const wrap = useRef<HTMLDivElement>(null);
  const doc = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [overflow, setOverflow] = useState<string[]>([]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry!.contentRect.width;
      setScale(Math.max(0.28, Math.min(1.1, (w - 24) / A4_PX)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Show the page that belongs to the step being edited.
  useEffect(() => {
    if (!focusPage) return;
    const t = setTimeout(() => {
      doc.current?.querySelector(`.qd-page[data-page="${focusPage}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 60);
    return () => clearTimeout(t);
  }, [focusPage]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const pages = doc.current?.querySelectorAll<HTMLElement>(".qd-page") ?? [];
      const bad: string[] = [];
      pages.forEach((pg) => {
        const body = pg.querySelector<HTMLElement>(".qd-body");
        const over = Boolean(body && body.scrollHeight > body.clientHeight + 2);
        pg.classList.toggle("overflow", over);
        if (over) bad.push(pg.dataset.page ?? "");
      });
      setOverflow(bad);
    });
    return () => cancelAnimationFrame(id);
  }, [data, ctx, scale]);

  return (
    <div ref={wrap} className="relative h-full overflow-auto bg-[oklch(0.9_0.012_255)] dark:bg-[oklch(0.22_0.03_263)]">
      {overflow.length ? (
        <div className="sticky top-2 z-10 mx-auto mt-2 flex w-fit items-center gap-2 rounded-full bg-destructive px-3 py-1 text-xs text-white shadow-pop">
          <AlertTriangle className="size-3.5" />
          Too much content on: {overflow.map((p) => PAGE_LABELS[p as PageId] ?? p).join(", ")}. Shorten the text or remove rows.
        </div>
      ) : null}
      <div ref={doc} className="py-3" style={{ zoom: scale }}>
        <QuoteDocument data={data} ctx={ctx} rules={rules} />
      </div>
    </div>
  );
}
