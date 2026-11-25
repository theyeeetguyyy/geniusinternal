"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAccess } from "@/lib/access";
import { useMyCounts } from "@/lib/queries/counts";
import { NAV, isActive } from "./nav";
import { UserMenu } from "./user-menu";

export function AppSidebar() {
  const pathname = usePathname();
  const access = useAccess();
  const { setOpenMobile } = useSidebar();
  const counts = useMyCounts();

  const badge = (href: string) => {
    if (href === "/tasks") return counts.data?.overdue || null;
    if (href === "/queue") return counts.data?.dueNow || null;
    return null;
  };

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="px-3 pt-4 pb-2">
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden rounded-md px-1 py-1" onClick={() => setOpenMobile(false)}>
          <Image src="/brand/mark.png" alt="" width={32} height={32} className="size-8 shrink-0" priority />
          <span className="flex flex-col leading-none group-data-[collapsible=icon]:hidden">
            <span className="text-[15px] font-semibold tracking-tight text-sidebar-accent-foreground">Genius OS</span>
            <span className="mt-1 text-[11px] text-sidebar-foreground/60">Genius Solar Services</span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="scrollbar-thin">
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.any?.length || access.canAny(...i.any));
          if (!items.length) return null;
          return (
            <SidebarGroup key={group.group}>
              <SidebarGroupLabel className="text-sidebar-foreground/45">{group.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const active = isActive(pathname, item.href);
                    const b = badge(item.href);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.label}
                          className="data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground data-[active=true]:[&>svg]:text-sidebar-primary"
                        >
                          <Link href={item.href} onClick={() => setOpenMobile(false)}>
                            <item.icon />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                        {b ? (
                          <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground tabular text-[11px] font-semibold">
                            {b > 99 ? "99+" : b}
                          </SidebarMenuBadge>
                        ) : null}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarFooter className="p-2">
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
