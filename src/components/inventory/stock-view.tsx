"use client";

import { ArrowLeftRight, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/lib/access";
import { useWarehouses } from "@/lib/queries/inventory";
import { AdjustDialog } from "./adjust-dialog";
import { InventoryTabs } from "./inventory-tabs";
import { MovementsTable } from "./movements-table";
import { TransferDialog } from "./transfer-dialog";

export function StockView() {
  const access = useAccess();
  const warehouses = useWarehouses();
  const [adjust, setAdjust] = useState(false);
  const [transfer, setTransfer] = useState(false);
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Inventory"
        description="Every change to stock, newest first. Click a purchase or sale to open it. Nothing here is ever erased."
        actions={
          access.can("inventory.adjust") ? (
            <>
              {(warehouses.data?.length ?? 0) > 1 ? (
                <Button variant="outline" onClick={() => setTransfer(true)}>
                  <ArrowLeftRight /> Move between godowns
                </Button>
              ) : null}
              <Button variant="outline" onClick={() => setAdjust(true)}>
                <SlidersHorizontal /> Correct stock
              </Button>
            </>
          ) : null
        }
      />
      <InventoryTabs />
      <MovementsTable />
      {adjust ? <AdjustDialog onClose={() => setAdjust(false)} /> : null}
      {transfer ? <TransferDialog onClose={() => setTransfer(false)} /> : null}
    </div>
  );
}
