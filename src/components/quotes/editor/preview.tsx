"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { QuoteDocument } from "@/components/quote-doc/document";
import type { DocContext } from "@/components/quote-doc/parts";
import type { SubsidyRules } from "@/lib/quote/compute";
import { PAGE_LABELS, type PageId, type QuoteData } from "@/lib/quote/defaults";
import { targetFromClick, type PickTarget } from "./pick";

const A4_PX = (210 / 25.4) * 96; // page width in CSS px

/**
 * The real document, scaled to fit. Pages whose content runs past the bottom get a red outline.
 * With onPick, a click on any block reports what to edit (see ./pick.ts).
 */
export function DocPreview({ data, ctx, rules, focusPage, onPick }: { data: QuoteData; ctx: DocContext; rules?: SubsidyRules; focusPage?: PageId; onPick?: (t: PickTarget) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const doc = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [overflow, setOverflow] = useState<string[]>([]);
  const clickedAt = useRef(0);
  const clicked = useRef<Element | null>(null);
  const lastWidth = useRef(0);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry!.contentRect.width;
      if (w > 0) setScale(Math.max(0.28, Math.min(1.1, (w - 24) / A4_PX)));
      // Phone: coming back from the Edit tab, show the block that was tapped, not the top.
      if (w > 0 && lastWidth.current === 0 && clicked.current?.isConnected) clicked.current.scrollIntoView({ block: "center" });
      lastWidth.current = w;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Show the page that belongs to the step being edited.
  useEffect(() => {
    if (!focusPage) return;
    // Right after a click on the preview the form takes focus: keep showing what was clicked.
    if (Date.now() - clickedAt.current < 1500) return;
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
        // A flex row that shrinks can push its own content out without the page body
        // overflowing (the price table's total row under the EMI block): check that too.
        const total = pg.querySelector<HTMLElement>("tr.total");
        const box = total?.closest<HTMLElement>(".qd-body > div");
        const squeezed = Boolean(total && box && total.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 2);
        const over = Boolean(body && body.scrollHeight > body.clientHeight + 2) || squeezed;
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
      {onPick && !overflow.length ? <p className="mx-auto mt-2 -mb-1 w-fit text-[11px] text-muted-foreground">Tap anything on the page to edit it</p> : null}
      <div
        ref={doc}
        className={onPick ? "qd-pickable py-3" : "py-3"}
        style={{ zoom: scale }}
        onClick={
          onPick
            ? (e) => {
                // Selecting text to copy it is not a click to edit.
                if (window.getSelection()?.toString()) return;
                const t = targetFromClick(e.target as Element);
                if (!t) return;
                clickedAt.current = Date.now();
                clicked.current = e.target as Element;
                onPick(t);
              }
            : undefined
        }
      >
        <QuoteDocument data={data} ctx={ctx} rules={rules} />
      </div>
    </div>
  );
}
