"use client";

import { useQuery } from "@tanstack/react-query";

import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Project = Tables<"projects">;
export type ProjectStage = Tables<"project_stages">;
export type Payment = Tables<"payments">;

export function useProjectStages() {
  return useQuery({
    queryKey: ["projects", "stages"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("project_stages").select("*").eq("active", true).order("sort");
      if (error) throw error;
      return data;
    },
  });
}

export function useProjects(status: string) {
  return useQuery({
    queryKey: ["projects", "list", status],
    queryFn: async () => {
      let q = supabaseBrowser().from("projects").select("*").order("updated_at", { ascending: false }).limit(300);
      if (status !== "all") q = q.eq("status", status);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

/** Money received per project (only rows the person may see). */
export function useReceived() {
  return useQuery({
    queryKey: ["projects", "received"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("payments").select("project_id, amount");
      if (error) throw error;
      const m = new Map<string, number>();
      for (const p of data ?? []) if (p.project_id) m.set(p.project_id, (m.get(p.project_id) ?? 0) + Number(p.amount));
      return m;
    },
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: ["projects", "one", id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("projects").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export const PAYMENT_MODES = [
  { v: "upi", l: "UPI" },
  { v: "neft", l: "NEFT" },
  { v: "rtgs", l: "RTGS" },
  { v: "imps", l: "IMPS" },
  { v: "cash", l: "Cash" },
  { v: "cheque", l: "Cheque" },
  { v: "card", l: "Card" },
  { v: "loan", l: "Bank loan" },
  { v: "subsidy", l: "Subsidy" },
  { v: "other", l: "Other" },
];
