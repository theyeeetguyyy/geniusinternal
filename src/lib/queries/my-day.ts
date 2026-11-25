"use client";

import { useQuery } from "@tanstack/react-query";

import { useAccess } from "@/lib/access";
import { istToday } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type PerfRow = Database["public"]["Functions"]["team_performance"]["Returns"][number];

/** Team (or own) performance for a date range. Team rows need reports.view_team. */
export function usePerformance(from: string, to: string, opts: { enabled?: boolean } = {}) {
  const { userId } = useAccess();
  return useQuery({
    queryKey: ["home", "perf", from, to, userId],
    enabled: opts.enabled ?? true,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().rpc("team_performance", { p_from: from, p_to: to });
      if (error) throw error;
      return data;
    },
  });
}

/** My numbers today. */
export function useMyToday() {
  const { userId } = useAccess();
  const today = istToday();
  const q = usePerformance(today, today);
  return { ...q, me: q.data?.find((r) => r.user_id === userId) };
}
