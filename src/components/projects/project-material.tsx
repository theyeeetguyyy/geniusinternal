"use client";

import { useQuery } from "@tanstack/react-query";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAccess } from "@/lib/access";
import { dateShort, num } from "@/lib/format";
import { kindLabel } from "@/lib/queries/inventory";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Stock issued to (or returned from) a project. */
export function MovementsTableForProject({ projectId }: { projectId: string }) {
  const { can } = useAccess();
  const moves = useQuery({
    queryKey: ["inventory", "movements", "project", projectId],
    enabled: can("inventory.view"),
    queryFn: async () => {
      const { data, error } = await supabaseBrowser()
        .from("stock_movements")
        .select("id, qty, kind, occurred_at, note, product:products(name, unit)")
        .eq("project_id", projectId)
        .order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as unknown as { id: string; qty: number; kind: string; occurred_at: string; note: string | null; product: { name: string; unit: string } | null }[];
    },
  });
  if (!can("inventory.view")) return <p className="text-sm text-muted-foreground">You need stock access to see material.</p>;
  if (!moves.data?.length) return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No material issued yet. Use Inventory → Stock out and pick this project.</p>;
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>Product</TableHead>
            <TableHead>What</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead>When</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {moves.data.map((m) => (
            <TableRow key={m.id}>
              <TableCell>{m.product?.name}</TableCell>
              <TableCell className="text-sm">{kindLabel(m.kind)}</TableCell>
              <TableCell className="tabular text-right">
                {num(Math.abs(Number(m.qty)))} {m.product?.unit}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">{dateShort(m.occurred_at)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
