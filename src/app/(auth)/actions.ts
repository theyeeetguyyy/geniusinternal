"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: boolean } | undefined;

/** Only same-site relative paths, never "//evil.com". */
function safeNext(raw: string) {
  return raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : "/";
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/"));
  if (!identifier || !password) return { error: "Enter your email or employee ID, and your password." };

  let email = identifier.toLowerCase();
  if (!email.includes("@")) {
    // Employee ID (e.g. GS-002) -> email. Same answer for unknown IDs and wrong passwords.
    const { data } = await supabaseAdmin()
      .from("profiles")
      .select("email, active")
      .eq("employee_code", identifier.toUpperCase())
      .maybeSingle();
    if (!data?.email || !data.active) return { error: "Wrong ID or password." };
    email = data.email;
  }

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/invalid login/i.test(error.message)) return { error: "Wrong ID or password." };
    if (/rate limit/i.test(error.message)) return { error: "Too many attempts. Wait a minute and try again." };
    return { error: error.message };
  }

  const { data: access } = await supabase.rpc("my_access");
  if (!access) {
    await supabase.auth.signOut();
    return { error: "This account is switched off. Please contact your admin." };
  }
  redirect(next);
}

const setupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  email: z.email("Enter a valid email.").transform((v) => v.toLowerCase()),
  phone: z.string().trim().optional(),
  password: z.string().min(8, "Use at least 8 characters."),
});

/** First run only: creates the owner account. Refuses once anyone exists. */
export async function setupOwner(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = setupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };

  const admin = supabaseAdmin();
  const { count, error: countError } = await admin.from("profiles").select("id", { count: "exact", head: true });
  if (countError) return { error: countError.message };
  if ((count ?? 0) > 0) return { error: "Setup is already complete. Ask your admin to create your account." };

  const { fullName, email, phone, password } = parsed.data;
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone: phone ?? "" },
  });
  if (error) return { error: error.message };

  const supabase = await supabaseServer();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) return { error: signInError.message };
  redirect("/");
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}
