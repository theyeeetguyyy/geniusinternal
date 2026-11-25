"use client";

import { useQuery } from "@tanstack/react-query";

import { useAccess } from "@/lib/access";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Badges in the sidebar: my overdue follow-ups and what is due in the next hour. */
export function useMyCounts() {
  const { userId } = useAccess();
  return useQuery({
    queryKey: ["counts", userId],
    refetchInterval: 60_000,
    queryFn: async () => {
      const sb = supabaseBrowser();
      const now = new Date();
      const soon = new Date(now.getTime() + 60 * 60_000).toISOString();
      const [overdue, dueNow] = await Promise.all([
        sb.from("tasks").select("id", { count: "exact", head: true })
          .eq("assigned_to", userId).eq("status", "open").lt("due_at", now.toISOString()),
        sb.from("tasks").select("id", { count: "exact", head: true })
          .eq("assigned_to", userId).eq("status", "open").lt("due_at", soon),
      ]);
      return { overdue: overdue.count ?? 0, dueNow: dueNow.count ?? 0 };
    },
  });
}
