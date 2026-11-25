import type { Metadata } from "next";

import { PoDetail } from "@/components/inventory/po-detail";

export const metadata: Metadata = { title: "Purchase order" };

export default function PurchaseOrderPage() {
  return <PoDetail />;
}
