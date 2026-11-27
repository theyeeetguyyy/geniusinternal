import type { Metadata } from "next";

import { StockView } from "@/components/inventory/stock-view";

export const metadata: Metadata = { title: "Stock ledger" };

export default function StockPage() {
  return <StockView />;
}
