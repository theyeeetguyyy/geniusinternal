"use client";

import { useQuery } from "@tanstack/react-query";

import { addDays, istToday } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type ServiceSite = Tables<"service_sites">;
export type ServiceVisit = Tables<"service_visits">;
export type ServiceOverview = Tables<"service_sites_overview">;
export type DueVisit = ServiceVisit & {
  site: Pick<ServiceSite, "id" | "customer_name" | "phone" | "address" | "kwp" | "install_date" | "active"> | null;
};

export type ServiceLists = {
  technicians: string[];
  panelBrands: string[];
  inverterBrands: string[];
  visitEveryMonths: number;
  freeVisits: number;
};

export const SERVICE_DEFAULTS: ServiceLists = { technicians: [], panelBrands: [], inverterBrands: [], visitEveryMonths: 6, freeVisits: 10 };

export const VISIT_KINDS: { v: string; l: string }[] = [
  { v: "scheduled", l: "Free service" },
  { v: "amc", l: "AMC visit" },
  { v: "complaint", l: "Complaint" },
  { v: "other", l: "Other visit" },
];
export const kindLabel = (k: string | null | undefined) => VISIT_KINDS.find((x) => x.v === k)?.l ?? "Visit";

/** "Service 3" for free visits, else the kind ("Complaint"). */
export const visitTitle = (v: { kind: string | null; visit_no: number | null }) =>
  v.kind === "scheduled" && v.visit_no ? `Service ${v.visit_no}` : kindLabel(v.kind);

/** Days from today (IST) to an ISO day: negative = late. */
export function daysFromToday(isoDay: string) {
  const a = Date.parse(`${isoDay}T00:00:00Z`);
  const b = Date.parse(`${istToday()}T00:00:00Z`);
  return Math.round((a - b) / 86_400_000);
}

/** "12 days late" · "Today" · "Tomorrow" · "In 5 days" */
export function dueText(isoDay: string) {
  const d = daysFromToday(isoDay);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "1 day late";
  if (d < 0) return `${-d} days late`;
  return `In ${d} days`;
}

export function useServiceLists() {
  return useQuery({
    queryKey: ["service", "lists"],
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<ServiceLists> => {
      const { data, error } = await supabaseBrowser().from("app_settings").select("value").eq("key", "service").maybeSingle();
      if (error) throw error;
      const v = (data?.value ?? {}) as Partial<ServiceLists>;
      return {
        technicians: Array.isArray(v.technicians) ? v.technicians : [],
        panelBrands: Array.isArray(v.panelBrands) ? v.panelBrands : [],
        inverterBrands: Array.isArray(v.inverterBrands) ? v.inverterBrands : [],
        visitEveryMonths: Number(v.visitEveryMonths) || 6,
        freeVisits: v.freeVisits == null ? 10 : Number(v.freeVisits),
      };
    },
  });
}

/** Every plant with its next visit and counts (one row per plant). */
export function useServiceOverview() {
  return useQuery({
    queryKey: ["service", "overview"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("service_sites_overview").select("*").order("customer_name").limit(5000);
      if (error) throw error;
      return data;
    },
  });
}

/** Pending visits due up to `days` from today, overdue ones included. */
export function useDueVisits(days: number) {
  return useQuery({
    queryKey: ["service", "due", days],
    queryFn: async () => {
      const until = addDays(istToday(), days);
      const { data, error } = await supabaseBrowser()
        .from("service_visits")
        .select("*, site:service_sites!inner(id, customer_name, phone, address, kwp, install_date, active)")
        .eq("status", "pending")
        .eq("site.active", true)
        .lte("due_date", until)
        .order("due_date")
        .limit(2000);
      if (error) throw error;
      return data as DueVisit[];
    },
  });
}

/** Visits done in a date range (for the "done this month" figure). */
export function useDoneCount(fromIso: string) {
  return useQuery({
    queryKey: ["service", "done-count", fromIso],
    queryFn: async () => {
      const { count, error } = await supabaseBrowser().from("service_visits").select("id", { count: "exact", head: true }).eq("status", "done").gte("done_date", fromIso);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function useServiceSite(id: string) {
  return useQuery({
    queryKey: ["service", "site", id],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("service_sites").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useSiteVisits(siteId: string) {
  return useQuery({
    queryKey: ["service", "visits", siteId],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("service_visits").select("*").eq("site_id", siteId).order("due_date").order("visit_no", { nullsFirst: false });
      if (error) throw error;
      return data;
    },
  });
}

/** Plants already made from a project (to show "Open service" instead of "Add to service"). */
export function useProjectServiceSite(projectId: string) {
  return useQuery({
    queryKey: ["service", "by-project", projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("service_sites").select("id").eq("project_id", projectId).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
