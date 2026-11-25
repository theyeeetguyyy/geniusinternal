import type { Metadata } from "next";
import { Suspense } from "react";

import { PurchasesView } from "@/components/inventory/purchases-view";

export const metadata: Metadata = { title: "Purchase orders" };

export default function PurchasesPage() {
  return (
    <Suspense>
      <PurchasesView />
    </Suspense>
  );
}
