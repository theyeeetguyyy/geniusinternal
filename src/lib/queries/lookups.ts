"use client";

import { useQuery } from "@tanstack/react-query";

import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

const LONG = 10 * 60_000;

export type Stage = Tables<"pipeline_stages">;
export type Outcome = Tables<"call_outcomes">;
export type Source = Tables<"lead_sources">;
export type LostReason = Tables<"lost_reasons">;
export type PersonLite = Pick<Tables<"profiles">, "id" | "full_name" | "employee_code" | "avatar_url" | "active" | "role_id" | "phone" | "email" | "targets" | "takes_calls">;

export function useStages() {
  return useQuery({
    queryKey: ["lookup", "stages"],
    staleTime: LONG,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("pipeline_stages").select("*").eq("active", true).order("sort");
      if (error) throw error;
      return data;
    },
  });
}

export function useOutcomes() {
  return useQuery({
    queryKey: ["lookup", "outcomes"],
    staleTime: LONG,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("call_outcomes").select("*").eq("active", true).order("sort");
      if (error) throw error;
      return data;
    },
  });
}

export function useSources() {
  return useQuery({
    queryKey: ["lookup", "sources"],
    staleTime: LONG,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("lead_sources").select("*").eq("active", true).order("sort");
      if (error) throw error;
      return data;
    },
  });
}

export function useLostReasons() {
  return useQuery({
    queryKey: ["lookup", "lost_reasons"],
    staleTime: LONG,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("lost_reasons").select("*").eq("active", true).order("sort");
      if (error) throw error;
      return data;
    },
  });
}

/** Everyone in the company (names for owners, assignment pickers). */
export function usePeople() {
  return useQuery({
    queryKey: ["lookup", "people"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("profiles")
        .select("id, full_name, employee_code, avatar_url, active, role_id, phone, email, targets, takes_calls")
        .order("full_name");
      if (error) throw error;
      return data as PersonLite[];
    },
  });
}

export function usePeopleMap() {
  const q = usePeople();
  const map = new Map((q.data ?? []).map((p) => [p.id, p]));
  return { ...q, map };
}

/** Company settings by key: company, bank, targets, crm, subsidy. */
export function useSetting<T = Record<string, unknown>>(key: string) {
  return useQuery({
    queryKey: ["setting", key],
    staleTime: LONG,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("app_settings").select("value").eq("key", key).maybeSingle();
      if (error) throw error;
      return (data?.value ?? {}) as T;
    },
  });
}

export type CrmSettings = {
  workingHours?: { start: string; end: string; days: number[] };
  defaultFollowUpHours?: number;
  whatsappTemplates?: { id: string; label: string; text: string }[];
};

export type Targets = {
  callsPerDay?: number;
  connectedPerDay?: number;
  positivePerDay?: number;
  quotesPerWeek?: number;
  maxOverdueFollowUps?: number;
  reportDueTime?: string;
  firstCallWithinMinutes?: number;
};
