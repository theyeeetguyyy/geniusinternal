import type { Metadata } from "next";

import { StockView } from "@/components/inventory/stock-view";

export const metadata: Metadata = { title: "Stock movements" };

export default function StockPage() {
  return <StockView />;
}
