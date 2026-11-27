import type { Metadata } from "next";

import { StockDocsView } from "@/components/inventory/stock-docs-view";

export const metadata: Metadata = { title: "Sales" };

export default function SalesPage() {
  return <StockDocsView kind="sale" />;
}
