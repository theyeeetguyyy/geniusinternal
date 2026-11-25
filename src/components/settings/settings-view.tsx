"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AreaF, Grid, LinesF, NumF, RowsF, TextF, getPath, setPath, type Bind } from "@/components/quotes/editor/fields";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/lib/access";
import { supabaseBrowser } from "@/lib/supabase/client";
import { TONE_NAMES, tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { TemplatesSettings } from "./templates-settings";

type SettingKey = "company" | "bank" | "targets" | "crm";

function useSettingsRow(key: SettingKey) {
  return useQuery({
    queryKey: ["setting", "raw", key],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("app_settings").select("value").eq("key", key).maybeSingle();
      if (error) throw error;
      return (data?.value ?? {}) as Record<string, unknown>;
    },
  });
}

export function SettingsView() {
  const access = useAccess();
  if (!access.can("settings.manage")) return <p className="py-20 text-center text-sm text-muted-foreground">You do not have access to settings.</p>;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Settings" description="Company details used on quotes, targets, WhatsApp messages, lists and quote templates." />
      <Tabs defaultValue="company">
        <TabsList className="flex-wrap">
          <TabsTrigger value="company">Company</TabsTrigger>
          <TabsTrigger value="bank">Bank</TabsTrigger>
          <TabsTrigger value="targets">Targets</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
          <TabsTrigger value="lists">Lists</TabsTrigger>
          {access.can("quotes.templates") ? <TabsTrigger value="templates">Quote templates</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="company" className="mt-4">
          <SettingForm k="company">
            {(b) => (
              <Grid>
                <TextF b={b} path="name" label="Company name" />
                <TextF b={b} path="shortName" label="Short name" />
                <TextF b={b} path="proprietor" label="Proprietor" />
                <TextF b={b} path="proprietorRole" label="Their title" />
                <TextF b={b} path="gstin" label="GSTIN" />
                <TextF b={b} path="email" label="Email" />
                <TextF b={b} path="web" label="Website" />
                <TextF b={b} path="whatsapp" label="WhatsApp number (91…)" />
                <TextF b={b} path="hours" label="Working hours" span />
                <NumF b={b} path="yearsInBusiness" label="Years in business" />
                <NumF b={b} path="stats.installations" label="Installations done" hint="Empty or 0 = hidden" />
                <NumF b={b} path="stats.kwInstalled" label="kW installed" />
                <NumF b={b} path="stats.googleRating" label="Google rating" step={0.1} />
                <LinesF b={b} path="phones" label="Phone numbers" />
                <LinesF b={b} path="address" label="Address lines" />
                <LinesF b={b} path="serviceArea" label="Service area" />
                <LinesF b={b} path="brands" label="Brands (logos shown on quotes)" />
                <RowsF b={b} path="credentials" label="Awards and registrations" cols={[{ key: "title", label: "Title" }, { key: "body", label: "Detail", type: "area" }]} blank={{ title: "", body: "" }} />
              </Grid>
            )}
          </SettingForm>
        </TabsContent>
        <TabsContent value="bank" className="mt-4">
          <SettingForm k="bank">
            {(b) => (
              <Grid>
                <TextF b={b} path="holder" label="Account name" span />
                <TextF b={b} path="account" label="Account number" />
                <TextF b={b} path="ifsc" label="IFSC" />
                <TextF b={b} path="bank" label="Bank" />
                <TextF b={b} path="branch" label="Branch" />
                <TextF b={b} path="upiId" label="UPI ID (for the QR on quotes)" span />
              </Grid>
            )}
          </SettingForm>
        </TabsContent>
        <TabsContent value="targets" className="mt-4">
          <SettingForm k="targets">
            {(b) => (
              <Grid>
                <NumF b={b} path="callsPerDay" label="Calls per day" />
                <NumF b={b} path="connectedPerDay" label="Picked up per day" />
                <NumF b={b} path="positivePerDay" label="Interested per day" />
                <NumF b={b} path="quotesPerWeek" label="Quotes per week" />
                <NumF b={b} path="maxOverdueFollowUps" label="Overdue follow-ups allowed" />
                <NumF b={b} path="firstCallWithinMinutes" label="Call new leads within" suffix="min" />
                <TextF b={b} path="reportDueTime" label="Daily report due by" />
              </Grid>
            )}
          </SettingForm>
        </TabsContent>
        <TabsContent value="whatsapp" className="mt-4">
          <SettingForm k="crm">
            {(b) => (
              <Grid>
                <RowsF
                  b={b}
                  path="whatsappTemplates"
                  label="Message templates"
                  cols={[
                    { key: "label", label: "Name", width: "col-span-3" },
                    { key: "id", label: "Code", width: "col-span-3" },
                    { key: "text", label: "Message", type: "area" },
                  ]}
                  blank={{ id: "", label: "", text: "" }}
                  hint="{name} first name, {me} your name, {kw} system size, {date} follow-up date, {link} quote link. Code 'quote' is used by Share."
                />
                <NumF b={b} path="defaultFollowUpHours" label="Default follow-up after" suffix="hours" />
                <AreaF b={b} path="note" label="Notes for the team" rows={2} />
              </Grid>
            )}
          </SettingForm>
        </TabsContent>
        <TabsContent value="lists" className="mt-4 space-y-4">
          <ListEditor table="pipeline_stages" title="Pipeline stages" nameKey="name" withColor />
          <ListEditor table="lead_sources" title="Lead sources" nameKey="name" />
          <ListEditor table="call_outcomes" title="Call results" nameKey="label" withColor noAdd />
          <ListEditor table="lost_reasons" title="Lost reasons" nameKey="label" />
          <ListEditor table="project_stages" title="Project stages" nameKey="name" withColor />
        </TabsContent>
        {access.can("quotes.templates") ? (
          <TabsContent value="templates" className="mt-4">
            <TemplatesSettings />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

function SettingForm({ k, children }: { k: SettingKey; children: (b: Bind) => React.ReactNode }) {
  const row = useSettingsRow(k);
  if (row.isPending) return <Skeleton className="h-80" />;
  return <SettingFormInner key={k} k={k} initial={row.data ?? {}}>{children}</SettingFormInner>;
}

function SettingFormInner({ k, initial, children }: { k: SettingKey; initial: Record<string, unknown>; children: (b: Bind) => React.ReactNode }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const b: Bind = {
    get: (p) => getPath(value, p),
    set: (p, v) => {
      setValue((x) => setPath(x, p, v));
      setDirty(true);
    },
  };
  async function save() {
    setBusy(true);
    const { error } = await supabaseBrowser().from("app_settings").upsert({ key: k, value: value as never });
    setBusy(false);
    if (error) return toast.error(error.message);
    setDirty(false);
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["setting"] });
  }
  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      {children(b)}
      <div className="sticky bottom-20 mt-4 flex justify-end lg:bottom-4">
        <Button onClick={() => void save()} disabled={!dirty || busy} className="shadow-pop">
          <Save /> Save changes
        </Button>
      </div>
    </section>
  );
}

type ListTable = "pipeline_stages" | "lead_sources" | "call_outcomes" | "lost_reasons" | "project_stages";

function ListEditor({ table, title, nameKey, withColor, noAdd }: { table: ListTable; title: string; nameKey: "name" | "label"; withColor?: boolean; noAdd?: boolean }) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState("");
  const rows = useQuery({
    queryKey: ["settings-list", table],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from(table).select("*").order("sort");
      if (error) throw error;
      return data as unknown as Record<string, unknown>[];
    },
  });
  const idKey = table === "call_outcomes" ? "key" : "id";

  async function update(row: Record<string, unknown>, patch: Record<string, unknown>) {
    // Tables differ in key column (id vs key); the generic builder type cannot express that.
    type Filterable = { eq: (col: string, v: string) => PromiseLike<{ error: { message: string } | null }> };
    const builder = supabaseBrowser().from(table).update(patch as never) as unknown as Filterable;
    const { error } = await builder.eq(idKey, String(row[idKey]));
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["settings-list", table] });
    qc.invalidateQueries({ queryKey: ["lookup"] });
    qc.invalidateQueries({ queryKey: ["projects", "stages"] });
  }
  async function add() {
    const name = adding.trim();
    if (!name) return;
    const sort = Math.max(0, ...(rows.data ?? []).map((r) => Number(r.sort) || 0)) + 10;
    const payload: Record<string, unknown> = { [nameKey]: name, sort };
    if (table === "pipeline_stages" || table === "project_stages") payload.key = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40);
    const { error } = await supabaseBrowser().from(table).insert(payload as never);
    if (error) return toast.error(error.message);
    setAdding("");
    qc.invalidateQueries({ queryKey: ["settings-list", table] });
    qc.invalidateQueries({ queryKey: ["lookup"] });
  }

  return (
    <section className="rounded-xl border bg-card p-4 shadow-card">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      <ul className="divide-y">
        {rows.data?.map((r) => (
          <li key={String(r[idKey])} className="flex items-center gap-2 py-1.5">
            {withColor ? (
              <select
                value={String(r.color ?? "slate")}
                onChange={(e) => void update(r, { color: e.target.value })}
                className={cn("size-6 cursor-pointer appearance-none rounded-full text-transparent", tone(String(r.color)).dot)}
                aria-label="Colour"
              >
                {TONE_NAMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            ) : null}
            <Input defaultValue={String(r[nameKey] ?? "")} onBlur={(e) => e.target.value.trim() && e.target.value !== r[nameKey] && void update(r, { [nameKey]: e.target.value.trim() })} className="h-8 flex-1" />
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Switch checked={Boolean(r.active)} onCheckedChange={(c) => void update(r, { active: c })} /> In use
            </label>
          </li>
        ))}
      </ul>
      {!noAdd ? (
        <div className="mt-2 flex gap-2">
          <Input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Add new…" className="h-8" onKeyDown={(e) => e.key === "Enter" && void add()} />
          <Button size="sm" variant="outline" onClick={() => void add()} disabled={!adding.trim()}>
            <Plus /> Add
          </Button>
        </div>
      ) : null}
    </section>
  );
}
