"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Box,
  Check,
  CloudOff,
  Copy,
  Download,
  FileStack,
  HardHat,
  LayoutTemplate,
  Loader2,
  MoreHorizontal,
  Send,
  Share2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { DESIGNS, type DocContext, type RenderShot } from "@/components/quote-doc/parts";
import { QuoteStatusBadge, QUOTE_STATUS } from "@/components/quotes/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/lib/access";
import { computeQuote, type SubsidyRules } from "@/lib/quote/compute";
import { resolveQuote, type QuoteData } from "@/lib/quote/defaults";
import { useCatalogue } from "@/lib/queries/products";
import { downloadQuotePdf, saveQuote, useDocSettings, useQuote, type QuoteRow } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { getPath, setPath, type Bind } from "./fields";
import { DocPreview } from "./preview";
import { render3d, sceneKeyOf, signedRenderUrl, uploadRender, type StoredRenders } from "./render3d";
import { DesignSwatch, STEPS, StepBody, type StepId } from "./sections";
import { ShareDialog } from "./share-dialog";
import { SaveTemplateDialog } from "./template-dialog";

export function QuoteEditor() {
  const { id } = useParams<{ id: string }>();
  const quote = useQuote(id);
  const settings = useDocSettings();

  if (quote.isPending || settings.isPending) {
    return (
      <div className="-mx-4 -mt-3 grid h-[calc(100dvh-3.5rem)] gap-0 sm:-mx-5 lg:-mx-6 lg:grid-cols-[420px_1fr]">
        <Skeleton className="m-4 h-full" />
        <Skeleton className="m-4 hidden h-full lg:block" />
      </div>
    );
  }
  if (!quote.data) {
    return (
      <div className="py-20 text-center">
        <p className="font-medium">Quote not found</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/quotes">Back to quotes</Link>
        </Button>
      </div>
    );
  }
  return <Editor key={quote.data.id} row={quote.data} rules={settings.data?.subsidy} company={settings.data!.company} bank={settings.data!.bank} />;
}

type SaveState = "saved" | "dirty" | "saving" | "error";

function Editor({ row, rules, company, bank }: { row: QuoteRow; rules?: SubsidyRules; company: DocContext["company"]; bank: DocContext["bank"] }) {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const catalogue = useCatalogue();
  const [data, setDataState] = useState<QuoteData>(() => resolveQuote({}, row.data));
  const [save, setSave] = useState<SaveState>("saved");
  const [status, setStatus] = useState(row.status);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [step, setStep] = useState<StepId>("customer");
  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const currentStep = STEPS[stepIndex]!;
  const [shareOpen, setShareOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const canEdit = row.owner_id === access.userId || access.can("quotes.edit_all");

  const setData = (fn: (d: QuoteData) => QuoteData) => {
    setDataState((d) => fn(d));
    setSave("dirty");
  };
  const b: Bind = { get: (p) => getPath(data, p), set: (p, v) => setData((d) => setPath(d, p, v)) };
  const { c } = useMemo(() => computeQuote(data, rules), [data, rules]);

  // Autosave 0.9 s after the last change.
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  useEffect(() => {
    if (save !== "dirty" || !canEdit) return;
    const t = setTimeout(async () => {
      setSave("saving");
      try {
        await saveQuote(row.id, latest.current, rules);
        setSave((s) => (s === "saving" ? "saved" : s));
        qc.invalidateQueries({ queryKey: ["quotes", "list"] });
      } catch (e) {
        setSave("error");
        toast.error(`Not saved: ${(e as Error).message}`);
      }
    }, 900);
    return () => clearTimeout(t);
  }, [data, save, row.id, rules, canEdit, qc]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (save === "dirty" || save === "saving") e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [save]);

  /* ------------- 3D view: rebuilt in the browser when the layout changes ------------- */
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
  const key = useMemo(() => sceneKeyOf(data, rules), [data, rules]);
  const systemOn = data.pages.some((p) => p.id === "system" && p.on);

  useEffect(() => {
    if (!systemOn || key === renderedKey || !canEdit) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setRendering(true);
      try {
        const shot = await render3d(latest.current, rules);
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
  }, [key, renderedKey, systemOn, row.id, rules, canEdit]);

  const ctx: DocContext = {
    company,
    bank,
    number: row.number ?? data.meta.number,
    issueDate: row.issue_date,
    validUntil: row.valid_until ?? row.issue_date,
    draft: data.meta.status !== "final",
    renders: live ? { roof: live } : storedUrl.data ? { roof: { src: storedUrl.data, pins: stored.roof?.pins } } : undefined,
  };

  /* ------------- actions ------------- */
  async function flush() {
    if (save === "dirty" || save === "saving") {
      await saveQuote(row.id, latest.current, rules);
      setSave("saved");
    }
  }

  async function setQuoteStatus(next: string) {
    try {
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

  async function duplicate() {
    await flush();
    const { data: copy, error } = await supabaseBrowser()
      .from("quotes")
      .insert({ data: { ...data, meta: { ...data.meta, number: "" } } as never, lead_id: row.lead_id, template_id: row.template_id, client_name: row.client_name, kwp: row.kwp, total: row.total, net: row.net, theme: row.theme })
      .select("id, number")
      .single();
    if (error) return toast.error(error.message);
    await supabaseBrowser().from("quotes").update({ data: { ...data, meta: { ...data.meta, number: copy.number ?? "" } } as never }).eq("id", copy.id);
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

  return (
    <div className="-mx-4 -mt-3 flex h-[calc(100dvh-3.5rem)] flex-col sm:-mx-5 lg:-mx-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b bg-background px-3 py-2">
        <Button asChild variant="ghost" size="icon" aria-label="Back to quotes">
          <Link href="/quotes">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {[data.client.salutation, data.client.name].filter(Boolean).join(" ") || "Untitled"} · {c.kwpLabel} kWp
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-mono">{row.number}</span>
            <SaveBadge state={save} />
            {rendering ? (
              <span className="inline-flex items-center gap-1">
                <Box className="size-3 animate-pulse" /> 3D
              </span>
            ) : null}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="hidden items-center gap-1 rounded-lg border p-0.5 md:flex" role="group" aria-label="Design">
            {DESIGNS.map((d) => (
              <button
                key={d.id}
                type="button"
                title={d.note}
                onClick={() => setData((x) => ({ ...x, meta: { ...x.meta, design: d.id } }))}
                className={cn("flex items-center gap-1.5 rounded-md px-2 py-1 text-xs", data.meta.design === d.id ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
              >
                <span className="w-5">
                  <DesignSwatch id={d.id} />
                </span>
                {d.label}
              </button>
            ))}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="rounded-full">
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
          <Button variant="outline" onClick={() => setShareOpen(true)}>
            <Share2 /> <span className="hidden sm:inline">Share</span>
          </Button>
          <Button onClick={() => void downloadPdf()} disabled={pdfBusy}>
            {pdfBusy ? <Loader2 className="animate-spin" /> : <Download />} <span className="hidden sm:inline">PDF</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {status === "draft" ? (
                <DropdownMenuItem onSelect={() => void setQuoteStatus("sent")}>
                  <Send /> Mark as sent
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onSelect={() => void snapshot()}>
                <FileStack /> Save a version
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void duplicate()}>
                <Copy /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.open(`/print/quotes/${row.id}`, "_blank")}>
                <Download /> Print view
              </DropdownMenuItem>
              {access.can("quotes.templates") ? (
                <DropdownMenuItem onSelect={() => setTemplateOpen(true)}>
                  <LayoutTemplate /> Save as template
                </DropdownMenuItem>
              ) : null}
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
        </div>
      </div>

      {/* Phone: switch between form and preview */}
      <div className="border-b px-3 py-2 lg:hidden">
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
        <aside className={cn("flex min-h-0 flex-col border-r bg-background", tab === "preview" && "hidden lg:flex")}>
          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b px-2 py-2" aria-label="Quote steps">
            {STEPS.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                  step === s.id ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span className={cn("flex size-4.5 items-center justify-center rounded-full text-[10px] font-semibold", step === s.id ? "bg-sun text-sun-foreground" : "bg-muted text-muted-foreground")}>{i + 1}</span>
                {s.label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            {!canEdit ? <p className="mb-3 rounded-lg bg-muted p-2 text-xs">View only: this quote belongs to someone else.</p> : null}
            <p className="mb-3 text-xs text-muted-foreground">{currentStep.hint}</p>
            <fieldset disabled={!canEdit} className="contents">
              <StepBody step={step} q={data} c={c} b={b} catalogue={catalogue.data} setData={setData} />
            </fieldset>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-2">
            <Button variant="ghost" size="sm" disabled={stepIndex === 0} onClick={() => setStep(STEPS[stepIndex - 1]!.id)}>
              Back
            </Button>
            <span className="text-xs text-muted-foreground">
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            {stepIndex < STEPS.length - 1 ? (
              <Button size="sm" onClick={() => setStep(STEPS[stepIndex + 1]!.id)}>
                Next: {STEPS[stepIndex + 1]!.label}
              </Button>
            ) : (
              <Button size="sm" onClick={() => setShareOpen(true)}>
                Share with customer
              </Button>
            )}
          </div>
        </aside>
        <section className={cn("min-h-0", tab === "edit" && "hidden lg:block")}>
          <DocPreview data={data} ctx={ctx} rules={rules} focusPage={currentStep.page} />
        </section>
      </div>
      {templateOpen ? (
        <SaveTemplateDialog
          data={data}
          theme={row.theme}
          suggestedName={`${c.kwpLabel} kWp · ${data.system.module.brand} + ${data.system.inverter.brand}`}
          onClose={() => setTemplateOpen(false)}
        />
      ) : null}
      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} row={row} clientPhone={data.client.phone} clientName={data.client.shortName || data.client.name} />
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
