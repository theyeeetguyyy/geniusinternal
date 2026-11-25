"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAccess } from "@/lib/access";
import { NAV } from "./nav";

/** "G then L" jumps to Leads, "N" opens a new lead. Ignored while typing. */
export function KeyboardShortcuts() {
  const router = useRouter();
  const access = useAccess();

  useEffect(() => {
    let gPressedAt = 0;
    const items = NAV.flatMap((g) => g.items).filter((i) => i.key && (!i.any?.length || access.canAny(...i.any)));
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (k === "g") {
        gPressedAt = Date.now();
        return;
      }
      if (Date.now() - gPressedAt < 900) {
        const item = items.find((i) => i.key === k);
        gPressedAt = 0;
        if (item) {
          e.preventDefault();
          router.push(item.href);
        }
        return;
      }
      if (k === "n" && access.can("leads.create")) {
        e.preventDefault();
        router.push("/leads?new=1");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, access]);

  return null;
}
