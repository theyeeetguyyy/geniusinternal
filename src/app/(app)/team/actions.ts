"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { requirePerm, run, type ActionResult } from "@/lib/server/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";

const employeeSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the full name."),
  phone: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email or leave it empty."),
  roleId: z.uuid("Choose a role."),
  designation: z.string().trim().optional(),
  department: z.string().trim().optional(),
  password: z.string().min(8, "Password needs at least 8 characters."),
});

export type NewEmployee = z.input<typeof employeeSchema>;

/** Creates the login and the profile. Returns the employee ID to share. */
export async function createEmployee(input: NewEmployee): Promise<ActionResult<{ id: string; code: string; email: string }>> {
  return run(async () => {
    await requirePerm("team.manage");
    const v = employeeSchema.parse(input);
    const admin = supabaseAdmin();

    // Only owners may create another owner.
    const { data: role } = await admin.from("roles").select("is_owner").eq("id", v.roleId).single();
    if (role?.is_owner) await requirePerm("roles.manage");

    // People without email get a private placeholder; they sign in with their employee ID.
    // No mail is ever sent to these (accounts are pre-confirmed, signups are off).
    const email = v.email || `staff-${randomUUID().slice(0, 12)}@geniussolarservices.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: v.password,
      email_confirm: true,
      user_metadata: {
        full_name: v.fullName,
        phone: v.phone ?? "",
        role_id: v.roleId,
        designation: v.designation ?? "",
        department: v.department ?? "",
      },
    });
    if (error) throw new Error(error.message.includes("already been registered") ? "This email already has an account." : error.message);
    const { data: profile, error: pErr } = await admin.from("profiles").select("employee_code").eq("id", data.user.id).single();
    if (pErr) throw new Error(pErr.message);
    return { id: data.user.id, code: profile.employee_code ?? "", email };
  });
}

export async function resetPassword(userId: string, password: string): Promise<ActionResult> {
  return run(async () => {
    await requirePerm("team.manage");
    if (password.length < 8) throw new Error("Password needs at least 8 characters.");
    const admin = supabaseAdmin();
    const { data: target } = await admin.from("profiles").select("role_id, roles(is_owner)").eq("id", userId).single();
    const isOwner = (target?.roles as { is_owner: boolean } | null)?.is_owner;
    if (isOwner) await requirePerm("roles.manage");
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new Error(error.message);
    return undefined;
  });
}

/** Switch a person off (or on). Off = cannot sign in, and the database refuses them. */
export async function setActive(userId: string, active: boolean): Promise<ActionResult> {
  return run(async () => {
    const { userId: me, supabase } = await requirePerm("team.manage");
    if (userId === me && !active) throw new Error("You cannot switch off your own account.");
    // Profile update runs as the caller, so the owner safety triggers apply.
    const { error } = await supabase.from("profiles").update({ active }).eq("id", userId);
    if (error) throw new Error(error.message);
    const { error: banErr } = await supabaseAdmin().auth.admin.updateUserById(userId, {
      ban_duration: active ? "none" : "876000h",
    });
    if (banErr) throw new Error(banErr.message);
    return undefined;
  });
}

export async function changeEmail(userId: string, email: string): Promise<ActionResult> {
  return run(async () => {
    const { supabase } = await requirePerm("team.manage");
    const e = z.email().parse(email.trim().toLowerCase());
    const { error } = await supabaseAdmin().auth.admin.updateUserById(userId, { email: e, email_confirm: true });
    if (error) throw new Error(error.message);
    const { error: pErr } = await supabase.from("profiles").update({ email: e }).eq("id", userId);
    if (pErr) throw new Error(pErr.message);
    return undefined;
  });
}
