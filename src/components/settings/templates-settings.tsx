"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, LayoutTemplate, MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { SEGMENT_LABEL } from "@/lib/quote/templates";
import { useAllTemplates, type Template } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Settings → Quote templates: name, default, on/off, order, delete. */
export function TemplatesSettings() {
  const qc = useQueryClient();
  const templates = useAllTemplates();
  const [edit, setEdit] = useState<Template | null>(null);
  const list = templates.data ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: ["quotes", "templates"] });

  async function patch(t: Template, p: Partial<Template>, done?: string) {
    const { error } = await supabaseBrowser().from("quote_templates").update(p).eq("id", t.id);
    if (error) return toast.error(error.message);
    if (done) toast.success(done);
    refresh();
  }
  async function makeDefault(t: Template) {
    const { error } = await supabaseBrowser().rpc("set_default_template", { p_id: t.id });
    if (error) return toast.error(error.message);
    toast.success(`"${t.name}" is now the default for new quotes`);
    refresh();
  }
  async function move(i: number, dir: -1 | 1) {
    const a = list[i];
    const b = list[i + dir];
    if (!a || !b) return;
    // Swap positions; give distinct values if both had the same number.
    const sa = a.sort === b.sort ? b.sort + dir : b.sort;
    const sb = a.sort;
    const db = supabaseBrowser();
    const [r1, r2] = await Promise.all([
      db.from("quote_templates").update({ sort: sa }).eq("id", a.id),
      db.from("quote_templates").update({ sort: sb }).eq("id", b.id),
    ]);
    if (r1.error || r2.error) toast.error((r1.error ?? r2.error)!.message);
    refresh();
  }
  async function remove(t: Template) {
    const ok = await confirm({
      title: `Delete template "${t.name}"?`,
      description: "Quotes already made from it stay exactly as they are. To hide it without deleting, switch it off instead.",
      confirmText: "Delete template",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabaseBrowser().from("quote_templates").delete().eq("id", t.id);
    if (error) return toast.error(error.message);
    toast.success("Template deleted");
    refresh();
  }

  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
        A template is the starting point for a new quote: system, prices, payment terms, wording, design and pages. To make one, open a quote set up the way
        you like and choose <b className="text-foreground">⋯ → Save as template</b>. Changing or deleting a template never changes quotes already made.
      </p>
      {templates.isPending ? (
        <Skeleton className="h-40" />
      ) : templates.isError ? (
        <p className="text-sm text-destructive">Could not load templates: {templates.error.message}</p>
      ) : !list.length ? (
        <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">No templates yet.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
          {list.map((t, i) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2.5">
              <LayoutTemplate className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="truncate">{t.name}</span>
                  {t.is_default ? <ToneBadge color="amber">Default</ToneBadge> : null}
                  <span className="text-xs font-normal text-muted-foreground">{SEGMENT_LABEL[t.segment] ?? t.segment}</span>
                </p>
                {t.description ? <p className="truncate text-xs text-muted-foreground">{t.description}</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <Button variant="ghost" size="icon-xs" disabled={i === 0} onClick={() => void move(i, -1)} aria-label="Move up">
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="icon-xs" disabled={i === list.length - 1} onClick={() => void move(i, 1)} aria-label="Move down">
                  <ArrowDown />
                </Button>
              </div>
              <Switch
                checked={t.active}
                disabled={t.is_default}
                title={t.is_default ? "The default template is always on" : t.active ? "On: shown in New quote" : "Off: hidden in New quote"}
                onCheckedChange={(on) => void patch(t, { active: on }, on ? "Template switched on" : "Template switched off")}
                aria-label="Show in New quote"
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Template actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setEdit(t)}>
                    <Pencil /> Rename
                  </DropdownMenuItem>
                  {!t.is_default ? (
                    <DropdownMenuItem onSelect={() => void makeDefault(t)}>
                      <Star /> Make default
                    </DropdownMenuItem>
                  ) : null}
                  {!t.is_default ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => void remove(t)}>
                        <Trash2 /> Delete
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
      {edit ? <RenameTemplate t={edit} taken={list.filter((x) => x.id !== edit.id).map((x) => x.name.toLowerCase())} onClose={() => setEdit(null)} /> : null}
    </div>
  );
}

function RenameTemplate({ t, taken, onClose }: { t: Template; taken: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(t.name);
  const [description, setDescription] = useState(t.description);
  const [segment, setSegment] = useState(t.segment);
  const [busy, setBusy] = useState(false);
  async function save() {
    const clean = name.trim();
    if (!clean) return toast.error("Give the template a name.");
    if (taken.includes(clean.toLowerCase())) return toast.error("Another template already has this name.");
    setBusy(true);
    const { error } = await supabaseBrowser().from("quote_templates").update({ name: clean, description: description.trim(), segment }).eq("id", t.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Template saved");
    qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
    onClose();
  }
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Rename template">
      <div className="space-y-3 pt-1">
        <div className="space-y-1">
          <Label className="text-xs">Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Short note</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Customer type</Label>
          <Select value={segment} onValueChange={setSegment}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SEGMENT_LABEL).map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button className="w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} Save
        </Button>
      </div>
    </ResponsiveModal>
  );
}
