"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";

import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type Profile = Tables<"profiles">;

export type Access = {
  userId: string;
  profile: Profile;
  preferences: Record<string, unknown>;
  role: { id: string | null; name: string | null; color: string | null; is_owner: boolean };
  permissions: Set<string>;
  isOwner: boolean;
  /** True if the user holds the permission (owners hold everything). */
  can: (perm: string) => boolean;
  /** True if the user holds any of the permissions. */
  canAny: (...perms: string[]) => boolean;
};

type RawAccess = {
  profile: Profile;
  preferences: Record<string, unknown>;
  role: Access["role"];
  permissions: string[];
} | null;

const AccessContext = createContext<Access | null>(null);

export const ACCESS_KEY = ["access"] as const;

export function useAccessQuery() {
  return useQuery({
    queryKey: ACCESS_KEY,
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().rpc("my_access");
      if (error) throw error;
      return data as unknown as RawAccess;
    },
    staleTime: 5 * 60_000,
  });
}

export function AccessProvider({ value, children }: { value: NonNullable<RawAccess>; children: React.ReactNode }) {
  const access = useMemo<Access>(() => {
    const permissions = new Set(value.permissions);
    const isOwner = Boolean(value.role?.is_owner);
    const can = (p: string) => isOwner || permissions.has(p);
    return {
      userId: value.profile.id,
      profile: value.profile,
      preferences: value.preferences ?? {},
      role: value.role,
      permissions,
      isOwner,
      can,
      canAny: (...ps) => ps.some(can),
    };
  }, [value]);
  return <AccessContext.Provider value={access}>{children}</AccessContext.Provider>;
}

export function useAccess(): Access {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error("useAccess must be used inside the app shell.");
  return ctx;
}

/** Renders children only when the user has the permission. */
export function Can({ perm, any, children, fallback = null }: { perm?: string; any?: string[]; children: React.ReactNode; fallback?: React.ReactNode }) {
  const a = useAccess();
  const ok = perm ? a.can(perm) : any ? a.canAny(...any) : true;
  return <>{ok ? children : fallback}</>;
}

export function useRefreshAccess() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ACCESS_KEY });
}
