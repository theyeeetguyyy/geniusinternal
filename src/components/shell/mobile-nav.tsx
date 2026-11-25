"use client";

import { CalendarCheck, FileText, LayoutDashboard, Menu, PhoneCall, Shuffle, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useSidebar } from "@/components/ui/sidebar";
import { useAccess } from "@/lib/access";
import { useMyCounts } from "@/lib/queries/counts";
import { cn } from "@/lib/utils";
import { isActive } from "./nav";

const CALLER_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/queue", label: "Call", icon: PhoneCall },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/tasks", label: "Follow-ups", icon: CalendarCheck },
];
const SUPERVISOR_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/work", label: "Allot", icon: Shuffle },
  { href: "/quotes", label: "Quotes", icon: FileText },
];

/** Bottom tab bar on phones: thumb reach for the four things callers do all day. */
export function MobileNav() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const counts = useMyCounts();
  const access = useAccess();
  const TABS = access.profile.takes_calls || !access.can("leads.assign") ? CALLER_TABS : SUPERVISOR_TABS;

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur md:hidden">
      <div className="grid grid-cols-5">
        {TABS.map((t) => {
          const active = isActive(pathname, t.href);
          const badge = t.href === "/tasks" ? counts.data?.overdue : t.href === "/queue" ? counts.data?.dueNow : 0;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-sun-soft")}>
                <t.icon className={cn("size-[19px]", active && "text-[oklch(0.5_0.13_65)] dark:text-sun")} />
              </span>
              {t.label}
              {badge ? (
                <span className="tabular absolute top-1 right-[22%] min-w-4 rounded-full bg-destructive px-1 text-[10px] leading-4 text-white">
                  {badge > 99 ? "99+" : badge}
                </span>
              ) : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground"
        >
          <span className="flex h-7 w-12 items-center justify-center">
            <Menu className="size-[19px]" />
          </span>
          More
        </button>
      </div>
    </nav>
  );
}
