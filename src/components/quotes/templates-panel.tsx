"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Copy, EyeOff, FilePlus2, LayoutTemplate, MoreHorizontal, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/lib/access";
import { inrShort } from "@/lib/format";
import { resolveQuote } from "@/lib/quote/defaults";
import { SEGMENT_LABEL, templateFromQuote } from "@/lib/quote/templates";
import { useAllTemplates, type Template } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { NewQuoteDialog } from "./new-quote-dialog";

/** What a template gives a new quote, in one line. */
function summary(t: Template) {
  const d = resolveQuote(t.data, {});
  const list = (d.pricing.priceList ?? []).filter((r) => r.kw > 0 && r.price > 0).sort((a, b) => a.kw - b.kw);
  const price = list.length
    ? `Price list ${list[0]!.kw}–${list[list.length - 1]!.kw} kW`
    : Number(d.pricing.items[0]?.amount)
      ? `Price ${inrShort(Number(d.pricing.items[0]?.amount))}`
      : "No price set";
  const clear = Number(d.site.clearHeightFt) || 0;
  return [`${d.system.module.brand} ${d.system.module.watt} Wp`, `${d.system.inverter.brand}`, clear >= 5 ? `${clear} ft elevated` : "Low structure", price].join(" · ");
}

/**
 * Templates: the starting point of every new quote. Open one to change it in
 * the same editor as a quote (with a sample customer); make one from any quote
 * with "Save as template".
 */
export function TemplatesPanel() {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const templates = useAllTemplates();
  const [useTpl, setUseTpl] = useState<string | null>(null);
  const list = templates.data ?? [];
  const manage = access.can("quotes.templates");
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
    toast.success(`New quotes now start from "${t.name}"`);
    refresh();
  }
  async function move(i: number, dir: -1 | 1) {
    const a = list[i];
    const b = list[i + dir];
    if (!a || !b) return;
    const sa = a.sort === b.sort ? b.sort + dir : b.sort;
    const sb = a.sort;
    const db = supabaseBrowser();
    const [r1, r2] = await Promise.all([db.from("quote_templates").update({ sort: sa }).eq("id", a.id), db.from("quote_templates").update({ sort: sb }).eq("id", b.id)]);
    if (r1.error || r2.error) toast.error((r1.error ?? r2.error)!.message);
    refresh();
  }
  async function create(from: Template | null) {
    const base = from ? resolveQuote(from.data, {}) : resolveQuote({}, {});
    const taken = new Set(list.map((t) => t.name.toLowerCase()));
    let name = from ? `${from.name} (copy)` : "New template";
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = from ? `${from.name} (copy ${n})` : `New template ${n}`;
    const sort = Math.max(0, ...list.map((t) => t.sort)) + 10;
    const { data, error } = await supabaseBrowser()
      .from("quote_templates")
      .insert({ name, description: from?.description ?? "", segment: from?.segment ?? "residential", theme: base.meta.design, data: templateFromQuote(base) as never, sort })
      .select("id")
      .single();
    if (error) return toast.error(error.message);
    refresh();
    router.push(`/quotes/templates/${data.id}`);
  }
  async function remove(t: Template) {
    const ok = await confirm({
      title: `Delete template "${t.name}"?`,
      description: "Quotes already made from it stay exactly as they are. To hide it without deleting, choose Hide instead.",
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
        <p className="max-w-3xl">
          A template is a ready quote without a customer: panels, inverter, structure, price list, payment stages, wording, design and pages. New quotes start from
          one, so you only type the customer. Open a template to change it; or open any quote and choose <b className="text-foreground">⋯ → Save as template</b>.
        </p>
        {manage ? (
          <Button size="sm" onClick={() => void create(null)}>
            <Plus /> New template
          </Button>
        ) : null}
      </div>
      {templates.isPending ? (
        <Skeleton className="h-48" />
      ) : templates.isError ? (
        <p className="text-sm text-destructive">Could not load templates: {templates.error.message}</p>
      ) : !list.length ? (
        <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">No templates yet.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((t, i) => (
            <li key={t.id} className={cn("flex flex-col rounded-xl border bg-card p-3 shadow-card", !t.active && "opacity-60")}>
              <div className="flex items-start gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sun-soft text-[oklch(0.45_0.12_65)]">
                  <LayoutTemplate className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 font-medium">
                    <span className="truncate">{t.name}</span>
                    {t.is_default ? <ToneBadge color="amber">Default</ToneBadge> : null}
                    {!t.active ? <ToneBadge color="slate">Hidden</ToneBadge> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">{SEGMENT_LABEL[t.segment] ?? t.segment}</p>
                </div>
                {manage ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Template actions">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem onSelect={() => router.push(`/quotes/templates/${t.id}`)}>
                        <Pencil /> Open and edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => void create(t)}>
                        <Copy /> Duplicate
                      </DropdownMenuItem>
                      {!t.is_default ? (
                        <DropdownMenuItem onSelect={() => void makeDefault(t)}>
                          <Star /> Make default
                        </DropdownMenuItem>
                      ) : null}
                      {!t.is_default ? (
                        <DropdownMenuItem onSelect={() => void patch(t, { active: !t.active }, t.active ? "Hidden from New quote" : "Shown in New quote")}>
                          <EyeOff /> {t.active ? "Hide from New quote" : "Show in New quote"}
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem disabled={i === 0} onSelect={() => void move(i, -1)}>
                        <ArrowUp /> Move up
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={i === list.length - 1} onSelect={() => void move(i, 1)}>
                        <ArrowDown /> Move down
                      </DropdownMenuItem>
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
                ) : null}
              </div>
              {t.description ? <p className="mt-2 text-sm">{t.description}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">{summary(t)}</p>
              <div className="mt-3 flex gap-2 pt-1">
                {access.can("quotes.create") ? (
                  <Button size="sm" className="flex-1" onClick={() => setUseTpl(t.id)} disabled={!t.active}>
                    <FilePlus2 /> New quote
                  </Button>
                ) : null}
                {manage ? (
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => router.push(`/quotes/templates/${t.id}`)}>
                    <Pencil /> Edit
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <NewQuoteDialog open={Boolean(useTpl)} onOpenChange={(o) => !o && setUseTpl(null)} templateId={useTpl} />
    </div>
  );
}
