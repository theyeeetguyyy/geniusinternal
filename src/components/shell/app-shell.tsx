"use client";

import { LogOut, RefreshCw } from "lucide-react";
import { usePathname } from "next/navigation";

import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { CallSheetHost } from "@/components/calls/call-sheet";
import { ConfirmHost } from "@/components/confirm";
import { AccessProvider, useAccessQuery } from "@/lib/access";
import { AppSidebar } from "./app-sidebar";
import { CommandMenu } from "./command-menu";
import { KeyboardShortcuts } from "./keyboard-shortcuts";
import { MobileNav } from "./mobile-nav";
import { RealtimeNotifications } from "./notifications";
import { Topbar } from "./topbar";

/**
 * Full-screen tools (the quote and template editors) bring their own toolbar:
 * no top bar or phone tab bar, and the page itself never scrolls.
 */
const isFocusRoute = (path: string) => /^\/quotes\/(?!$)[^?#]+/.test(path);

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data, isPending, error, refetch } = useAccessQuery();

  if (isPending) return <ShellSkeleton />;
  if (error)
    return (
      <Centered title="Could not load your account" body={error.message}>
        <Button onClick={() => refetch()}>
          <RefreshCw /> Try again
        </Button>
      </Centered>
    );
  if (!data)
    return (
      <Centered title="Your account is switched off" body="Please contact your admin to get access again.">
        <form action={signOut}>
          <Button variant="outline" type="submit">
            <LogOut /> Sign out
          </Button>
        </form>
      </Centered>
    );

  return (
    <AccessProvider value={data}>
      <SidebarProvider>
        <AppSidebar />
        <Frame>{children}</Frame>
        <CommandMenu />
        <KeyboardShortcuts />
        <RealtimeNotifications />
        <CallSheetHost />
        <ConfirmHost />
      </SidebarProvider>
    </AccessProvider>
  );
}

/** Page area. Rendered only after sign-in has loaded (never while prerendering). */
function Frame({ children }: { children: React.ReactNode }) {
  const focus = isFocusRoute(usePathname());
  return (
    <>
      <SidebarInset className={focus ? "h-dvh min-w-0 overflow-hidden" : "min-w-0"}>
        {focus ? (
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        ) : (
          <>
            <Topbar />
            <div className="flex-1 px-4 pt-3 pb-24 sm:px-5 lg:px-6 lg:pb-8">{children}</div>
          </>
        )}
      </SidebarInset>
      {focus ? null : <MobileNav />}
    </>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-64 shrink-0 bg-sidebar md:block" />
      <div className="flex-1 p-6">
        <Skeleton className="h-9 w-64" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="mt-6 h-80" />
      </div>
    </div>
  );
}

function Centered({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
        <div className="mt-6 flex justify-center">{children}</div>
      </div>
    </div>
  );
}
