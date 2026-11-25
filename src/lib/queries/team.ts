"use client";

import { useQuery } from "@tanstack/react-query";

import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Role = Tables<"roles">;
export type Permission = Tables<"permissions">;
export type Member = Tables<"profiles">;

export function useRoles() {
  return useQuery({
    queryKey: ["team", "roles"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("roles").select("*").order("sort").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function usePermissions() {
  return useQuery({
    queryKey: ["team", "permissions"],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("permissions").select("*").order("sort");
      if (error) throw error;
      return data;
    },
  });
}

export function useRolePermissions() {
  return useQuery({
    queryKey: ["team", "role_permissions"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("role_permissions").select("*");
      if (error) throw error;
      return data;
    },
  });
}

export function useMembers() {
  return useQuery({
    queryKey: ["team", "members"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("profiles").select("*").order("active", { ascending: false }).order("full_name");
      if (error) throw error;
      return data;
    },
  });
}

/** Readable starter password: Solar-4821-Sun style. */
export function suggestPassword() {
  const words = ["Sun", "Solar", "Roof", "Panel", "Volt", "Watt", "Light", "Power", "Bright", "Shine"];
  const pick = () => words[Math.floor(Math.random() * words.length)];
  const num = String(1000 + Math.floor(Math.random() * 9000));
  return `${pick()}-${num}-${pick()}`;
}
