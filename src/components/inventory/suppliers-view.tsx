"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus2, Pencil, Phone, Plus, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/lib/access";
import { phoneDisplay } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { InventoryTabs } from "./inventory-tabs";

export type Supplier = Tables<"suppliers">;

export function useSuppliers() {
  return useQuery({
    queryKey: ["inventory", "suppliers"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("suppliers").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function SuppliersView() {
  const access = useAccess();
  const router = useRouter();
  const qc = useQueryClient();
  const suppliers = useSuppliers();
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const canEdit = access.can("inventory.purchase");

  async function remove(s: Supplier) {
    if (!(await confirm({ title: `Delete ${s.name}?`, description: "Their purchases stay, without a supplier name. To keep the name on old purchases, switch the supplier off instead.", confirmText: "Delete", destructive: true }))) return;
    const { error } = await supabaseBrowser().from("suppliers").delete().eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success("Supplier deleted");
    qc.invalidateQueries({ queryKey: ["inventory", "suppliers"] });
  }
  async function toggle(s: Supplier) {
    const { error } = await supabaseBrowser().from("suppliers").update({ active: !s.active }).eq("id", s.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["inventory", "suppliers"] });
  }

  const columns: Column<Supplier>[] = [
    {
      key: "name",
      header: "Supplier",
      sort: (s) => s.name,
      cell: (s) => (
        <div className={s.active ? "" : "opacity-50"}>
          <p className="font-medium">{s.name}</p>
          <p className="text-xs text-muted-foreground">{[s.contact_person, s.city].filter(Boolean).join(" · ")}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      sort: (s) => s.phone,
      cell: (s) =>
        s.phone ? (
          <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 hover:underline" onClick={(e) => e.stopPropagation()}>
            <Phone className="size-3" /> {phoneDisplay(s.phone)}
          </a>
        ) : (
          "—"
        ),
    },
    { key: "gstin", header: "GSTIN", hide: "md", sort: (s) => s.gstin, cell: (s) => <span className="font-mono text-xs">{s.gstin ?? "—"}</span> },
    { key: "terms", header: "Payment terms", hide: "lg", sort: (s) => s.payment_terms, cell: (s) => s.payment_terms ?? "—" },
    { key: "status", header: "Status", cell: (s) => (s.active ? <ToneBadge color="green">Active</ToneBadge> : <ToneBadge color="slate">Switched off</ToneBadge>) },
  ];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description="Who you buy from."
        actions={
          canEdit ? (
            <Button onClick={() => setEditing("new")}>
              <Plus /> New supplier
            </Button>
          ) : null
        }
      />
      <InventoryTabs />
      <DataTable
        rows={suppliers.data}
        columns={columns}
        rowId={(s) => s.id}
        loading={suppliers.isPending}
        search={(s) => `${s.name} ${s.contact_person ?? ""} ${s.phone ?? ""} ${s.city ?? ""} ${s.gstin ?? ""}`}
        searchPlaceholder="Name, contact, phone, GSTIN"
        exportName="suppliers"
        onRowClick={canEdit ? (s) => setEditing(s) : undefined}
        rowMenu={
          canEdit
            ? (s) => (
                <>
                  <DropdownMenuItem onSelect={() => setEditing(s)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => router.push(`/inventory/purchases/new?supplier=${s.id}`)}>
                    <FilePlus2 /> New purchase
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void toggle(s)}>
                    <Power /> {s.active ? "Switch off" : "Switch on"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void remove(s)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              )
            : undefined
        }
        empty="No suppliers yet. Add the distributors you buy panels, inverters and material from."
      />
      {editing ? <SupplierDialog supplier={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

export function SupplierDialog({
  supplier,
  initialName,
  onClose,
  onSaved,
}: {
  supplier: Supplier | null;
  initialName?: string;
  onClose: () => void;
  onSaved?: (s: Supplier) => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: supplier?.name ?? initialName ?? "",
    contact_person: supplier?.contact_person ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    gstin: supplier?.gstin ?? "",
    city: supplier?.city ?? "",
    address: supplier?.address ?? "",
    payment_terms: supplier?.payment_terms ?? "",
    notes: supplier?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!f.name.trim()) return toast.error("Enter the supplier name.");
    setBusy(true);
    const t = (v: string) => v.trim() || null;
    const row = {
      name: f.name.trim(),
      contact_person: t(f.contact_person),
      phone: t(f.phone),
      email: t(f.email),
      gstin: t(f.gstin),
      city: t(f.city),
      address: t(f.address),
      payment_terms: t(f.payment_terms),
      notes: t(f.notes),
    };
    const sb = supabaseBrowser();
    const { data, error } = supplier
      ? await sb.from("suppliers").update(row).eq("id", supplier.id).select("*").single()
      : await sb.from("suppliers").insert(row).select("*").single();
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "A supplier with this name exists." : error.message);
    toast.success(supplier ? "Supplier saved" : "Supplier added");
    qc.invalidateQueries({ queryKey: ["inventory", "suppliers"] });
    onSaved?.(data);
    onClose();
  }
  const F = (k: keyof typeof f, label: string, span?: boolean) => (
    <div className={span ? "col-span-2 space-y-1" : "space-y-1"}>
      <Label className="text-xs">{label}</Label>
      <Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="h-8" />
    </div>
  );
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={supplier ? `Edit ${supplier.name}` : "New supplier"}>
      <div className="grid grid-cols-2 gap-3 pt-1">
        {F("name", "Name", true)}
        {F("contact_person", "Contact person")}
        {F("phone", "Phone")}
        {F("email", "Email")}
        {F("gstin", "GSTIN")}
        {F("city", "City")}
        {F("payment_terms", "Payment terms")}
        {F("address", "Address", true)}
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">Notes</Label>
          <Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className="min-h-14" />
        </div>
        <Button className="col-span-2" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : null} {supplier ? "Save supplier" : "Add supplier"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
