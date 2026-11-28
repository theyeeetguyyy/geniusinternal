"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Box,
  Check,
  CloudOff,
  Copy,
  Download,
  FilePlus2,
  FileStack,
  HardHat,
  IndianRupee,
  LayoutTemplate,
  Loader2,
  MoreHorizontal,
  Printer,
  Send,
  Share2,
  Star,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import type { DocContext, RenderShot } from "@/components/quote-doc/parts";
import { QUOTE_STATUS, QuoteStatusBadge } from "@/components/quotes/status-badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/lib/access";
import { addDays, istToday } from "@/lib/format";
import { computeQuote, type BankInfo, type CompanyInfo, type SubsidyRules } from "@/lib/quote/compute";
import { resolveQuote, type PageId, type QuoteData } from "@/lib/quote/defaults";
import { SEGMENT_LABEL, segmentOf, templateFromQuote } from "@/lib/quote/templates";
import { useCatalogue } from "@/lib/queries/products";
import { downloadQuotePdf, saveQuote, useDocSettings, useQuote, type QuoteRow, type Template } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { NewQuoteDialog } from "../new-quote-dialog";
import { getPath, setPath, type Bind } from "./fields";
import { findField, firstControl, isSection, type PickTarget } from "./pick";
import { DocPreview } from "./preview";
import { render3d, sceneKeyOf, signedRenderUrl, uploadRender, type StoredRenders } from "./render3d";
import { Card, CustomerCard, DesignPicker, MoreSections, PriceCard, SECTION_PAGE, SystemCard, type FormProps, type SectionId } from "./sections";
import { ShareDialog } from "./share-dialog";
import { SaveTemplateDialog } from "./template-dialog";

type SaveState = "saved" | "dirty" | "saving" | "error";
type Settings = { rules?: SubsidyRules; company: CompanyInfo; bank: BankInfo };

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */
export function QuoteEditor() {
  const { id } = useParams<{ id: string }>();
  const quote = useQuote(id);
  const settings = useDocSettings();
  if (quote.isPending || settings.isPending) return <StudioSkeleton />;
  if (!quote.data || !settings.data) return <NotFound what="Quote" back="/quotes" />;
  return <QuoteStudio key={quote.data.id} row={quote.data} s={{ rules: settings.data.subsidy, company: settings.data.company, bank: settings.data.bank }} />;
}

export function TemplateEditor() {
  const { id } = useParams<{ id: string }>();
  const settings = useDocSettings();
  const tpl = useQuery({
    queryKey: ["quotes", "template", id],
    staleTime: Infinity, // the editor owns the template while open
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("quote_templates").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (tpl.isPending || settings.isPending) return <StudioSkeleton />;
  if (!tpl.data || !settings.data) return <NotFound what="Template" back="/quotes?tab=templates" />;
  return <TemplateStudio key={tpl.data.id} tpl={tpl.data} s={{ rules: settings.data.subsidy, company: settings.data.company, bank: settings.data.bank }} />;
}

function StudioSkeleton() {
  return (
    <div className="grid h-full gap-0 lg:grid-cols-[440px_1fr]">
      <Skeleton className="m-4" />
      <Skeleton className="m-4 hidden lg:block" />
    </div>
  );
}

function NotFound({ what, back }: { what: string; back: string }) {
  return (
    <div className="py-20 text-center">
      <p className="font-medium">{what} not found</p>
      <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or you do not have access.</p>
      <Button asChild variant="outline" className="mt-4">
        <Link href={back}>Go back</Link>
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared editing state: data, autosave, leave warning                 */
/* ------------------------------------------------------------------ */
function useDoc(initial: () => QuoteData, persist: (d: QuoteData) => Promise<void>, enabled: boolean) {
  const [data, setDataState] = useState<QuoteData>(initial);
  const [save, setSave] = useState<SaveState>("saved");
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);

  const setData = (fn: (d: QuoteData) => QuoteData) => {
    setDataState((d) => fn(d));
    setSave("dirty");
  };

  // Autosave 0.8 s after the last change.
  useEffect(() => {
    if (save !== "dirty" || !enabled) return;
    const t = setTimeout(async () => {
      setSave("saving");
      try {
        await persistRef.current(latest.current);
        setSave((s) => (s === "saving" ? "saved" : s));
      } catch (e) {
        setSave("error");
        toast.error(`Not saved: ${(e as Error).message}`);
      }
    }, 800);
    return () => clearTimeout(t);
  }, [data, save, enabled]);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (save === "dirty" || save === "saving") e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [save]);

  async function flush() {
    if (save === "dirty" || save === "saving" || save === "error") {
      await persistRef.current(latest.current);
      setSave("saved");
    }
  }

  const b: Bind = { get: (p) => getPath(data, p), set: (p, v) => setData((d) => setPath(d, p, v)) };
  return { data, setData, b, save, flush, latest };
}

/* ------------------------------------------------------------------ */
/* Quote                                                               */
/* ------------------------------------------------------------------ */
function QuoteStudio({ row, s }: { row: QuoteRow; s: Settings }) {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const catalogue = useCatalogue();
  const canEdit = row.owner_id === access.userId || access.can("quotes.edit_all");
  const { data, setData, b, save, flush, latest } = useDoc(
    () => resolveQuote({}, row.data),
    async (d) => {
      await saveQuote(row.id, d, s.rules);
      qc.invalidateQueries({ queryKey: ["quotes", "list"] });
    },
    canEdit,
  );
  const [status, setStatus] = useState(row.status);
  const [shareOpen, setShareOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const { c } = useMemo(() => computeQuote(data, s.rules), [data, s.rules]);
  const priced = c.price.total > 0;

  /* 3D view: rebuilt in the browser when the layout changes, stored for the PDF */
  const stored = (row.renders ?? {}) as StoredRenders;
  const [live, setLive] = useState<RenderShot | null>(null);
  const [renderedKey, setRenderedKey] = useState(stored.key);
  const [rendering, setRendering] = useState(false);
  const storedUrl = useQuery({
    queryKey: ["quotes", "render-url", stored.roof?.path, row.id],
    enabled: Boolean(stored.roof?.path),
    staleTime: 50 * 60_000,
    queryFn: () => signedRenderUrl(stored.roof!.path),
  });
  const key = useMemo(() => sceneKeyOf(data, s.rules), [data, s.rules]);
  const systemOn = data.pages.some((p) => p.id === "system" && p.on);
  useEffect(() => {
    if (!systemOn || key === renderedKey || !canEdit) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setRendering(true);
      try {
        const shot = await render3d(latest.current, s.rules);
        if (cancelled || !shot) return;
        setLive(shot);
        const renders = await uploadRender(row.id, shot, key);
        await supabaseBrowser().from("quotes").update({ renders: renders as never }).eq("id", row.id);
        setRenderedKey(key);
      } catch (e) {
        console.warn("3D render failed", e);
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [key, renderedKey, systemOn, row.id, s.rules, canEdit, latest]);

  const ctx: DocContext = {
    company: s.company,
    bank: s.bank,
    number: row.number ?? data.meta.number,
    issueDate: row.issue_date,
    validUntil: row.valid_until ?? row.issue_date,
    draft: data.meta.status !== "final",
    renders: live ? { roof: live } : storedUrl.data ? { roof: { src: storedUrl.data, pins: stored.roof?.pins } } : undefined,
  };

  async function priceCheck(what: string) {
    if (priced) return true;
    return confirm({
      title: "The price is not filled in",
      description: `The ${what} will say "On request" where the price goes. Continue anyway?`,
      confirmText: "Continue",
    });
  }

  async function setQuoteStatus(next: string) {
    try {
      if (next === "sent" && !(await priceCheck("quote"))) return;
      await flush();
      const { error } = await supabaseBrowser().from("quotes").update({ status: next }).eq("id", row.id);
      if (error) throw error;
      if (next === "sent") await supabaseBrowser().rpc("snapshot_quote", { p_quote_id: row.id, p_note: "Sent to customer", p_totals: { total: c.price.total, net: c.price.net, kwp: c.kwp } });
      setStatus(next);
      qc.invalidateQueries({ queryKey: ["quotes"] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      toast.success(`Marked ${QUOTE_STATUS[next]?.label.toLowerCase() ?? next}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function downloadPdf() {
    if (!(await priceCheck("PDF"))) return;
    setPdfBusy(true);
    try {
      await flush();
      await downloadQuotePdf(row.id, row.number, data.client.name);
    } catch (e) {
      toast.error((e as Error).message, { description: "You can also use Print and choose Save as PDF." });
    } finally {
      setPdfBusy(false);
    }
  }

  async function share() {
    if (!(await priceCheck("customer link"))) return;
    await flush().catch(() => undefined);
    setShareOpen(true);
  }

  async function duplicate() {
    await flush();
    const sb = supabaseBrowser();
    const { data: copy, error } = await sb
      .from("quotes")
      .insert({ data: { ...data, meta: { ...data.meta, number: "" } } as never, lead_id: row.lead_id, template_id: row.template_id, client_name: row.client_name, kwp: row.kwp, total: row.total, net: row.net, theme: row.theme })
      .select("id, number")
      .single();
    if (error) return toast.error(error.message);
    await sb.from("quotes").update({ data: { ...data, meta: { ...data.meta, number: copy.number ?? "" } } as never }).eq("id", copy.id);
    toast.success(`Copied as ${copy.number}`);
    router.push(`/quotes/${copy.id}`);
  }

  async function toProject() {
    const ok = await confirm({
      title: "Start the project?",
      description: "This marks the quote accepted, the lead won, and opens a project with this quote's price. You can still edit the project later.",
      confirmText: "Start project",
    });
    if (!ok) return;
    await flush();
    const { data: pid, error } = await supabaseBrowser().rpc("convert_quote_to_project", { p_quote_id: row.id, p_mark_won: true });
    if (error) return toast.error(error.message);
    setStatus("accepted");
    qc.invalidateQueries();
    toast.success("Project started and lead marked won");
    if (pid) router.push(`/projects/${pid}`);
  }

  async function remove() {
    const ok = await confirm({
      title: `Delete quote ${row.number ?? ""}?`,
      description: "The customer link stops working. This cannot be undone.",
      confirmText: "Delete quote",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabaseBrowser().from("quotes").delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["quotes"] });
    toast.success("Quote deleted");
    router.push("/quotes");
  }

  async function snapshot() {
    await flush();
    const { data: v, error } = await supabaseBrowser().rpc("snapshot_quote", { p_quote_id: row.id, p_note: "Saved by hand", p_totals: { total: c.price.total, net: c.price.net, kwp: c.kwp } });
    if (error) return toast.error(error.message);
    toast.success(`Saved as version ${v}`);
  }

  const title = [data.client.salutation, data.client.name].filter(Boolean).join(" ") || "New customer";

  return (
    <Shell
      back="/quotes"
      title={`${title} · ${c.kwpLabel} kWp`}
      sub={
        <>
          <span className="font-mono">{row.number}</span>
          <SaveBadge state={save} />
          {rendering ? (
            <span className="inline-flex items-center gap-1">
              <Box className="size-3 animate-pulse" /> 3D
            </span>
          ) : null}
        </>
      }
      actions={
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="rounded-full" aria-label="Change status">
                <QuoteStatusBadge status={status} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Status</DropdownMenuLabel>
              {Object.entries(QUOTE_STATUS).map(([k, v]) => (
                <DropdownMenuItem key={k} disabled={!canEdit || k === status} onSelect={() => void setQuoteStatus(k)}>
                  {v.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" onClick={() => void downloadPdf()} disabled={pdfBusy}>
            {pdfBusy ? <Loader2 className="animate-spin" /> : <Download />} <span className="hidden sm:inline">PDF</span>
          </Button>
          <Button onClick={() => void share()}>
            <Share2 /> <span className="hidden sm:inline">Send to customer</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {status === "draft" ? (
                <DropdownMenuItem onSelect={() => void setQuoteStatus("sent")}>
                  <Send /> Mark as sent
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onSelect={() => void duplicate()}>
                <Copy /> Duplicate this quote
              </DropdownMenuItem>
              {access.can("quotes.templates") ? (
                <DropdownMenuItem onSelect={() => setTemplateOpen(true)}>
                  <LayoutTemplate /> Save as template
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onSelect={() => void snapshot()}>
                <FileStack /> Save a version
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.open(`/print/quotes/${row.id}`, "_blank")}>
                <Printer /> Print view
              </DropdownMenuItem>
              {access.canAny("projects.create", "projects.manage") ? (
                <DropdownMenuItem onSelect={() => void toProject()}>
                  <HardHat /> Customer said yes: start project
                </DropdownMenuItem>
              ) : null}
              {access.can("quotes.delete") || (row.owner_id === access.userId && status === "draft") ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void remove()}>
                    <Trash2 /> Delete quote
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
      form={(focus) => (
        <>
          {!canEdit ? <p className="rounded-lg bg-muted p-2 text-xs">View only: this quote belongs to someone else.</p> : null}
          {!priced ? (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Enter the plant price below. Until then the quote says &ldquo;On request&rdquo;.
            </p>
          ) : null}
          <fieldset disabled={!canEdit} className="contents">
            <Essentials p={{ q: data, c, b, catalogue: catalogue.data, setData }} focus={focus} />
          </fieldset>
        </>
      )}
      data={data}
      setData={setData}
      ctx={ctx}
      rules={s.rules}
      canEdit={canEdit}
      catalogue={catalogue.data}
      b={b}
      c={c}
      extra={
        <>
          {templateOpen ? (
            <SaveTemplateDialog
              data={data}
              theme={row.theme}
              suggestedName={`${c.kwpLabel} kWp · ${data.system.module.brand} + ${data.system.inverter.brand}`}
              onClose={() => setTemplateOpen(false)}
            />
          ) : null}
          <ShareDialog open={shareOpen} onOpenChange={setShareOpen} row={row} clientPhone={data.client.phone} clientName={data.client.shortName || data.client.name} />
        </>
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* Template                                                            */
/* ------------------------------------------------------------------ */
const SAMPLE_CLIENT = { salutation: "Mr.", name: "Sample Customer", shortName: "Mr. Customer", address: "Vijay Nagar, Indore", city: "Indore" };

function TemplateStudio({ tpl, s }: { tpl: Template; s: Settings }) {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const catalogue = useCatalogue();
  const canEdit = access.can("quotes.templates");
  const [meta, setMeta] = useState({ name: tpl.name, description: tpl.description, is_default: tpl.is_default, active: tpl.active });
  const [newOpen, setNewOpen] = useState(false);
  const { data, setData, b, save, flush } = useDoc(
    () => {
      const d = resolveQuote(tpl.data, {});
      return { ...d, client: { ...d.client, ...SAMPLE_CLIENT } };
    },
    async (d) => {
      const { error } = await supabaseBrowser()
        .from("quote_templates")
        .update({ data: templateFromQuote(d) as never, segment: segmentOf(d.client.category), theme: d.meta.design })
        .eq("id", tpl.id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
    },
    canEdit,
  );
  const { c } = useMemo(() => computeQuote(data, s.rules), [data, s.rules]);
  const today = istToday();
  const ctx: DocContext = { company: s.company, bank: s.bank, number: "SAMPLE", issueDate: today, validUntil: addDays(today, Number(data.meta.validDays) || 15), draft: false };

  async function saveMeta(patch: Partial<typeof meta>) {
    const next = { ...meta, ...patch };
    if (!next.name.trim()) return toast.error("Give the template a name.");
    setMeta(next);
    const { error } = await supabaseBrowser().from("quote_templates").update({ name: next.name.trim(), description: next.description.trim(), active: next.is_default ? true : next.active }).eq("id", tpl.id);
    if (error) return toast.error(error.code === "23505" ? "Another template already has this name." : error.message);
    qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
  }
  async function makeDefault() {
    const { error } = await supabaseBrowser().rpc("set_default_template", { p_id: tpl.id });
    if (error) return toast.error(error.message);
    setMeta((m) => ({ ...m, is_default: true, active: true }));
    qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
    toast.success("New quotes now start from this template");
  }
  async function duplicate() {
    await flush();
    const { data: row, error } = await supabaseBrowser()
      .from("quote_templates")
      .insert({ name: `${meta.name} (copy)`, description: meta.description, segment: tpl.segment, theme: data.meta.design, data: templateFromQuote(data) as never, sort: tpl.sort + 1 })
      .select("id")
      .single();
    if (error) return toast.error(error.code === "23505" ? "A copy with this name already exists. Rename it first." : error.message);
    qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
    toast.success("Template copied");
    router.push(`/quotes/templates/${row.id}`);
  }
  async function remove() {
    if (meta.is_default) return toast.error("Make another template the default first.");
    const ok = await confirm({ title: `Delete template "${meta.name}"?`, description: "Quotes already made from it stay exactly as they are.", confirmText: "Delete template", destructive: true });
    if (!ok) return;
    const { error } = await supabaseBrowser().from("quote_templates").delete().eq("id", tpl.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
    toast.success("Template deleted");
    router.push("/quotes?tab=templates");
  }

  return (
    <Shell
      back="/quotes?tab=templates"
      title={`Template: ${meta.name}`}
      sub={
        <>
          {meta.is_default ? <ToneBadge color="amber">Default</ToneBadge> : null}
          <span>{SEGMENT_LABEL[segmentOf(data.client.category)]}</span>
          <SaveBadge state={save} />
        </>
      }
      actions={
        <>
          {access.can("quotes.create") ? (
            <Button
              onClick={async () => {
                await flush().catch(() => undefined);
                setNewOpen(true);
              }}
            >
              <FilePlus2 /> <span className="hidden sm:inline">New quote from this</span>
            </Button>
          ) : null}
          {canEdit ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {!meta.is_default ? (
                  <DropdownMenuItem onSelect={() => void makeDefault()}>
                    <Star /> Use for new quotes by default
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={() => void duplicate()}>
                  <Copy /> Duplicate template
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" disabled={meta.is_default} onSelect={() => void remove()}>
                  <Trash2 /> Delete template
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </>
      }
      form={(focus) => (
        <fieldset disabled={!canEdit} className="contents">
          <Card title="Template" icon={<LayoutTemplate className="size-3.5" />}>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Name</Label>
                <Input defaultValue={meta.name} onBlur={(e) => e.target.value.trim() !== meta.name && void saveMeta({ name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">When to use it</Label>
                <Input defaultValue={meta.description} placeholder="e.g. Homes, 8 ft elevated structure" onBlur={(e) => e.target.value !== meta.description && void saveMeta({ description: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">For</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { v: "Residential", l: "Homes" },
                    { v: "Society", l: "Societies" },
                    { v: "Commercial", l: "Businesses" },
                  ].map((x) => (
                    <Button
                      key={x.v}
                      type="button"
                      size="sm"
                      variant={(data.client.category || "Residential") === x.v ? "default" : "outline"}
                      onClick={() =>
                        setData((d) => ({
                          ...d,
                          client: { ...d.client, category: x.v },
                          pricing: { ...d.pricing, subsidy: { ...d.pricing.subsidy, enabled: x.v !== "Commercial" } },
                        }))
                      }
                    >
                      {x.l}
                    </Button>
                  ))}
                </div>
              </div>
              {!meta.is_default ? (
                <label className="flex items-center justify-between gap-2 text-sm">
                  Show in New quote
                  <Switch checked={meta.active} onCheckedChange={(v) => void saveMeta({ active: v })} />
                </label>
              ) : (
                <p className="text-xs text-muted-foreground">This is the default template: new quotes start from it.</p>
              )}
              <p className="text-[11px] text-muted-foreground">
                Everything below is what a new quote starts with. The preview uses a sample customer. Changing a template never changes quotes already made.
              </p>
            </div>
          </Card>
          <Essentials p={{ q: data, c, b, catalogue: catalogue.data, setData, template: true }} focus={focus} />
        </fieldset>
      )}
      data={data}
      setData={setData}
      ctx={ctx}
      rules={s.rules}
      canEdit={canEdit}
      catalogue={catalogue.data}
      b={b}
      c={c}
      template
      extra={<NewQuoteDialog open={newOpen} onOpenChange={setNewOpen} templateId={tpl.id} />}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Layout: toolbar, form column, preview                               */
/* ------------------------------------------------------------------ */
function Essentials({ p, focus }: { p: FormProps; focus: (page: PageId) => void }) {
  return (
    <>
      {!p.template ? (
        <div data-loc="customer" onFocusCapture={() => focus("cover")}>
          <Card title="Customer" icon={<User className="size-3.5" />}>
            <CustomerCard {...p} />
          </Card>
        </div>
      ) : null}
      <div data-loc="system" onFocusCapture={() => focus("system")}>
        <Card title="System" icon={<Sun className="size-3.5" />} right={`${p.c.kwpLabel} kWp`}>
          <SystemCard {...p} />
        </Card>
      </div>
      <div data-loc="price" onFocusCapture={() => focus("price")}>
        <Card title={p.template ? "Price" : "Price"} icon={<IndianRupee className="size-3.5" />}>
          <PriceCard {...p} />
        </Card>
      </div>
    </>
  );
}

function Shell({
  back,
  title,
  sub,
  actions,
  form,
  data,
  setData,
  ctx,
  rules,
  canEdit,
  catalogue,
  b,
  c,
  template,
  extra,
}: {
  back: string;
  title: string;
  sub: React.ReactNode;
  actions: React.ReactNode;
  form: (focus: (page: PageId) => void) => React.ReactNode;
  data: QuoteData;
  setData: (fn: (d: QuoteData) => QuoteData) => void;
  ctx: DocContext;
  rules?: SubsidyRules;
  canEdit: boolean;
  catalogue: FormProps["catalogue"];
  b: Bind;
  c: FormProps["c"];
  template?: boolean;
  extra?: React.ReactNode;
}) {
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [page, setPage] = useState<PageId>("cover");
  const [open, setOpen] = useState("");
  const pagesOn = data.pages.filter((x) => x.on).length;

  /* Click on the preview: open the right card or section, scroll to the field, focus it. */
  const aside = useRef<HTMLElement>(null);
  const [jump, setJump] = useState<{ t: PickTarget; at: number } | null>(null);

  function pick(t: PickTarget) {
    if (t.loc === "settings") {
      const bank = t.path === "bank";
      toast.info(bank ? "Bank details come from Settings → Bank." : "Company details come from Settings → Company.", {
        description: "They are the same on every quote.",
        action: { label: "Open Settings", onClick: () => window.open(`/settings?tab=${bank ? "bank" : "company"}`, "_blank") },
      });
      return;
    }
    if (t.loc === "customer" && template) {
      toast.info("Each quote fills in its own customer. A template shows a sample customer.");
      return;
    }
    setTab("edit");
    if (isSection(t.loc)) setOpen(t.loc);
    setJump({ t, at: Date.now() });
  }

  useEffect(() => {
    if (!jump) return;
    let unflash: ReturnType<typeof setTimeout> | undefined;
    let flashed: HTMLElement | null = null;
    // An accordion section needs a moment to open before it can be scrolled to.
    const wait = setTimeout(
      () => {
        const root = aside.current;
        if (!root) return;
        const box = root.querySelector<HTMLElement>(`[data-loc="${jump.t.loc}"]`);
        const el = (box && findField(box, jump.t.path)) ?? box;
        if (!el) return;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.remove("pick-flash");
        void el.offsetWidth; // restart the animation on a repeat click
        el.classList.add("pick-flash");
        flashed = el;
        unflash = setTimeout(() => el.classList.remove("pick-flash"), 1900);
        firstControl(el)?.focus({ preventScroll: true });
      },
      isSection(jump.t.loc) ? 320 : 60,
    );
    return () => {
      clearTimeout(wait);
      if (unflash) clearTimeout(unflash);
      flashed?.classList.remove("pick-flash");
    };
  }, [jump]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b bg-background px-2 py-2 sm:px-3">
        <Button asChild variant="ghost" size="icon" aria-label="Back">
          <Link href={back}>
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{sub}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
      </header>

      {/* Phone: switch between the form and the preview */}
      <div className="shrink-0 border-b px-3 py-2 lg:hidden">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "edit" | "preview")}>
          <TabsList className="w-full">
            <TabsTrigger value="edit" className="flex-1">
              Edit
            </TabsTrigger>
            <TabsTrigger value="preview" className="flex-1">
              Preview
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[440px_1fr]">
        <aside ref={aside} className={cn("min-h-0 overflow-y-auto border-r bg-muted/30", tab === "preview" && "hidden lg:block")}>
          <div className="space-y-3 p-3 pb-10">
            {form(setPage)}
            <div>
              <p className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">More options (all optional)</p>
              <fieldset disabled={!canEdit} className="contents">
                <MoreSections
                  open={open}
                  onOpen={(id) => {
                    setOpen(id);
                    if (id) setPage(SECTION_PAGE[id as SectionId]);
                  }}
                  q={data}
                  c={c}
                  b={b}
                  catalogue={catalogue}
                  setData={setData}
                  template={template}
                />
              </fieldset>
            </div>
          </div>
        </aside>
        <section className={cn("flex min-h-0 flex-col", tab === "edit" && "hidden lg:flex")}>
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-background px-3 py-1.5">
            <div className="w-64">
              <DesignPicker compact value={data.meta.design} onChange={(id) => canEdit && setData((x) => ({ ...x, meta: { ...x.meta, design: id } }))} />
            </div>
            <span className="text-xs text-muted-foreground">
              {pagesOn} pages ·{" "}
              <button
                type="button"
                className="underline underline-offset-2 hover:text-foreground"
                onClick={() => {
                  setOpen("design");
                  setTab("edit");
                }}
              >
                choose pages
              </button>
            </span>
          </div>
          <div className="min-h-0 flex-1">
            <DocPreview data={data} ctx={ctx} rules={rules} focusPage={page} onPick={pick} />
          </div>
        </section>
      </div>
      {extra}
    </div>
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  if (state === "saving" || state === "dirty")
    return (
      <span className="inline-flex items-center gap-1">
        <Loader2 className="size-3 animate-spin" /> Saving
      </span>
    );
  if (state === "error")
    return (
      <span className="inline-flex items-center gap-1 text-destructive">
        <CloudOff className="size-3" /> Not saved
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-leaf">
      <Check className="size-3" /> Saved
    </span>
  );
}
