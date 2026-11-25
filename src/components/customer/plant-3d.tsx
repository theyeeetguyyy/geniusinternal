"use client";

/* eslint-disable @next/next/no-img-element */
import { Hand, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { Calc } from "@/lib/quote/compute";
import type { QuoteData } from "@/lib/quote/defaults";

export const PIN_ORDER = ["modules", "structure", "pedestal", "la", "inverter", "meter"] as const;

/**
 * Interactive 3D model of the customer's plant. Loads only when scrolled into
 * view (Three.js is heavy); shows the stored render as a poster until then.
 */
export function Plant3D({ q, c, poster, labels }: { q: QuoteData; c: Calc; poster?: string; labels: Record<string, string> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pinRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const viewer = useRef<{ resetView: () => void; dispose: () => void } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "live" | "failed">("idle");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let disposed = false;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry?.isIntersecting || viewer.current || !canvas.current) return;
        io.disconnect();
        setState("loading");
        try {
          const { mountViewer } = await import("@/lib/quote/engine/scene3d.js");
          if (disposed || !canvas.current) return;
          viewer.current = await mountViewer(canvas.current, q, c, {
            onPins: (pins) => {
              for (const id of PIN_ORDER) {
                const node = pinRefs.current[id];
                const p = pins[id];
                if (!node) continue;
                if (p && p.visible) {
                  node.style.opacity = "1";
                  node.style.left = `${p.x}%`;
                  node.style.top = `${p.y}%`;
                } else node.style.opacity = "0";
              }
            },
          });
          if (!disposed) setState("live");
        } catch (e) {
          console.warn("3D failed", e);
          if (!disposed) setState("failed");
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => {
      disposed = true;
      io.disconnect();
      viewer.current?.dispose();
      viewer.current = null;
    };
    // The model is built once per page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div
        ref={wrap}
        className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl bg-gradient-to-b from-[#cfe0f2] to-[#eef3f9] shadow-[0_12px_40px_-12px_rgba(12,26,53,0.35)]"
        onPointerDown={() => setTouched(true)}
      >
        {poster && state !== "live" ? <img src={poster} alt="" className="absolute inset-0 size-full object-cover" /> : null}
        <canvas ref={canvas} className={`absolute inset-0 size-full touch-none transition-opacity duration-700 ${state === "live" ? "opacity-100" : "opacity-0"}`} />
        {PIN_ORDER.map((id, i) => (
          <span
            key={id}
            ref={(n) => {
              pinRefs.current[id] = n;
            }}
            className={`pointer-events-none absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold shadow-md transition-opacity ${i === 0 ? "bg-[#f5a300] text-[#0c1a35]" : "bg-[#0c1a35] text-white"}`}
            style={{ opacity: 0 }}
          >
            {i + 1}
          </span>
        ))}
        {state === "live" && !touched ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
            <span className="flex items-center gap-1.5 rounded-full bg-[#0c1a35]/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
              <Hand className="size-3.5" /> Drag to turn, pinch to zoom
            </span>
          </div>
        ) : null}
        {state === "loading" ? (
          <div className="absolute inset-x-0 bottom-4 flex justify-center">
            <span className="rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-[#0c1a35]">Building your 3D model…</span>
          </div>
        ) : null}
        {state === "live" ? (
          <button
            type="button"
            onClick={() => viewer.current?.resetView()}
            className="absolute right-3 bottom-3 flex size-10 items-center justify-center rounded-full bg-white/90 text-[#0c1a35] shadow"
            aria-label="Reset view"
          >
            <RotateCcw className="size-4" />
          </button>
        ) : null}
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#0c1a35]">Your plant in 3D</span>
      </div>
      <ol className="mt-4 grid grid-cols-1 gap-2 text-sm">
        {PIN_ORDER.map((id, i) =>
          labels[id] ? (
            <li key={id} className="flex items-start gap-2.5">
              <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${i === 0 ? "bg-[#f5a300] text-[#0c1a35]" : "bg-[#0c1a35] text-white"}`}>{i + 1}</span>
              <span className="text-[#33405c]">{labels[id]}</span>
            </li>
          ) : null,
        )}
      </ol>
    </div>
  );
}
