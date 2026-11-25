"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, IndianRupee, Plus, Receipt, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { OwnerChip, ToneBadge } from "@/components/badges";
import { PageHeader } from "@/components/page-header";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/lib/access";
import { date, inr, istToday } from "@/lib/format";
import { PAYMENT_MODES } from "@/lib/queries/projects";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PaymentDialog } from "./payment-dialog";

const CATEGORIES = ["material", "labour", "transport", "travel", "food", "fuel", "office", "marketing", "salary", "rent", "utilities", "fees", "tools", "other"];

export function AccountsView() {
  const access = useAccess();
  const qc = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const month = istToday().slice(0, 7);

  const payments = useQuery({
    queryKey: ["accounts", "payments"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("payments").select("*, project:projects(code, client_name)").order("received_on", { ascending: false }).limit(300);
      if (error) throw error;
      return data as unknown as (typeof data[number] & { project: { code: string; client_name: string } | null })[];
    },
  });
  const expenses = useQuery({
    queryKey: ["accounts", "expenses"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser().from("expenses").select("*").order("paid_on", { ascending: false }).limit(300);
      if (error) throw error;
      return data;
    },
  });

  const monthIn = (payments.data ?? []).filter((p) => p.received_on.startsWith(month)).reduce((a, p) => a + Number(p.amount), 0);
  const monthOut = (expenses.data ?? []).filter((e) => e.paid_on.startsWith(month) && e.status !== "rejected").reduce((a, e) => a + Number(e.amount), 0);
  const toVerify = (payments.data ?? []).filter((p) => !p.verified_at).length;
  const toApprove = (expenses.data ?? []).filter((e) => e.status === "pending").length;

  async function verify(id: string) {
    const { error } = await supabaseBrowser().from("payments").update({ verified_by: access.userId }).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["accounts"] });
  }
  async function decide(id: string, status: "approved" | "rejected") {
    const { error } = await supabaseBrowser().from("expenses").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["accounts"] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Accounts"
        description="Money in from customers, money out on expenses."
        actions={
          <>
            <Button variant="outline" size="lg" onClick={() => setExpOpen(true)}>
              <Receipt /> Add expense
            </Button>
            {access.canAny("payments.record", "accounts.manage") ? (
              <Button size="lg" onClick={() => setPayOpen(true)}>
                <IndianRupee /> Record payment
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Tile k="Received this month" v={inr(monthIn)} />
        <Tile k="Spent this month" v={inr(monthOut)} />
        <Tile k="Payments to verify" v={String(toVerify)} />
        <Tile k="Expenses to approve" v={String(toApprove)} />
      </div>
      <Tabs defaultValue="payments">
        <TabsList>
          <TabsTrigger value="payments">Payments received</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
        </TabsList>
        <TabsContent value="payments" className="mt-4">
          {payments.isPending ? (
            <Skeleton className="h-60" />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card shadow-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead className="hidden md:table-cell">Collected by</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.data?.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-sm">{date(p.received_on)}</TableCell>
                      <TableCell className="text-sm">
                        {p.project?.client_name ?? "—"}
                        <span className="block font-mono text-xs text-muted-foreground">{p.project?.code}</span>
                      </TableCell>
                      <TableCell className="tabular text-right font-medium">{inr(p.amount)}</TableCell>
                      <TableCell className="text-sm">
                        {PAYMENT_MODES.find((m) => m.v === p.mode)?.l}
                        {p.reference ? <span className="block text-xs text-muted-foreground">{p.reference}</span> : null}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <OwnerChip userId={p.received_by} />
                      </TableCell>
                      <TableCell>
                        {p.verified_at ? (
                          <ToneBadge color="green">Verified</ToneBadge>
                        ) : access.can("accounts.manage") ? (
                          <Button size="sm" variant="outline" onClick={() => void verify(p.id)}>
                            <Check /> Verify
                          </Button>
                        ) : (
                          <ToneBadge color="amber">To verify</ToneBadge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!payments.data?.length ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                        No payments yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
        <TabsContent value="expenses" className="mt-4">
          <div className="overflow-hidden rounded-xl border bg-card shadow-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Date</TableHead>
                  <TableHead>What</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="hidden md:table-cell">Paid by</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.data?.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="text-sm">{date(e.paid_on)}</TableCell>
                    <TableCell className="text-sm">
                      {e.description}
                      <span className="block text-xs text-muted-foreground capitalize">
                        {e.category}
                        {e.vendor ? ` · ${e.vendor}` : ""}
                      </span>
                    </TableCell>
                    <TableCell className="tabular text-right font-medium">{inr(e.amount)}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <OwnerChip userId={e.paid_by} />
                    </TableCell>
                    <TableCell>
                      {e.status === "pending" && access.can("accounts.manage") ? (
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => void decide(e.id, "approved")}>
                            <Check /> Approve
                          </Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => void decide(e.id, "rejected")} aria-label="Reject">
                            <X />
                          </Button>
                        </div>
                      ) : (
                        <ToneBadge color={e.status === "approved" ? "green" : e.status === "rejected" ? "red" : "amber"}>{e.status}</ToneBadge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {!expenses.data?.length ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      No expenses yet.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
      {payOpen ? <PaymentDialog onClose={() => setPayOpen(false)} /> : null}
      {expOpen ? <ExpenseDialog onClose={() => setExpOpen(false)} /> : null}
    </div>
  );
}

function Tile({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <p className="eyebrow">{k}</p>
      <p className="tabular mt-1 text-xl font-semibold">{v}</p>
    </div>
  );
}

function ExpenseDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ description: "", amount: "", category: "other", vendor: "", paid_on: istToday(), mode: "upi" });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!f.description.trim() || !Number(f.amount)) return toast.error("Describe the expense and enter the amount.");
    setBusy(true);
    const { error } = await supabaseBrowser()
      .from("expenses")
      .insert({ description: f.description.trim(), amount: Number(f.amount), category: f.category, vendor: f.vendor.trim() || null, paid_on: f.paid_on, mode: f.mode });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Expense added");
    qc.invalidateQueries({ queryKey: ["accounts"] });
    onClose();
  }
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title="Add expense" description="Accounts approves it.">
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">What for</Label>
          <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} autoFocus />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Amount ₹</Label>
          <Input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} className="tabular" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Category</Label>
          <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
            <SelectTrigger className="w-full capitalize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} className="capitalize">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Paid to</Label>
          <Input value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Date</Label>
          <Input type="date" value={f.paid_on} max={istToday()} onChange={(e) => setF({ ...f, paid_on: e.target.value })} />
        </div>
        <Button className="col-span-2 h-11" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : <Plus />} Add expense
        </Button>
      </div>
    </ResponsiveModal>
  );
}
