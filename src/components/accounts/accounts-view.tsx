"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, ExternalLink, IndianRupee, Pencil, Plus, Receipt, RotateCcw, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { OwnerChip, ToneBadge } from "@/components/badges";
import { confirm } from "@/components/confirm";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { ResponsiveModal } from "@/components/responsive-modal";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/lib/access";
import { date, inr, istToday } from "@/lib/format";
import { usePeopleMap } from "@/lib/queries/lookups";
import { PAYMENT_MODES } from "@/lib/queries/projects";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { PaymentDialog, useProjectsLite, type Payment } from "./payment-dialog";

const CATEGORIES = ["material", "labour", "transport", "travel", "food", "fuel", "office", "marketing", "salary", "rent", "utilities", "fees", "tools", "other"];
const EXPENSE_MODES = [
  { v: "upi", l: "UPI" },
  { v: "cash", l: "Cash" },
  { v: "neft", l: "Bank transfer" },
  { v: "card", l: "Card" },
  { v: "cheque", l: "Cheque" },
];
const MODE_LABEL = Object.fromEntries(PAYMENT_MODES.map((m) => [m.v, m.l]));

type PaymentRow = Payment & { project: { id: string; code: string; client_name: string } | null };
type Expense = Tables<"expenses">;
type ExpenseRow = Expense & { project: { id: string; code: string; client_name: string } | null };

const STATUS_TONE: Record<string, string> = { pending: "amber", approved: "green", rejected: "red" };
const STATUS_LABEL: Record<string, string> = { pending: "To approve", approved: "Approved", rejected: "Rejected" };

export function AccountsView() {
  const access = useAccess();
  const qc = useQueryClient();
  const router = useRouter();
  const { map: people } = usePeopleMap();
  const [payDialog, setPayDialog] = useState<Payment | "new" | null>(null);
  const [expDialog, setExpDialog] = useState<Expense | "new" | null>(null);
  const [payFilter, setPayFilter] = useState("all");
  const [expFilter, setExpFilter] = useState("all");
  const month = istToday().slice(0, 7);
  const manage = access.can("accounts.manage");

  const payments = useQuery({
    queryKey: ["accounts", "payments"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("payments")
        .select("*, project:projects(id, code, client_name)")
        .order("received_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data as unknown as PaymentRow[];
    },
  });
  const expenses = useQuery({
    queryKey: ["accounts", "expenses"],
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("expenses")
        .select("*, project:projects(id, code, client_name)")
        .order("paid_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data as unknown as ExpenseRow[];
    },
  });

  const monthIn = (payments.data ?? []).filter((p) => p.received_on.startsWith(month)).reduce((a, p) => a + Number(p.amount), 0);
  const monthOut = (expenses.data ?? []).filter((e) => e.paid_on.startsWith(month) && e.status !== "rejected").reduce((a, e) => a + Number(e.amount), 0);
  const toVerify = (payments.data ?? []).filter((p) => !p.verified_at).length;
  const toApprove = (expenses.data ?? []).filter((e) => e.status === "pending").length;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["accounts"] });
    qc.invalidateQueries({ queryKey: ["projects"] });
  };

  async function setVerified(p: Payment, on: boolean) {
    const { error } = await supabaseBrowser().from("payments").update({ verified_by: on ? access.userId : null }).eq("id", p.id);
    if (error) return toast.error(error.message);
    refresh();
    toast.success(on ? "Payment verified" : "Marked as not verified", on ? { action: { label: "Undo", onClick: () => void setVerified(p, false) } } : undefined);
  }
  async function removePayment(p: PaymentRow) {
    const ok = await confirm({
      title: `Delete payment of ${inr(p.amount)}?`,
      description: `${p.project ? `${p.project.code} · ${p.project.client_name}. ` : ""}It is removed from the project's balance and timeline. The audit log keeps a record.`,
      confirmText: "Delete payment",
      destructive: true,
    });
    if (!ok) return;
    const { data, error } = await supabaseBrowser().from("payments").delete().eq("id", p.id).select("id");
    if (error) return toast.error(error.message);
    if (!data.length) return toast.error("Only accounts can delete payments.");
    toast.success("Payment deleted");
    refresh();
  }
  async function decide(e: Expense, status: "approved" | "rejected" | "pending") {
    const from = e.status;
    const { error } = await supabaseBrowser().from("expenses").update({ status }).eq("id", e.id);
    if (error) return toast.error(error.message);
    refresh();
    toast.success(status === "approved" ? "Expense approved" : status === "rejected" ? "Expense rejected" : "Back to pending", {
      action: { label: "Undo", onClick: () => void decide({ ...e, status }, from as typeof status) },
    });
  }
  async function removeExpense(e: Expense) {
    const ok = await confirm({ title: `Delete expense of ${inr(e.amount)}?`, description: e.description, confirmText: "Delete expense", destructive: true });
    if (!ok) return;
    const { data, error } = await supabaseBrowser().from("expenses").delete().eq("id", e.id).select("id");
    if (error) return toast.error(error.message);
    if (!data.length) return toast.error("Approved expenses can only be deleted by accounts.");
    toast.success("Expense deleted");
    refresh();
  }

  const canEditPayment = (p: Payment) => manage || (p.received_by === access.userId && !p.verified_at);
  const canEditExpense = (e: Expense) => manage || (e.paid_by === access.userId && e.status === "pending");

  const payCols: Column<PaymentRow>[] = [
    { key: "date", header: "Date", cell: (p) => date(p.received_on), sort: (p) => p.received_on },
    {
      key: "customer",
      header: "Customer",
      cell: (p) =>
        p.project ? (
          <span className="block max-w-56 truncate">
            {p.project.client_name}
            <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{p.project.code}</span>
          </span>
        ) : (
          "—"
        ),
      sort: (p) => p.project?.client_name,
    },
    { key: "amount", header: "Amount", align: "right", cell: (p) => <span className="tabular font-medium">{inr(p.amount)}</span>, sort: (p) => Number(p.amount) },
    {
      key: "mode",
      header: "Mode",
      cell: (p) => (
        <span>
          {MODE_LABEL[p.mode] ?? p.mode}
          {p.reference ? <span className="ml-1.5 text-xs text-muted-foreground">{p.reference}</span> : null}
        </span>
      ),
      sort: (p) => p.mode,
      csv: (p) => `${MODE_LABEL[p.mode] ?? p.mode}${p.reference ? ` ${p.reference}` : ""}`,
    },
    { key: "stage", header: "For", hide: "lg", cell: (p) => p.milestone ?? "—", sort: (p) => p.milestone },
    { key: "by", header: "Collected by", hide: "md", cell: (p) => <OwnerChip userId={p.received_by} />, sort: (p) => (p.received_by ? people.get(p.received_by)?.full_name : "") },
    {
      key: "status",
      header: "Status",
      cell: (p) =>
        p.verified_at ? (
          <ToneBadge color="green">Verified</ToneBadge>
        ) : manage ? (
          <Button
            size="xs"
            variant="outline"
            onClick={(ev) => {
              ev.stopPropagation();
              void setVerified(p, true);
            }}
          >
            <Check /> Verify
          </Button>
        ) : (
          <ToneBadge color="amber">To verify</ToneBadge>
        ),
      sort: (p) => (p.verified_at ? 1 : 0),
      csv: (p) => (p.verified_at ? "Verified" : "To verify"),
    },
  ];

  const expCols: Column<ExpenseRow>[] = [
    { key: "date", header: "Date", cell: (e) => date(e.paid_on), sort: (e) => e.paid_on },
    {
      key: "what",
      header: "What",
      cell: (e) => (
        <span className="block max-w-72 truncate">
          {e.description}
          <span className="ml-1.5 text-xs text-muted-foreground capitalize">
            {e.category}
            {e.vendor ? ` · ${e.vendor}` : ""}
          </span>
        </span>
      ),
      sort: (e) => e.description,
      csv: (e) => `${e.description} (${e.category}${e.vendor ? `, ${e.vendor}` : ""})`,
    },
    { key: "project", header: "Project", hide: "lg", cell: (e) => (e.project ? <span className="font-mono text-xs">{e.project.code}</span> : "—"), sort: (e) => e.project?.code },
    { key: "amount", header: "Amount", align: "right", cell: (e) => <span className="tabular font-medium">{inr(e.amount)}</span>, sort: (e) => Number(e.amount) },
    { key: "by", header: "Paid by", hide: "md", cell: (e) => <OwnerChip userId={e.paid_by} />, sort: (e) => (e.paid_by ? people.get(e.paid_by)?.full_name : "") },
    {
      key: "status",
      header: "Status",
      cell: (e) =>
        e.status === "pending" && manage ? (
          <div className="flex gap-1" onClick={(ev) => ev.stopPropagation()}>
            <Button size="xs" variant="outline" onClick={() => void decide(e, "approved")}>
              <Check /> Approve
            </Button>
            <Button size="icon-xs" variant="ghost" onClick={() => void decide(e, "rejected")} aria-label="Reject" title="Reject">
              <X />
            </Button>
          </div>
        ) : (
          <ToneBadge color={STATUS_TONE[e.status] ?? "slate"}>{STATUS_LABEL[e.status] ?? e.status}</ToneBadge>
        ),
      sort: (e) => e.status,
      csv: (e) => STATUS_LABEL[e.status] ?? e.status,
    },
  ];

  const payRows = (payments.data ?? []).filter((p) => (payFilter === "verify" ? !p.verified_at : payFilter === "verified" ? Boolean(p.verified_at) : true));
  const expRows = (expenses.data ?? []).filter((e) => expFilter === "all" || e.status === expFilter);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Accounts"
        description="Money in from customers, money out on expenses."
        actions={
          <>
            <Button variant="outline" onClick={() => setExpDialog("new")}>
              <Receipt /> Add expense
            </Button>
            {access.canAny("payments.record", "accounts.manage") ? (
              <Button onClick={() => setPayDialog("new")}>
                <IndianRupee /> Record payment
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile k="Received this month" v={inr(monthIn)} />
        <Tile k="Spent this month" v={inr(monthOut)} />
        <Tile k="Payments to verify" v={String(toVerify)} warn={toVerify > 0 && manage} />
        <Tile k="Expenses to approve" v={String(toApprove)} warn={toApprove > 0 && manage} />
      </div>
      <Tabs defaultValue="payments">
        <TabsList>
          <TabsTrigger value="payments">Payments received</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
        </TabsList>
        <TabsContent value="payments" className="mt-3">
          {payments.isError ? <p className="py-6 text-center text-sm text-destructive">Could not load payments: {payments.error.message}</p> : null}
          <DataTable
            rows={payRows}
            columns={payCols}
            rowId={(p) => p.id}
            loading={payments.isPending}
            search={(p) => `${p.project?.client_name ?? ""} ${p.project?.code ?? ""} ${p.reference ?? ""} ${p.milestone ?? ""} ${p.amount}`}
            searchPlaceholder="Search customer, project, UTR"
            exportName="payments"
            empty="No payments yet."
            onRowClick={(p) => (p.project ? router.push(`/projects/${p.project.id}`) : undefined)}
            toolbar={
              <Select value={payFilter} onValueChange={setPayFilter}>
                <SelectTrigger size="sm" className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="verify">To verify</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                </SelectContent>
              </Select>
            }
            rowMenu={(p) => (
              <>
                {p.project ? (
                  <DropdownMenuItem asChild>
                    <Link href={`/projects/${p.project.id}`}>
                      <ExternalLink /> Open project
                    </Link>
                  </DropdownMenuItem>
                ) : null}
                {canEditPayment(p) ? (
                  <DropdownMenuItem onSelect={() => setPayDialog(p)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                ) : null}
                {manage ? (
                  p.verified_at ? (
                    <DropdownMenuItem onSelect={() => void setVerified(p, false)}>
                      <RotateCcw /> Mark not verified
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => void setVerified(p, true)}>
                      <CheckCheck /> Verify
                    </DropdownMenuItem>
                  )
                ) : null}
                {manage ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => void removePayment(p)}>
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </>
            )}
          />
        </TabsContent>
        <TabsContent value="expenses" className="mt-3">
          {expenses.isError ? <p className="py-6 text-center text-sm text-destructive">Could not load expenses: {expenses.error.message}</p> : null}
          <DataTable
            rows={expRows}
            columns={expCols}
            rowId={(e) => e.id}
            loading={expenses.isPending}
            search={(e) => `${e.description} ${e.category} ${e.vendor ?? ""} ${e.project?.code ?? ""} ${e.amount}`}
            searchPlaceholder="Search expenses"
            exportName="expenses"
            empty="No expenses yet."
            onRowClick={(e) => (canEditExpense(e) ? setExpDialog(e) : undefined)}
            toolbar={
              <Select value={expFilter} onValueChange={setExpFilter}>
                <SelectTrigger size="sm" className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending">To approve</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            }
            rowMenu={(e) =>
              canEditExpense(e) || manage ? (
                <>
                  {canEditExpense(e) ? (
                    <DropdownMenuItem onSelect={() => setExpDialog(e)}>
                      <Pencil /> Edit
                    </DropdownMenuItem>
                  ) : null}
                  {manage && e.status !== "approved" ? (
                    <DropdownMenuItem onSelect={() => void decide(e, "approved")}>
                      <Check /> Approve
                    </DropdownMenuItem>
                  ) : null}
                  {manage && e.status !== "rejected" ? (
                    <DropdownMenuItem onSelect={() => void decide(e, "rejected")}>
                      <X /> Reject
                    </DropdownMenuItem>
                  ) : null}
                  {manage && e.status !== "pending" ? (
                    <DropdownMenuItem onSelect={() => void decide(e, "pending")}>
                      <RotateCcw /> Back to pending
                    </DropdownMenuItem>
                  ) : null}
                  {canEditExpense(e) ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => void removeExpense(e)}>
                        <Trash2 /> Delete
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </>
              ) : null
            }
          />
        </TabsContent>
      </Tabs>
      {payDialog ? <PaymentDialog payment={payDialog === "new" ? undefined : payDialog} onClose={() => setPayDialog(null)} /> : null}
      {expDialog ? <ExpenseDialog expense={expDialog === "new" ? undefined : expDialog} onClose={() => setExpDialog(null)} /> : null}
    </div>
  );
}

function Tile({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2.5 shadow-card">
      <p className="eyebrow">{k}</p>
      <p className={`tabular mt-0.5 text-lg font-semibold ${warn ? "text-[oklch(0.55_0.14_65)] dark:text-sun" : ""}`}>{v}</p>
    </div>
  );
}

/** Add an expense, or edit one (pass `expense`). */
export function ExpenseDialog({ expense, projectId, onClose }: { expense?: Expense; projectId?: string; onClose: () => void }) {
  const qc = useQueryClient();
  const projects = useProjectsLite(!projectId);
  const [f, setF] = useState({
    description: expense?.description ?? "",
    amount: expense ? String(expense.amount) : "",
    category: expense?.category ?? "other",
    vendor: expense?.vendor ?? "",
    paid_on: expense?.paid_on ?? istToday(),
    mode: expense?.mode ?? "upi",
    project_id: expense?.project_id ?? projectId ?? "",
  });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!f.description.trim() || !(Number(f.amount) > 0)) return toast.error("Describe the expense and enter the amount.");
    setBusy(true);
    const row = {
      description: f.description.trim(),
      amount: Number(f.amount),
      category: f.category,
      vendor: f.vendor.trim() || null,
      paid_on: f.paid_on,
      mode: f.mode,
      project_id: f.project_id || null,
    };
    const sb = supabaseBrowser();
    const res = expense ? await sb.from("expenses").update(row).eq("id", expense.id).select("id") : await sb.from("expenses").insert(row).select("id");
    setBusy(false);
    if (res.error) return toast.error(res.error.message);
    if (!res.data.length) return toast.error("This expense is already decided. Only accounts can change it now.");
    toast.success(expense ? "Expense saved" : "Expense added. Accounts will approve it.");
    qc.invalidateQueries({ queryKey: ["accounts"] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    onClose();
  }
  return (
    <ResponsiveModal open onOpenChange={(o) => !o && onClose()} title={expense ? "Edit expense" : "Add expense"} description={expense ? undefined : "Accounts approves it."}>
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">What for</Label>
          <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} autoFocus={!expense} placeholder="Cable and lugs for Sharma site" />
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
          <Label className="text-xs">Paid by</Label>
          <Select value={f.mode} onValueChange={(v) => setF({ ...f, mode: v })}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPENSE_MODES.map((m) => (
                <SelectItem key={m.v} value={m.v}>
                  {m.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Date</Label>
          <Input type="date" value={f.paid_on} max={istToday()} onChange={(e) => setF({ ...f, paid_on: e.target.value })} />
        </div>
        {!projectId ? (
          <div className="space-y-1">
            <Label className="text-xs">Project (optional)</Label>
            <Select value={f.project_id || "none"} onValueChange={(v) => setF({ ...f, project_id: v === "none" ? "" : v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.data?.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} · {p.client_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <Button className="col-span-2 h-10" onClick={() => void save()} disabled={busy}>
          {busy ? <Spinner /> : <Plus />} {expense ? "Save" : "Add expense"}
        </Button>
      </div>
    </ResponsiveModal>
  );
}
