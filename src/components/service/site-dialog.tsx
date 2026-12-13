"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { date, istToday } from "@/lib/format";
import { useServiceLists, type ServiceSite } from "@/lib/queries/service";
import { supabaseBrowser } from "@/lib/supabase/client";

export type SitePrefill = Partial<Pick<ServiceSite, "project_id" | "customer_name" | "phone" | "address" | "city" | "install_date" | "kwp">>;

/** Add months the way the database does (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(isoDay: string, months: number) {
  const [y, m, d] = isoDay.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

/** Add or edit a plant we look after. New plants get their free visits made by the database. */
export function SiteDialog({ site, prefill, onClose }: { site: ServiceSite | null; prefill?: SitePrefill; onClose: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const lists = useServiceLists();
  const ids = { panel: useId(), inverter: useId() };
  const s = site ?? prefill ?? {};
  const str = (v: unknown) => (v == null ? "" : String(v));
  const [f, setF] = useState({
    customer_name: str(s.customer_name),
    phone: str(s.phone),
    address: str(s.address),
    city: s.city ?? "Indore",
    install_date: s.install_date ?? istToday(),
    kwp: str(s.kwp != null ? Number(s.kwp) : ""),
    panel_count: str(site?.panel_count),
    panel_brand: str(site?.panel_brand),
    inverter_brand: str(site?.inverter_brand),
    panel_warranty_years: str(site?.panel_warranty_years ?? 25),
    inverter_warranty_years: str(site?.inverter_warranty_years ?? 10),
    visit_every_months: str(site?.visit_every_months ?? lists.data?.visitEveryMonths ?? 6),
    free_visits: str(site?.free_visits ?? lists.data?.freeVisits ?? 10),
    amc_enabled: site?.amc_enabled ?? false,
    amc_start: str(site?.amc_start),
    amc_end: str(site?.amc_end),
    amc_frequency: str(site?.amc_frequency),
    amc_amount: str(site?.amc_amount),
    notes: str(site?.notes),
  });
  const [busy, setBusy] = useState(false);

  const every = Math.min(24, Math.max(1, Math.round(Number(f.visit_every_months) || 6)));
  const count = Math.min(60, Math.max(0, Math.round(Number(f.free_visits) || 0)));
  const planChanged = site && (f.install_date !== site.install_date || every !== site.visit_every_months || count !== site.free_visits);

  async function save() {
    if (!f.customer_name.trim()) return toast.error("Enter the customer's name.");
    if (!f.install_date) return toast.error("Enter the installation date.");
    if (f.amc_enabled && f.amc_start && f.amc_end && f.amc_end < f.amc_start) return toast.error("AMC end date is before its start.");
    setBusy(true);
    const n = (v: string) => (v.trim() === "" ? null : Number(v));
    const t = (v: string) => v.trim() || null;
    const row = {
      customer_name: f.customer_name.trim(),
      phone: t(f.phone),
      address: t(f.address),
      city: t(f.city),
      install_date: f.install_date,
      kwp: n(f.kwp),
      panel_count: n(f.panel_count),
      panel_brand: t(f.panel_brand),
      inverter_brand: t(f.inverter_brand),
      panel_warranty_years: n(f.panel_warranty_years),
      inverter_warranty_years: n(f.inverter_warranty_years),
      visit_every_months: every,
      free_visits: count,
      amc_enabled: f.amc_enabled,
      amc_start: f.amc_enabled ? f.amc_start || null : null,
      amc_end: f.amc_enabled ? f.amc_end || null : null,
      amc_frequency: f.amc_enabled ? t(f.amc_frequency) : null,
      amc_amount: f.amc_enabled ? n(f.amc_amount) : null,
      notes: t(f.notes),
      ...(site ? {} : { project_id: prefill?.project_id ?? null }),
    };
    const sb = supabaseBrowser();
    const res = site
      ? await sb.from("service_sites").update(row).eq("id", site.id).select("id").single()
      : await sb.from("service_sites").insert(row).select("id").single();
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    toast.success(site ? "Saved" : `Added with ${count} free visit${count === 1 ? "" : "s"}`);
    qc.invalidateQueries({ queryKey: ["service"] });
    onClose();
    if (!site) router.push(`/service/${res.data.id}`);
  }

  const F = (k: keyof typeof f, label: string, o: { span?: boolean; type?: string; num?: boolean; list?: string; placeholder?: string } = {}) => (
    <div className={o.span ? "col-span-2 space-y-1" : "space-y-1"}>
      <Label className="text-xs">{label}</Label>
      <Input
        type={o.type}
        list={o.list}
        placeholder={o.placeholder}
        inputMode={o.num ? "decimal" : undefined}
        value={String(f[k])}
        onChange={(e) => setF({ ...f, [k]: o.num ? e.target.value.replace(/[^\d.]/g, "") : e.target.value })}
        className="h-8"
      />
    </div>
  );

  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={site ? `Edit ${site.customer_name}` : "Add plant for service"} description={site ? undefined : "Free service visits are planned from the installation date."}>
      <div className="grid grid-cols-2 gap-3 pt-1">
        {F("customer_name", "Customer name", { span: true })}
        {F("phone", "Mobile", { type: "tel" })}
        {F("city", "City")}
        {F("address", "Address", { span: true })}
        {F("install_date", "Installed on", { type: "date" })}
        {F("kwp", "Plant size (kW)", { num: true })}
        {F("panel_count", "Number of panels", { num: true })}
        {F("panel_brand", "Panel brand", { list: ids.panel, placeholder: "Pick or type" })}
        {F("inverter_brand", "Inverter brand", { list: ids.inverter, placeholder: "Pick or type" })}
        {F("panel_warranty_years", "Panel warranty (years)", { num: true })}
        {F("inverter_warranty_years", "Inverter warranty (years)", { num: true })}
        <datalist id={ids.panel}>
          {(lists.data?.panelBrands ?? []).map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
        <datalist id={ids.inverter}>
          {(lists.data?.inverterBrands ?? []).map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>

        <div className="col-span-2 mt-1 rounded-lg border bg-muted/40 p-3">
          <p className="text-sm font-medium">Free service plan</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {F("visit_every_months", "A visit every (months)", { num: true })}
            {F("free_visits", "Number of free visits", { num: true })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {count && f.install_date
              ? `First visit ${date(addMonths(f.install_date, every))}, last ${date(addMonths(f.install_date, every * count))}.`
              : "No free visits."}
            {planChanged ? " Visits still to do move to the new dates; done visits stay as they are." : ""}
          </p>
        </div>

        <div className="col-span-2 rounded-lg border p-3">
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-medium">AMC contract</span>
              <span className="block text-xs text-muted-foreground">Paid maintenance after or besides the free visits</span>
            </span>
            <Switch checked={f.amc_enabled} onCheckedChange={(v) => setF({ ...f, amc_enabled: v })} />
          </label>
          {f.amc_enabled ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              {F("amc_start", "Starts", { type: "date" })}
              {F("amc_end", "Ends", { type: "date" })}
              {F("amc_frequency", "Cleaning", { placeholder: "Every 2 months" })}
              {F("amc_amount", "Amount ₹", { num: true })}
            </div>
          ) : null}
        </div>

        <div className="col-span-2 space-y-1">
          <Label className="text-xs">Notes</Label>
          <Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Roof access, gate code, inverter serial…" />
        </div>
        <Button className="col-span-2" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} {site ? "Save" : "Add plant"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
