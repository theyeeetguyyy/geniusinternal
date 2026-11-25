import "server-only";

import { supabaseServer } from "@/lib/supabase/server";

export class Forbidden extends Error {}

/**
 * Throws unless the signed-in, active user holds the permission.
 * Call this first in every server action that uses the secret key.
 */
export async function requirePerm(perm: string) {
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) throw new Forbidden("Please sign in again.");
  const { data, error } = await supabase.rpc("has_perm", { perm });
  if (error) throw new Error(error.message);
  if (!data) throw new Forbidden("You do not have permission to do this.");
  return { userId, supabase };
}

export async function requireUser() {
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) throw new Forbidden("Please sign in again.");
  const { data: active } = await supabase.rpc("is_active");
  if (!active) throw new Forbidden("Your account is switched off.");
  return { userId, supabase };
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
