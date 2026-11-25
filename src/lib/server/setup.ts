import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

/** True once any employee account exists (the owner was created). */
export async function isSetupDone(): Promise<boolean> {
  const { count } = await supabaseAdmin().from("profiles").select("id", { count: "exact", head: true });
  return (count ?? 0) > 0;
}
