"use client";

import { FilePlus2, Plus, Search, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAccess } from "@/lib/access";
import { openCommandMenu } from "./command-menu";
import { NotificationsBell } from "./notifications";

export function Topbar() {
  const router = useRouter();
  const access = useAccess();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4">
      <SidebarTrigger className="hidden md:inline-flex" />
      <Link href="/" className="flex items-center gap-2 md:hidden" aria-label="Home">
        <Image src="/brand/mark.png" alt="" width={28} height={28} className="size-7" />
        <span className="text-[15px] font-semibold tracking-tight">Genius OS</span>
      </Link>

      <button
        type="button"
        onClick={openCommandMenu}
        className="ml-auto flex h-9 items-center gap-2 rounded-lg border bg-card px-2.5 text-sm text-muted-foreground shadow-card transition-colors hover:text-foreground md:ml-2 md:w-80"
      >
        <Search className="size-4" />
        <span className="hidden md:inline">Search leads, quotes, products…</span>
        <Kbd className="ml-auto hidden md:inline-flex">Ctrl K</Kbd>
      </button>

      <div className="ml-auto hidden items-center gap-1 md:flex">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-9">
              <Plus /> New
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {access.can("leads.create") ? (
              <DropdownMenuItem onSelect={() => router.push("/leads?new=1")}>
                <UserPlus /> Lead <DropdownMenuShortcut>N</DropdownMenuShortcut>
              </DropdownMenuItem>
            ) : null}
            {access.can("quotes.create") ? (
              <DropdownMenuItem onSelect={() => router.push("/quotes?new=1")}>
                <FilePlus2 /> Quote
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <NotificationsBell />
    </header>
  );
}
