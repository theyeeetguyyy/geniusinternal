import {
  BarChart3,
  CalendarCheck,
  FileText,
  HardHat,
  IndianRupee,
  LayoutDashboard,
  Package,
  PhoneCall,
  Settings,
  Shuffle,
  UserCog,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Visible when the user holds any of these permissions (empty = everyone). */
  any?: string[];
  /** Keyboard shortcut after pressing G (G then L = Leads). */
  key?: string;
  /** Only for people who make calls (not supervisors). */
  callersOnly?: boolean;
};

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Work",
    items: [
      { href: "/", label: "Home", icon: LayoutDashboard, key: "h" },
      { href: "/queue", label: "Call queue", icon: PhoneCall, key: "c", callersOnly: true },
      { href: "/leads", label: "Leads", icon: Users, key: "l" },
      { href: "/tasks", label: "Follow-ups", icon: CalendarCheck, key: "f" },
      { href: "/quotes", label: "Quotes", icon: FileText, any: ["quotes.create", "quotes.view_all"], key: "q" },
      { href: "/work", label: "Allot work", icon: Shuffle, any: ["leads.assign"], key: "w" },
    ],
  },
  {
    group: "Operations",
    items: [
      { href: "/projects", label: "Projects", icon: HardHat, any: ["projects.view", "projects.manage"], key: "p" },
      { href: "/service", label: "Service", icon: Wrench, any: ["service.view", "service.manage"], key: "v" },
      { href: "/inventory", label: "Inventory", icon: Package, any: ["inventory.view", "inventory.manage_products"], key: "i" },
      { href: "/accounts", label: "Accounts", icon: IndianRupee, any: ["accounts.view", "payments.record"], key: "a" },
    ],
  },
  {
    group: "Insights",
    items: [{ href: "/reports", label: "Reports", icon: BarChart3, key: "r" }],
  },
  {
    group: "Admin",
    items: [
      { href: "/team", label: "Team", icon: UserCog, any: ["team.manage", "roles.manage"], key: "t" },
      { href: "/settings", label: "Settings", icon: Settings, any: ["settings.manage"], key: "s" },
    ],
  },
];

/** Is the menu item for this person? (permissions, and call tools only for callers) */
export const navVisible = (i: NavItem, a: { canAny: (...p: string[]) => boolean; profile: { takes_calls: boolean } }) =>
  (!i.any?.length || a.canAny(...i.any)) && (!i.callersOnly || a.profile.takes_calls);

export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
