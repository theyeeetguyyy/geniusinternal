"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, MessageCircle, MoreHorizontal, Pencil, Plus, Power, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { changeEmail, createEmployee, resetPassword, setActive } from "@/app/(app)/team/actions";
import { ToneBadge } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { PersonAvatar } from "@/components/person-avatar";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useAccess } from "@/lib/access";
import { phoneDisplay, relative } from "@/lib/format";
import { useSetting, type Targets } from "@/lib/queries/lookups";
import { suggestPassword, useMembers, useRoles, type Member } from "@/lib/queries/team";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function TeamView() {
  const access = useAccess();
  const members = useMembers();
  const roles = useRoles();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [resetFor, setResetFor] = useState<Member | null>(null);
  const qc = useQueryClient();

  const roleOf = (m: Member) => roles.data?.find((r) => r.id === m.role_id);

  async function toggleActive(m: Member) {
    const r = await setActive(m.id, !m.active);
    if (!r.ok) return toast.error(r.error);
    toast.success(m.active ? `${m.full_name} switched off` : `${m.full_name} switched on`);
    qc.invalidateQueries({ queryKey: ["team"] });
    qc.invalidateQueries({ queryKey: ["lookup", "people"] });
  }

  const active = members.data?.filter((m) => m.active) ?? [];
  const inactive = members.data?.filter((m) => !m.active) ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Team"
        description={`${active.length} active ${active.length === 1 ? "person" : "people"}`}
        actions={
          <>
            {access.can("roles.manage") ? (
              <Button variant="outline" size="lg" asChild>
                <Link href="/team/roles">
                  <ShieldCheck /> Roles and access
                </Link>
              </Button>
            ) : null}
            {access.can("team.manage") ? (
              <Button size="lg" onClick={() => setAdding(true)}>
                <UserPlus /> Add employee
              </Button>
            ) : null}
          </>
        }
      />

      {members.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-card">
          {[...active, ...inactive].map((m) => {
            const role = roleOf(m);
            return (
              <div key={m.id} className={cn("flex items-center gap-3 border-b p-3 last:border-0 sm:px-4", !m.active && "opacity-55")}>
                <PersonAvatar name={m.full_name} src={m.avatar_url} className="size-10 text-sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{m.full_name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{m.employee_code}</span>
                    {m.id === access.userId ? <span className="text-xs text-muted-foreground">(you)</span> : null}
                    {!m.active ? <ToneBadge color="red">Switched off</ToneBadge> : null}
                    {m.active && m.takes_calls ? <ToneBadge color="green">Takes calls</ToneBadge> : null}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    {[m.designation, m.phone ? phoneDisplay(m.phone) : null, m.email && !m.email.startsWith("staff-") ? m.email : null]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  {role ? <ToneBadge color={role.color}>{role.name}</ToneBadge> : <span className="text-xs text-muted-foreground">No role</span>}
                  <p className="mt-1 text-xs text-muted-foreground">Joined {m.joined_on ? relative(m.joined_on) : "—"}</p>
                </div>
                {access.can("team.manage") ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Actions for ${m.full_name}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing(m)}>
                        <Pencil /> Edit details and targets
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setResetFor(m)}>
                        <KeyRound /> Reset password
                      </DropdownMenuItem>
                      {m.id !== access.userId ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant={m.active ? "destructive" : "default"} onSelect={() => void toggleActive(m)}>
                            <Power /> {m.active ? "Switch off access" : "Switch on access"}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <AddEmployee open={adding} onOpenChange={setAdding} />
      {editing ? <EditEmployee member={editing} onClose={() => setEditing(null)} /> : null}
      {resetFor ? <ResetPassword member={resetFor} onClose={() => setResetFor(null)} /> : null}
    </div>
  );
}

function Credentials({ name, code, password }: { name: string; code: string; password: string }) {
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const text = `Genius OS login for ${name}\nOpen: ${url}/login\nEmployee ID: ${code}\nPassword: ${password}\nPlease change the password after signing in (menu at bottom left > Change password).`;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-muted/40 p-4 font-mono text-sm leading-relaxed">
        <p>Employee ID: <strong>{code}</strong></p>
        <p>Password: <strong>{password}</strong></p>
        <p className="mt-1 text-xs text-muted-foreground">{url}/login</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          onClick={() => {
            void navigator.clipboard.writeText(text);
            toast.success("Copied");
          }}
        >
          <Copy /> Copy
        </Button>
        <Button variant="outline" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener")}>
          <MessageCircle className="text-[#1fa855]" /> WhatsApp
        </Button>
      </div>
    </div>
  );
}

function AddEmployee({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const roles = useRoles();
  const qc = useQueryClient();
  const [form, setForm] = useState(() => ({ fullName: "", phone: "", email: "", roleId: "", designation: "", password: suggestPassword() }));
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ code: string; name: string; password: string } | null>(null);
  const roleId = form.roleId || roles.data?.find((r) => r.is_default)?.id || "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await createEmployee({ ...form, roleId, email: form.email || undefined, phone: form.phone || undefined });
    setBusy(false);
    if (!r.ok) return toast.error(r.error);
    setCreated({ code: r.data!.code, name: form.fullName, password: form.password });
    qc.invalidateQueries({ queryKey: ["team"] });
    qc.invalidateQueries({ queryKey: ["lookup", "people"] });
  }

  function close(o: boolean) {
    onOpenChange(o);
    if (!o) {
      setCreated(null);
      setForm({ fullName: "", phone: "", email: "", roleId: "", designation: "", password: suggestPassword() });
    }
  }

  return (
    <ResponsiveModal open={open} onOpenChange={close} title={created ? `${created.name} can sign in now` : "Add employee"} description={created ? "Share these details with them. The password is shown only once." : "They sign in with the employee ID and this password."}>
      {created ? (
        <div className="pt-1">
          <Credentials name={created.name} code={created.code} password={created.password} />
          <Button className="mt-4 w-full" onClick={() => close(false)}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="ae-name">Full name</Label>
            <Input id="ae-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ae-phone">Mobile</Label>
              <Input id="ae-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ae-des">Job title</Label>
              <Input id="ae-des" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Sales executive" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ae-email">Email (optional)</Label>
            <Input id="ae-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Leave empty if they have none" />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={roleId} onValueChange={(v) => setForm({ ...form, roleId: v })}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a role" />
              </SelectTrigger>
              <SelectContent>
                {roles.data?.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                    <span className="ml-1 text-xs text-muted-foreground">{r.description}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ae-pw">Starting password</Label>
            <div className="flex gap-2">
              <Input id="ae-pw" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="font-mono" />
              <Button type="button" variant="outline" onClick={() => setForm({ ...form, password: suggestPassword() })}>
                New
              </Button>
            </div>
          </div>
          <Button type="submit" className="h-11 w-full" disabled={busy || !form.fullName.trim() || !roleId}>
            {busy ? <Spinner /> : <Plus />} Create login
          </Button>
        </form>
      )}
    </ResponsiveModal>
  );
}

function ResetPassword({ member, onClose }: { member: Member; onClose: () => void }) {
  const [password, setPassword] = useState(() => suggestPassword());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setBusy(true);
    const r = await resetPassword(member.id, password);
    setBusy(false);
    if (!r.ok) return toast.error(r.error);
    setDone(true);
  }

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={`Reset password for ${member.full_name}`} description={done ? "Share the new details with them." : "Their old password stops working."}>
      {done ? (
        <div className="pt-1">
          <Credentials name={member.full_name} code={member.employee_code ?? ""} password={password} />
          <Button className="mt-4 w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <div className="flex gap-2">
            <Input value={password} onChange={(e) => setPassword(e.target.value)} className="font-mono" />
            <Button type="button" variant="outline" onClick={() => setPassword(suggestPassword())}>
              New
            </Button>
          </div>
          <Button className="w-full" onClick={() => void submit()} disabled={busy || password.length < 8}>
            {busy ? <Spinner /> : <KeyRound />} Set new password
          </Button>
        </div>
      )}
    </ResponsiveModal>
  );
}

function EditEmployee({ member, onClose }: { member: Member; onClose: () => void }) {
  const roles = useRoles();
  const access = useAccess();
  const defaults = useSetting<Targets>("targets");
  const qc = useQueryClient();
  const t = (member.targets ?? {}) as Targets;
  const [form, setForm] = useState({
    full_name: member.full_name,
    phone: member.phone ?? "",
    email: member.email?.startsWith("staff-") ? "" : member.email ?? "",
    designation: member.designation ?? "",
    department: member.department ?? "",
    role_id: member.role_id ?? "",
    takes_calls: member.takes_calls,
    callsPerDay: t.callsPerDay?.toString() ?? "",
    connectedPerDay: t.connectedPerDay?.toString() ?? "",
    quotesPerWeek: t.quotesPerWeek?.toString() ?? "",
  });
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const targets: Targets = {};
    if (form.callsPerDay) targets.callsPerDay = Number(form.callsPerDay);
    if (form.connectedPerDay) targets.connectedPerDay = Number(form.connectedPerDay);
    if (form.quotesPerWeek) targets.quotesPerWeek = Number(form.quotesPerWeek);
    const { error } = await supabaseBrowser()
      .from("profiles")
      .update({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        designation: form.designation.trim() || null,
        department: form.department.trim() || null,
        role_id: form.role_id || null,
        takes_calls: form.takes_calls,
        targets,
      })
      .eq("id", member.id);
    if (error) {
      setBusy(false);
      return toast.error(error.message);
    }
    const currentEmail = member.email?.startsWith("staff-") ? "" : member.email ?? "";
    if (form.email.trim() && form.email.trim().toLowerCase() !== currentEmail) {
      const r = await changeEmail(member.id, form.email);
      if (!r.ok) toast.error(r.error);
    }
    setBusy(false);
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["team"] });
    qc.invalidateQueries({ queryKey: ["lookup", "people"] });
    if (member.id === access.userId) qc.invalidateQueries({ queryKey: ["access"] });
    onClose();
  }

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={`Edit ${member.full_name}`} description={`Employee ID ${member.employee_code}`}>
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Full name" value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} span />
          <Field label="Mobile" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          <Field label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Field label="Job title" value={form.designation} onChange={(v) => setForm({ ...form, designation: v })} />
          <Field label="Department" value={form.department} onChange={(v) => setForm({ ...form, department: v })} />
        </div>
        <div className="space-y-1.5">
          <Label>Role</Label>
          <Select value={form.role_id} onValueChange={(v) => setForm({ ...form, role_id: v })}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="No role" />
            </SelectTrigger>
            <SelectContent>
              {roles.data?.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
          <span>
            <span className="text-sm">Takes calls</span>
            <span className="block text-[11px] text-muted-foreground">On for callers. Off for supervisors: no call queue, not judged on call targets.</span>
          </span>
          <Switch checked={form.takes_calls} onCheckedChange={(c) => setForm({ ...form, takes_calls: c })} />
        </label>
        <div>
          <p className="eyebrow mb-1.5">Targets (empty = company default)</p>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Calls / day" value={form.callsPerDay} onChange={(v) => setForm({ ...form, callsPerDay: v.replace(/\D/g, "") })} placeholder={String(defaults.data?.callsPerDay ?? "")} />
            <Field label="Picked up / day" value={form.connectedPerDay} onChange={(v) => setForm({ ...form, connectedPerDay: v.replace(/\D/g, "") })} placeholder={String(defaults.data?.connectedPerDay ?? "")} />
            <Field label="Quotes / week" value={form.quotesPerWeek} onChange={(v) => setForm({ ...form, quotesPerWeek: v.replace(/\D/g, "") })} placeholder={String(defaults.data?.quotesPerWeek ?? "")} />
          </div>
        </div>
        <Button className="h-11 w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Save changes
        </Button>
      </div>
    </ResponsiveModal>
  );
}

function Field({ label, value, onChange, placeholder, span }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; span?: boolean }) {
  return (
    <div className={cn("space-y-1", span && "col-span-2")}>
      <Label className="text-xs">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
