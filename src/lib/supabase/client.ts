import { createBrowserClient } from "@supabase/ssr";

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

export type TypedClient = ReturnType<typeof createBrowserClient<Database>>;

/** Browser client. @supabase/ssr keeps one instance per tab. Session lives in cookies. */
export function supabaseBrowser(): TypedClient {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
