"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAccess } from "@/lib/access";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/lib/supabase/database.types";

export type Lead = Tables<"leads">;
export type Activity = Tables<"activities">;
export type Task = Tables<"tasks">;

export const LIST_COLUMNS =
  "id, ref, name, phone, area, city, segment, stage_id, status, temperature, monthly_bill, required_kw, expected_value, assigned_to, created_by, next_follow_up_at, last_activity_at, last_call_outcome, call_count, source_id, tags, created_at, updated_at" as const;
export type LeadRow = Pick<Lead, "id" | "ref" | "name" | "phone" | "area" | "city" | "segment" | "stage_id" | "status" | "temperature" | "monthly_bill" | "required_kw" | "expected_value" | "assigned_to" | "created_by" | "next_follow_up_at" | "last_activity_at" | "last_call_outcome" | "call_count" | "source_id" | "tags" | "created_at" | "updated_at">;

export type LeadFilters = {
  q?: string;
  status?: "open" | "won" | "lost" | "all";
  stage?: string;
  owner?: "me" | "all" | string;
  temperature?: "hot" | "warm" | "cold";
  source?: string;
  due?: "overdue" | "today" | "uncalled";
  sort?: "recent" | "followup" | "created" | "name";
};

export const likeSafe = (s: string) => s.toLowerCase().replace(/[%_\\]/g, (m) => `\\${m}`);

export function useLeads(f: LeadFilters) {
  const { userId } = useAccess();
  return useQuery({
    queryKey: ["leads", "list", f, userId],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      let q = supabaseBrowser().from("leads").select(LIST_COLUMNS, { count: "exact" });
      if (f.status && f.status !== "all") q = q.eq("status", f.status);
      if (f.stage) q = q.eq("stage_id", f.stage);
      if (f.owner === "me") q = q.eq("assigned_to", userId);
      else if (f.owner && f.owner !== "all") q = q.eq("assigned_to", f.owner);
      if (f.temperature) q = q.eq("temperature", f.temperature);
      if (f.source) q = q.eq("source_id", f.source);
      if (f.due === "overdue") q = q.lt("next_follow_up_at", new Date().toISOString());
      if (f.due === "today") {
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        q = q.lte("next_follow_up_at", end.toISOString());
      }
      if (f.due === "uncalled") q = q.eq("call_count", 0);
      const text = f.q?.trim();
      if (text) {
        const digits = text.replace(/\D/g, "");
        q = digits.length >= 4 && digits.length === text.replace(/[\s+-]/g, "").length
          ? q.ilike("phone", `%${digits.slice(-10)}%`)
          : q.ilike("search", `%${likeSafe(text)}%`);
      }
      switch (f.sort) {
        case "followup":
          q = q.order("next_follow_up_at", { ascending: true, nullsFirst: false });
          break;
        case "created":
          q = q.order("created_at", { ascending: false });
          break;
        case "name":
          q = q.order("name");
          break;
        default:
          q = q.order("updated_at", { ascending: false });
      }
      const { data, error, count } = await q.limit(500);
      if (error) throw error;
      return { rows: (data ?? []) as LeadRow[], count: count ?? 0 };
    },
  });
}

export function useLead(id: string) {
  return useQuery({
    queryKey: ["leads", "one", id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("leads").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useTimeline(leadId: string) {
  return useQuery({
    queryKey: ["leads", "timeline", leadId],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("activities")
        .select("*")
        .eq("lead_id", leadId)
        .order("occurred_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });
}

export function useLeadTasks(leadId: string) {
  return useQuery({
    queryKey: ["tasks", "lead", leadId],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("tasks")
        .select("*")
        .eq("lead_id", leadId)
        .order("status")
        .order("due_at");
      if (error) throw error;
      return data;
    },
  });
}

/** Invalidate everything that a change to a lead can affect. */
export function useInvalidateLead() {
  const qc = useQueryClient();
  return (leadId?: string) => {
    qc.invalidateQueries({ queryKey: ["leads"] });
    qc.invalidateQueries({ queryKey: ["tasks"] });
    qc.invalidateQueries({ queryKey: ["counts"] });
    qc.invalidateQueries({ queryKey: ["queue"] });
    qc.invalidateQueries({ queryKey: ["home"] });
    if (leadId) qc.invalidateQueries({ queryKey: ["quotes", "lead", leadId] });
  };
}

export type PhoneCheck = {
  exists: boolean;
  phone?: string;
  visible?: boolean;
  id?: string | null;
  name?: string | null;
  owner?: string | null;
  stage?: string | null;
  status?: string;
};

export async function checkPhone(phone: string): Promise<PhoneCheck> {
  const { data, error } = await supabaseBrowser().rpc("check_lead_phone", { p_phone: phone });
  if (error) throw error;
  return data as unknown as PhoneCheck;
}

export function useCreateLead() {
  const invalidate = useInvalidateLead();
  return useMutation({
    mutationFn: async (input: TablesInsert<"leads">) => {
      const { data, error } = await supabaseBrowser().from("leads").insert(input).select("id, name").single();
      if (error) {
        if (error.code === "23505") throw new Error("This phone number is already in the system.");
        throw error;
      }
      return data;
    },
    onSuccess: () => invalidate(),
  });
}

export function useUpdateLead(leadId: string) {
  const invalidate = useInvalidateLead();
  return useMutation({
    mutationFn: async (patch: TablesUpdate<"leads">) => {
      const { error } = await supabaseBrowser().from("leads").update(patch).eq("id", leadId);
      if (error) throw error;
    },
    onSuccess: () => invalidate(leadId),
    onError: (e: Error) => toast.error(e.message),
  });
}

export type LogCallInput = {
  leadId: string;
  outcome: string;
  durationSec?: number | null;
  notes?: string;
  direction?: "outbound" | "inbound";
  stageId?: string | null;
  temperature?: "hot" | "warm" | "cold" | null;
  lostReason?: string | null;
  nextAt?: string | null;
  nextType?: string;
  nextTitle?: string | null;
};

export function useLogCall() {
  const invalidate = useInvalidateLead();
  return useMutation({
    mutationFn: async (i: LogCallInput) => {
      const { data, error } = await supabaseBrowser().rpc("log_call", {
        p_lead_id: i.leadId,
        p_outcome: i.outcome,
        p_duration_sec: i.durationSec ?? undefined,
        p_notes: i.notes || undefined,
        p_direction: i.direction ?? "outbound",
        p_stage_id: i.stageId ?? undefined,
        p_temperature: i.temperature ?? undefined,
        p_lost_reason: i.lostReason ?? undefined,
        p_next_at: i.nextAt ?? undefined,
        p_next_type: i.nextType ?? "call",
        p_next_title: i.nextTitle ?? undefined,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, i) => invalidate(i.leadId),
  });
}

export function useAddActivity() {
  const invalidate = useInvalidateLead();
  return useMutation({
    mutationFn: async (input: TablesInsert<"activities">) => {
      const { error } = await supabaseBrowser().from("activities").insert(input);
      if (error) throw error;
    },
    onSuccess: (_d, i) => invalidate(i.lead_id ?? undefined),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAddTask() {
  const invalidate = useInvalidateLead();
  return useMutation({
    mutationFn: async (input: TablesInsert<"tasks">) => {
      const { error } = await supabaseBrowser().from("tasks").insert(input);
      if (error) throw error;
    },
    onSuccess: (_d, i) => invalidate(i.lead_id ?? undefined),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidateLead();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<"tasks">; leadId?: string | null }) => {
      const { error } = await supabaseBrowser().from("tasks").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => invalidate(v.leadId ?? undefined),
    onError: (e: Error) => toast.error(e.message),
  });
}
