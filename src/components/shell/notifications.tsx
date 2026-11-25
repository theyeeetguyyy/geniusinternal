"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAccess } from "@/lib/access";
import { relative } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Notification = Tables<"notifications">;
const KEY = ["notifications"] as const;

function useNotifications() {
  const { userId } = useAccess();
  return useQuery({
    queryKey: [...KEY, userId],
    refetchInterval: 120_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw error;
      return data;
    },
  });
}

export function NotificationsBell() {
  const { userId } = useAccess();
  const qc = useQueryClient();
  const { data = [] } = useNotifications();
  const unread = data.filter((n) => !n.read_at).length;

  async function markAll() {
    await supabaseBrowser().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
    qc.invalidateQueries({ queryKey: KEY });
  }
  async function markOne(n: Notification) {
    if (n.read_at) return;
    await supabaseBrowser().from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id);
    qc.invalidateQueries({ queryKey: KEY });
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-9" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
          <Bell className="size-[18px]" />
          {unread ? (
            <span className="tabular absolute top-1 right-1 min-w-4 rounded-full bg-sun px-1 text-[10px] leading-4 font-semibold text-sun-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread ? (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={markAll}>
              <CheckCheck className="size-3.5" /> Mark all read
            </Button>
          ) : null}
        </div>
        <div className="max-h-[60dvh] overflow-y-auto">
          {data.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">You are all caught up.</p>
          ) : (
            data.map((n) => {
              const body = (
                <div className={cn("flex gap-3 px-4 py-3 transition-colors hover:bg-muted/60", !n.read_at && "bg-sun-soft/40")}>
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-sun")} />
                  <div className="min-w-0">
                    <p className="text-sm leading-snug">{n.title}</p>
                    {n.body ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{n.body}</p> : null}
                    <p className="mt-1 text-[11px] text-muted-foreground">{relative(n.created_at)}</p>
                  </div>
                </div>
              );
              return n.link ? (
                <Link key={n.id} href={n.link} onClick={() => markOne(n)} className="block border-b last:border-0">
                  {body}
                </Link>
              ) : (
                <button key={n.id} type="button" onClick={() => markOne(n)} className="block w-full border-b text-left last:border-0">
                  {body}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Live toasts for new notifications (quote opened by customer, lead assigned...). */
export function RealtimeNotifications() {
  const { userId } = useAccess();
  const qc = useQueryClient();

  useEffect(() => {
    const sb = supabaseBrowser();
    const channel = sb
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const n = payload.new as Notification;
          toast(n.title, { description: n.body ?? undefined });
          qc.invalidateQueries({ queryKey: KEY });
          qc.invalidateQueries({ queryKey: ["counts"] });
          if (n.kind === "lead") qc.invalidateQueries({ queryKey: ["leads"] });
        },
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [userId, qc]);

  return null;
}
