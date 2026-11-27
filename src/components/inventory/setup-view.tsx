"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { confirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabaseBrowser } from "@/lib/supabase/client";
import { InventoryTabs } from "./inventory-tabs";

const KIND_OPTIONS = ["panel", "inverter", "structure", "cable", "protection", "earthing", "battery", "meter", "accessory", "service", "other"];
const KIND_LABEL: Record<string, string> = {
  panel: "Solar panels (quote maker)",
  inverter: "Inverters (quote maker)",
  structure: "Structure",
  cable: "Cables",
  protection: "Protection",
  earthing: "Earthing",
  battery: "Batteries",
  meter: "Meters",
  accessory: "Accessories",
  service: "Services",
  other: "Other",
};

export function InventorySetup() {
  const qc = useQueryClient();
  const cats = useQuery({
    queryKey: ["inventory", "categories-all"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("product_categories").select("*").order("sort");
      if (error) throw error;
      return data;
    },
  });
  const whs = useQuery({
    queryKey: ["inventory", "warehouses-all"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("warehouses").select("*").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [newCat, setNewCat] = useState({ name: "", kind: "other" });
  const [newWh, setNewWh] = useState({ name: "", code: "", address: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["inventory"] });

  async function run(p: PromiseLike<{ error: { message: string; code?: string } | null }>, ok?: string, fk?: string) {
    const { error } = await p;
    if (error) {
      toast.error(error.code === "23503" && fk ? fk : error.code === "23505" ? "That name or code is already used." : error.message);
      return false;
    }
    if (ok) toast.success(ok);
    refresh();
    return true;
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Inventory" description="Item categories and godowns (where stock is kept)." />
      <InventoryTabs />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-3 shadow-card">
          <h2 className="mb-2 text-sm font-semibold">Categories</h2>
          <ul className="divide-y">
            {cats.data?.map((c) => (
              <li key={c.id} className="flex items-center gap-2 py-1.5">
                <Input defaultValue={c.name} className="h-8 flex-1" onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && void run(supabaseBrowser().from("product_categories").update({ name: e.target.value.trim() }).eq("id", c.id))} />
                <Select value={c.kind} onValueChange={(v) => void run(supabaseBrowser().from("product_categories").update({ kind: v }).eq("id", c.id))}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KIND_OPTIONS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {KIND_LABEL[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Switch checked={c.active} onCheckedChange={(v) => void run(supabaseBrowser().from("product_categories").update({ active: v }).eq("id", c.id))} aria-label="In use" />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${c.name}`}
                  onClick={async () => {
                    if (await confirm({ title: `Delete category ${c.name}?`, description: "Products in it become uncategorised.", confirmText: "Delete", destructive: true }))
                      void run(supabaseBrowser().from("product_categories").delete().eq("id", c.id), "Category deleted");
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <Input value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="New category" className="h-8" />
            <Select value={newCat.kind} onValueChange={(v) => setNewCat({ ...newCat, kind: v })}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KIND_OPTIONS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {KIND_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              disabled={!newCat.name.trim()}
              onClick={async () => {
                const sort = Math.max(0, ...(cats.data ?? []).map((c) => c.sort)) + 10;
                if (await run(supabaseBrowser().from("product_categories").insert({ name: newCat.name.trim(), kind: newCat.kind, sort }), "Category added")) setNewCat({ name: "", kind: "other" });
              }}
            >
              <Plus /> Add
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Items in a &ldquo;Solar panels&rdquo; or &ldquo;Inverters&rdquo; type of category appear in the quote maker pickers.</p>
        </section>

        <section className="rounded-lg border bg-card p-3 shadow-card">
          <h2 className="mb-2 text-sm font-semibold">Godowns</h2>
          <ul className="divide-y">
            {whs.data?.map((w) => (
              <li key={w.id} className="flex items-center gap-2 py-1.5">
                <Input defaultValue={w.name} className="h-8 flex-1" onBlur={(e) => e.target.value.trim() && e.target.value !== w.name && void run(supabaseBrowser().from("warehouses").update({ name: e.target.value.trim() }).eq("id", w.id))} />
                <Input defaultValue={w.code} className="h-8 w-20 font-mono" onBlur={(e) => e.target.value.trim() && e.target.value !== w.code && void run(supabaseBrowser().from("warehouses").update({ code: e.target.value.trim().toUpperCase() }).eq("id", w.id))} />
                <Button
                  variant={w.is_default ? "secondary" : "ghost"}
                  size="sm"
                  title="Purchases and sales use this godown unless you pick another"
                  onClick={async () => {
                    if (w.is_default) return;
                    const sb = supabaseBrowser();
                    await sb.from("warehouses").update({ is_default: false }).eq("is_default", true);
                    void run(sb.from("warehouses").update({ is_default: true }).eq("id", w.id), `${w.name} is now the default`);
                  }}
                >
                  <Star className={w.is_default ? "fill-sun text-sun" : ""} /> {w.is_default ? "Default" : "Make default"}
                </Button>
                <Switch checked={w.active} onCheckedChange={(v) => void run(supabaseBrowser().from("warehouses").update({ active: v }).eq("id", w.id))} aria-label="In use" />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${w.name}`}
                  disabled={w.is_default}
                  onClick={async () => {
                    if (await confirm({ title: `Delete ${w.name}?`, description: "Godowns with stock history cannot be deleted; switch them off instead.", confirmText: "Delete", destructive: true }))
                      void run(supabaseBrowser().from("warehouses").delete().eq("id", w.id), "Godown deleted", "This godown has stock history. Switch it off instead.");
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-2 grid grid-cols-[1fr_80px_auto] gap-2">
            <Input value={newWh.name} onChange={(e) => setNewWh({ ...newWh, name: e.target.value })} placeholder="New godown (e.g. Site store, Dewas)" className="h-8" />
            <Input value={newWh.code} onChange={(e) => setNewWh({ ...newWh, code: e.target.value })} placeholder="CODE" className="h-8 font-mono" />
            <Button
              size="sm"
              variant="outline"
              disabled={!newWh.name.trim() || !newWh.code.trim()}
              onClick={async () => {
                if (await run(supabaseBrowser().from("warehouses").insert({ name: newWh.name.trim(), code: newWh.code.trim().toUpperCase() }), "Godown added")) setNewWh({ name: "", code: "", address: "" });
              }}
            >
              <Plus /> Add
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
