import type { Metadata } from "next";
import { Suspense } from "react";

import { StockDocRoute } from "@/components/inventory/stock-doc-editor";

export const metadata: Metadata = { title: "New purchase" };

export default function NewPurchasePage() {
  return (
    <Suspense>
      <StockDocRoute kind="purchase" />
    </Suspense>
  );
}
