import type { Metadata } from "next";
import { Suspense } from "react";

import { StockDocRoute } from "@/components/inventory/stock-doc-editor";

export const metadata: Metadata = { title: "New sale" };

export default function NewSalePage() {
  return (
    <Suspense>
      <StockDocRoute kind="sale" />
    </Suspense>
  );
}
