"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Crown, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { useMembers, usePermissions, useRolePermissions, useRoles, type Role } from "@/lib/queries/team";
import { supabaseBrowser } from "@/lib/supabase/client";
import { TONE_NAMES, tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export function RolesView() {
  const access = useAccess();
  const roles = useRoles();
  const perms = usePermissions();
  const rolePerms = useRolePermissions();
  const members = useMembers();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = roles.data?.find((r) => r.id === (selectedId ?? roles.data?.[0]?.id));

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of members.data ?? []) if (p.role_id && p.active) m.set(p.role_id, (m.get(p.role_id) ?? 0) + 1);
    return m;
  }, [members.data]);

  if (!access.can("roles.manage")) {
    return <p className="py-20 text-center text-sm text-muted-foreground">You do not have access to roles.</p>;
  }

  async function newRole() {
    const name = `New role ${(roles.data?.length ?? 0) + 1}`;
    const { data, error } = await supabaseBrowser().from("roles").insert({ name, description: "", color: "sky", sort: 50 }).select("id").single();
    if (error) return toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["team", "roles"] });
    setSelectedId(data.id);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/team" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Team
      </Link>
      <PageHeader
        title="Roles and access"
        description="Tick what each role can do. Changes apply to everyone in that role immediately."
        actions={
          <Button size="lg" onClick={() => void newRole()}>
            <Plus /> New role
          </Button>
        }
      />
      {roles.isPending || perms.isPending ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="grid gap-4 md:grid-cols-[240px_1fr]">
          <nav className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {roles.data?.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={cn(
                  "flex min-w-fit items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors md:min-w-0",
                  selected?.id === r.id ? "border-transparent bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                )}
              >
                <span className={cn("size-2 shrink-0 rounded-full", tone(r.color).dot)} />
                <span className="truncate font-medium">{r.name}</span>
                {r.is_owner ? <Crown className="size-3.5 text-sun" /> : null}
                <span className="tabular ml-auto text-xs opacity-70">{counts.get(r.id) ?? 0}</span>
              </button>
            ))}
          </nav>
          {selected ? (
            <RoleEditor
              key={selected.id}
              role={selected}
              memberCount={counts.get(selected.id) ?? 0}
              granted={new Set(rolePerms.data?.filter((x) => x.role_id === selected.id).map((x) => x.permission))}
              onDeleted={() => setSelectedId(null)}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function RoleEditor({ role, granted, memberCount, onDeleted }: { role: Role; granted: Set<string>; memberCount: number; onDeleted: () => void }) {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description);

  const permList = perms.data;
  const modules = useMemo(() => {
    const m = new Map<string, NonNullable<typeof permList>>();
    for (const p of permList ?? []) m.set(p.module, [...(m.get(p.module) ?? []), p]);
    return [...m.entries()];
  }, [permList]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["team"] });
    qc.invalidateQueries({ queryKey: ["access"] });
  };

  async function saveMeta(patch: Partial<Role>) {
    const { error } = await supabaseBrowser().from("roles").update(patch).eq("id", role.id);
    if (error) return toast.error(error.message.includes("duplicate") ? "Another role already has this name." : error.message);
    refresh();
  }

  async function toggle(key: string, on: boolean) {
    // Optimistic update of the matrix.
    qc.setQueryData<{ role_id: string; permission: string }[]>(["team", "role_permissions"], (rows = []) =>
      on ? [...rows, { role_id: role.id, permission: key }] : rows.filter((r) => !(r.role_id === role.id && r.permission === key)),
    );
    const sb = supabaseBrowser();
    const { error } = on
      ? await sb.from("role_permissions").insert({ role_id: role.id, permission: key })
      : await sb.from("role_permissions").delete().eq("role_id", role.id).eq("permission", key);
    if (error) toast.error(error.message);
    refresh();
  }

  async function makeDefault() {
    const sb = supabaseBrowser();
    const { error: e1 } = await sb.from("roles").update({ is_default: false }).eq("is_default", true);
    const { error: e2 } = e1 ? { error: e1 } : await sb.from("roles").update({ is_default: true }).eq("id", role.id);
    if (e2) return toast.error(e2.message);
    toast.success(`${role.name} is now the default role`);
    refresh();
  }

  async function remove() {
    const { error } = await supabaseBrowser().from("roles").delete().eq("id", role.id);
    if (error) return toast.error(error.message);
    toast.success("Role deleted");
    refresh();
    onDeleted();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Role name</Label>
            <Input value={name} disabled={role.is_owner} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== role.name && void saveMeta({ name: name.trim() })} />
          </div>
          <div className="space-y-1.5">
            <Label>Colour</Label>
            <div className="flex flex-wrap gap-1.5">
              {TONE_NAMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-label={t}
                  onClick={() => void saveMeta({ color: t })}
                  className={cn("size-7 rounded-full ring-offset-2 ring-offset-card", tone(t).dot, role.color === t && "ring-2 ring-foreground")}
                />
              ))}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>What this role is for</Label>
            <Textarea
              value={description}
              disabled={role.is_owner}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => description !== role.description && void saveMeta({ description })}
              className="min-h-14"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
          <span className="text-muted-foreground">{memberCount} active {memberCount === 1 ? "person" : "people"}</span>
          {!role.is_owner ? (
            role.is_default ? (
              <span className="rounded-full bg-sun-soft px-2 py-0.5 text-xs font-medium">Default for new employees</span>
            ) : (
              <Button size="sm" variant="outline" onClick={() => void makeDefault()}>
                Make default for new employees
              </Button>
            )
          ) : null}
          {!role.is_owner && !role.is_default ? (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto text-destructive"
              disabled={memberCount > 0}
              title={memberCount > 0 ? "Move people to another role first" : undefined}
              onClick={() => void remove()}
            >
              <Trash2 /> Delete role
            </Button>
          ) : null}
        </div>
      </div>

      {role.is_owner ? (
        <div className="flex items-start gap-3 rounded-xl border bg-sun-soft/50 p-4 text-sm">
          <Crown className="mt-0.5 size-5 shrink-0 text-[oklch(0.55_0.13_65)]" />
          <p>The owner role can do everything, always. It cannot be edited, and the company can never be left without an active owner.</p>
        </div>
      ) : null}

      {modules.map(([module, list]) => (
        <section key={module} className="overflow-hidden rounded-xl border bg-card shadow-card">
          <h3 className="border-b bg-muted/40 px-4 py-2 text-sm font-semibold">{module}</h3>
          <ul className="divide-y">
            {list.map((p) => {
              const on = role.is_owner || granted.has(p.key);
              return (
                <li key={p.key} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{p.label}</p>
                    <p className="text-xs text-muted-foreground">{p.description}</p>
                  </div>
                  <Switch checked={on} disabled={role.is_owner} onCheckedChange={(c) => void toggle(p.key, c)} aria-label={p.label} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
