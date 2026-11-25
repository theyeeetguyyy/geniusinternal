"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAccess } from "@/lib/access";
import { cn } from "@/lib/utils";

export type ModuleTab = { href: string; label: string; any?: string[]; exact?: boolean };

/** Sub-pages of a module (e.g. Inventory: Products · Stock · Suppliers · Purchases · Setup). */
export function ModuleTabs({ tabs }: { tabs: ModuleTab[] }) {
  const pathname = usePathname();
  const access = useAccess();
  const visible = tabs.filter((t) => !t.any?.length || access.canAny(...t.any));
  return (
    <nav className="-mx-4 mb-4 overflow-x-auto border-b px-4 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6">
      <div className="flex gap-1">
        {visible.map((t) => {
          const active = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "relative px-3 py-2 text-sm whitespace-nowrap transition-colors",
                active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {active ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-sun" /> : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
