"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LayoutTemplate } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import type { QuoteData } from "@/lib/quote/defaults";
import { segmentOf, templateFromQuote } from "@/lib/quote/templates";
import { useAllTemplates } from "@/lib/queries/quotes";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Save the open quote's setup (system, prices, wording, design, pages) as a template for new quotes. */
export function SaveTemplateDialog({ data, theme, suggestedName, onClose }: { data: QuoteData; theme: string; suggestedName: string; onClose: () => void }) {
  const qc = useQueryClient();
  const templates = useAllTemplates();
  const [target, setTarget] = useState<string>("new");
  const [name, setName] = useState(suggestedName);
  const [description, setDescription] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const replacing = templates.data?.find((t) => t.id === target) ?? null;

  async function save() {
    const sb = supabaseBrowser();
    const payload = { data: templateFromQuote(data) as never, segment: segmentOf(data.client.category), theme };
    let id: string;
    if (replacing) {
      const ok = await confirm({
        title: `Replace "${replacing.name}"?`,
        description: "New quotes made from it will use this quote's setup. Quotes already made are not changed.",
        confirmText: "Replace template",
      });
      if (!ok) return;
      setBusy(true);
      const { error } = await sb
        .from("quote_templates")
        .update({ ...payload, ...(description.trim() ? { description: description.trim() } : {}) })
        .eq("id", replacing.id);
      if (error) {
        setBusy(false);
        return toast.error(error.message);
      }
      id = replacing.id;
    } else {
      const clean = name.trim();
      if (!clean) return toast.error("Give the template a name.");
      if (templates.data?.some((t) => t.name.toLowerCase() === clean.toLowerCase())) return toast.error("A template with this name already exists. Pick it under Replace, or change the name.");
      setBusy(true);
      const sort = Math.max(0, ...(templates.data ?? []).map((t) => t.sort)) + 10;
      const { data: row, error } = await sb
        .from("quote_templates")
        .insert({ ...payload, name: clean, description: description.trim(), sort })
        .select("id")
        .single();
      if (error) {
        setBusy(false);
        return toast.error(error.message);
      }
      id = row.id;
    }
    if (makeDefault) {
      const { error } = await sb.rpc("set_default_template", { p_id: id });
      if (error) toast.error(error.message);
    }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["quotes", "templates"] });
    toast.success(replacing ? "Template replaced" : "Template saved", { description: "Pick it in New quote. Manage templates in Settings." });
    onClose();
  }

  return (
    <ResponsiveModal
      open
      onOpenChange={(o) => !o && onClose()}
      title="Save as template"
      description="Keeps the system, prices, payment terms, wording, design and pages. Leaves out the customer, number and date."
    >
      <div className="space-y-3 pt-1">
        <div className="space-y-1">
          <Label className="text-xs">Save as</Label>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="new">A new template</SelectItem>
              {templates.data?.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  Replace: {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!replacing ? (
          <div className="space-y-1">
            <Label className="text-xs">Template name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
        ) : null}
        <div className="space-y-1">
          <Label className="text-xs">Short note (optional)</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="When to use it, e.g. homes with a tin roof" />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
          Use for new quotes by default
          <Switch checked={makeDefault} onCheckedChange={setMakeDefault} />
        </label>
        <Button className="w-full" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : <LayoutTemplate />} {replacing ? "Replace template" : "Save template"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
