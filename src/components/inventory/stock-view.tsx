"use client";

import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access";
import { InventoryTabs } from "./inventory-tabs";
import { MovementsTable } from "./movements-table";
import { StockDialog } from "./stock-dialog";
import { TransferDialog } from "./transfer-dialog";

export function StockView() {
  const access = useAccess();
  const [moving, setMoving] = useState<"in" | "out" | null>(null);
  const [transfer, setTransfer] = useState(false);
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description="Every stock entry, newest first. Entries are never edited: use Undo to correct a mistake."
        actions={
          access.can("inventory.adjust") ? (
            <>
              <Button variant="outline" onClick={() => setTransfer(true)}>
                <ArrowLeftRight /> Move between locations
              </Button>
              <Button variant="outline" onClick={() => setMoving("out")}>
                <ArrowUpFromLine /> Stock out
              </Button>
              <Button onClick={() => setMoving("in")}>
                <ArrowDownToLine /> Stock in
              </Button>
            </>
          ) : null
        }
      />
      <InventoryTabs />
      <MovementsTable />
      {moving ? <StockDialog dir={moving} onClose={() => setMoving(null)} /> : null}
      {transfer ? <TransferDialog onClose={() => setTransfer(false)} /> : null}
    </div>
  );
}
