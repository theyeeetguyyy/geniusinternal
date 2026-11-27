import type { Metadata } from "next";

import { StockDocsView } from "@/components/inventory/stock-docs-view";

export const metadata: Metadata = { title: "Purchases" };

export default function PurchasesPage() {
  return <StockDocsView kind="purchase" />;
}
